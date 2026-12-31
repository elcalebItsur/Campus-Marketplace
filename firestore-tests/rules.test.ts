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
    limit,
    orderBy,
    increment,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    deleteDoc,
    where,
    writeBatch,
    Timestamp,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const ITSUR = 'itsur';
const OTRA = 'otra'; // segunda escuela, para probar el aislamiento

const ALICE = 'alice'; // alumna ITSUR
const BOB = 'bob'; // profesor ITSUR
const ADMIN = 'admin1'; // súper admin de la plataforma
const SCHOOL_ADMIN = 'sadmin'; // admin de ITSUR
const OTHER_ADMIN = 'oadmin'; // admin de OTRA
const CARLOS = 'carlos'; // alumno de OTRA
const MALLORY = 'mallory'; // cuenta de Auth con correo no institucional, sin perfil
const EVA = 'eva'; // externa que se registra con invitación
const EXT_OK = 'extok'; // externo aprobado y vigente
const EXT_OLD = 'extold'; // externo vencido
const EXT_REP = 'extrep'; // externo con 3 reportes
const SUSPENDED = 'suspended1';

const EMAILS: Record<string, string> = {
    [ALICE]: 'alice@alumnos.itsur.edu.mx',
    [BOB]: 'bob@itsur.edu.mx',
    [ADMIN]: 'admin@gmail.com',
    [SCHOOL_ADMIN]: 'sadmin@gmail.com',
    [OTHER_ADMIN]: 'oadmin@gmail.com',
    [CARLOS]: 'carlos@alumnos.otra.edu.mx',
    [MALLORY]: 'mallory@gmail.com',
    [SUSPENDED]: 'sus@alumnos.itsur.edu.mx',
    [EVA]: 'eva@gmail.com',
    [EXT_OK]: 'extok@gmail.com',
    [EXT_OLD]: 'extold@gmail.com',
    [EXT_REP]: 'extrep@gmail.com',
};

