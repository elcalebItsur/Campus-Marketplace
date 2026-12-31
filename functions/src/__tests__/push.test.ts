import { buildPushMessages, chunk, isExpoPushToken, tokensToRemove } from '../push';

const notif = { userId: 'u1', type: 'message', title: 'Nuevo mensaje de Beto', body: '¿Sigue disponible?', relatedId: 'a_b' };

describe('push', () => {
    test('reconoce tokens de Expo', () => {
        expect(isExpoPushToken('ExponentPushToken[abc]')).toBe(true);
        expect(isExpoPushToken('ExpoPushToken[abc]')).toBe(true);
        expect(isExpoPushToken('abc')).toBe(false);
        expect(isExpoPushToken(undefined)).toBe(false);
    });

    test('un mensaje por token válido y sin repetir, con datos para abrir la pantalla', () => {
        const msgs = buildPushMessages('n1', notif, ['ExponentPushToken[a]', 'ExponentPushToken[a]', 'basura', null, 'ExpoPushToken[b]']);
        expect(msgs.map((m) => m.to)).toEqual(['ExponentPushToken[a]', 'ExpoPushToken[b]']);
        expect(msgs[0]).toMatchObject({
            title: 'Nuevo mensaje de Beto',
            body: '¿Sigue disponible?',
            sound: 'default',
            channelId: 'default',
            data: { notificationId: 'n1', type: 'message', relatedId: 'a_b' },
        });
    });

    test('sin relatedId no lo manda en data', () => {
        const [m] = buildPushMessages('n2', { ...notif, type: 'general', relatedId: undefined }, ['ExponentPushToken[a]']);
        expect(m.data).toEqual({ notificationId: 'n2', type: 'general' });
    });

    test('divide en lotes', () => {
        expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
        expect(chunk([], 100)).toEqual([]);
    });

    test('solo quita los dispositivos que ya no están registrados', () => {
        const msgs = buildPushMessages('n1', notif, ['ExponentPushToken[a]', 'ExponentPushToken[b]', 'ExponentPushToken[c]']);
        const tickets = [
            { status: 'ok' as const, id: '1' },
            { status: 'error' as const, details: { error: 'DeviceNotRegistered' } },
            { status: 'error' as const, details: { error: 'MessageRateExceeded' } },
        ];
        expect(tokensToRemove(msgs, tickets)).toEqual(['ExponentPushToken[b]']);
    });
});
