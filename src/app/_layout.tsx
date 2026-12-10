import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/theme/colors';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { useEffect } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Head from 'expo-router/head';

function RootLayoutNav() {
    const { user, access, isLoading } = useAuth();
    const segments = useSegments();
    const router = useRouter();

    useEffect(() => {
        if (isLoading) return;

        const inAuthGroup = segments[0] === '(auth)' || (segments[0] === 'auth'); // Handle both cases just in case
        const onStatusScreen = segments[0] === 'account-status';

        if (!user) {
            // Not logged in → login
            if (!inAuthGroup) router.replace('/auth/login');
        } else if (access !== 'active') {
            // Pending / rejected / suspended / expired → explain why instead of failing on every request
            if (!onStatusScreen) router.replace('/account-status');
        } else if (inAuthGroup || onStatusScreen) {
            router.replace('/(tabs)');
        }
    }, [user, access, segments, isLoading]);

    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <>
            {Platform.OS === 'web' && (
                <Head>
                    <title>Marketplace ITSUR</title>
                    <meta name="description" content="Marketplace para la comunidad del ITSUR" />
                    <meta name="theme-color" content={colors.primary} />
                    <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
                    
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
                    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
                    <meta name="apple-mobile-web-app-title" content="Marketplace" />
                    
                    {/* Android PWA */}
                    <meta name="mobile-web-app-capable" content="yes" />
                </Head>
            )}
            <StatusBar style="light" />
            <Stack
                screenOptions={{
                    headerStyle: {
                        backgroundColor: colors.primary,
                        ...Platform.select({
                            android: { elevation: 0 },
                            ios: { shadowOpacity: 0 },
                        }),
                    },
                    headerTintColor: colors.surface,
                    headerTitleStyle: {
                        fontWeight: '700',
                        fontSize: 18,
                    },
                    contentStyle: {
                        backgroundColor: colors.background,
                    },
                    headerBackVisible: true,
                    animation: Platform.OS === 'android' ? 'slide_from_right' : 'default',
                }}
            >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="auth/login" options={{ headerShown: false }} />
                <Stack.Screen
                    name="auth/register"
                    options={{
                        title: 'Crear Cuenta',
                        headerStyle: { backgroundColor: colors.primary },
                        headerTintColor: colors.textOnDark,
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />

                <Stack.Screen
                    name="products/[id]"
                    options={{
                        title: 'Detalle',
                        headerStyle: { backgroundColor: colors.primary },
                        headerTintColor: colors.textOnDark,
                    }}
                />
                <Stack.Screen
                    name="products/my-products"
                    options={{ title: 'Mis Publicaciones' }}
                />
                <Stack.Screen
                    name="chat/[chatId]"
                    options={{ headerShown: true }} 
                />
                <Stack.Screen
                    name="transactions/history"
                    options={{
                        title: 'Mis Transacciones',
                        headerStyle: { backgroundColor: colors.primary },
                        headerTintColor: colors.textOnDark,
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
                <Stack.Screen
                    name="admin/dashboard"
                    options={{
                        title: 'Panel Admin',
                        headerStyle: { backgroundColor: colors.warning },
                        headerTintColor: '#fff',
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
                <Stack.Screen
                    name="admin/reports"
                    options={{
                        title: 'Gestionar Reportes',
                        headerStyle: { backgroundColor: colors.warning },
                        headerTintColor: '#fff',
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
                <Stack.Screen name="account-status" options={{ headerShown: false }} />
                <Stack.Screen
                    name="auth/register-external"
                    options={{
                        title: 'Registro con invitación',
                        headerStyle: { backgroundColor: colors.primary },
                        headerTintColor: colors.textOnDark,
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
                <Stack.Screen
                    name="invitations"
                    options={{
                        title: 'Invitar externos',
                        headerStyle: { backgroundColor: colors.primary },
                        headerTintColor: colors.textOnDark,
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
                <Stack.Screen
                    name="admin/externals"
                    options={{
                        title: 'Personas externas',
                        headerStyle: { backgroundColor: colors.warning },
                        headerTintColor: '#fff',
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
                <Stack.Screen
                    name="notifications"
                    options={{
                        title: 'Notificaciones',
                        headerStyle: { backgroundColor: colors.primary },
                        headerTintColor: colors.textOnDark,
                        headerTitleStyle: { fontWeight: '700' },
                    }}
                />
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
