import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/theme/tokens';

/**
 * Espacio al final del scroll en pantallas de pila (sin barra de pestañas):
 * deja libre el indicador de inicio / barra de gestos (Android edge-to-edge, iPhone, PWA)
 * y un margen para que el último elemento no quede pegado al borde.
 */
export function useBottomSpace(extra: number = spacing.xl): number {
    const { bottom } = useSafeAreaInsets();
    return bottom + extra;
}
