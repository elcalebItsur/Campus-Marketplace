#!/usr/bin/env node
/**
 * Abre la app en Expo Go (celular) conectada a los emuladores locales.
 *
 * 1. En otra terminal:  npm run emulators:lan   (escucha en la red local, no solo en localhost)
 * 2. Una vez:           npm run seed:emulators
 * 3. Aquí:              npm run go:emulators     y escanea el QR con Expo Go
 *
 * El celular y la computadora deben estar en la misma red Wi-Fi. El script detecta la IP
 * de esta computadora en la red local y se la pasa a la app (EXPO_PUBLIC_EMULATOR_HOST).
 * Si detecta la equivocada (VPN, varias tarjetas de red), indícala a mano:
 *     npm run go:emulators -- --host 192.168.1.50
 * Con --web abre la versión web con esa misma IP (útil para el navegador del celular).
 * Cualquier otro argumento se pasa a `expo start`.
 */
const os = require('os');
const { spawn } = require('child_process');

function lanAddresses() {
    const out = [];
    for (const [name, list] of Object.entries(os.networkInterfaces())) {
        for (const a of list || []) {
            if (a.family !== 'IPv4' && a.family !== 4) continue;
            if (a.internal || a.address.startsWith('169.254.')) continue;
            out.push({ name, address: a.address });
        }
    }
    // Prioriza redes domésticas/escolares típicas sobre adaptadores virtuales
    const score = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
    return out.sort((x, y) => score(x.address) - score(y.address));
}

const args = process.argv.slice(2);
let host;
const hostIdx = args.indexOf('--host');
if (hostIdx !== -1) {
    host = args[hostIdx + 1];
    args.splice(hostIdx, 2);
}
const all = lanAddresses();
host = host || process.env.EXPO_PUBLIC_EMULATOR_HOST || (all[0] && all[0].address);

if (!host) {
    console.error('No encontré una IP de red local. Conéctate a una red Wi-Fi o usa --host <ip>.');
    process.exit(1);
}

console.log(`\nEmuladores en http://${host}:9099 (Auth) y ${host}:8080 (Firestore)`);
if (all.length > 1) {
    console.log('Otras IP detectadas: ' + all.slice(1).map((a) => `${a.address} (${a.name})`).join(', '));
}
console.log('Cuentas de prueba: ver scripts/seed-emulators.js (contraseña demo1234)\n');

const env = {
    ...process.env,
    EXPO_PUBLIC_USE_EMULATORS: '1',
    EXPO_PUBLIC_EMULATOR_HOST: host,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-marketplace',
    EXPO_PUBLIC_FIREBASE_API_KEY: 'demo-key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'localhost',
    EXPO_PUBLIC_FIREBASE_APP_ID: 'demo-app',
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || 'demo.apps.googleusercontent.com',
};

const web = args.includes('--web');
const expoArgs = ['expo', 'start', ...(web ? [] : ['--go']), '--clear', ...args];
const child = spawn('npx', expoArgs, { env, stdio: 'inherit', shell: process.platform === 'win32' });
child.on('exit', (code) => process.exit(code ?? 0));
