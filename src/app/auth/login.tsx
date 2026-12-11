import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView,
    TouchableOpacity, KeyboardAvoidingView, Platform, TextInput
} from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri, Prompt } from 'expo-auth-session';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { fontFor } from '@/theme/fonts';
import { layout, radius, spacing } from '@/theme/tokens';

// Permite que el auth flow se complete al regresar a la app
WebBrowser.maybeCompleteAuthSession();

// En Expo Go el inicio con Google nativo no funciona (necesita un build propio con su
// esquema y client id). Ahí se entra con correo y contraseña.
const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
// El hook de Google lanza un error si falta el client id de la plataforma; con este
// marcador la pantalla se monta igual y el botón explica qué falta.
const MISSING_CLIENT_ID = 'sin-configurar.apps.googleusercontent.com';

export default function Login() {
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [showEmailLogin, setShowEmailLogin] = useState(IS_EXPO_GO);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const { login, loginWithGoogleWeb, loginWithGoogleNative, isLoading } = useAuth();
    const passwordRef = useRef<TextInput>(null);


    // Configurar Google Auth Request para nativo (iOS/Android)
    // 1. Configuración de URIs
    // En Expo Go necesitamos el Proxy. En producción (build), usamos el esquema nativo.
    const redirectUri = makeRedirectUri({
        scheme: 'marketplace-itsur',
        // preferUniversalRuntime: true // Ayuda con el proxy en algunos casos
    });

    const [request, response, promptAsync] = Google.useAuthRequest({
        // IMPORTANTE: Estos IDs deben ser DISTINTOS en tu .env
        clientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || MISSING_CLIENT_ID,
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || MISSING_CLIENT_ID,
        androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || MISSING_CLIENT_ID,
        // Al usar 'makeRedirectUri' sin parámetros forzados, Expo decidirá si usar Proxy o no
        redirectUri,
        // Forzar selector de cuentas
        prompt: Prompt.SelectAccount,
    });

    // Procesar la respuesta de Google
    useEffect(() => {
        if (response) {
            if (response.type === 'success') {
                const { id_token } = response.params;
                const idToken = id_token || response.authentication?.idToken;
                
                if (idToken) {
                    handleNativeGoogleResult(idToken);
                } else {
                    setErrorMsg('Error al obtener token de Google');
                }
            }
            // Si canceló o falló, no hacemos nada (el usuario puede reintentar)
        }
    }, [response]);

    const handleNativeGoogleResult = async (idToken: string) => {
        setErrorMsg(null);
        const { error } = await loginWithGoogleNative(idToken);
        if (error) {
            setErrorMsg(error);
        }
    };

    useFocusEffect(
        useCallback(() => {
            setErrorMsg(null);
            setEmail('');
            setPassword('');
            setShowPassword(false);
            return () => {
                passwordRef.current?.blur();
            };
        }, [])
    );

    const handleEmailLogin = async () => {
        if (!email || !password) {
            setErrorMsg('Ingresa tu correo y contraseña');
            return;
        }
        setErrorMsg(null);
        const { error } = await login(email.trim(), password);
        if (error) {
            setErrorMsg(error);
        }
    };


    const handleGoogleLogin = async () => {
        setErrorMsg(null);
        if (Platform.OS === 'web') {
            // En web usamos signInWithPopup directamente
            const { error } = await loginWithGoogleWeb();
            if (error) {
                setErrorMsg(error);
            }
        } else {
            // En nativo usamos expo-auth-session
            if (IS_EXPO_GO) {
                setErrorMsg('Google no está disponible en Expo Go. Entra con tu correo y contraseña.');
                setShowEmailLogin(true);
                return;
            }
            const platformId = Platform.OS === 'ios'
                ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
                : process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
            if (!request || !platformId) {
                setErrorMsg('El inicio con Google no está configurado en esta versión. Entra con tu correo y contraseña.');
                setShowEmailLogin(true);
                return;
            }
            promptAsync();
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.root}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                {/* Header block */}
                <View style={styles.header}>
                    <View style={styles.logoCircle}>
                        <Ionicons name="storefront" size={26} color={colors.primary} />
                    </View>
                    <Text style={styles.appName} accessibilityRole="header">Marketplace escolar</Text>
                    <Text style={styles.tagline}>Compra y vende libros, material y servicios con gente de tu escuela.</Text>
                </View>

                {/* Card form */}
                <View style={styles.form}>
                    <View style={styles.formHeader}>
                        <Text style={styles.formTitle} accessibilityRole="header">Iniciar sesión</Text>
                        <Text style={styles.formSubtitle}>Usa tu correo institucional</Text>
                    </View>

                    {errorMsg && (
                        <View style={styles.errorContainer} accessibilityLiveRegion="polite" aria-live="polite">
                            <Ionicons name="alert-circle" size={18} color={colors.error} />
                            <Text style={styles.errorText}>{errorMsg}</Text>
                        </View>
                    )}

                    {!showEmailLogin ? (
                        <>
                            {/* Modo Google (principal) */}
                            <AppButton
                                title="Continuar con Google"
                                onPress={handleGoogleLogin}
                                loading={isLoading}
                                variant="primary"
                                style={styles.googleBtn}
                                icon={<Ionicons name="logo-google" size={20} color={colors.textOnDark} />}
                            />

                            <TouchableOpacity
                                style={styles.toggleBtn}
                                onPress={() => { setShowEmailLogin(true); setErrorMsg(null); }}
                                accessibilityRole="button"
                            >
                                <Ionicons name="mail-outline" size={16} color={colors.primary} />
                                <Text style={styles.toggleBtnText}>Iniciar con correo y contraseña</Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <>
                            {/* Modo Email/Password */}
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
                                blurOnSubmit={false}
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
                                autoComplete={showPassword ? 'off' : 'password'}
                                leftIcon={<Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />}
                                rightIcon={
                                    <Ionicons
                                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                                        size={18}
                                        color={colors.textMuted}
                                    />
                                }
                                onRightIconPress={() => setShowPassword(v => !v)}
                                rightIconLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                returnKeyType="done"
                                onSubmitEditing={handleEmailLogin}
                                autoCorrect={false}
                            />

                            <AppButton
                                title="Iniciar sesión"
                                onPress={handleEmailLogin}
                                loading={isLoading}
                                variant="primary"
                                style={styles.googleBtn}
                            />

                            <TouchableOpacity
                                style={styles.toggleBtn}
                                onPress={() => { setShowEmailLogin(false); setErrorMsg(null); }}
                                accessibilityRole="button"
                            >
                                <Ionicons name="logo-google" size={16} color={colors.primary} />
                                <Text style={styles.toggleBtnText}>Usar Google en su lugar</Text>
                            </TouchableOpacity>
                        </>
                    )}

                    <View style={styles.altAccess}>
                        <Link href="/auth/register-external" asChild>
                            <TouchableOpacity style={styles.linkRow} accessibilityRole="link">
                                <Ionicons name="ticket-outline" size={18} color={colors.primary} />
                                <Text style={styles.linkAction}>¿Sin correo institucional? Regístrate con una invitación</Text>
                            </TouchableOpacity>
                        </Link>
                        <Link href="/auth/admin-login" asChild>
                            <TouchableOpacity style={styles.linkRow} accessibilityRole="link">
                                <Ionicons name="shield-outline" size={18} color={colors.primary} />
                                <Text style={styles.linkAction}>Acceso para administradores</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>
                </View>

                {/* Footer note */}
                <View style={styles.footerRow}>
                    <Ionicons name="shield-checkmark-outline" size={13} color={colors.textMuted} />
                    <Text style={styles.footerNote}>
                        Solo para escuelas registradas y personas invitadas
                    </Text>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    altAccess: {
        marginTop: spacing.lg,
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    root: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.lg,
        paddingBottom: spacing.xxl,
    },

    /* ─── Header ──────────────────────────────────── */
    header: {
        width: '100%',
        maxWidth: layout.maxFormWidth,
        alignItems: 'flex-start',
        paddingTop: spacing.xl,
        paddingBottom: spacing.xl,
    },
    logoCircle: {
        width: 48,
        height: 48,
        borderRadius: radius.sm,
        backgroundColor: colors.accent,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    appName: {
        fontSize: 34,
        fontFamily: fontFor('800'),
        color: colors.primary,
        letterSpacing: -0.8,
        lineHeight: 38,
        marginBottom: spacing.sm,
    },
    tagline: {
        fontSize: 16,
        fontFamily: fontFor('400'),
        color: colors.textSecondary,
        lineHeight: 23,
        maxWidth: 420,
    },

    /* ─── Form card ───────────────────────────────── */
    form: {
        width: '100%',
        maxWidth: layout.maxFormWidth,
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.xl,
        marginBottom: spacing.lg,
    },
    formHeader: {
        marginBottom: 20,
    },
    formTitle: {
        fontSize: 20,
        fontFamily: fontFor('700'),
        color: colors.text,
        marginBottom: 4,
    },
    formSubtitle: {
        ...typography.presets.caption,
        fontSize: 14,
        color: colors.textSecondary,
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: colors.errorLight,
        borderWidth: 1,
        borderColor: colors.error,
        padding: spacing.md,
        borderRadius: radius.sm,
        marginBottom: spacing.lg,
        gap: spacing.sm,
    },
    errorText: {
        ...typography.presets.caption,
        color: colors.error,
        flex: 1,
    },
    googleBtn: {
        marginBottom: 14,
    },
    toggleBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minHeight: 44,
    },
    toggleBtnText: {
        fontSize: 15,
        fontFamily: fontFor('600'),
        color: colors.primary,
    },
    linkRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        minHeight: 44,
    },
    linkAction: {
        flex: 1,
        fontSize: 15,
        fontFamily: fontFor('500'),
        color: colors.primary,
    },

    /* ─── Footer ──────────────────────────────────── */
    footerRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 5,
    },
    footerNote: {
        ...typography.presets.caption,
        color: colors.textSecondary,
        textAlign: 'center',
    },
});
