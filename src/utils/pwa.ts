import { Platform } from 'react-native';

/**
 * true si la app corre instalada como PWA (modo standalone).
 */
export const isStandaloneMode = (): boolean => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;

    return Boolean(
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        (window.navigator as any).standalone ||
        document.referrer.includes('android-app://')
    );
};

/*
 * Áreas seguras en web/PWA
 * ------------------------
 * Antes se forzaban 59 px arriba y 34 px abajo en modo standalone, lo que dejaba
 * huecos de más en Android y en iPhone sin notch. Ahora se usan los valores reales:
 *
 * - El viewport usa `viewport-fit=cover`, así que el navegador expone
 *   env(safe-area-inset-*) y react-native-safe-area-context los lee también en web.
 * - En iOS la PWA usa `apple-mobile-web-app-status-bar-style: default`: el sistema
 *   dibuja la barra de estado (texto oscuro sobre blanco) y el contenido empieza debajo,
 *   así nada queda tapado por la isla dinámica ni por la hora.
 * - Abajo, env(safe-area-inset-bottom) da el espacio del indicador de inicio.
 *
 * Estas funciones se conservan para no romper llamadas existentes; devuelven el inset real.
 */
export const getSafeTopInset = (insetsTop: number): number => Math.max(insetsTop, 0);
export const getSafeBottomInset = (insetsBottom: number): number => Math.max(insetsBottom, 0);
