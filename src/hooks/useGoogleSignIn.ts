import { useState } from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useAuth } from '@/context/AuthContext';
import { logger } from '@/utils/logger';

/** En Expo Go el inicio con Google nativo no funciona: necesita un build propio (EAS) con el módulo nativo. */
export const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

/**
 * En Android basta el client id web (Google lo usa como audiencia del idToken)
 * y que la huella SHA-1 del build esté registrada en Firebase. En iOS además
 * hace falta el client id de iOS (y su esquema de URL, que agrega app.config.js).
 */
const NATIVE_CONFIGURED = Boolean(WEB_CLIENT_ID) && (Platform.OS !== 'ios' || Boolean(IOS_CLIENT_ID));

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

// El módulo nativo falla al importarse en Expo Go y no se usa en web,
// así que se carga solo cuando se puede usar.
let googleModule: GoogleSigninModule | null = null;
function getGoogle(): GoogleSigninModule {
    if (!googleModule) {
        googleModule = require('@react-native-google-signin/google-signin') as GoogleSigninModule;
        googleModule.GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID });
    }
    return googleModule;
}

/** Traduce los errores del SDK de Google a un mensaje; null si la persona canceló. */
function describeNativeError(mod: GoogleSigninModule, e: unknown): string | null {
    if (!mod.isErrorWithCode(e)) return 'No pudimos iniciar sesión con Google. Intenta de nuevo.';
    switch (e.code) {
        case mod.statusCodes.SIGN_IN_CANCELLED:
            return null;
        case mod.statusCodes.IN_PROGRESS:
            return 'Ya hay un inicio de sesión con Google en curso.';
        case mod.statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            return 'Este teléfono no tiene Google Play Services actualizado. Entra con tu correo y contraseña.';
        default:
            // DEVELOPER_ERROR (código 10 en Android) casi siempre es la huella SHA-1 sin registrar
            logger.error('Google Sign-In nativo:', e.code);
            return 'El inicio con Google no está bien configurado en esta versión. Entra con tu correo y contraseña.';
    }
}

/**
 * Inicio de sesión (y registro) con Google para web y nativo.
 * La primera vez que alguien entra con un correo de una escuela registrada se crea su perfil.
 * Web usa el popup de Firebase; Android e iOS usan el SDK nativo de Google y pasan el idToken a Firebase.
 * `available` es false en Expo Go o si faltan los client ids; entonces `unavailableMessage` explica qué hacer.
 */
export function useGoogleSignIn() {
    const { loginWithGoogleWeb, loginWithGoogleNative } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const available = Platform.OS === 'web' || (!IS_EXPO_GO && NATIVE_CONFIGURED);
    const unavailableReason = IS_EXPO_GO
        ? 'Google no está disponible en Expo Go.'
        : 'El inicio con Google no está configurado en esta versión.';
    const unavailableMessage = `${unavailableReason} Entra con tu correo y contraseña.`;

    const signInNative = async () => {
        const mod = getGoogle();
        try {
            if (Platform.OS === 'android') {
                await mod.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
            }
            // Cierra la sesión de Google anterior para que siempre aparezca el selector de cuenta
            await mod.GoogleSignin.signOut().catch(() => null);
            const response = await mod.GoogleSignin.signIn();
            if (!mod.isSuccessResponse(response)) return; // canceló
            const idToken = response.data.idToken;
            if (!idToken) {
                setError('Google no devolvió tu cuenta. Intenta de nuevo.');
                return;
            }
            const { error: e } = await loginWithGoogleNative(idToken);
            if (e) setError(e);
        } catch (e) {
            const message = describeNativeError(mod, e);
            if (message) setError(message);
        }
    };

    const signIn = async () => {
        setError(null);
        if (!available) {
            setError(unavailableMessage);
            return;
        }
        setBusy(true);
        try {
            if (Platform.OS === 'web') {
                const { error: e } = await loginWithGoogleWeb();
                if (e) setError(e);
            } else {
                await signInNative();
            }
        } finally {
            setBusy(false);
        }
    };

    return { signIn, available, unavailableReason, unavailableMessage, error, clearError: () => setError(null), busy };
}
