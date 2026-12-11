import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout } from '@/theme/tokens';

/** Alto de la barra de pestañas flotante (sin márgenes). */
export const FLOATING_TAB_BAR_HEIGHT = 62;
/** En tablet la barra no se estira: se centra con este ancho máximo. */
export const FLOATING_TAB_BAR_MAX_WIDTH = 520;
const GAP = 8;
const GAP_WITHOUT_INSET = 12;

/**
 * Distancia desde el borde inferior hasta la barra flotante.
 * Con indicador de inicio o barra de gestos (inset > 0) la barra queda justo encima;
 * sin inset (navegador móvil, Android con botones fuera del área) deja un margen propio.
 */
export function useTabBarOffset(): number {
    const { bottom } = useSafeAreaInsets();
    return bottom > 0 ? bottom + GAP : GAP_WITHOUT_INSET;
}

/** true si la navegación es la barra flotante (no el menú lateral de escritorio). */
export function useHasFloatingTabBar(): boolean {
    const { width } = useWindowDimensions();
    return !(Platform.OS === 'web' && width > layout.desktopBreakpoint);
}

/**
 * Espacio que una pantalla de pestañas debe dejar al final de su scroll para que
 * la barra flotante no tape el último elemento. En escritorio (menú lateral) solo un margen.
 */
export function useTabBarSpace(): number {
    const hasBar = useHasFloatingTabBar();
    const offset = useTabBarOffset();
    if (!hasBar) return 24;
    return FLOATING_TAB_BAR_HEIGHT + offset + 16;
}