const DAY = 86_400_000;
const inDays = (d: number) => Timestamp.fromMillis(Date.now() + d * DAY);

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
        schoolId: ITSUR,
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
        schoolId: ITSUR,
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
        await setDoc(doc(fs, 'schools', ITSUR), { name: 'ITSUR', shortName: 'ITSUR', active: true });
        await setDoc(doc(fs, 'schools', OTRA), { name: 'Otra', shortName: 'OTRA', active: true });
        await setDoc(doc(fs, 'schoolDomains', 'alumnos.itsur.edu.mx'), { schoolId: ITSUR, role: 'STUDENT' });
        await setDoc(doc(fs, 'schoolDomains', 'itsur.edu.mx'), { schoolId: ITSUR, role: 'TEACHER' });
        await setDoc(doc(fs, 'schoolDomains', 'alumnos.otra.edu.mx'), { schoolId: OTRA, role: 'STUDENT' });
        await setDoc(doc(fs, 'users', ALICE), profile(ALICE, 'STUDENT'));
        await setDoc(doc(fs, 'users', SCHOOL_ADMIN), profile(SCHOOL_ADMIN, 'SCHOOL_ADMIN'));
        await setDoc(doc(fs, 'users', OTHER_ADMIN), profile(OTHER_ADMIN, 'SCHOOL_ADMIN', { schoolId: OTRA }));
        await setDoc(doc(fs, 'users', CARLOS), profile(CARLOS, 'STUDENT', { schoolId: OTRA }));
        await setDoc(doc(fs, 'products', 'pOtra'), productData(CARLOS, { schoolId: OTRA }));
        const ext = (extra: Record<string, unknown>) => profile('x', 'EXTERNAL', { status: 'active', invitedBy: ALICE, ...extra });
        await setDoc(doc(fs, 'users', EXT_OK), { ...ext({ expiresAt: inDays(30) }), id: EXT_OK, email: EMAILS[EXT_OK] });
        await setDoc(doc(fs, 'users', EXT_OLD), { ...ext({ expiresAt: inDays(-1) }), id: EXT_OLD, email: EMAILS[EXT_OLD] });
        await setDoc(doc(fs, 'users', EXT_REP), { ...ext({ expiresAt: inDays(30), reportCount: 3 }), id: EXT_REP, email: EMAILS[EXT_REP] });
        await setDoc(doc(fs, 'invitations', 'ABCDEFGHJK'), {
            code: 'ABCDEFGHJK', schoolId: ITSUR, invitedBy: ALICE, invitedByName: 'alice', usedBy: null, expiresAt: inDays(5),
        });
        await setDoc(doc(fs, 'invitations', 'VENCIDA234'), {
            code: 'VENCIDA234', schoolId: ITSUR, invitedBy: ALICE, invitedByName: 'alice', usedBy: null, expiresAt: inDays(-1),
        });
        await setDoc(doc(fs, 'users', BOB), profile(BOB, 'TEACHER'));
        await setDoc(doc(fs, 'users', ADMIN), profile(ADMIN, 'ADMIN'));
        await setDoc(doc(fs, 'users', SUSPENDED), profile(SUSPENDED, 'STUDENT', { status: 'suspended' }));
        await setDoc(doc(fs, 'products', 'p1'), productData(BOB));
        await setDoc(doc(fs, 'chats', CHAT_ID), {
            participants: [ALICE, BOB],
            buyerId: ALICE,
            sellerId: BOB,
            schoolId: ITSUR,
            participantsMap: { [ALICE]: 'alice', [BOB]: 'bob' },
            productId: 'p1',
            lastMessage: '',
            unreadCount: 0,
        });
        await setDoc(doc(fs, 'transactions', 't1'), {
            productId: 'p1',
            sellerId: BOB,
            buyerId: ALICE,
            schoolId: ITSUR,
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
            schoolId: ITSUR,
            targetType: 'product',
            targetId: 'p1',
            reason: 'spam',
            status: 'pending',
        });
        await setDoc(doc(fs, 'reports', 'rOtra'), {
            reporterId: CARLOS,
            schoolId: OTRA,
            targetType: 'product',
            targetId: 'pOtra',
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

    test('registro en otra escuela según su dominio', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'users', CARLOS)));
        await assertSucceeds(setDoc(doc(db(CARLOS), 'users', CARLOS), profile(CARLOS, 'STUDENT', { schoolId: OTRA })));
    });

    test('no se puede registrar en una escuela distinta a la de su dominio', async () => {
        await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'users', CARLOS)));
        await assertFails(setDoc(doc(db(CARLOS), 'users', CARLOS), profile(CARLOS, 'STUDENT')));
    });

    test('no se puede cambiar de escuela', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'users', ALICE), { schoolId: OTRA }));
    });

    test('dominios: se leen por id pero no se listan ni escriben', async () => {
        const anon = env.unauthenticatedContext().firestore();
        await assertSucceeds(getDoc(doc(anon, 'schoolDomains', 'alumnos.itsur.edu.mx')));
        await assertFails(getDocs(collection(anon, 'schoolDomains')));
        await assertFails(setDoc(doc(db(ALICE), 'schoolDomains', 'gmail.com'), { schoolId: ITSUR, role: 'TEACHER' }));
        await assertFails(setDoc(doc(db(ADMIN), 'schools', 'nueva'), { name: 'x' }));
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
        await assertSucceeds(updateDoc(doc(db(SCHOOL_ADMIN), 'users', ALICE), { status: 'active' }));
        await assertFails(updateDoc(doc(db(OTHER_ADMIN), 'users', ALICE), { status: 'suspended' }));
        await assertFails(updateDoc(doc(db(BOB), 'users', ALICE), { status: 'suspended' }));
    });
});

// ─── products ─────────────────────────────────────────────────────────────────

describe('products', () => {
    test('miembro lista productos activos', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'products'), where('schoolId', '==', ITSUR), where('status', '==', 'active'))));
        await assertSucceeds(getDocs(query(collection(db(BOB), 'products'), where('schoolId', '==', ITSUR), where('sellerId', '==', BOB))));
    });

    test('miembro pagina el catálogo por fecha (consulta del inicio)', async () => {
        const page = (uid: string, school: string) => query(
            collection(db(uid), 'products'),
            where('schoolId', '==', school), where('status', '==', 'active'),
            orderBy('createdAt', 'desc'), limit(40),
        );
        await assertSucceeds(getDocs(page(ALICE, ITSUR)));
        await assertFails(getDocs(page(ALICE, OTRA)));
    });

    test('cuenta sin perfil no ve productos', async () => {
        await assertFails(getDocs(query(collection(db(MALLORY), 'products'), where('schoolId', '==', ITSUR), where('status', '==', 'active'))));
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
            schoolId: ITSUR,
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
        const base = { productId: 'p1', productTitle: 'Libro', price: 150, sellerId: BOB, sellerName: 'bob', schoolId: ITSUR, quantity: 1, status: 'pending', createdAt: serverTimestamp() };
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
    const review = { sellerId: BOB, schoolId: ITSUR, reviewerId: ALICE, reviewerName: 'alice', rating: 5, comment: 'Excelente', productId: 'p1', productTitle: 'Libro' };

    test('comprador deja reseña', async () => {
        await assertSucceeds(addDoc(collection(db(ALICE), 'reviews'), review));
    });

    test('no se puede reseñar a uno mismo ni con rating inválido', async () => {
        await assertFails(addDoc(collection(db(BOB), 'reviews'), { ...review, reviewerId: BOB }));
        await assertFails(addDoc(collection(db(ALICE), 'reviews'), { ...review, rating: 10 }));
    });

    test('consultar reseñas de un vendedor', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'reviews'), where('schoolId', '==', ITSUR), where('sellerId', '==', BOB))));
    });
});

