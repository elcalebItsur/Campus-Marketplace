#!/usr/bin/env node
/**
 * Llena los emuladores locales de Auth y Firestore con datos de ejemplo
 * para desarrollar y revisar la UI sin tocar el proyecto real.
 *
 *   npm run emulators          # terminal 1 (déjala abierta)
 *   npm run seed:emulators     # terminal 2
 *   npm run web:emulators      # terminal 2, abre la app conectada a los emuladores
 *
 * Cuentas (contraseña para todas: demo1234):
 *   alumna@alumnos.itsur.edu.mx   estudiante con productos y chats
 *   admin@itsur.edu.mx            admin de la escuela (entra por /auth/admin-login)
 *   externo@gmail.com             externo pendiente de aprobación
 *
 * Con --many agrega 100 productos más para probar la paginación del catálogo.
 */
const PROJECT = 'demo-marketplace';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';

const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

initializeApp({ projectId: PROJECT });
const db = getFirestore();
const auth = getAuth();

const SCHOOL = 'itsur';
const PASSWORD = 'demo1234';
const now = Date.now();
const iso = (minutesAgo) => new Date(now - minutesAgo * 60_000).toISOString();

/** Imagen de ejemplo: un SVG plano con un color y una figura, como data URI. */
function art(bg, fg, shape) {
    const shapes = {
        book: `<rect x="70" y="50" width="100" height="140" rx="4" fill="${fg}"/><rect x="82" y="50" width="6" height="140" fill="${bg}" opacity=".35"/>`,
        laptop: `<rect x="60" y="70" width="120" height="78" rx="6" fill="${fg}"/><rect x="45" y="150" width="150" height="10" rx="3" fill="${fg}"/>`,
        shirt: `<path d="M85 55 L60 75 L72 100 L85 92 L85 185 L155 185 L155 92 L168 100 L180 75 L155 55 Q120 75 85 55Z" fill="${fg}"/>`,
        pencil: `<rect x="60" y="108" width="110" height="24" rx="3" fill="${fg}" transform="rotate(-30 120 120)"/>`,
        calc: `<rect x="80" y="50" width="80" height="140" rx="8" fill="${fg}"/><rect x="92" y="62" width="56" height="26" rx="3" fill="${bg}" opacity=".6"/>`,
        bag: `<rect x="70" y="80" width="100" height="105" rx="10" fill="${fg}"/><path d="M95 80 Q95 50 120 50 Q145 50 145 80" stroke="${fg}" stroke-width="8" fill="none"/>`,
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="${bg}"/>${shapes[shape]}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

const USERS = [
    { key: 'alumna', email: 'alumna@alumnos.itsur.edu.mx', displayName: 'Mariana López', role: 'STUDENT' },
    { key: 'beto', email: 'beto@alumnos.itsur.edu.mx', displayName: 'Alberto Ruiz', role: 'STUDENT', sellerRating: 4.6 },
    { key: 'profe', email: 'profe@itsur.edu.mx', displayName: 'Laura Méndez', role: 'TEACHER', sellerRating: 4.9 },
    { key: 'admin', email: 'admin@itsur.edu.mx', displayName: 'Coordinación ITSUR', role: 'SCHOOL_ADMIN' },
    { key: 'externo', email: 'externo@gmail.com', displayName: 'Jorge Externo', role: 'EXTERNAL', status: 'pending' },
];

const PRODUCTS = [
    ['beto', 'Cálculo de Stewart, 8.ª edición', 'Con algunas notas a lápiz en los primeros capítulos. Ideal para Cálculo Diferencial e Integral.', 380, 'Libros', 'good', art('#DCE6F0', '#003366', 'book')],
    ['profe', 'Calculadora Casio fx-991LA', 'Funciona perfecto, incluye tapa. La usé un semestre.', 450, 'Electrónica', 'like_new', art('#E6E9EE', '#2D3748', 'calc')],
    ['beto', 'Laptop Lenovo IdeaPad 3', 'Ryzen 5, 8 GB RAM, SSD de 256 GB. Batería dura unas 4 horas.', 6200, 'Electrónica', 'good', art('#E3EAF5', '#1A5276', 'laptop')],
    ['alumna', 'Bata de laboratorio talla M', 'Usada dos veces, lavada y planchada.', 150, 'Ropa', 'like_new', art('#F1F5F9', '#94A3B8', 'shirt')],
    ['profe', 'Juego de lápices de dibujo técnico', 'Del 2H al 6B, con estuche.', 120, 'Papelería', 'new', art('#FFF3CD', '#B7791F', 'pencil')],
    ['beto', 'Asesorías de Programación en C', 'Una hora por sesión, en biblioteca o en línea. Precio por hora.', 100, 'Servicios', 'new', null],
    ['alumna', 'Mochila para laptop 15"', 'Impermeable, con varios compartimentos. Tiene un pequeño detalle en el cierre.', 290, 'Otros', 'acceptable', art('#E2E8F0', '#334155', 'bag')],
    ['profe', 'Física para Ingeniería, Serway vol. 1', 'Edición en español, sin rayones.', 420, 'Libros', 'good', art('#E8F0E6', '#2F6B3A', 'book')],
];

async function upsertAuthUser({ email, displayName }) {
    try {
        const existing = await auth.getUserByEmail(email);
        // Restaura la contraseña de prueba (p. ej. después de probar "recuperar contraseña")
        await auth.updateUser(existing.uid, { password: PASSWORD, displayName });
        return existing.uid;
    } catch {
        const created = await auth.createUser({ email, password: PASSWORD, displayName });
        return created.uid;
    }
}

async function main() {
    await db.doc(`schools/${SCHOOL}`).set({
        id: SCHOOL, name: 'Instituto Tecnológico Superior del Sur de Guanajuato', shortName: 'ITSUR',
    });
    await db.doc('schoolDomains/alumnos.itsur.edu.mx').set({ schoolId: SCHOOL, role: 'STUDENT' });
    await db.doc('schoolDomains/itsur.edu.mx').set({ schoolId: SCHOOL, role: 'TEACHER' });

    const uid = {};
    for (const u of USERS) {
        uid[u.key] = await upsertAuthUser(u);
        const docData = {
            id: uid[u.key], displayName: u.displayName, email: u.email, role: u.role, schoolId: SCHOOL,
            status: u.status || 'active', createdAt: iso(60 * 24 * 30),
        };
        if (u.sellerRating) docData.sellerRating = u.sellerRating;
        if (u.role === 'EXTERNAL') {
            Object.assign(docData, { phoneNumber: '4451234567', invitedBy: uid.alumna, invitedByName: 'Mariana López', invitationCode: 'DEMOCODE23' });
            await db.doc(`verifications/${uid[u.key]}`).set({
                userId: uid[u.key], schoolId: SCHOOL, idImage: art('#EDF2F7', '#4A5568', 'calc'), submittedAt: iso(30),
            });
        }
        await db.doc(`users/${uid[u.key]}`).set(docData);
    }

    for (const [i, [seller, title, description, price, category, condition, image]] of PRODUCTS.entries()) {
        const s = USERS.find((u) => u.key === seller);
        await db.doc(`products/demo${i + 1}`).set({
            id: `demo${i + 1}`, title, description, price, category, condition,
            images: image ? [image] : [], sellerId: uid[seller], sellerName: s.displayName,
            schoolId: SCHOOL, status: 'active', stock: 1, location: 'Edificio A', viewCount: 12 + i * 7,
            // Timestamp, como lo guarda la app: el catálogo ordena por este campo
            createdAt: Timestamp.fromMillis(now - (i * 180 + 20) * 60_000),
        });
    }

    if (process.argv.includes('--many')) {
        const batch = db.batch();
        for (let i = 0; i < 100; i++) {
            const [seller, title, , price, category, condition, image] = PRODUCTS[i % PRODUCTS.length];
            const s = USERS.find((u) => u.key === seller);
            batch.set(db.doc(`products/extra${i + 1}`), {
                id: `extra${i + 1}`, title: `${title} (#${i + 1})`, description: 'Producto de relleno para probar la paginación.',
                price, category, condition, images: image ? [image] : [], sellerId: uid[seller], sellerName: s.displayName,
                schoolId: SCHOOL, status: 'active', stock: 1, location: 'Edificio B', viewCount: 0,
                // Más antiguos que los productos de ejemplo
                createdAt: Timestamp.fromMillis(now - (2 * 24 * 60 + i * 60) * 60_000),
            });
        }
        await batch.commit();
    }

    // Un chat de la alumna con Beto sobre el libro de cálculo
    const [a, b] = [uid.alumna, uid.beto].sort();
    const chatId = `${a}_${b}`;
    await db.doc(`chats/${chatId}`).set({
        id: chatId, participants: [a, b], schoolId: SCHOOL,
        participantsMap: { [uid.alumna]: 'Mariana López', [uid.beto]: 'Alberto Ruiz' },
        participantsPhotosMap: { [uid.alumna]: null, [uid.beto]: null },
        buyerId: uid.alumna, sellerId: uid.beto,
        productId: 'demo1', productTitle: PRODUCTS[0][1], productImage: PRODUCTS[0][6], productPrice: PRODUCTS[0][3],
        lastMessage: '¿Lo podemos ver mañana a las 11 en la biblioteca?', lastSenderId: uid.beto,
        lastMessageAt: Timestamp.fromMillis(now - 15 * 60_000), unreadCount: 1,
        createdAt: Timestamp.fromMillis(now - 60 * 60_000),
    });
    const msgs = [
        [uid.alumna, 'Hola, ¿sigue disponible el libro de Cálculo?', 60],
        [uid.beto, 'Sí, todavía lo tengo.', 45],
        [uid.beto, '¿Lo podemos ver mañana a las 11 en la biblioteca?', 15],
    ];
    for (const [k, [senderId, text, ago]] of msgs.entries()) {
        await db.doc(`chats/${chatId}/messages/m${k}`).set({
            id: `m${k}`, chatId, senderId, text, senderName: senderId === uid.alumna ? 'Mariana López' : 'Alberto Ruiz', createdAt: Timestamp.fromMillis(now - ago * 60_000), isRead: senderId === uid.alumna,
        });
    }

    console.log(`✅ Datos de ejemplo listos (${USERS.length} usuarios, ${PRODUCTS.length} productos). Contraseña: ${PASSWORD}`);
    process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
