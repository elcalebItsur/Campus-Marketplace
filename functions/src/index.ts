/**
 * Cloud Functions de Campus Marketplace.
 *
 * sendPushOnNotification: cada vez que la app crea un documento en
 * /notifications (mensaje nuevo, venta, compra confirmada, cuenta aprobada…),
 * lo manda como notificación push a los dispositivos registrados de quien lo
 * recibe (users/{uid}/pushTokens), usando el servicio de push de Expo.
 *
 * Requiere el plan Blaze de Firebase. Despliegue: npm run deploy:functions
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import * as logger from 'firebase-functions/logger';
import {
    buildPushMessages,
    chunk,
    EXPO_BATCH_SIZE,
    ExpoPushMessage,
    ExpoPushTicket,
    NotificationDoc,
    tokensToRemove,
} from './push';

initializeApp();

// Debe coincidir con la ubicación de la base de Firestore:
// nam5 (multirregión de EE. UU.) o us-central1 -> 'us-central1'. Compruébala con
//   gcloud firestore databases describe --format="value(locationId)"
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });

// EXPO_PUSH_URL solo se cambia para probar con el emulador contra un servidor falso
const EXPO_PUSH_URL = process.env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push/send';

async function sendToExpo(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]> {
    const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(messages),
    });
    if (!res.ok) throw new Error(`Expo push respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const json = (await res.json()) as { data?: ExpoPushTicket[] };
    return json.data ?? [];
}

export const sendPushOnNotification = onDocumentCreated('notifications/{notificationId}', async (event) => {
    const n = event.data?.data() as NotificationDoc | undefined;
    if (!n?.userId) return;

    const db = getFirestore();
    const tokensRef = db.collection('users').doc(n.userId).collection('pushTokens');
    const tokenSnap = await tokensRef.get();
    if (tokenSnap.empty) return;

    const messages = buildPushMessages(event.params.notificationId, n, tokenSnap.docs.map((d) => d.get('token')));
    if (!messages.length) return;

    for (const batch of chunk(messages, EXPO_BATCH_SIZE)) {
        try {
            const tickets = await sendToExpo(batch);
            const stale = tokensToRemove(batch, tickets);
            const failed = tickets.filter((t) => t.status === 'error').length;
            if (failed) logger.warn('Push con errores', { notificationId: event.params.notificationId, failed, stale: stale.length });
            // Borra los dispositivos que ya no existen para no seguir intentando
            await Promise.all(
                tokenSnap.docs.filter((d) => stale.includes(d.get('token'))).map((d) => d.ref.delete()),
            );
        } catch (err) {
            logger.error('No se pudo enviar la push', { notificationId: event.params.notificationId, err: String(err) });
        }
    }
});
