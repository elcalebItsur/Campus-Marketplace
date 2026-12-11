import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { AppButton } from './AppButton';

interface EmptyStateProps {
    icon: ComponentProps<typeof Ionicons>['name'];
    title: string;
    body?: string;
    actionLabel?: string;
    onAction?: () => void;
    /** "error" usa el mismo layout con tono de error (sin conexión, fallo al cargar). */
    tone?: 'neutral' | 'error';
}

/** Estado vacío / de error: qué pasa, por qué y qué hacer a continuación. */
export function EmptyState({ icon, title, body, actionLabel, onAction, tone = 'neutral' }: EmptyStateProps) {
    return (
        <View style={styles.root} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
            <View style={[styles.icon, tone === 'error' && styles.iconError]}>
                <Ionicons name={icon} size={28} color={tone === 'error' ? colors.error : colors.primary} />
            </View>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            {body ? <Text style={styles.body}>{body}</Text> : null}
            {actionLabel && onAction ? (
                <AppButton title={actionLabel} onPress={onAction} fullWidth={false} style={styles.action} />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.sm },
    icon: {
        width: 64, height: 64, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm,
    },
    iconError: { backgroundColor: colors.errorLight },
    title: { ...typography.presets.sectionTitle, color: colors.text, textAlign: 'center' },
    body: { ...typography.presets.body, color: colors.textSecondary, textAlign: 'center', maxWidth: 360 },
    action: { marginTop: spacing.md },
});
