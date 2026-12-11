import React, { useEffect, useState } from 'react';
import { Tabs, useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet, Platform, useWindowDimensions, Pressable, Linking } from 'react-native';
import { colors } from '@/theme/colors';
import { FloatingTabBar } from '@/components/navigation/FloatingTabBar';
import { layout, radius } from '@/theme/tokens';
import { useAuth } from '@/context/AuthContext';
import { subscribeToChats } from '@/services/chatService';
import { subscribeToNotifications } from '@/services/notificationService';
import { Chat } from '@/types/chat';
import { AppNotification } from '@/types/notification';
import { fontFor } from '@/theme/fonts';

export default function TabLayout() {
    const { user, school } = useAuth();
    const [totalUnreadChats, setTotalUnreadChats] = useState(0);
    const [unreadNotifs, setUnreadNotifs] = useState(0);

    const { width } = useWindowDimensions();
    const isDesktopWeb = Platform.OS === 'web' && width > layout.desktopBreakpoint;
    const router = useRouter();
    const segments = useSegments();
    const currentTab = segments[segments.length - 1];

    useEffect(() => {
        if (!user) return;

        const unsubChats = subscribeToChats(user.id, (chats: Chat[]) => {
            const count = chats
                .filter(c => c.lastSenderId !== user.id)
                .reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
            setTotalUnreadChats(count);
        });

        const unsubNotifs = subscribeToNotifications(user.id, (notifs: AppNotification[]) => {
            const count = notifs.filter(n => !n.isRead).length;
            setUnreadNotifs(count);
        });

        return () => {
            unsubChats();
            unsubNotifs();
        };
    }, [user]);

    const SidebarItem = ({ icon, label, focused, badge, onPress }: { icon: string; label: string; focused?: boolean; badge?: number; onPress: () => void }) => (
        <Pressable
            style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
                styles.sidebarItem,
                hovered && !focused && styles.sidebarItemHover,
                pressed && styles.sidebarItemPressed,
                focused && styles.sidebarItemActive,
            ]}
            onPress={onPress}
            accessibilityRole="link"
            accessibilityState={{ selected: !!focused }}
            accessibilityLabel={badge && badge > 0 ? `${label}, ${badge} sin leer` : label}
        >
            <View style={styles.sidebarIconWrap}>
                <Ionicons name={(focused ? icon : `${icon}-outline`) as any} size={22} color={focused ? colors.primary : colors.textSecondary} />
                {badge && badge > 0 ? (
                    <View style={styles.sidebarBadge}>
                        <Text style={styles.sidebarBadgeText}>{badge > 9 ? '9+' : badge}</Text>
                    </View>
                ) : null}
            </View>
            <Text style={[styles.sidebarLabel, focused && styles.sidebarLabelActive]}>{label}</Text>
        </Pressable>
    );

    // ─── Una sola barra para iOS, Android, Expo Go, navegador y PWA ───────────
    // (antes iOS usaba NativeTabs, experimental y distinto al resto; ver FloatingTabBar)
    const content = (
        <Tabs
            tabBar={(props) => <FloatingTabBar {...props} />}
            screenOptions={{
                headerShown: true,
                headerStyle: { backgroundColor: colors.surface },
                headerShadowVisible: false,
                headerTintColor: colors.primary,
                headerTitleStyle: { fontSize: 17, fontFamily: fontFor('700'), color: colors.text },
                // La barra flotante es absoluta: cada pantalla reserva su espacio con useTabBarSpace()
                tabBarStyle: { position: 'absolute' },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Marketplace',
                    headerShown: false,
                    tabBarLabel: 'Inicio',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons
                            name={focused ? 'home' : 'home-outline'}
                            size={24}
                            color={color}
                        />
                    ),
                }}
            />
            <Tabs.Screen
                name="publish"
                options={{
                    title: 'Nueva publicación',
                    // En escritorio la pantalla ya trae su propio título ("Vender algo")
                    headerShown: !isDesktopWeb,
                    tabBarLabel: 'Vender',
                    tabBarIcon: ({ focused }) => (
                        <View style={[styles.publishIcon, focused && styles.publishIconActive]}>
                            <Ionicons name="add" size={22} color={colors.primary} />
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="chats"
                options={{
                    title: 'Chats',
                    tabBarLabel: 'Chats',
                    tabBarBadge: totalUnreadChats > 0 ? totalUnreadChats : undefined,
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'chatbubbles' : 'chatbubbles-outline'} size={24} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Mi perfil',
                    tabBarLabel: 'Perfil',
                    tabBarBadge: unreadNotifs > 0 ? unreadNotifs : undefined,
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color} />
                    ),
                }}
            />
        </Tabs>
    );

    if (isDesktopWeb) {
        return (
            <View style={styles.webContainer}>
                <View style={styles.sidebar}>
                    <View style={styles.sidebarHeader}>
                        <View style={styles.logoWrap}>
                            <Ionicons name="storefront" size={24} color="#fff" />
                        </View>
                        <View>
                            <Text style={styles.logoText}>Marketplace</Text>
                            <Text style={styles.logoSubtext}>{school?.shortName ?? ''}</Text>
                        </View>
                    </View>

                    <View style={styles.sidebarContent}>
                        <SidebarItem
                            icon="home"
                            label="Inicio"
                            focused={currentTab === 'index' || currentTab === '(tabs)'}
                            onPress={() => router.push('/(tabs)' as any)}
                        />
                        <SidebarItem
                            icon="notifications"
                            label="Notificaciones"
                            focused={currentTab === 'notifications'}
                            onPress={() => router.push('/notifications' as any)}
                        />
                        <SidebarItem
                            icon="add-circle"
                            label="Vender"
                            focused={currentTab === 'publish'}
                            onPress={() => router.push('/(tabs)/publish' as any)}
                        />
                        <SidebarItem
                            icon="chatbubbles"
                            label="Chats"
                            focused={currentTab === 'chats'}
                            badge={totalUnreadChats}
                            onPress={() => router.push('/(tabs)/chats' as any)}
                        />
                        <SidebarItem
                            icon="person"
                            label="Mi perfil"
                            focused={currentTab === 'profile'}
                            badge={unreadNotifs}
                            onPress={() => router.push('/(tabs)/profile' as any)}
                        />
                        
                        <View style={styles.sidebarDivider} />
                        
                        <SidebarItem
                            icon="help-circle"
                            label="Ayuda y soporte"
                            onPress={() => {
                                const supportEmail = 'soporte.marketplaceitsur@gmail.com';
                                const subject = `Ayuda y soporte - Marketplace ${school?.shortName ?? ''}`.trim();
                                const body = `Hola equipo de soporte,\n\n` +
                                    `Datos del usuario:\n` +
                                    `- Nombre: ${user?.displayName || 'N/A'}\n` +
                                    `- Correo: ${user?.email || 'N/A'}\n` +
                                    `- ID: ${user?.id || 'N/A'}\n\n` +
                                    `[Describe tu problema o duda aquí]\n\n` +
                                    `---`;
                                Linking.openURL(`mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
                            }}
                        />
                    </View>

                    <View style={styles.sidebarFooter}>
                        <Text style={styles.footerText}>© 2026 Marketplace {school?.shortName ?? ''}</Text>
                        <Text style={styles.footerSubtext}>v2.0.1</Text>
                    </View>
                </View>
                <View style={styles.webMainContent}>
                    {content}
                </View>
            </View>
        );
    }

    return content;
}

const styles = StyleSheet.create({
    webContainer: {
        flex: 1,
        flexDirection: 'row',
        backgroundColor: colors.background,
    },
    sidebar: {
        width: 280,
        backgroundColor: colors.surface,
        borderRightWidth: 1,
        borderRightColor: colors.border,
        paddingVertical: 32,
        paddingHorizontal: 20,
        justifyContent: 'space-between',
    },
    sidebarHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        marginBottom: 48,
        paddingHorizontal: 8,
    },
    logoWrap: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    logoText: {
        fontSize: 18,
        fontWeight: '800',
        fontFamily: fontFor('800'),
        color: colors.primary,
        letterSpacing: -0.5,
    },
    logoSubtext: {
        fontSize: 12,
        fontWeight: '700',
        fontFamily: fontFor('700'),
        color: colors.textMuted,
        marginTop: -2,
    },
    sidebarContent: {
        flex: 1,
        gap: 8,
    },
    sidebarItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderRadius: radius.sm,
        gap: 12,
    },
    sidebarItemHover: {
        backgroundColor: colors.background,
    },
    sidebarItemPressed: {
        backgroundColor: colors.border,
    },
    sidebarItemActive: {
        backgroundColor: colors.primaryTint,
    },
    sidebarIconWrap: {
        width: 24,
        alignItems: 'center',
    },
    sidebarLabel: {
        fontSize: 15,
        fontWeight: '600',
        fontFamily: fontFor('600'),
        color: colors.textSecondary,
    },
    sidebarLabelActive: {
        color: colors.primary,
        fontWeight: '700',
        fontFamily: fontFor('700'),
    },
    sidebarDivider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: 12,
        marginHorizontal: 12,
        opacity: 0.6,
    },
    sidebarBadge: {
        position: 'absolute',
        top: -8,
        right: -10,
        backgroundColor: colors.error,
        borderRadius: 10,
        minWidth: 18,
        height: 18,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
    },
    sidebarBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '800',
        fontFamily: fontFor('800'),
    },
    sidebarFooter: {
        paddingTop: 20,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingHorizontal: 8,
    },
    footerText: {
        fontSize: 12,
        fontWeight: '600',
        fontFamily: fontFor('600'),
        color: colors.textMuted,
    },
    footerSubtext: {
        fontSize: 12,
        fontFamily: fontFor(),
        color: colors.textMuted,
        opacity: 0.7,
        marginTop: 2,
    },
    webMainContent: {
        flex: 1,
    },
    // Vender: la única acción con relleno dorado de la barra (flat, sin sombra)
    publishIcon: {
        width: 34,
        height: 26,
        borderRadius: radius.pill,
        backgroundColor: colors.accent,
        justifyContent: 'center',
        alignItems: 'center',
    },
    publishIconActive: {
        borderWidth: 2,
        borderColor: colors.primary,
    },
});
