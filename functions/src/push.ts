/**
 * Lógica pura de las notificaciones push (sin Firebase), para poder probarla.
 * Formato del servicio de push de Expo: https://docs.expo.dev/push-notifications/sending-notifications/
 */

/** Documento de /notifications, como lo escribe notificationService en la app */
export interface NotificationDoc {
    userId: string;
    type: string;
    title: string;
    body: string;
    relatedId?: string;
}

export interface ExpoPushMessage {
    to: string;
    title: string;
    body: string;
    sound: 'default';
    priority: 'high';
    channelId: string;
    /** La app usa type y relatedId para abrir la pantalla correcta al tocarla */
    data: { notificationId: string; type: string; relatedId?: string };
}

export interface ExpoPushTicket {
    status: 'ok' | 'error';
    id?: string;
    message?: string;
    details?: { error?: string };
}

/** Igual que el canal que crea la app en Android (src/services/pushService.ts) */
export const ANDROID_CHANNEL_ID = 'default';

/** El servicio de Expo acepta hasta 100 mensajes por solicitud */
export const EXPO_BATCH_SIZE = 100;

export function isExpoPushToken(token: unknown): token is string {
    return typeof token === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(token);
}

/** Un mensaje por dispositivo de la persona; ignora tokens repetidos o inválidos */
export function buildPushMessages(notificationId: string, n: NotificationDoc, tokens: unknown[]): ExpoPushMessage[] {
    const unique = [...new Set(tokens.filter(isExpoPushToken))];
    const data: ExpoPushMessage['data'] = { notificationId, type: n.type };
    if (n.relatedId) data.relatedId = n.relatedId;
    return unique.map((to) => ({
        to,
        title: n.title,
        body: n.body,
        sound: 'default',
        priority: 'high',
        channelId: ANDROID_CHANNEL_ID,
        data,
    }));
}

export function chunk<T>(items: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
    return out;
}

/**
 * Tokens que ya no sirven (la app se desinstaló o se revocó el permiso).
 * Los tickets vienen en el mismo orden que los mensajes enviados.
 */
export function tokensToRemove(messages: ExpoPushMessage[], tickets: ExpoPushTicket[]): string[] {
    return tickets.flatMap((t, i) =>
        t.status === 'error' && t.details?.error === 'DeviceNotRegistered' && messages[i] ? [messages[i].to] : [],
    );
}