// ─── reports ──────────────────────────────────────────────────────────────────

describe('reports', () => {
    test('miembro crea un reporte', async () => {
        await assertSucceeds(addDoc(collection(db(ALICE), 'reports'), {
            reporterId: ALICE, reporterName: 'alice', schoolId: ITSUR, targetType: 'product', targetId: 'p1',
            targetTitle: 'Libro', reason: 'spam', status: 'pending', createdAt: serverTimestamp(),
        }));
    });

    test('solo admin lee y resuelve reportes', async () => {
        await assertFails(getDocs(collection(db(ALICE), 'reports')));
        await assertSucceeds(getDocs(query(collection(db(ADMIN), 'reports'), where('schoolId', '==', ITSUR), where('status', '==', 'pending'))));
        await assertSucceeds(updateDoc(doc(db(ADMIN), 'reports', 'r1'), { status: 'reviewed', reviewedAt: serverTimestamp() }));
    });

    test('admin obtiene estadísticas del dashboard', async () => {
        for (const adminId of [ADMIN, SCHOOL_ADMIN]) {
            const fs = db(adminId);
            const bySchool = where('schoolId', '==', ITSUR);
            await assertSucceeds(getCountFromServer(query(collection(fs, 'users'), bySchool)));
            await assertSucceeds(getCountFromServer(query(collection(fs, 'products'), bySchool, where('status', '==', 'active'))));
            await assertSucceeds(getCountFromServer(query(collection(fs, 'transactions'), bySchool)));
            await assertSucceeds(getCountFromServer(query(collection(fs, 'reports'), bySchool, where('status', '==', 'pending'))));
        }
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

// ─── aislamiento entre escuelas ───────────────────────────────────────────────

describe('escuelas separadas', () => {
    test('no se ven productos de otra escuela', async () => {
        await assertFails(getDoc(doc(db(ALICE), 'products', 'pOtra')));
        await assertFails(getDocs(query(collection(db(ALICE), 'products'), where('schoolId', '==', OTRA), where('status', '==', 'active'))));
        await assertSucceeds(getDoc(doc(db(CARLOS), 'products', 'pOtra')));
    });

    test('una consulta sin filtrar por escuela se rechaza', async () => {
        await assertFails(getDocs(query(collection(db(ALICE), 'products'), where('status', '==', 'active'))));
    });

    test('no se ven perfiles de otra escuela', async () => {
        await assertFails(getDoc(doc(db(ALICE), 'users', CARLOS)));
    });

    test('no se publica en otra escuela', async () => {
        await assertFails(addDoc(collection(db(ALICE), 'products'), productData(ALICE, { schoolId: OTRA })));
    });

    test('no se abre chat con alguien de otra escuela', async () => {
        const id = [ALICE, CARLOS].sort().join('_');
        await assertFails(setDoc(doc(db(ALICE), 'chats', id), {
            participants: [ALICE, CARLOS], buyerId: ALICE, sellerId: CARLOS, schoolId: ITSUR,
        }));
    });

    test('no se registra venta ni reseña ni notificación hacia otra escuela', async () => {
        await assertFails(addDoc(collection(db(BOB), 'transactions'), {
            productId: 'p1', price: 1, sellerId: BOB, schoolId: ITSUR, buyerId: CARLOS, quantity: 1, status: 'pending',
        }));
        await assertFails(addDoc(collection(db(ALICE), 'reviews'), {
            sellerId: CARLOS, schoolId: ITSUR, reviewerId: ALICE, rating: 1, comment: 'x', productId: 'pOtra',
        }));
        await assertFails(addDoc(collection(db(ALICE), 'notifications'), {
            userId: CARLOS, type: 'general', title: 'spam', body: 'spam', isRead: false,
        }));
    });

    test('admin de escuela solo modera su escuela', async () => {
        await assertSucceeds(getDocs(query(collection(db(SCHOOL_ADMIN), 'reports'), where('schoolId', '==', ITSUR))));
        await assertFails(getDocs(query(collection(db(SCHOOL_ADMIN), 'reports'), where('schoolId', '==', OTRA))));
        await assertSucceeds(updateDoc(doc(db(SCHOOL_ADMIN), 'products', 'p1'), { status: 'deleted' }));
        await assertFails(updateDoc(doc(db(SCHOOL_ADMIN), 'products', 'pOtra'), { status: 'deleted' }));
        await assertFails(updateDoc(doc(db(OTHER_ADMIN), 'reports', 'r1'), { status: 'dismissed' }));
    });

    test('súper admin modera cualquier escuela', async () => {
        await assertSucceeds(getDocs(query(collection(db(ADMIN), 'reports'), where('schoolId', '==', OTRA))));
        await assertSucceeds(updateDoc(doc(db(ADMIN), 'products', 'pOtra'), { status: 'deleted' }));
    });
});

// ─── personas externas ────────────────────────────────────────────────────────

function externalSignupBatch(code: string, extra: Record<string, unknown> = {}) {
    const fs = db(EVA);
    const batch = writeBatch(fs);
    batch.set(doc(fs, 'users', EVA), {
        id: EVA, displayName: 'Eva', email: EMAILS[EVA], phoneNumber: '4451234567',
        role: 'EXTERNAL', status: 'pending', schoolId: ITSUR, invitedBy: ALICE, invitedByName: 'alice',
        invitationCode: code, createdAt: new Date().toISOString(), ...extra,
    });
    batch.update(doc(fs, 'invitations', code), { usedBy: EVA, usedByName: 'Eva', usedAt: serverTimestamp() });
    batch.set(doc(fs, 'verifications', EVA), { userId: EVA, schoolId: ITSUR, idImage: 'data:image/jpeg;base64,AAAA', submittedAt: 'x' });
    return batch;
}

describe('invitaciones', () => {
    const inv = (extra: Record<string, unknown> = {}) => ({
        code: 'NUEVACODE2', schoolId: ITSUR, invitedBy: ALICE, invitedByName: 'alice', usedBy: null, expiresAt: inDays(6), ...extra,
    });

    test('un miembro crea una invitación de su escuela', async () => {
        await assertSucceeds(setDoc(doc(db(ALICE), 'invitations', 'NUEVACODE2'), inv()));
    });

    test('no se crea con más de 7 días, para otra escuela o a nombre de otro', async () => {
        await assertFails(setDoc(doc(db(ALICE), 'invitations', 'NUEVACODE2'), inv({ expiresAt: inDays(30) })));
        await assertFails(setDoc(doc(db(ALICE), 'invitations', 'NUEVACODE2'), inv({ schoolId: OTRA })));
        await assertFails(setDoc(doc(db(ALICE), 'invitations', 'NUEVACODE2'), inv({ invitedBy: BOB })));
    });

    test('un externo no puede invitar', async () => {
        await assertFails(setDoc(doc(db(EXT_OK), 'invitations', 'NUEVACODE2'), inv({ invitedBy: EXT_OK })));
    });

    test('quien invita lista y cancela las suyas; otros no', async () => {
        await assertSucceeds(getDocs(query(collection(db(ALICE), 'invitations'), where('invitedBy', '==', ALICE))));
        await assertFails(getDocs(query(collection(db(BOB), 'invitations'), where('invitedBy', '==', ALICE))));
        await assertFails(deleteDoc(doc(db(BOB), 'invitations', 'ABCDEFGHJK')));
        await assertSucceeds(deleteDoc(doc(db(ALICE), 'invitations', 'ABCDEFGHJK')));
    });
});

describe('registro de externos', () => {
    test('registro con invitación válida queda pendiente', async () => {
        await assertSucceeds(externalSignupBatch('ABCDEFGHJK').commit());
        await assertSucceeds(getDoc(doc(db(EVA), 'users', EVA)));
        await assertSucceeds(getDoc(doc(db(EVA), 'verifications', EVA)));
    });

    test('pendiente no puede usar el marketplace', async () => {
        await externalSignupBatch('ABCDEFGHJK').commit();
        await assertFails(getDoc(doc(db(EVA), 'products', 'p1')));
    });

    test('no se registra con invitación vencida o ya usada', async () => {
        await assertFails(externalSignupBatch('VENCIDA234').commit());
        await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'invitations', 'ABCDEFGHJK'), { usedBy: 'otro' }));
        await assertFails(externalSignupBatch('ABCDEFGHJK').commit());
    });

    test('no se puede auto-aprobar ni elegir otra escuela', async () => {
        await assertFails(externalSignupBatch('ABCDEFGHJK', { status: 'active' }).commit());
        await assertFails(externalSignupBatch('ABCDEFGHJK', { expiresAt: inDays(365) }).commit());
        await assertFails(externalSignupBatch('ABCDEFGHJK', { schoolId: OTRA }).commit());
    });

    test('sin identificación no hay registro', async () => {
        const fs = db(EVA);
        const batch = writeBatch(fs);
        batch.set(doc(fs, 'users', EVA), {
            id: EVA, displayName: 'Eva', email: EMAILS[EVA], phoneNumber: '1', role: 'EXTERNAL', status: 'pending',
            schoolId: ITSUR, invitedBy: ALICE, invitationCode: 'ABCDEFGHJK',
        });
        batch.update(doc(fs, 'invitations', 'ABCDEFGHJK'), { usedBy: EVA });
        await assertFails(batch.commit());
    });

    test('otros miembros no ven la identificación; el admin de la escuela sí', async () => {
        await externalSignupBatch('ABCDEFGHJK').commit();
        await assertFails(getDoc(doc(db(BOB), 'verifications', EVA)));
        await assertFails(getDoc(doc(db(OTHER_ADMIN), 'verifications', EVA)));
        await assertSucceeds(getDoc(doc(db(SCHOOL_ADMIN), 'verifications', EVA)));
    });
});

describe('moderación de externos', () => {
    beforeEach(async () => {
        await externalSignupBatch('ABCDEFGHJK').commit();
    });

    test('admin aprueba con vigencia y borra la identificación', async () => {
        const fs = db(SCHOOL_ADMIN);
        const batch = writeBatch(fs);
        batch.update(doc(fs, 'users', EVA), { status: 'active', expiresAt: inDays(180), approvedBy: SCHOOL_ADMIN, approvedAt: serverTimestamp() });
        batch.delete(doc(fs, 'verifications', EVA));
        await assertSucceeds(batch.commit());
        await assertSucceeds(getDoc(doc(db(EVA), 'products', 'p1')));
    });

    test('admin lista las solicitudes pendientes de su escuela', async () => {
        await assertSucceeds(getDocs(query(
            collection(db(SCHOOL_ADMIN), 'users'),
            where('schoolId', '==', ITSUR), where('role', '==', 'EXTERNAL'),
        )));
    });

    test('vigencia máxima de un año; admin de otra escuela no aprueba', async () => {
        await assertFails(updateDoc(doc(db(SCHOOL_ADMIN), 'users', EVA), { status: 'active', expiresAt: inDays(800) }));
        await assertFails(updateDoc(doc(db(OTHER_ADMIN), 'users', EVA), { status: 'active', expiresAt: inDays(30) }));
        await assertFails(updateDoc(doc(db(BOB), 'users', EVA), { status: 'active', expiresAt: inDays(30) }));
    });

    test('admin rechaza', async () => {
        await assertSucceeds(updateDoc(doc(db(SCHOOL_ADMIN), 'users', EVA), { status: 'rejected' }));
    });

    test('admin no puede dar vigencia a un miembro normal', async () => {
        await assertFails(updateDoc(doc(db(SCHOOL_ADMIN), 'users', ALICE), { expiresAt: inDays(30) }));
    });
});

describe('vigencia y reportes de externos', () => {
    test('externo vigente usa el marketplace; vencido o reportado no', async () => {
        await assertSucceeds(getDoc(doc(db(EXT_OK), 'products', 'p1')));
        await assertFails(getDoc(doc(db(EXT_OLD), 'products', 'p1')));
        await assertFails(getDoc(doc(db(EXT_REP), 'products', 'p1')));
    });

    test('el externo no puede alargar su vigencia ni borrar sus reportes', async () => {
        await assertFails(updateDoc(doc(db(EXT_OK), 'users', EXT_OK), { expiresAt: inDays(999) }));
        await assertFails(updateDoc(doc(db(EXT_OK), 'users', EXT_OK), { reportCount: 0 }));
    });

    test('admin renueva a un vencido y restablece reportes', async () => {
        await assertSucceeds(updateDoc(doc(db(SCHOOL_ADMIN), 'users', EXT_OLD), { status: 'active', expiresAt: inDays(90) }));
        await assertSucceeds(updateDoc(doc(db(SCHOOL_ADMIN), 'users', EXT_REP), { reportCount: 0 }));
        await assertSucceeds(getDoc(doc(db(EXT_OLD), 'products', 'p1')));
        await assertSucceeds(getDoc(doc(db(EXT_REP), 'products', 'p1')));
    });

    function reportBatch(reporter: string, target: string) {
        const fs = db(reporter);
        const batch = writeBatch(fs);
        batch.set(doc(collection(fs, 'reports')), {
            reporterId: reporter, schoolId: ITSUR, targetType: 'product', targetId: 'p1', targetUserId: target,
            reason: 'fraud', status: 'pending',
        });
        batch.set(doc(fs, 'users', target, 'reportMarkers', reporter), { reporterId: reporter });
        batch.update(doc(fs, 'users', target), { reportCount: increment(1) });
        return batch;
    }

    test('cada persona suma un reporte una sola vez', async () => {
        await assertSucceeds(reportBatch(ALICE, EXT_OK).commit());
        await assertFails(reportBatch(ALICE, EXT_OK).commit());
        await assertSucceeds(reportBatch(BOB, EXT_OK).commit());
    });

    test('no se suman reportes sin la marca ni de más de uno', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'users', EXT_OK), { reportCount: increment(1) }));
        const fs = db(ALICE);
        const batch = writeBatch(fs);
        batch.set(doc(fs, 'users', EXT_OK, 'reportMarkers', ALICE), { reporterId: ALICE });
        batch.update(doc(fs, 'users', EXT_OK), { reportCount: increment(5) });
        await assertFails(batch.commit());
    });

    test('al tercer reporte el externo queda bloqueado', async () => {
        await reportBatch(ALICE, EXT_OK).commit();
        await reportBatch(BOB, EXT_OK).commit();
        await assertSucceeds(getDoc(doc(db(EXT_OK), 'products', 'p1')));
        await reportBatch(SCHOOL_ADMIN, EXT_OK).commit();
        await assertFails(getDoc(doc(db(EXT_OK), 'products', 'p1')));
    });
});

