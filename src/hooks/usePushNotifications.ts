import { useEffect, useRef } from 'react';
import { Href, usePathname, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { getNotifications, PUSH_SUPPORTED, registerPushToken } from '@/services/pushService';
import { markNotificationRead } from '@/services/notificationService';
import { notificationRoute } from '@/utils/notificationRoute';

type PushData = { notificationId?: string; type?: string; relatedId?: string };

/**
 * Conecta las notificaciones push con la app (va en el layout raíz):
 * - registra el token del dispositivo si la persona ya dio permiso;
 * - con la app abierta muestra el aviso, salvo si ya está en esa pantalla (p. ej. el mismo chat);
 * - al tocar una notificación abre su pantalla y la marca como leída.
 */
export function usePushNotifications() {
    const { user, access } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const pathRef = useRef(pathname);
    pathRef.current = pathname;
    const handledResponse = useRef<string | null>(null);
    const ready = Boolean(user) && access === 'active';

    // Mostrar avisos con la app abierta, excepto los de la pantalla actual
    useEffect(() => {
        if (!PUSH_SUPPORTED) return;
        getNotifications().setNotificationHandler({
            handleNotification: async (n) => {
                const data = (n.request.content.data ?? {}) as PushData;
                const here = notificationRoute(data.type, data.relatedId) === pathRef.current;
                return { shouldShowBanner: !here, shouldShowList: !here, shouldPlaySound: !here, shouldSetBadge: false };
            },
        });
    }, []);

    // Registrar el token (también avisa a una cuenta pendiente cuando la aprueben)
    useEffect(() => {
        if (PUSH_SUPPORTED && user?.id) registerPushToken(user.id);
    }, [user?.id]);

    // Abrir la pantalla de la notificación tocada, también si abrió la app desde cero
    useEffect(() => {
        if (!PUSH_SUPPORTED || !ready) return;
        const Notifications = getNotifications();
        const open = (response: import('expo-notifications').NotificationResponse) => {
            const id = response.notification.request.identifier;
            if (handledResponse.current === id) return;
            handledResponse.current = id;
            const data = (response.notification.request.content.data ?? {}) as PushData;
            if (data.notificationId) markNotificationRead(data.notificationId);
            const route = notificationRoute(data.type, data.relatedId) ?? '/notifications';
            router.push(route as Href);
        };
        Notifications.getLastNotificationResponseAsync().then((r) => {
            if (r) {
                open(r);
                Notifications.clearLastNotificationResponseAsync?.();
            }
        });
        const sub = Notifications.addNotificationResponseReceivedListener(open);
        return () => sub.remove();
    }, [ready]);
}
