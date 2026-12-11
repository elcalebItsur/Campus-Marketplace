import React from 'react';
import {
    Pressable,
    Text,
    StyleSheet,
    ActivityIndicator,
    ViewStyle,
    TextStyle,
    View,
    Platform,
    StyleProp,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'accent';
type Size = 'md' | 'sm';

interface AppButtonProps {
    title: string;
    onPress: () => void;
    variant?: Variant;
    size?: Size;
    loading?: boolean;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
    icon?: React.ReactNode;
    fullWidth?: boolean;
    accessibilityLabel?: string;
    accessibilityHint?: string;
}

// Flat: color sólido por variante; hover y pressed cambian el tono, sin escalas ni brillos.
const PALETTE: Record<Variant, { bg: string; hover: string; pressed: string; text: string; border?: string; spinner: string }> = {
    primary: { bg: colors.primary, hover: colors.primaryLight, pressed: colors.primaryDark, text: colors.textOnDark, spinner: colors.textOnDark },
    accent: { bg: colors.accent, hover: '#F5B526', pressed: '#D99500', text: colors.primary, spinner: colors.primary },
    danger: { bg: colors.error, hover: '#A12B2B', pressed: '#8C2424', text: colors.textOnDark, spinner: colors.textOnDark },
    secondary: { bg: colors.surface, hover: colors.surfaceAlt, pressed: colors.backgroundAlt, text: colors.text, border: colors.borderStrong, spinner: colors.primary },
    ghost: { bg: 'transparent', hover: colors.primaryTint, pressed: '#D5E1EE', text: colors.primary, spinner: colors.primary },
};

export const AppButton: React.FC<AppButtonProps> = ({
    title,
    onPress,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    style,
    textStyle,
    icon,
    fullWidth = true,
    accessibilityLabel,
    accessibilityHint,
}) => {
    const isDisabled = disabled || loading;
    const p = PALETTE[variant];

    return (
        <Pressable
            onPress={onPress}
            onPressIn={() => {
                if (!isDisabled && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            }}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? title}
            accessibilityHint={accessibilityHint}
            accessibilityState={{ disabled: isDisabled, busy: loading }}
            style={(state) => {
                const { pressed } = state;
                const { hovered, focused } = state as typeof state & { hovered?: boolean; focused?: boolean };
                return [
                    styles.base,
                    size === 'sm' && styles.sm,
                    fullWidth ? styles.full : styles.inline,
                    { backgroundColor: pressed ? p.pressed : hovered ? p.hover : p.bg },
                    p.border ? { borderWidth: 1, borderColor: p.border } : null,
                    focused ? focusRing : null,
                    isDisabled && !loading ? styles.disabled : null,
                    style,
                ];
            }}
        >
            <View style={styles.row}>
                {loading ? (
                    <ActivityIndicator color={p.spinner} size="small" />
                ) : icon ? (
                    <View>{icon}</View>
                ) : null}
                <Text style={[styles.text, size === 'sm' && styles.textSm, { color: p.text }, textStyle]} numberOfLines={1}>
                    {title}
                </Text>
            </View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    base: {
        borderRadius: radius.sm,
        paddingVertical: 13,
        paddingHorizontal: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
        ...(Platform.OS === 'web' ? ({ transitionProperty: 'background-color, opacity', transitionDuration: '150ms', cursor: 'pointer' } as ViewStyle) : null),
    },
    sm: {
        minHeight: 40,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.lg,
    },
    full: { alignSelf: 'stretch' },
    inline: { alignSelf: 'flex-start' },
    disabled: {
        opacity: 0.45,
        ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as unknown as ViewStyle) : null),
    },
    text: {
        ...typography.presets.bodyMedium,
        fontSize: 16,
        fontFamily: fontFor('600'),
    },
    textSm: { fontSize: 14 },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
});
