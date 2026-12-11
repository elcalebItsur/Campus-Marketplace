import React from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { layout, radius, spacing } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface AuthShellProps {
    /** Ícono de la marca (relleno dorado con ícono azul). */
    icon?: IconName;
    title: string;
    tagline?: string;
    /** Título y subtítulo de la tarjeta. */
    cardTitle: string;
    cardSubtitle?: string;
    children: React.ReactNode;
    /** Contenido bajo la tarjeta (nota de pie). */
    footer?: React.ReactNode;
    /** Muestra "Volver" arriba (pantallas a las que se llega desde el login). */
    backTo?: string;
}

/**
 * Estructura común de las pantallas de acceso (login, registro, administradores):
 * marca y propósito arriba, una tarjeta plana con el formulario y una nota al pie.
 * Respeta las áreas seguras y sube con el teclado.
 */
export function AuthShell({ icon = 'storefront', title, tagline, cardTitle, cardSubtitle, children, footer, backTo }: AuthShellProps) {
    const insets = useSafeAreaInsets();
    const router = useRouter();

    return (
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
                contentContainerStyle={[
                    styles.scroll,
                    { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxl },
                ]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                {backTo ? (
                    <View style={styles.backRow}>
                        <Pressable
                            onPress={() => (router.canGoBack() ? router.back() : router.replace(backTo as any))}
                            accessibilityRole="link"
                            accessibilityLabel="Volver"
                            hitSlop={8}
                            style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
                        >
                            <Ionicons name="chevron-back" size={20} color={colors.primary} />
                            <Text style={styles.backText}>Volver</Text>
                        </Pressable>
                    </View>
                ) : null}

                <View style={styles.header}>
                    <View style={styles.mark} importantForAccessibility="no-hide-descendants">
                        <Ionicons name={icon} size={26} color={colors.primary} />
                    </View>
                    <Text style={styles.title} accessibilityRole="header">{title}</Text>
                    {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardTitle} accessibilityRole="header">{cardTitle}</Text>
                    {cardSubtitle ? <Text style={styles.cardSubtitle}>{cardSubtitle}</Text> : null}
                    <View style={styles.cardBody}>{children}</View>
                </View>

                {footer ? <View style={styles.footer}>{footer}</View> : null}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

/** Mensaje de error de la tarjeta (anunciado por lectores de pantalla). */
export function AuthError({ message }: { message: string | null }) {
    if (!message) return null;
    return (
        <View style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite" aria-live="polite">
            <Ionicons name="alert-circle" size={18} color={colors.error} />
            <Text style={styles.errorText}>{message}</Text>
        </View>
    );
}

/** Enlace secundario con ícono (alto mínimo de 44 px). */
export function AuthLink({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="link"
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.link, (hovered || pressed) && styles.linkActive,
            ]}
        >
            <Ionicons name={icon} size={18} color={colors.primary} />
            <Text style={styles.linkText}>{label}</Text>
        </Pressable>
    );
}

/** Enlace de texto alineado a la derecha, bajo un campo (p. ej. "¿Olvidaste tu contraseña?"). */
export function AuthInlineLink({ label, onPress }: { label: string; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="link"
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.inlineLink, (hovered || pressed) && styles.linkActive,
            ]}
        >
            <Text style={styles.inlineLinkText}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg },
    backRow: { width: '100%', maxWidth: layout.maxFormWidth },
    back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
    backText: { fontSize: 16, fontFamily: fontFor('600'), fontWeight: '600', color: colors.primary },
    header: { width: '100%', maxWidth: layout.maxFormWidth, paddingTop: spacing.lg, paddingBottom: spacing.xl },
    mark: {
        width: 48, height: 48, borderRadius: radius.sm, backgroundColor: colors.accent,
        justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg,
    },
    title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontFamily: fontFor('800'), fontWeight: '800', color: colors.primary, marginBottom: spacing.sm },
    tagline: { fontSize: 16, lineHeight: 23, fontFamily: fontFor('400'), color: colors.textSecondary, maxWidth: 440 },
    card: {
        width: '100%', maxWidth: layout.maxFormWidth, backgroundColor: colors.surface,
        borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.xl, marginBottom: spacing.lg,
    },
    cardTitle: { fontSize: 20, lineHeight: 26, fontFamily: fontFor('700'), fontWeight: '700', color: colors.text },
    cardSubtitle: { ...typography.presets.caption, fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    cardBody: { marginTop: spacing.xl },
    footer: { width: '100%', maxWidth: layout.maxFormWidth, alignItems: 'center' },
    error: {
        flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
        backgroundColor: colors.errorLight, borderWidth: 1, borderColor: colors.error,
        padding: spacing.md, borderRadius: radius.sm, marginBottom: spacing.lg,
    },
    errorText: { ...typography.presets.caption, fontSize: 14, color: colors.error, flex: 1 },
    link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, borderRadius: radius.sm, paddingHorizontal: spacing.xs },
    linkActive: { backgroundColor: colors.primaryTint },
    inlineLink: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs, borderRadius: radius.sm, marginTop: -spacing.sm, marginBottom: spacing.sm },
    inlineLinkText: { fontSize: 14, fontFamily: fontFor('600'), fontWeight: '600', color: colors.primary, textDecorationLine: 'underline' },
    linkText: { flex: 1, fontSize: 15, fontFamily: fontFor('500'), fontWeight: '500', color: colors.primary },
});
