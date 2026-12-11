import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { glass } from '@/theme/colors';

interface GlassSurfaceProps extends ViewProps {
    /** light: cristal claro sobre contenido claro. dark: sobre fondos azules. */
    variant?: 'light' | 'dark';
    /** Casi opaco también en web: para hojas y diálogos sobre un fondo oscurecido, donde el cristal translúcido se vería gris. */
    opaque?: boolean;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}

/**
 * Capa elevada de cristal (Glassmorphism). Úsala solo para elementos flotantes:
 * barras de navegación, barras de acción fijas, hojas inferiores y diálogos.
 * Nunca para tarjetas o contenido normal (ver docs/design/design-system.md).
 *
 * - Web: backdrop-filter (con fondo casi opaco si el navegador no lo soporta).
 * - iOS: BlurView nativo.
 * - Android: fondo casi opaco; el blur nativo es costoso y poco fiable.
 */
export function GlassSurface({ variant = 'light', opaque = false, style, children, ...rest }: GlassSurfaceProps) {
    const t = glass[variant];
    const base: ViewStyle = { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.border, overflow: 'hidden' };

    if (Platform.OS === 'web') {
        const webGlass = {
            backgroundColor: SUPPORTS_BACKDROP && !opaque ? t.background : t.backgroundFallback,
            backdropFilter: `blur(${t.blur}px) saturate(160%)`,
            WebkitBackdropFilter: `blur(${t.blur}px) saturate(160%)`,
        } as ViewStyle;
        return (
            <View style={[base, webGlass, style]} {...rest}>
                {children}
            </View>
        );
    }

    if (Platform.OS === 'ios') {
        return (
            <BlurView intensity={60} tint={t.tint === 'dark' ? 'systemThinMaterialDark' : 'systemThinMaterialLight'} style={[base, style]} {...rest}>
                {children}
            </BlurView>
        );
    }

    return (
        <View style={[base, { backgroundColor: t.backgroundFallback }, style]} {...rest}>
            {children}
        </View>
    );
}

const SUPPORTS_BACKDROP =
    Platform.OS === 'web' &&
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'));
