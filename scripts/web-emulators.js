#!/usr/bin/env node
/**
 * Abre la app web conectada a los emuladores locales (ver scripts/seed-emulators.js).
 * Las variables de proceso tienen prioridad sobre .env, así que no toca tu configuración real.
 * Argumentos extra se pasan a `expo start` (por ejemplo --port 8082).
 */
const { spawn } = require('child_process');

const env = {
    ...process.env,
    EXPO_PUBLIC_USE_EMULATORS: '1',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-marketplace',
    EXPO_PUBLIC_FIREBASE_API_KEY: 'demo-key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'localhost',
    EXPO_PUBLIC_FIREBASE_APP_ID: 'demo-app',
    // El botón de Google necesita un client id para montarse; con emuladores no se usa.
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || 'demo.apps.googleusercontent.com',
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || 'demo.apps.googleusercontent.com',
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || 'demo.apps.googleusercontent.com',
};

const child = spawn('npx', ['expo', 'start', '--web', ...process.argv.slice(2)], {
    env, stdio: 'inherit', shell: process.platform === 'win32',
});
child.on('exit', (code) => process.exit(code ?? 0));
