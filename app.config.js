/**
 * Extiende app.json (que sigue siendo la configuración principal).
 *
 * Inicio con Google nativo (@react-native-google-signin/google-signin): en iOS
 * la app necesita el esquema de URL invertido de su client id de iOS. Se calcula
 * de EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID (variable del entorno de EAS o del .env),
 * así que no hay ids escritos en el repo. Sin esa variable el plugin no se agrega
 * y la app compila igual; el botón de Google pide entrar con correo.
 */
module.exports = ({ config }) => {
    const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    const suffix = '.apps.googleusercontent.com';
    if (!iosClientId || !iosClientId.endsWith(suffix)) return config;

    // 1234-abc.apps.googleusercontent.com -> com.googleusercontent.apps.1234-abc
    const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.slice(0, -suffix.length)}`;
    return {
        ...config,
        plugins: [...(config.plugins ?? []), ['@react-native-google-signin/google-signin', { iosUrlScheme }]],
    };
};
