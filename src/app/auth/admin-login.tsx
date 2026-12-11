import React, { useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AuthShell, AuthError, AuthLink, AuthInlineLink } from '@/components/auth/AuthShell';
import { loginAdmin } from '@/services/authService';
import { isValidEmailFormat } from '@/utils/validators';

/**
 * Acceso para administración (de escuela o de plataforma). No exige correo institucional:
 * el rol se asigna con scripts/schools.js. Tras entrar, el listener de sesión hace el resto.
 */
export default function AdminLogin() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [emailError, setEmailError] = useState<string | undefined>();
    const [loading, setLoading] = useState(false);
    const router = useRouter();
    const passwordRef = useRef<TextInput>(null);

    useFocusEffect(
        useCallback(() => {
            setEmail('');
            setPassword('');
            setShowPassword(false);
            setErrorMsg(null);
            setEmailError(undefined);
            return () => passwordRef.current?.blur();
        }, [])
    );

    const checkEmail = () => {
        if (email.trim() && !isValidEmailFormat(email.trim())) {
            setEmailError('Revisa el correo; debe verse como nombre@dominio.com.');
            return false;
        }
        setEmailError(undefined);
        return true;
    };

    const handleLogin = async () => {
        if (loading) return;
        if (!email.trim() || !password) {
            setErrorMsg('Escribe tu correo y tu contraseña.');
            return;
        }
        if (!checkEmail()) return;
        setErrorMsg(null);
        setLoading(true);
        try {
            const { error } = await loginAdmin(email.trim(), password);
            if (error) setErrorMsg(error);
            else router.replace('/admin/dashboard');
        } catch {
            setErrorMsg('No se pudo iniciar sesión. Revisa tu conexión e intenta de nuevo.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            icon="shield-checkmark"
            title="Administración"
            tagline="Revisa reportes, aprueba a personas externas y consulta las cifras de tu escuela."
            cardTitle="Acceso para administradores"
            cardSubtitle="Solo cuentas con permiso de administración"
            backTo="/auth/login"
        >
            <AuthError message={errorMsg} />

            <AppInput
                label="Correo"
                value={email}
                onChangeText={(t) => { setEmail(t); if (emailError) setEmailError(undefined); }}
                onBlur={checkEmail}
                error={emailError}
                placeholder="admin@escuela.edu.mx"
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
                onSubmitEditing={handleLogin}
                autoCorrect={false}
            />
            <AuthInlineLink
                        label="¿Olvidaste tu contraseña?"
                        onPress={() => router.push({ pathname: '/auth/reset-password', params: { email: email.trim(), from: 'admin' } })}
                    />
                    <AppButton title="Entrar al panel" onPress={handleLogin} loading={loading} />

            <View style={styles.note}>
                <Ionicons name="information-circle-outline" size={18} color={colors.info} />
                <Text style={styles.noteText}>
                    ¿Necesitas acceso? Lo asigna quien administra la plataforma; no se puede solicitar desde la app.
                </Text>
            </View>

            <View style={styles.alt}>
                <AuthLink icon="log-in-outline" label="Entrar como alumno o docente" onPress={() => router.replace('/auth/login')} />
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    note: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.infoLight, padding: spacing.md, borderRadius: radius.sm, marginTop: spacing.lg },
    noteText: { ...typography.presets.caption, fontSize: 14, color: colors.text, flex: 1 },
    alt: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
});
