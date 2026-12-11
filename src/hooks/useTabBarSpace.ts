import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeBottomInset } from '@/utils/pwa';
import { layout } from '@/theme/tokens';

/** Alto de la barra de pestañas flotante (sin márgenes). */
export const FLOATING_TAB_BAR_HEIGHT = 62;
const GAP = 10;

/** Distancia desde el borde inferior hasta la barra flotante. */
export function useTabBarOffset(): number {
    const insets = useSafeAreaInsets();
    const bottom = Platform.OS === 'web' ? getSafeBottomInset(insets.bottom) : insets.bottom;
    return Math.max(bottom, 0) + GAP;
}

/**
 * Espacio que una pantalla de pestañas debe dejar al final de su scroll para que
 * la barra flotante no tape el último elemento. En escritorio (sidebar) no hace falta.
 */
export function useTabBarSpace(): number {
    const { width } = useWindowDimensions();
    const offset = useTabBarOffset();
    const isDesktopWeb = Platform.OS === 'web' && width > layout.desktopBreakpoint;
    if (isDesktopWeb || Platform.OS === 'ios') return 24; // iOS usa la barra nativa
    return FLOATING_TAB_BAR_HEIGHT + offset + 16;
}
