#!/usr/bin/env node
/**
 * Administración de escuelas con el Admin SDK (se salta las reglas de Firestore).
 *
 * Credenciales: descarga una clave de cuenta de servicio en
 *   Consola de Firebase → Configuración del proyecto → Cuentas de servicio
 * (NUNCA la subas al repo). El script la busca en este orden:
 *   1. --key ruta/clave.json
 *   2. la variable GOOGLE_APPLICATION_CREDENTIALS
 *   3. un archivo *firebase-adminsdk*.json en la raíz del proyecto
 *
 * Comandos:
 *   node scripts/schools.js add-school --id itsur --name "Instituto Tecnológico Superior del Sur de Guanajuato" \
 *        --short ITSUR --student alumnos.itsur.edu.mx --staff itsur.edu.mx
 *       Crea o actualiza /schools/{id} y registra sus dominios en /schoolDomains.
 *       --student y --staff aceptan varios dominios separados por coma.
 *
 *   node scripts/schools.js migrate --school itsur [--dry-run]
 *       Pone schoolId en todos los documentos existentes que no lo tengan
 *       (users, products, chats, transactions, reviews, reports).
 *
 *   node scripts/schools.js set-role --email persona@correo.com --role SCHOOL_ADMIN --school itsur
 *       Asigna un rol (STUDENT, TEACHER, SCHOOL_ADMIN, ADMIN) y escuela a un usuario
 *       que ya inició sesión al menos una vez (debe existir en Firebase Auth).
 *
 * Con el emulador: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 GCLOUD_PROJECT=demo-marketplace node scripts/schools.js ...
 */
const fs = require('fs');
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

const MIGRATED_COLLECTIONS = ['users', 'products', 'chats', 'transactions', 'reviews', 'reports'];
const ROLES = ['STUDENT', 'TEACHER', 'SCHOOL_ADMIN', 'ADMIN'];
const BATCH_SIZE = 400;

function parseArgs(argv) {
    const [command, ...rest] = argv;
    const opts = {};
    for (let i = 0; i < rest.length; i++) {
        const arg = rest[i];
        if (!arg.startsWith('--')) continue;
        const key = arg.slice(2);
        const next = rest[i + 1];
        if (next === undefined || next.startsWith('--')) {
            opts[key] = true;
        } else {
            opts[key] = next;
            i++;
        }
    }
    return { command, opts };
}

function required(opts, key) {
    if (!opts[key] || opts[key] === true) {
        console.error(`Falta --${key}`);
        process.exit(1);
    }
    return opts[key];
}

function domainList(value) {
    if (!value || value === true) return [];
    return String(value).split(',').map((d) => d.trim().toLowerCase().replace(/^@/, '')).filter(Boolean);
}

async function addSchool(db, opts) {
    const id = required(opts, 'id');
    const name = required(opts, 'name');
    const shortName = opts.short && opts.short !== true ? opts.short : name;
    const student = domainList(opts.student);
    const staff = domainList(opts.staff);
    if (student.length === 0 && staff.length === 0) {
        console.error('Indica al menos un dominio con --student o --staff');
        process.exit(1);
    }

    const batch = db.batch();
    batch.set(db.doc(`schools/${id}`), { name, shortName, active: true }, { merge: true });
    for (const domain of student) batch.set(db.doc(`schoolDomains/${domain}`), { schoolId: id, role: 'STUDENT' });
    for (const domain of staff) batch.set(db.doc(`schoolDomains/${domain}`), { schoolId: id, role: 'TEACHER' });
    await batch.commit();

    console.log(`✅ Escuela "${shortName}" (${id})`);
    student.forEach((d) => console.log(`   alumnos  → ${d}`));
    staff.forEach((d) => console.log(`   personal → ${d}`));
}

async function migrate(db, opts) {
    const schoolId = required(opts, 'school');
    const dryRun = Boolean(opts['dry-run']);

    const school = await db.doc(`schools/${schoolId}`).get();
    if (!school.exists) {
        console.error(`La escuela "${schoolId}" no existe. Créala primero con add-school.`);
        process.exit(1);
    }

    for (const name of MIGRATED_COLLECTIONS) {
        const snap = await db.collection(name).get();
        const pending = snap.docs.filter((d) => !d.get('schoolId'));
        console.log(`${name}: ${pending.length} de ${snap.size} sin schoolId`);
        if (dryRun) continue;

        for (let i = 0; i < pending.length; i += BATCH_SIZE) {
            const batch = db.batch();
            pending.slice(i, i + BATCH_SIZE).forEach((d) => batch.update(d.ref, { schoolId }));
            await batch.commit();
        }
    }
    console.log(dryRun ? 'ℹ️  Simulación: no se escribió nada.' : `✅ Migración a "${schoolId}" completa.`);
}

async function setRole(db, opts) {
    const email = required(opts, 'email').toLowerCase();
    const role = required(opts, 'role');
    const schoolId = required(opts, 'school');
    if (!ROLES.includes(role)) {
        console.error(`Rol inválido. Usa uno de: ${ROLES.join(', ')}`);
        process.exit(1);
    }
    if (!(await db.doc(`schools/${schoolId}`).get()).exists) {
        console.error(`La escuela "${schoolId}" no existe.`);
        process.exit(1);
    }

    const authUser = await getAuth().getUserByEmail(email);
    const ref = db.doc(`users/${authUser.uid}`);
    const existing = await ref.get();
    const update = { role, schoolId };
    if (!existing.exists) {
        Object.assign(update, {
            id: authUser.uid,
            email,
            displayName: authUser.displayName || email.split('@')[0],
            createdAt: new Date().toISOString(),
        });
    }
    await ref.set(update, { merge: true });
    console.log(`✅ ${email} → ${role} en "${schoolId}"`);
}

function findKeyFile(opts) {
    const candidates = [];
    if (opts.key && opts.key !== true) candidates.push(path.resolve(opts.key));
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) candidates.push(path.resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS));
    const root = path.resolve(__dirname, '..');
    fs.readdirSync(root)
        .filter((f) => /firebase-adminsdk.*\.json$/i.test(f))
        .forEach((f) => candidates.push(path.join(root, f)));

    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) {
        console.error('❌ No encontré la clave de servicio.');
        if (candidates.length) console.error('   Busqué en:\n   - ' + candidates.join('\n   - '));
        console.error('   Pásala con --key "ruta\\a\\clave.json" o ponla en la raíz del proyecto.');
        process.exit(1);
    }
    return found;
}

async function main() {
    const { command, opts } = parseArgs(process.argv.slice(2));
    const commands = { 'add-school': addSchool, migrate, 'set-role': setRole };
    if (!commands[command]) {
        console.log('Uso: node scripts/schools.js <add-school|migrate|set-role> [opciones]  (ver encabezado del archivo)');
        process.exit(command ? 1 : 0);
    }

    if (process.env.FIRESTORE_EMULATOR_HOST) {
        initializeApp();
    } else {
        const keyPath = findKeyFile(opts);
        const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
        initializeApp({ credential: cert(key), projectId: key.project_id });
        console.log(`🔑 Proyecto: ${key.project_id}  (clave: ${path.basename(keyPath)})`);
    }
    await commands[command](getFirestore(), opts);
}

main().catch((err) => {
    console.error('❌', err.message || err);
    process.exit(1);
});
