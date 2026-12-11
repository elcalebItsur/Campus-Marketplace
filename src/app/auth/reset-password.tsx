/**
 * reset-password.tsx — Envía el correo para crear una contraseña nueva.
 * Lo usan personas externas y administradores (alumnos y docentes entran con Google).
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { radius, spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AuthShell, AuthError, AuthLink } from '@/components/auth/AuthShell';
import { requestPasswordReset } from '@/services/authService';
import { isValidEmailFormat } from '@/utils/validators';

const RESEND_SECONDS = 60;
const EMAIL_ERROR = 'Revisa el correo; debe verse como nombre@dominio.com.';

export default function ResetPassword() {
    const router = useRouter();
    const params = useLocalSearchParams<{ email?: string; from?: string }>();
    const backTo = params.from === 'admin' ? '/auth/admin-login' : '/auth/login';

    const [email, setEmail] = useState(params.email ?? '');
    const [fieldError, setFieldError] = useState<string | undefined>();
    const [serverError, setServerError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [cooldown, setCooldown] = useState(0);
    const inputRef = useRef<TextInput>(null);

    useEffect(() => {
        if (cooldown <= 0) return;
        const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
        return () => clearTimeout(t);
    }, [cooldown]);

    const send = async (target: string) => {
        if (loading) return;
        setServerError(null);
        if (!isValidEmailFormat(target.trim())) {
            setFieldError(EMAIL_ERROR);
            inputRef.current?.focus();
            return;
        }
        setLoading(true);
        const { success, error } = await requestPasswordReset(target);
        setLoading(false);
        if (success) {
            setSentTo(target.trim());
            setCooldown(RESEND_SECONDS);
        } else {
            setServerError(error ?? 'No se pudo enviar el correo. Inténtalo de nuevo.');
        }
    };

    const goBack = () => router.replace(backTo as any);

    if (sentTo) {
        return (
            <AuthShell
                icon="mail-open"
                title="Revisa tu correo"
                tagline="El enlace para crear tu contraseña nueva va en camino."
                cardTitle="Correo enviado"
                backTo={backTo}
            >
                <View style={styles.sentBox} accessibilityLiveRegion="polite" aria-live="polite">
                    <Ionicons name="checkmark-circle" size={22} color={colors.success} />
                    <Text style={styles.sentText}>
                        Si <Text style={styles.bold}>{sentTo}</Text> tiene una cuenta con contraseña, te llegará un enlace en unos minutos.
                    </Text>
                </View>

                <View style={styles.steps}>
                    <Step n={1} text="Abre el correo para restablecer tu contraseña (revisa también correo no deseado)." />
                    <Step n={2} text="Toca el enlace y escribe tu contraseña nueva. Vence en una hora." />
                    <Step n={3} text="Vuelve aquí e inicia sesión con ella." />
                </View>

                <AuthError message={serverError} />

                <AppButton
                    title="Volver a iniciar sesión"
                    onPress={goBack}
                    icon={<Ionicons name="log-in-outline" size={20} color={colors.textOnDark} />}
                />
                <AppButton
                    title={cooldown > 0 ? `Reenviar correo en ${cooldown} s` : 'Reenviar correo'}
                    variant="ghost"
                    onPress={() => send(sentTo)}
                    disabled={cooldown > 0}
                    loading={loading}
                    style={styles.secondary}
                    accessibilityHint={cooldown > 0 ? 'Podrás reenviarlo cuando termine la cuenta regresiva' : undefined}
                />
                <View style={styles.divider} />
                <AuthLink icon="create-outline" label="Usar otro correo" onPress={() => { setSentTo(null); setCooldown(0); setServerError(null); }} />
            </AuthShell>
        );
    }

    return (
        <AuthShell
            icon="key"
            title="Recupera tu contraseña"
            tagline="Te enviamos un enlace para crear una nueva."
            cardTitle="¿A qué correo?"
            cardSubtitle="El que usas para iniciar sesión"
            backTo={backTo}
        >
            <AuthError message={serverError} />

            <AppInput
                ref={inputRef}
                label="Correo"
                value={email}
                onChangeText={(t) => {
                    setEmail(t);
                    if (fieldError && isValidEmailFormat(t.trim())) setFieldError(undefined);
                    if (serverError) setServerError(null);
                }}
                onBlur={() => setFieldError(email.trim() && !isValidEmailFormat(email.trim()) ? EMAIL_ERROR : undefined)}
                error={fieldError}
                placeholder="tu@correo.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={() => send(email)}
                leftIcon={<Ionicons name="mail-outline" size={18} color={colors.textMuted} />}
            />

            <AppButton
                title="Enviar enlace"
                onPress={() => send(email)}
                loading={loading}
                icon={<Ionicons name="send" size={18} color={colors.textOnDark} />}
            />

            <View style={styles.note}>
                <Ionicons name="information-circle-outline" size={18} color={colors.info} />
                <Text style={styles.noteText}>
                    ¿Entras con tu cuenta de Google de la escuela? No necesitas contraseña: usa “Continuar con Google”.
                </Text>
            </View>

            <View style={styles.divider} />
            <AuthLink icon="log-in-outline" label="Recordé mi contraseña" onPress={goBack} />
        </AuthShell>
    );
}

function Step({ n, text }: { n: number; text: string }) {
    return (
        <View style={styles.step}>
            <View style={styles.stepNum}><Text style={styles.stepNumText}>{n}</Text></View>
            <Text style={styles.stepText}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    sentBox: {
        flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md,
        borderRadius: radius.sm, backgroundColor: colors.successLight, marginBottom: spacing.lg,
    },
    sentText: { ...typography.presets.body, fontSize: 15, color: colors.text, flex: 1 },
    bold: { fontFamily: fontFor('700'), fontWeight: '700' },
    steps: { gap: spacing.md, marginBottom: spacing.xl },
    step: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    stepNum: {
        width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center',
    },
    stepNumText: { fontSize: 13, fontFamily: fontFor('700'), fontWeight: '700', color: colors.primary },
    stepText: { ...typography.presets.body, fontSize: 15, color: colors.text, flex: 1 },
    secondary: { marginTop: spacing.sm },
    note: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.infoLight, padding: spacing.md, borderRadius: radius.sm, marginTop: spacing.lg },
    noteText: { ...typography.presets.caption, fontSize: 14, color: colors.text, flex: 1 },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.lg },
});
