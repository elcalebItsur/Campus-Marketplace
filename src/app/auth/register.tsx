import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { radius, spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AuthShell, AuthError, AuthLink } from '@/components/auth/AuthShell';
import { useGoogleSignIn } from '@/hooks/useGoogleSignIn';
import { useAuth } from '@/context/AuthContext';

const STEPS: { icon: ComponentProps<typeof Ionicons>['name']; title: string; body: string }[] = [
    { icon: 'logo-google', title: 'Entra con tu cuenta de Google de la escuela', body: 'Por ejemplo, tu.correo@alumnos.escuela.edu.mx.' },
    { icon: 'school-outline', title: 'Reconocemos tu escuela', body: 'Tu escuela y si eres alumno o docente salen del dominio de tu correo.' },
    { icon: 'checkmark-circle-outline', title: 'Listo, ya puedes comprar y vender', body: 'No necesitas otra contraseña.' },
];

/**
 * Registro de miembros: no hay formulario. La cuenta se crea la primera vez que alguien entra
 * con Google usando un correo de una escuela registrada (así se comprueba que el correo es suyo).
 */
export default function Register() {
    const google = useGoogleSignIn();
    const { isLoading } = useAuth();
    const router = useRouter();

    return (
        <AuthShell
            icon="person-add"
            title="Crea tu cuenta"
            tagline="Las cuentas de alumnos y docentes se crean con el correo institucional, sin formularios."
            cardTitle="Cómo funciona"
            backTo="/auth/login"
            footer={<Text style={styles.footerNote}>Solo para escuelas registradas y personas invitadas</Text>}
        >
            <View style={styles.steps} role="list">
                {STEPS.map((s, i) => (
                    <View key={s.title} style={styles.step} role="listitem" accessibilityLabel={`Paso ${i + 1}: ${s.title}. ${s.body}`}>
                        <View style={styles.stepIcon}>
                            <Ionicons name={s.icon} size={18} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.stepTitle}>{s.title}</Text>
                            <Text style={styles.stepBody}>{s.body}</Text>
                        </View>
                    </View>
                ))}
            </View>

            <AuthError message={google.error} />

            {google.available ? (
                <AppButton
                    title="Crear cuenta con Google"
                    onPress={google.signIn}
                    loading={isLoading || google.busy}
                    icon={<Ionicons name="logo-google" size={20} color={colors.textOnDark} />}
                />
            ) : (
                <View style={styles.notice}>
                    <Ionicons name="information-circle-outline" size={18} color={colors.info} />
                    <Text style={styles.noticeText}>
                        {google.unavailableReason} Crea tu cuenta desde la versión web o desde la app instalada.
                    </Text>
                </View>
            )}

            <View style={styles.alt}>
                <AuthLink icon="ticket-outline" label="¿Sin correo institucional? Regístrate con una invitación" onPress={() => router.push('/auth/register-external')} />
                <AuthLink icon="log-in-outline" label="¿Ya tienes cuenta? Inicia sesión" onPress={() => router.replace('/auth/login')} />
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    steps: { gap: spacing.lg, marginBottom: spacing.xl },
    step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
    stepIcon: {
        width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center',
    },
    stepTitle: { ...typography.presets.bodyMedium, color: colors.text, fontFamily: fontFor('600'), fontWeight: '600' },
    stepBody: { ...typography.presets.caption, fontSize: 14, color: colors.textSecondary, marginTop: 2 },
    notice: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.infoLight, padding: spacing.md, borderRadius: radius.sm },
    noticeText: { ...typography.presets.caption, fontSize: 14, color: colors.text, flex: 1 },
    alt: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
    footerNote: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center' },
});
