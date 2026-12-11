import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform, Image, Linking, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { getSafeTopInset, getSafeBottomInset } from '@/utils/pwa';
import { Role, isAdminRole, canInvite } from '@/types/role';
import { daysUntil } from '@/utils/access';
import { getMyProducts } from '@/services/productService';
import { getSellerReviews } from '@/services/reviewService';
import { subscribeToNotifications } from '@/services/notificationService';
import { fontFor } from '@/theme/fonts';
import { showAlert, showConfirm } from '@/utils/crossPlatformAlert';
import { radius, spacing } from '@/theme/tokens';
import { useTabBarSpace } from '@/hooks/useTabBarSpace';

interface MenuItemProps {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    onPress: () => void;
    tint?: string;
    badge?: string;
}

function MenuItem({ icon, label, onPress, tint = colors.primary, badge }: MenuItemProps) {
    return (
        <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={badge ? `${label}, ${badge}` : label}>
            <View style={styles.menuItemIcon}>
                <Ionicons name={icon} size={20} color={tint} />
            </View>
            <Text style={styles.menuItemLabel}>{label}</Text>
            {badge && (
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                </View>
            )}
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </TouchableOpacity>
    );
}

const ROLE_CONFIG: Record<string, { label: string; color: string }> = {
    [Role.STUDENT]: { label: 'Estudiante', color: '#3182CE' },
    [Role.TEACHER]: { label: 'Docente', color: '#6B46C1' },
    [Role.EXTERNAL]: { label: 'Externo', color: '#2C7A7B' },
    [Role.SCHOOL_ADMIN]: { label: 'Admin. de escuela', color: '#C05621' },
    [Role.ADMIN]: { label: 'Administrador', color: '#C05621' },
};