describe('tokens de notificaciones push', () => {
    const TOKEN = 'ExponentPushToken[abc123]';
    const tokenDoc = (uid: string, owner: string) => doc(db(uid), 'users', owner, 'pushTokens', 'dev1');
    const data = (extra: Record<string, unknown> = {}) => ({ token: TOKEN, platform: 'android', updatedAt: serverTimestamp(), ...extra });

    test('cada quien registra, lee y borra sus propios tokens', async () => {
        await assertSucceeds(setDoc(tokenDoc(ALICE, ALICE), data()));
        await assertSucceeds(getDoc(tokenDoc(ALICE, ALICE)));
        await assertSucceeds(setDoc(tokenDoc(ALICE, ALICE), data({ platform: 'ios' })));
        await assertSucceeds(deleteDoc(tokenDoc(ALICE, ALICE)));
    });

    test('una cuenta suspendida o pendiente puede registrar su token', async () => {
        await assertSucceeds(setDoc(tokenDoc(SUSPENDED, SUSPENDED), data()));
    });

    test('nadie más lee ni escribe los tokens de otra persona', async () => {
        await assertSucceeds(setDoc(tokenDoc(ALICE, ALICE), data()));
        await assertFails(getDoc(tokenDoc(BOB, ALICE)));
        await assertFails(setDoc(tokenDoc(BOB, ALICE), data()));
        await assertFails(deleteDoc(tokenDoc(BOB, ALICE)));
    });

    test('solo acepta tokens de Expo con los campos esperados', async () => {
        await assertFails(setDoc(tokenDoc(ALICE, ALICE), data({ token: 'cualquier-cosa' })));
        await assertFails(setDoc(tokenDoc(ALICE, ALICE), data({ platform: 'web' })));
        await assertFails(setDoc(tokenDoc(ALICE, ALICE), data({ extra: true })));
        await assertFails(setDoc(tokenDoc(ALICE, ALICE), { ...data(), updatedAt: new Date(0) }));
    });
});
