/**
 * Extiende app.json (que sigue siendo la configuración principal) con lo que
 * depende de variables de entorno, para no escribir ids ni archivos de
 * Firebase en el repo.
 */
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
    const plugins = [...(config.plugins ?? [])];
    const android = { ...(config.android ?? {}) };

    // Inicio con Google nativo: iOS necesita el esquema de URL invertido de su
    // client id. Sin la variable el plugin no se agrega y la app compila igual.
    const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    const suffix = '.apps.googleusercontent.com';
    if (iosClientId && iosClientId.endsWith(suffix)) {
        // 1234-abc.apps.googleusercontent.com -> com.googleusercontent.apps.1234-abc
        const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.slice(0, -suffix.length)}`;
        plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
    }

    // Notificaciones push en Android: Expo las entrega por FCM, que necesita el
    // google-services.json de la app de Android en Firebase. En EAS se sube como
    // variable de tipo archivo GOOGLE_SERVICES_JSON; en local basta dejarlo en la raíz
    // (está en .gitignore).
    const localFile = path.join(__dirname, 'google-services.json');
    const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localFile) ? './google-services.json' : undefined);
    if (googleServicesFile) android.googleServicesFile = googleServicesFile;

    return { ...config, android, plugins };
};