export default function ProfileScreen() {
    const tabBarSpace = useTabBarSpace();
    const { user, school, logout } = useAuth();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const isMobileWeb = Platform.OS === 'web' && width <= 800;

    const [productCount, setProductCount] = useState<number | null>(null);
    const [reviewCount, setReviewCount] = useState<number | null>(null);
    const [avgRating, setAvgRating] = useState<number | null>(null);
    const [unreadNotifs, setUnreadNotifs] = useState(0);

    useEffect(() => {
        if (!user) return;
        // Products count
        getMyProducts(user.id, user.schoolId).then(prods => setProductCount(prods.length));
        // Reviews + avg rating
        getSellerReviews(user.id, user.schoolId).then(reviews => {
            setReviewCount(reviews.length);
            if (reviews.length > 0) {
                const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
                setAvgRating(Math.round(avg * 10) / 10);
            } else {
                setAvgRating(null);
            }
        });
        // Unread notification count
        const unsub = subscribeToNotifications(user.id, (notifs) => {
            setUnreadNotifs(notifs.filter(n => !n.isRead).length);
        });
        return unsub;
    }, [user]);

    if (!user) return null;

    const role = ROLE_CONFIG[user.role] ?? { label: user.role, color: colors.primary };
    const initials = user.displayName
        .split(' ')
        .slice(0, 2)
        .map((w: string) => w[0]?.toUpperCase())
        .join('');

    const handleLogout = async () => {
        const confirmed = await showConfirm('Cerrar sesión', 'Tendrás que volver a iniciar sesión para usar el marketplace.', 'Cerrar sesión');
        if (confirmed) logout();
    };

    const handleSupport = async () => {
        const supportEmail = 'soporte.marketplaceitsur@gmail.com';
        const subject = 'Ayuda y soporte - Marketplace ITSUR';
        const body = `Hola equipo de soporte,\n\n` +
            `Datos del usuario:\n` +
            `- Nombre: ${user.displayName}\n` +
            `- Correo: ${user.email}\n` +
            `- ID: ${user.id}\n\n` +
            `[Describe tu problema o duda aquí]\n\n` +
            `---`;

        const url = `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        
        try {
            const canOpen = await Linking.canOpenURL(url);
            if (canOpen) {
                await Linking.openURL(url);
            } else {
                if (Platform.OS === 'web') {
                    window.location.href = url;
                } else {
                    showAlert('No se pudo abrir el correo', 'Escríbenos a soporte.marketplaceitsur@gmail.com.');
                }
            }
        } catch (error) {
            showAlert('No se pudo abrir el correo', 'Escríbenos a soporte.marketplaceitsur@gmail.com.');
        }
    };

    return (
        <ScrollView 
            style={styles.root} 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
                paddingBottom: tabBarSpace
            }}
        >
            {/* Header banner */}
            <View style={styles.headerBanner}>
                {/* Avatar */}
                <View style={styles.avatarWrapper}>
                    <View style={styles.avatar}>
                        {user.photoURL ? (
                            <Image source={{ uri: user.photoURL }} style={styles.avatarImage} />
                        ) : (
                            <Text style={styles.avatarText}>{initials}</Text>
                        )}
                    </View>
                    <View style={styles.roleBadge}>
                        <Text style={styles.roleBadgeText}>{role.label}</Text>
                    </View>
                </View>
                <Text style={styles.name} accessibilityRole="header">{user.displayName}</Text>
                <Text style={styles.email}>{user.email}</Text>
                {user.role === Role.EXTERNAL && user.expiresAt && (
                    <Text style={styles.email}>Cuenta externa · vigente {daysUntil(user.expiresAt)} días más</Text>
                )}
                
                {user.major ? (
                    <View style={styles.majorBadge}>
                        <Ionicons name="school" size={12} color="rgba(255,255,255,0.9)" />
                        <Text style={styles.majorText}>{user.major}</Text>
                    </View>
                ) : null}
                
                {user.bio ? (
                    <Text style={styles.bio} numberOfLines={2}>{user.bio}</Text>
                ) : null}
            </View>

            {/* Stats row */}
            <View style={styles.statsRow}>
                <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                        {productCount !== null ? productCount : '—'}
                    </Text>
                    <Text style={styles.statLabel}>Publicaciones</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                        {reviewCount !== null ? reviewCount : '—'}
                    </Text>
                    <Text style={styles.statLabel}>Reseñas</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                    <View style={styles.statRatingRow}>
                        {avgRating != null && (
                            <Ionicons name="star" size={16} color={colors.accent} />
                        )}
                        <Text style={styles.statValue}>
                            {avgRating != null ? avgRating.toFixed(1) : '—'}
                        </Text>
                    </View>
                    <Text style={styles.statLabel}>Valoración</Text>
                </View>
            </View>

            {/* Menu items */}
            <View style={styles.menuCard}>
                <Text style={styles.menuSection} accessibilityRole="header">Mi actividad</Text>
                <MenuItem
                    icon="cube-outline"
                    label="Mis publicaciones"
                    onPress={() => router.push('/products/my-products')}
                />
                <MenuItem
                    icon="swap-horizontal-outline"
                    label="Mis transacciones"
                    onPress={() => router.push('/transactions/history')}
                />
                {canInvite(user.role) && (
                    <MenuItem
                        icon="person-add-outline"
                        label="Invitar a un externo"
                        onPress={() => router.push('/invitations')}
                    />
                )}
                {isAdminRole(user.role) && (
                    <MenuItem
                        icon="shield-checkmark-outline"
                        label="Administración"
                        tint={colors.warning}
                        onPress={() => router.push('/admin/dashboard')}
                        badge="Admin"
                    />
                )}
            </View>

            <View style={styles.menuCard}>
                <Text style={styles.menuSection} accessibilityRole="header">Cuenta</Text>
                <MenuItem
                    icon="person-outline"
                    label="Editar perfil"
                    onPress={() => router.push('/profile/edit')}
                />
                <MenuItem
                    icon="notifications-outline"
                    label="Notificaciones"
                    onPress={() => router.push('/notifications')}
                    badge={unreadNotifs > 0 ? String(unreadNotifs) : undefined}
                />
                <MenuItem
                    icon="help-circle-outline"
                    label="Ayuda y soporte"
                    onPress={handleSupport}
                />
            </View>

            {/* Logout */}
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="log-out-outline" size={20} color={colors.error} />
                <Text style={styles.logoutText}>Cerrar sesión</Text>
            </TouchableOpacity>

            <Text style={styles.versionText}>Marketplace {school?.shortName ?? ''}</Text>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: colors.background,
    },
    headerBanner: {
        backgroundColor: colors.primary,
        alignItems: 'center',
        paddingTop: spacing.xl,
        paddingBottom: spacing.xxl + spacing.sm,
        paddingHorizontal: spacing.xl,
    },
    avatarWrapper: {
        alignItems: 'center',
        marginBottom: 12,
    },
    avatar: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderWidth: 3,
        borderColor: 'rgba(255,255,255,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    avatarImage: {
        width: '100%',
        height: '100%',
    },
    avatarText: {
        fontSize: 32,
        fontWeight: '800',
        fontFamily: fontFor('800'),
        color: '#fff',
        letterSpacing: 1,
    },
    roleBadge: {
        marginTop: -12,
        paddingHorizontal: spacing.md,
        paddingVertical: 3,
        borderRadius: radius.pill,
        borderWidth: 2,
        borderColor: colors.primary,
        backgroundColor: colors.accent,
    },
    roleBadgeText: {
        fontSize: 12,
        fontFamily: fontFor('700'),
        color: colors.primary,
    },
    name: {
        fontSize: 22,
        fontFamily: fontFor('800'),
        color: colors.textOnDark,
        marginBottom: 4,
    },
    email: {
        fontSize: 14,
        fontFamily: fontFor('400'),
        color: 'rgba(255,255,255,0.82)',
        marginBottom: spacing.sm,
    },
    majorBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        marginBottom: 10,
    },
    majorText: {
        fontSize: 12,
        fontWeight: '600',
        fontFamily: fontFor('600'),
        color: '#fff',
    },
    bio: {
        fontSize: 14,
        fontFamily: fontFor('400'),
        color: 'rgba(255,255,255,0.88)',
        textAlign: 'center',
        maxWidth: 420,
    },
    statsRow: {
        flexDirection: 'row',
        backgroundColor: colors.surface,
        marginHorizontal: spacing.lg,
        marginTop: -spacing.xl,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        paddingVertical: spacing.lg,
        justifyContent: 'space-around',
        marginBottom: spacing.lg,
    },
    statItem: { alignItems: 'center' },
    statRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    statValue: {
        fontSize: 22,
        fontFamily: fontFor('800'),
        color: colors.text,
        fontVariant: ['tabular-nums'],
    },
    statLabel: {
        ...typography.presets.caption,
        color: colors.textSecondary,
        marginTop: 2,
    },
    statDivider: {
        width: 1,
        backgroundColor: colors.border,
    },
    menuCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        marginHorizontal: spacing.lg,
        marginBottom: spacing.lg,
        paddingVertical: spacing.xs,
    },
    menuSection: {
        fontSize: 14,
        fontFamily: fontFor('700'),
        color: colors.textSecondary,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.xs,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        minHeight: 52,
        gap: spacing.md,
    },
    menuItemIcon: {
        width: 36,
        height: 36,
        borderRadius: radius.sm,
        backgroundColor: colors.primaryTint,
        justifyContent: 'center',
        alignItems: 'center',
    },
    menuItemLabel: {
        flex: 1,
        ...typography.presets.bodyMedium,
        color: colors.text,
    },
    badge: {
        backgroundColor: colors.accent,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: radius.pill,
    },
    badgeText: {
        fontSize: 12,
        fontFamily: fontFor('700'),
        color: colors.primary,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        marginHorizontal: spacing.lg,
        marginBottom: spacing.md,
        minHeight: 48,
        borderRadius: radius.sm,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    logoutText: {
        ...typography.presets.bodyMedium,
        color: colors.error,
        fontFamily: fontFor('600'),
    },
    versionText: {
        ...typography.presets.caption,
        color: colors.textMuted,
        textAlign: 'center',
        paddingBottom: 32,
    },
});
