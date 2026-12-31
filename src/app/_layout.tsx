import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/theme/colors';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useEffect } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Head from 'expo-router/head';
import { fontFor, useAppFonts } from '@/theme/fonts';

function RootLayoutNav() {
    const { user, access, isLoading } = useAuth();
    usePushNotifications();
    const fontsReady = useAppFonts();
    const segments = useSegments();
    const router = useRouter();

    useEffect(() => {
        if (isLoading) return;

        const inAuthGroup = segments[0] === '(auth)' || (segments[0] === 'auth'); // Handle both cases just in case
        const onStatusScreen = segments[0] === 'account-status';
        // loginAdmin inicia sesión antes de revisar el rol: esa pantalla navega por su cuenta
        // (al panel o se queda con el error), así que aquí no se redirige.
        const onAdminLogin = inAuthGroup && (segments as string[])[1] === 'admin-login';

        if (!user) {
            // Not logged in → login
            if (!inAuthGroup) router.replace('/auth/login');
        } else if (onAdminLogin) {
            return;
        } else if (access !== 'active') {
            // Pending / rejected / suspended / expired → explain why instead of failing on every request
            if (!onStatusScreen) router.replace('/account-status');
        } else if (inAuthGroup || onStatusScreen) {
            router.replace('/(tabs)');
        }
    }, [user, access, segments, isLoading]);

    if (isLoading || !fontsReady) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
                <ActivityIndicator accessibilityLabel="Cargando" size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <>
            {Platform.OS === 'web' && (
                <Head>
                    <title>Marketplace ITSUR</title>
                    <meta name="description" content="Marketplace para la comunidad del ITSUR" />
                    <meta name="theme-color" content={colors.surface} />
                    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
                    
                    {/* Safari Home Screen Icon - Standard, Precomposed and Sizes */}
                    <link rel="apple-touch-icon" href="/icon.png" />
                    <link rel="apple-touch-icon-precomposed" href="/icon.png" />
                    <link rel="apple-touch-icon" sizes="180x180" href="/icon.png" />
                    <link rel="apple-touch-icon" sizes="192x192" href="/icon.png" />
                    <link rel="apple-touch-icon" sizes="512x512" href="/icon.png" />
                    
                    {/* Web App Manifest — critical for PWA install + icon */}
                    <link rel="manifest" href="/manifest.json" />
                    
                    {/* Metadatos PWA para Safari */}
                    <meta name="apple-mobile-web-app-capable" content="yes" />
                    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
                    <meta name="apple-mobile-web-app-title" content="Marketplace" />
                    
                    {/* Android PWA */}
                    <meta name="mobile-web-app-capable" content="yes" />
                </Head>
            )}
            <StatusBar style="dark" />
            <Stack
                screenOptions={{
                    // Header plano: superficie blanca + borde de 1px; el título en azul ITSUR
                    headerStyle: { backgroundColor: colors.surface },
                    headerShadowVisible: false,
                    headerTintColor: colors.primary,
                    headerTitleStyle: { fontSize: 17, fontFamily: fontFor('700'), color: colors.text },
                    contentStyle: { backgroundColor: colors.background },
                    headerBackVisible: true,
                    headerBackButtonDisplayMode: 'minimal',
                    animation: Platform.OS === 'android' ? 'slide_from_right' : 'default',
                }}
            >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="auth/login" options={{ headerShown: false }} />
                <Stack.Screen name="auth/register" options={{ headerShown: false, title: 'Crear cuenta' }} />
                <Stack.Screen name="auth/reset-password" options={{ headerShown: false, title: 'Recuperar contraseña' }} />
                <Stack.Screen name="auth/admin-login" options={{ headerShown: false, title: 'Acceso para administradores' }} />
                <Stack.Screen name="profile/edit" options={{ title: 'Editar perfil' }} />
                <Stack.Screen name="products/[id]" options={{ title: 'Producto' }} />
                <Stack.Screen name="products/my-products" options={{ title: 'Mis publicaciones' }} />
                <Stack.Screen name="chat/[chatId]" options={{ headerShown: true }} />
                <Stack.Screen name="transactions/history" options={{ title: 'Mis transacciones' }} />
                <Stack.Screen name="admin/dashboard" options={{ title: 'Administración' }} />
                <Stack.Screen name="admin/reports" options={{ title: 'Reportes' }} />
                <Stack.Screen name="account-status" options={{ headerShown: false }} />
                <Stack.Screen name="auth/register-external" options={{ headerShown: false, title: 'Registro con invitación' }} />
                <Stack.Screen name="invitations" options={{ title: 'Invitar externos' }} />
                <Stack.Screen name="admin/externals" options={{ title: 'Personas externas' }} />
                <Stack.Screen name="notifications" options={{ title: 'Notificaciones' }} />
            </Stack>
        </>
    );
}

export default function RootLayout() {
    return (
        <SafeAreaProvider>
            <AuthProvider>
                <ToastProvider>
                    <RootLayoutNav />
                </ToastProvider>
            </AuthProvider>
        </SafeAreaProvider>
    );
}
