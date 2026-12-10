import React, { forwardRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TextInputProps,
    TouchableOpacity,
    ViewStyle,
    TextStyle,
    Platform,
} from 'react-native';
import { radius } from '@/theme/tokens';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';

interface AppInputProps extends TextInputProps {
    label?: string;
    error?: string;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    containerStyle?: ViewStyle;
    onRightIconPress?: () => void;
    helperText?: string;
    /** Etiqueta accesible del botón del ícono derecho (p. ej. "Mostrar contraseña"). */
    rightIconLabel?: string;
}

// forwardRef so Login/Register can chain focus between inputs
export const AppInput = forwardRef<TextInput, AppInputProps>(
    ({ label, error, leftIcon, rightIcon, containerStyle, onRightIconPress, helperText, rightIconLabel, style, onFocus, onBlur, ...props }, ref) => {
        const [focused, setFocused] = useState(false);
        return (
            <View style={[styles.container, containerStyle]}>
                {label ? (
                    <Text style={[styles.label, error && styles.labelError]}>{label}</Text>
                ) : null}

                <View style={[
                    styles.inputWrapper,
                    focused && styles.inputWrapperFocused,
                    error ? styles.inputWrapperError : null,
                    focused && error ? styles.inputWrapperErrorFocused : null,
                ]}>
                    {leftIcon && <View style={styles.iconLeft}>{leftIcon}</View>}

                    <TextInput
                        ref={ref}
                        style={[styles.input, leftIcon ? styles.inputWithLeftIcon : null, style]}
                        placeholderTextColor={colors.placeholder}
                        accessibilityLabel={props.accessibilityLabel ?? label}
                        aria-invalid={!!error}
                        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
                        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
                        // These defaults give the best cross-platform focus behaviour:
                        // - blurOnSubmit=false → don't dismiss keyboard on "Next"
                        // - returnKeyType → overridable per field
                        blurOnSubmit={props.returnKeyType === 'done' || props.returnKeyType === 'go'}
                        underlineColorAndroid="transparent"
                        {...props}
                    />

                    {rightIcon && (
                        <TouchableOpacity
                            style={styles.iconRight}
                            onPress={onRightIconPress}
                            disabled={!onRightIconPress}
                            accessibilityRole={onRightIconPress ? 'button' : undefined}
                            accessibilityLabel={rightIconLabel}
                            // hitSlop makes the icon easier to tap on small screens
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            {rightIcon}
                        </TouchableOpacity>
                    )}
                </View>

                {error ? (
                    <View style={styles.errorRow} accessibilityLiveRegion="polite" aria-live="polite">
                        <Ionicons name="alert-circle" size={15} color={colors.error} />
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                ) : (
                    helperText ? <Text style={styles.helperText}>{helperText}</Text> : null
                )}
            </View>
        );
    }
);

AppInput.displayName = 'AppInput';

const styles = StyleSheet.create({
    container: {
        marginBottom: 16,
    },
    label: {
        ...typography.presets.label,
        color: colors.textSecondary,
        marginBottom: 6,
    },
    labelError: {
        color: colors.error,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.inputBg,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        borderRadius: radius.sm,
        minHeight: 48,
        ...(Platform.OS === 'web' ? ({ transitionProperty: 'border-color, box-shadow', transitionDuration: '150ms' } as ViewStyle) : null),
    },
    // Foco: borde azul de 2px + halo; visible con teclado y con toque
    inputWrapperFocused: {
        borderColor: colors.borderFocus,
        ...(Platform.OS === 'web'
            ? ({ boxShadow: `0 0 0 3px ${colors.focusRing}` } as ViewStyle)
            : { borderWidth: 2 }),
    },
    inputWrapperError: {
        borderColor: colors.error,
    },
    inputWrapperErrorFocused: {
        ...(Platform.OS === 'web' ? ({ boxShadow: '0 0 0 3px rgba(184, 50, 50, 0.22)' } as ViewStyle) : null),
    },
    input: {
        flex: 1,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 16,
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
        fontFamily: fontFor(),
        color: colors.text,
        // Prevent Android from adding its own underline
        textDecorationLine: 'none',
    },
    inputWithLeftIcon: {
        paddingLeft: 8,
    },
    iconLeft: {
        paddingLeft: 14,
    },
    iconRight: {
        paddingRight: 14,
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 4,
        marginTop: 6,
    },
    errorText: {
        ...typography.presets.caption,
        flex: 1,
        color: colors.error,
    },
    helperText: {
        ...typography.presets.caption,
        color: colors.textMuted,
        marginTop: 6,
    },
});
