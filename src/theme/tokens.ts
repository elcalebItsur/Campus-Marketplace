import { Platform, ViewStyle } from 'react-native';
import { colors } from './colors';

/** Espaciado en múltiplos de 4. */
export const spacing = {
    xxs: 2,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    xxxl: 48,
};

/**
 * Radios por jerarquía, no uno para todo:
 * controles pequeños < tarjetas < hojas y diálogos. pill solo para chips y badges.
 */
export const radius = {
    xs: 6, // badges cuadrados, miniaturas
    sm: 10, // inputs, botones
    md: 14, // tarjetas
    lg: 22, // hojas inferiores, diálogos, barras flotantes
    pill: 999,
};

/** Duraciones entre 150 y 250 ms. Con "reducir movimiento" se usan 0 (ver useReducedMotion). */
export const motion = {
    fast: 150,
    base: 200,
    slow: 250,
};

/**
 * Elevación. Flat: las superficies se separan por borde de 1px, no por sombra.
 * Solo las capas flotantes (glass) llevan una sombra amplia y muy suave.
 */
export const elevation: Record<'flat' | 'floating', ViewStyle> = {
    flat: {
        borderWidth: 1,
        borderColor: colors.border,
    },
    floating: Platform.select<ViewStyle>({
        web: { boxShadow: '0 8px 32px rgba(15, 27, 45, 0.12)' } as ViewStyle,
        android: { elevation: 8 },
        default: {
            shadowColor: colors.cardShadow,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.12,
            shadowRadius: 24,
        },
    })!,
};

/** Anillo de foco visible para teclado (solo web; en nativo el foco lo dibuja el sistema). */
export const focusRing: ViewStyle = Platform.OS === 'web'
    ? ({ outlineStyle: 'solid', outlineWidth: 3, outlineColor: colors.focusRing, outlineOffset: 1 } as ViewStyle)
    : {};

/** Ancho máximo de lectura del contenido en pantallas grandes. */
export const layout = {
    maxContentWidth: 1200,
    maxFormWidth: 560,
    desktopBreakpoint: 800,
};
