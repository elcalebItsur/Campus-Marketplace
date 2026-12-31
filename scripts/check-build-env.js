#!/usr/bin/env node
/**
 * Corre en EAS Build (hook eas-build-post-install de package.json) y detiene el
 * build si faltan las variables de Firebase. Sin ellas la app compila, pero se
 * cierra al abrirla (auth/invalid-api-key), y eso solo se nota tras 15 minutos
 * de build.
 *
 * El archivo .env no se sube a EAS (está en .gitignore): las variables se cargan
 * en el entorno de EAS con `npx eas-cli env:push --environment <entorno> --path .env`.
 */
const REQUIRED = [
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'EXPO_PUBLIC_FIREBASE_APP_ID',
];
// Google nativo: Android usa el client id web; iOS además el de iOS (ver hooks/useGoogleSignIn.ts)
const platform = process.env.EAS_BUILD_PLATFORM;
const OPTIONAL = ['EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', ...(platform === 'android' ? [] : ['EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'])];

const env = process.env.EAS_BUILD_PROFILE || 'local';
const missing = REQUIRED.filter((k) => !process.env[k]);
if (missing.length) {
    console.error(`\n✖ Faltan variables de Firebase para el perfil "${env}": ${missing.join(', ')}`);
    console.error('  Súbelas con: npx eas-cli env:push --environment <preview|production> --path .env\n');
    process.exit(1);
}
if (process.env.EXPO_PUBLIC_USE_EMULATORS === '1') {
    console.error('\n✖ EXPO_PUBLIC_USE_EMULATORS=1 está en el entorno de EAS: la app buscaría los emuladores locales.');
    console.error('  Bórrala con: npx eas-cli env:delete --variable-name EXPO_PUBLIC_USE_EMULATORS\n');
    process.exit(1);
}
const noGoogle = OPTIONAL.filter((k) => !process.env[k]);
if (noGoogle.length) {
    console.warn(`⚠ Sin ${noGoogle.join(', ')}: el botón de Google pedirá entrar con correo y contraseña.`);
}
if (platform === 'android' && !process.env.GOOGLE_SERVICES_JSON) {
    console.warn('⚠ Sin GOOGLE_SERVICES_JSON: las notificaciones push no llegarán en Android (ver README).');
}
console.log(`✔ Variables de Firebase listas para el perfil "${env}".`);
