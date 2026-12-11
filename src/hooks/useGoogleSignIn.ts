import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri, Prompt } from 'expo-auth-session';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useAuth } from '@/context/AuthContext';

// Permite que el flujo de Google se complete al regresar a la app
WebBrowser.maybeCompleteAuthSession();

/** En Expo Go el inicio con Google nativo no funciona (necesita un build propio con su esquema y client id). */
export const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// El hook de Google lanza un error si falta el client id de la plataforma; con este
// marcador la pantalla se monta igual y el botón explica qué falta.
const MISSING_CLIENT_ID = 'sin-configurar.apps.googleusercontent.com';

const NATIVE_CLIENT_ID = Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
    : process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

/**
 * Inicio de sesión (y registro) con Google para web y nativo.
 * La primera vez que alguien entra con un correo de una escuela registrada se crea su perfil.
 * `available` es false en Expo Go o si falta el client id; entonces `unavailableMessage` explica qué hacer.
 */
export function useGoogleSignIn() {
    const { loginWithGoogleWeb, loginWithGoogleNative } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const [request, response, promptAsync] = Google.useAuthRequest({
        clientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || MISSING_CLIENT_ID,
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || MISSING_CLIENT_ID,
        androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || MISSING_CLIENT_ID,
        redirectUri: makeRedirectUri({ scheme: 'marketplace-itsur' }),
        prompt: Prompt.SelectAccount,
    });

    // En web se usa el popup de Firebase, que no necesita client id propio
    const available = Platform.OS === 'web' || (!IS_EXPO_GO && Boolean(NATIVE_CLIENT_ID));
    const unavailableReason = IS_EXPO_GO
        ? 'Google no está disponible en Expo Go.'
        : 'El inicio con Google no está configurado en esta versión.';
    const unavailableMessage = `${unavailableReason} Entra con tu correo y contraseña.`;

    useEffect(() => {
        if (response?.type !== 'success') return;
        const idToken = response.params.id_token || response.authentication?.idToken;
        if (!idToken) {
            setError('Google no devolvió tu cuenta. Intenta de nuevo.');
            return;
        }
        setBusy(true);
        loginWithGoogleNative(idToken)
            .then(({ error: e }) => e && setError(e))
            .finally(() => setBusy(false));
    }, [response]);

    const signIn = async () => {
        setError(null);
        if (!available) {
            setError(unavailableMessage);
            return;
        }
        if (Platform.OS === 'web') {
            setBusy(true);
            const { error: e } = await loginWithGoogleWeb();
            setBusy(false);
            if (e) setError(e);
            return;
        }
        if (!request) {
            setError('Google aún se está preparando. Intenta de nuevo en un momento.');
            return;
        }
        promptAsync();
    };

    return { signIn, available, unavailableReason, unavailableMessage, error, clearError: () => setError(null), busy };
}
