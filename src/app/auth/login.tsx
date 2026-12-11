import React, { useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AuthShell, AuthError, AuthLink, AuthInlineLink } from '@/components/auth/AuthShell';
import { useGoogleSignIn } from '@/hooks/useGoogleSignIn';

export default function Login() {
    const google = useGoogleSignIn();
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [showEmailLogin, setShowEmailLogin] = useState(!google.available);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const { login, isLoading } = useAuth();
    const router = useRouter();
    const passwordRef = useRef<TextInput>(null);

    useFocusEffect(
        useCallback(() => {
            setErrorMsg(null);
            google.clearError();
            setEmail('');
            setPassword('');
            setShowPassword(false);
            return () => passwordRef.current?.blur();
        }, [])
    );

    const handleEmailLogin = async () => {
        if (!email.trim() || !password) {
            setErrorMsg('Escribe tu correo y tu contraseña.');
            return;
        }
        setErrorMsg(null);
        const { error } = await login(email.trim(), password);
        if (error) setErrorMsg(error);
    };

    const handleGoogle = async () => {
        setErrorMsg(null);
        await google.signIn();
        if (!google.available) setShowEmailLogin(true);
    };

    return (
        <AuthShell
            title="Marketplace escolar"
            tagline="Compra y vende libros, material y servicios con gente de tu escuela."
            cardTitle="Iniciar sesión"
            cardSubtitle="Usa tu correo institucional"
            footer={
                <View style={styles.footerRow}>
                    <Ionicons name="shield-checkmark-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.footerNote}>Solo para escuelas registradas y personas invitadas</Text>
                </View>
            }
        >
            <AuthError message={errorMsg ?? google.error} />

            {!showEmailLogin ? (
                <>
                    <AppButton
                        title="Continuar con Google"
                        onPress={handleGoogle}
                        loading={isLoading || google.busy}
                        icon={<Ionicons name="logo-google" size={20} color={colors.textOnDark} />}
                    />
                    <AppButton
                        title="Iniciar con correo y contraseña"
                        variant="ghost"
                        onPress={() => { setShowEmailLogin(true); setErrorMsg(null); google.clearError(); }}
                        icon={<Ionicons name="mail-outline" size={18} color={colors.primary} />}
                        style={styles.secondary}
                    />
                </>
            ) : (
                <>
                    <AppInput
                        label="Correo institucional"
                        value={email}
                        onChangeText={setEmail}
                        placeholder="tu.correo@escuela.edu.mx"
                        autoCapitalize="none"
                        keyboardType="email-address"
                        textContentType="emailAddress"
                        autoComplete="email"
                        leftIcon={<Ionicons name="mail-outline" size={18} color={colors.textMuted} />}
                        returnKeyType="next"
                        onSubmitEditing={() => passwordRef.current?.focus()}
                        autoCorrect={false}
                    />
                    <AppInput
                        ref={passwordRef}
                        label="Contraseña"
                        value={password}
                        onChangeText={setPassword}
                        placeholder="••••••••"
                        secureTextEntry={!showPassword}
                        textContentType={showPassword ? 'none' : 'password'}
                        autoComplete="current-password"
                        leftIcon={<Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />}
                        rightIcon={<Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />}
                        onRightIconPress={() => setShowPassword((v) => !v)}
                        rightIconLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        returnKeyType="done"
                        onSubmitEditing={handleEmailLogin}
                        autoCorrect={false}
                    />
                    <AuthInlineLink
                        label="¿Olvidaste tu contraseña?"
                        onPress={() => router.push({ pathname: '/auth/reset-password', params: { email: email.trim(), from: 'login' } })}
                    />
                    <AppButton title="Iniciar sesión" onPress={handleEmailLogin} loading={isLoading} />
                    {google.available ? (
                        <AppButton
                            title="Usar Google en su lugar"
                            variant="ghost"
                            onPress={() => { setShowEmailLogin(false); setErrorMsg(null); }}
                            icon={<Ionicons name="logo-google" size={18} color={colors.primary} />}
                            style={styles.secondary}
                        />
                    ) : null}
                </>
            )}

            <View style={styles.altAccess}>
                <AuthLink icon="person-add-outline" label="¿Primera vez? Así creas tu cuenta" onPress={() => router.push('/auth/register')} />
                <AuthLink icon="ticket-outline" label="¿Sin correo institucional? Regístrate con una invitación" onPress={() => router.push('/auth/register-external')} />
                <AuthLink icon="shield-outline" label="Acceso para administradores" onPress={() => router.push('/auth/admin-login')} />
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    secondary: { marginTop: spacing.sm },
    altAccess: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
    footerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
    footerNote: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center' },
});
