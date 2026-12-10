/**
 * Pruebas de firestore.rules contra el emulador de Firestore.
 * Ejecutar: npm run test:rules
 *
 * Cada caso refleja una operación real de src/services/* (debe permitirse)
 * o un abuso que las reglas deben bloquear.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
    addDoc,
    collection,
    doc,
    getCountFromServer,
    getDoc,
    getDocs,
    increment,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    deleteDoc,
    where,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const ALICE = 'alice'; // alumna
const BOB = 'bob'; // profesor
const ADMIN = 'admin1';
const MALLORY = 'mallory'; // cuenta de Auth con correo no institucional, sin perfil
const SUSPENDED = 'suspended1';

const EMAILS: Record<string, string> = {
    [ALICE]: 'alice@alumnos.itsur.edu.mx',
    [BOB]: 'bob@itsur.edu.mx',
    [ADMIN]: 'admin@gmail.com',
    [MALLORY]: 'mallory@gmail.com',
    [SUSPENDED]: 'sus@alumnos.itsur.edu.mx',
};

const CHAT_ID = [ALICE, BOB].sort().join('_');

function db(uid: string) {
    return env.authenticatedContext(uid, { email: EMAILS[uid] }).firestore();
}

function profile(id: string, role: string, extra: Record<string, unknown> = {}) {
    return {
        id,
        displayName: id,
        email: EMAILS[id],
        role,
        createdAt: new Date().toISOString(),
        ...extra,
    };
}

function productData(sellerId: string, extra: Record<string, unknown> = {}) {
    return {
        title: 'Libro de cálculo',
        description: 'Poco uso',
        price: 150,
        category: 'libros',
        condition: 'good',
        images: [],
        stock: 2,
        sellerId,
        sellerName: sellerId,
        sellerRating: 0,
        status: 'active',
        viewCount: 0,
        isFeatured: false,
        createdAt: serverTimestamp(),
        ...extra,
    };
}

beforeAll(async () => {
    env = await initializeTestEnvironment({
        projectId: 'demo-marketplace',
        firestore: { rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') },
    });
});

afterAll(async () => {
    await env.cleanup();
});

beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
        const fs = ctx.firestore();
        await setDoc(doc(fs, 'users', ALICE), profile(ALICE, 'STUDENT'));
        await setDoc(doc(fs, 'users', BOB), profile(BOB, 'TEACHER'));
        await setDoc(doc(fs, 'users', ADMIN), profile(ADMIN, 'ADMIN'));
        await setDoc(doc(fs, 'users', SUSPENDED), profile(SUSPENDED, 'STUDENT', { status: 'suspended' }));
        await setDoc(doc(fs, 'products', 'p1'), productData(BOB));
        await setDoc(doc(fs, 'chats', CHAT_ID), {
            participants: [ALICE, BOB],
            buyerId: ALICE,
            sellerId: BOB,
            participantsMap: { [ALICE]: 'alice', [BOB]: 'bob' },
            productId: 'p1',
            lastMessage: '',
            unreadCount: 0,
        });
        await setDoc(doc(fs, 'transactions', 't1'), {
            productId: 'p1',
            sellerId: BOB,
            buyerId: ALICE,
            price: 150,
            quantity: 1,
            status: 'pending',
        });
        await setDoc(doc(fs, 'notifications', 'n1'), {
            userId: ALICE,
            type: 'general',
            title: 'Hola',
            body: 'Prueba',
            isRead: false,
        });
        await setDoc(doc(fs, 'reports', 'r1'), {
            reporterId: ALICE,
            targetType: 'product',
            targetId: 'p1',
            reason: 'spam',
            status: 'pending',
        });
    });
});

// ─── users ────────────────────────────────────────────────────────────────────

describe('users', () => {
    test('registro con correo de alumno y rol STUDENT', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'users', ALICE)));
        await assertSucceeds(setDoc(doc(db(ALICE), 'users', ALICE), profile(ALICE, 'STUDENT')));
    });

    test('registro con correo de profesor y rol TEACHER', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'users', BOB)));
        await assertSucceeds(setDoc(doc(db(BOB), 'users', BOB), profile(BOB, 'TEACHER')));
    });

    test('no se puede auto-asignar ADMIN', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'users', ALICE)));
        await assertFails(setDoc(doc(db(ALICE), 'users', ALICE), profile(ALICE, 'ADMIN')));
    });

    test('alumno no puede registrarse como TEACHER', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'users', ALICE)));
        await assertFails(setDoc(doc(db(ALICE), 'users', ALICE), profile(ALICE, 'TEACHER')));
    });

    test('correo no institucional no puede crear perfil', async () => {
        await assertFails(setDoc(doc(db(MALLORY), 'users', MALLORY), profile(MALLORY, 'STUDENT')));
    });

    test('no se puede crear el perfil de otro usuario', async () => {
        await assertFails(setDoc(doc(db(ALICE), 'users', 'otro'), profile(ALICE, 'STUDENT', { id: 'otro' })));
    });

    test('editar perfil propio (bio, carrera, teléfono, foto)', async () => {
        await assertSucceeds(updateDoc(doc(db(ALICE), 'users', ALICE), { bio: 'Hola', major: 'ISC', phoneNumber: '4451234567' }));
        await assertSucceeds(setDoc(doc(db(ALICE), 'users', ALICE), { photoURL: 'https://x/y.png' }, { merge: true }));
    });

    test('no se puede cambiar el propio rol', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'users', ALICE), { role: 'ADMIN' }));
    });

    test('no se puede editar el perfil de otro', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'users', BOB), { bio: 'hackeado' }));
    });

    test('otro miembro solo puede actualizar sellerRating en rango', async () => {
        await assertSucceeds(updateDoc(doc(db(ALICE), 'users', BOB), { sellerRating: 4.5 }));
        await assertFails(updateDoc(doc(db(ALICE), 'users', BOB), { sellerRating: 99 }));
    });

    test('miembros leen perfiles; cuenta sin perfil no', async () => {
        await assertSucceeds(getDoc(doc(db(ALICE), 'users', BOB)));
        await assertFails(getDoc(doc(db(MALLORY), 'users', BOB)));
    });

    test('usuario sin perfil puede leer su propio doc (inexistente)', async () => {
        await assertSucceeds(getDoc(doc(db(MALLORY), 'users', MALLORY)));
    });

    test('usuario suspendido pierde acceso', async () => {
        await assertFails(getDoc(doc(db(SUSPENDED), 'products', 'p1')));
    });

    test('admin puede suspender usuarios', async () => {
        await assertSucceeds(updateDoc(doc(db(ADMIN), 'users', ALICE), { status: 'suspended' }));
        await assertFails(updateDoc(doc(db(BOB), 'users', ALICE), { status: 'suspended' }));
    });
});

// ─── products ─────────────────────────────────────────────────────────────────

describe('products', () => {
    test('miembro lista productos activos', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'products'), where('status', '==', 'active'))));
    });

    test('cuenta sin perfil no ve productos', async () => {
        await assertFails(getDocs(query(collection(db(MALLORY), 'products'), where('status', '==', 'active'))));
    });

    test('publicar producto propio', async () => {
        await assertSucceeds(addDoc(collection(db(ALICE), 'products'), productData(ALICE)));
    });

    test('no se puede publicar a nombre de otro', async () => {
        await assertFails(addDoc(collection(db(ALICE), 'products'), productData(BOB)));
    });

    test('no se puede publicar como destacado', async () => {
        await assertFails(addDoc(collection(db(ALICE), 'products'), productData(ALICE, { isFeatured: true })));
    });

    test('dueño edita y reduce stock', async () => {
        await assertSucceeds(updateDoc(doc(db(BOB), 'products', 'p1'), { title: 'Nuevo título', price: 120 }));
        await assertSucceeds(updateDoc(doc(db(BOB), 'products', 'p1'), { stock: 0, status: 'sold' }));
    });

    test('otro usuario no puede editar ni borrar', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'products', 'p1'), { price: 1 }));
        await assertFails(deleteDoc(doc(db(ALICE), 'products', 'p1')));
    });

    test('cualquier miembro suma una vista, pero no más', async () => {
        await assertSucceeds(updateDoc(doc(db(ALICE), 'products', 'p1'), { viewCount: increment(1) }));
        await assertFails(updateDoc(doc(db(ALICE), 'products', 'p1'), { viewCount: increment(100) }));
    });

    test('admin oculta un producto reportado', async () => {
        await assertSucceeds(updateDoc(doc(db(ADMIN), 'products', 'p1'), { status: 'deleted' }));
    });

    test('dueño borra su producto', async () => {
        await assertSucceeds(deleteDoc(doc(db(BOB), 'products', 'p1')));
    });
});

// ─── chats ────────────────────────────────────────────────────────────────────

describe('chats', () => {
    test('participante lee chat existente; tercero no', async () => {
        await assertSucceeds(getDoc(doc(db(ALICE), 'chats', CHAT_ID)));
        await assertFails(getDoc(doc(db(ADMIN), 'chats', CHAT_ID)));
    });

    test('leer un chat que aún no existe (getOrCreateChat)', async () => {
        const id = [ALICE, ADMIN].sort().join('_');
        await assertSucceeds(getDoc(doc(db(ALICE), 'chats', id)));
    });

    test('lista de chats propios', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'chats'), where('participants', 'array-contains', ALICE))));
        await assertFails(getDocs(query(collection(db(ADMIN), 'chats'), where('participants', 'array-contains', ALICE))));
    });

    test('crear chat nuevo con id determinista', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'chats', CHAT_ID)));
        await assertSucceeds(setDoc(doc(db(ALICE), 'chats', CHAT_ID), {
            participants: [ALICE, BOB],
            buyerId: ALICE,
            sellerId: BOB,
            productId: 'p1',
            lastMessage: '',
            unreadCount: 0,
        }));
    });

    test('no se puede crear chat ajeno', async () => {
        const id = [BOB, ADMIN].sort().join('_');
        await assertFails(setDoc(doc(db(ALICE), 'chats', id), {
            participants: [BOB, ADMIN],
            buyerId: BOB,
            sellerId: ADMIN,
        }));
    });

    test('participante actualiza resumen y fotos', async () => {
        await assertSucceeds(updateDoc(doc(db(ALICE), 'chats', CHAT_ID), {
            lastMessage: 'hola',
            lastSenderId: ALICE,
            unreadCount: increment(1),
            [`participantsPhotosMap.${ALICE}`]: null,
        }));
    });

    test('no se pueden cambiar los participantes', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'chats', CHAT_ID), { participants: [ALICE, ADMIN] }));
    });

    test('enviar y leer mensajes', async () => {
        const msgs = collection(db(ALICE), 'chats', CHAT_ID, 'messages');
        await assertSucceeds(addDoc(msgs, { chatId: CHAT_ID, senderId: ALICE, senderName: 'alice', text: 'hola', isRead: false, createdAt: serverTimestamp() }));
        await assertSucceeds(getDocs(collection(db(BOB), 'chats', CHAT_ID, 'messages')));
    });

    test('no se puede enviar mensaje suplantando al remitente', async () => {
        const msgs = collection(db(ALICE), 'chats', CHAT_ID, 'messages');
        await assertFails(addDoc(msgs, { chatId: CHAT_ID, senderId: BOB, senderName: 'bob', text: 'hola', isRead: false }));
    });

    test('tercero no lee ni escribe mensajes', async () => {
        await assertFails(getDocs(collection(db(ADMIN), 'chats', CHAT_ID, 'messages')));
        await assertFails(addDoc(collection(db(ADMIN), 'chats', CHAT_ID, 'messages'), { chatId: CHAT_ID, senderId: ADMIN, text: 'x' }));
    });
});

// ─── transactions ─────────────────────────────────────────────────────────────

describe('transactions', () => {
    test('vendedor registra venta (comprador identificado o anónimo)', async () => {
        const base = { productId: 'p1', productTitle: 'Libro', price: 150, sellerId: BOB, sellerName: 'bob', quantity: 1, status: 'pending', createdAt: serverTimestamp() };
        await assertSucceeds(addDoc(collection(db(BOB), 'transactions'), { ...base, buyerId: ALICE, buyerName: 'alice' }));
        await assertSucceeds(addDoc(collection(db(BOB), 'transactions'), { ...base, buyerId: 'anonymous', buyerName: 'Comprador externo' }));
    });

    test('no se puede registrar venta a nombre de otro vendedor', async () => {
        await assertFails(addDoc(collection(db(ALICE), 'transactions'), { productId: 'p1', price: 1, sellerId: BOB, buyerId: ALICE, quantity: 1, status: 'pending' }));
    });

    test('vendedor y comprador consultan sus transacciones', async () => {
        await assertSucceeds(getDocs(query(collection(db(BOB), 'transactions'), where('sellerId', '==', BOB))));
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'transactions'), where('buyerId', '==', ALICE))));
        await assertSucceeds(getDocs(query(
            collection(db(ALICE), 'transactions'),
            where('productId', '==', 'p1'),
            where('buyerId', '==', ALICE),
            where('status', '==', 'pending'),
        )));
    });

    test('nadie más ve transacciones ajenas', async () => {
        await assertFails(getDocs(query(collection(db(ALICE), 'transactions'), where('sellerId', '==', BOB))));
    });

    test('comprador confirma recepción', async () => {
        await assertSucceeds(updateDoc(doc(db(ALICE), 'transactions', 't1'), { status: 'completed', completedAt: serverTimestamp() }));
    });

    test('vendedor no puede marcarla como completada por el comprador', async () => {
        await assertFails(updateDoc(doc(db(BOB), 'transactions', 't1'), { status: 'completed' }));
    });
});

// ─── reviews ──────────────────────────────────────────────────────────────────

describe('reviews', () => {
    const review = { sellerId: BOB, reviewerId: ALICE, reviewerName: 'alice', rating: 5, comment: 'Excelente', productId: 'p1', productTitle: 'Libro' };

    test('comprador deja reseña', async () => {
        await assertSucceeds(addDoc(collection(db(ALICE), 'reviews'), review));
    });

    test('no se puede reseñar a uno mismo ni con rating inválido', async () => {
        await assertFails(addDoc(collection(db(BOB), 'reviews'), { ...review, reviewerId: BOB }));
        await assertFails(addDoc(collection(db(ALICE), 'reviews'), { ...review, rating: 10 }));
    });

    test('consultar reseñas de un vendedor', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'reviews'), where('sellerId', '==', BOB))));
    });
});

// ─── reports ──────────────────────────────────────────────────────────────────

describe('reports', () => {
    test('miembro crea un reporte', async () => {
        await assertSucceeds(addDoc(collection(db(ALICE), 'reports'), {
            reporterId: ALICE, reporterName: 'alice', targetType: 'product', targetId: 'p1',
            targetTitle: 'Libro', reason: 'spam', status: 'pending', createdAt: serverTimestamp(),
        }));
    });

    test('solo admin lee y resuelve reportes', async () => {
        await assertFails(getDocs(collection(db(ALICE), 'reports')));
        await assertSucceeds(getDocs(query(collection(db(ADMIN), 'reports'), where('status', '==', 'pending'))));
        await assertSucceeds(updateDoc(doc(db(ADMIN), 'reports', 'r1'), { status: 'reviewed', reviewedAt: serverTimestamp() }));
    });

    test('admin obtiene estadísticas del dashboard', async () => {
        const fs = db(ADMIN);
        await assertSucceeds(getCountFromServer(collection(fs, 'users')));
        await assertSucceeds(getCountFromServer(collection(fs, 'transactions')));
        await assertSucceeds(getCountFromServer(query(collection(fs, 'reports'), where('status', '==', 'pending'))));
    });
});

// ─── notifications ────────────────────────────────────────────────────────────

describe('notifications', () => {
    test('crear notificación para otro usuario', async () => {
        await assertSucceeds(addDoc(collection(db(BOB), 'notifications'), {
            userId: ALICE, type: 'message', title: 'Nuevo mensaje de bob', body: 'hola', isRead: false, relatedId: CHAT_ID, createdAt: serverTimestamp(),
        }));
    });

    test('solo el destinatario las lee y marca como leídas', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'notifications'), where('userId', '==', ALICE))));
        await assertFails(getDocs(query(collection(db(BOB), 'notifications'), where('userId', '==', ALICE))));
        await assertSucceeds(updateDoc(doc(db(ALICE), 'notifications', 'n1'), { isRead: true }));
        await assertFails(updateDoc(doc(db(BOB), 'notifications', 'n1'), { isRead: true }));
    });
});

// ─── colecciones no declaradas ────────────────────────────────────────────────

test('colecciones desconocidas están cerradas', async () => {
    await assertFails(setDoc(doc(db(ADMIN), 'otra', 'x'), { a: 1 }));
});
