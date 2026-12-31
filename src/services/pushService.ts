/**
 * pushService.ts — Notificaciones push en Android e iOS (builds de EAS).
 *
 * El dispositivo pide permiso, obtiene su token de Expo y lo guarda en
 * users/{uid}/pushTokens/{id}. La Cloud Function sendPushOnNotification
 * (functions/src/index.ts) envía una push por cada documento nuevo en
 * /notifications a esos tokens.
 *
 * No funciona en web ni en Expo Go (Expo Go ya no recibe push en Android),
 * ni antes de `eas init` (hace falta el projectId de EAS).
 */
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/config/firebase';
import { logger } from '@/utils/logger';

type NotificationsModule = typeof import('expo-notifications');

/** Igual que ANDROID_CHANNEL_ID en functions/src/push.ts */
const ANDROID_CHANNEL_ID = 'default';

const projectId: string | undefined =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

export const PUSH_SUPPORTED =
    Platform.OS !== 'web'
    && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
    && Device.isDevice
    && Boolean(projectId);

// Se carga solo donde se usa: en web y Expo Go no hace falta
let notificationsModule: NotificationsModule | null = null;
export function getNotifications(): NotificationsModule {
    if (!notificationsModule) notificationsModule = require('expo-notifications') as NotificationsModule;
    return notificationsModule;
}

export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPushPermission(): Promise<PushPermission> {
    if (!PUSH_SUPPORTED) return 'unsupported';
    const { status } = await getNotifications().getPermissionsAsync();
    return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
}

/** Los ids de documento no aceptan '/', y conviene uno estable por token */
function tokenDocId(token: string): string {
    return token.replace(/[^A-Za-z0-9_-]/g, '_');
}

let currentToken: string | null = null;

/** En Android 13+ el canal debe existir antes de pedir permiso y token */
async function ensureAndroidChannel(Notifications: NotificationsModule) {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Mensajes y ventas',
        importance: Notifications.AndroidImportance.HIGH,
    });
}

/** Guarda el token de este dispositivo si ya hay permiso. Devuelve true si quedó registrado. */
export async function registerPushToken(userId: string): Promise<boolean> {
    if (!PUSH_SUPPORTED) return false;
    try {
        const Notifications = getNotifications();
        await ensureAndroidChannel(Notifications);
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') return false;
        const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
        await setDoc(doc(db, 'users', userId, 'pushTokens', tokenDocId(token)), {
            token,
            platform: Platform.OS,
            updatedAt: serverTimestamp(),
        });
        currentToken = token;
        return true;
    } catch (e) {
        logger.error('registerPushToken error:', (e as { code?: string })?.code ?? String(e));
        return false;
    }
}

/** Pide permiso (si aún se puede) y registra el token. Devuelve el permiso resultante. */
export async function enablePushNotifications(userId: string): Promise<PushPermission> {
    if (!PUSH_SUPPORTED) return 'unsupported';
    const Notifications = getNotifications();
    await ensureAndroidChannel(Notifications);
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return status === 'denied' ? 'denied' : 'undetermined';
    await registerPushToken(userId);
    return 'granted';
}

/**
 * Quita el token de este dispositivo al cerrar sesión, para que otra cuenta
 * en el mismo teléfono no reciba las notificaciones de esta. Hay que llamarlo
 * antes de cerrar la sesión de Firebase (las reglas piden ser el dueño).
 */
export async function unregisterPushToken(userId: string): Promise<void> {
    if (!PUSH_SUPPORTED) return;
    try {
        let token = currentToken;
        if (!token) {
            const { status } = await getNotifications().getPermissionsAsync();
            if (status !== 'granted') return;
            token = (await getNotifications().getExpoPushTokenAsync({ projectId })).data;
        }
        await deleteDoc(doc(db, 'users', userId, 'pushTokens', tokenDocId(token)));
        currentToken = null;
    } catch (e) {
        logger.warn('unregisterPushToken:', (e as { code?: string })?.code ?? String(e));
    }
}
