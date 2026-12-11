import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Image, Linking, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, layout, radius, spacing } from '@/theme/tokens';
import { Role, isAdminRole, canInvite } from '@/types/role';
import { daysUntil } from '@/utils/access';
import { getMyProducts } from '@/services/productService';
import { getSellerReviews } from '@/services/reviewService';
import { subscribeToNotifications } from '@/services/notificationService';
import { showAlert, showConfirm } from '@/utils/crossPlatformAlert';
import { describeRating, formatRating } from '@/utils/text';
import { useTabBarSpace } from '@/hooks/useTabBarSpace';
import { AppButton } from '@/components/ui/AppButton';

const SUPPORT_EMAIL = 'soporte.marketplaceitsur@gmail.com';

const ROLE_LABELS: Record<string, string> = {
    [Role.STUDENT]: 'Estudiante',
    [Role.TEACHER]: 'Docente',
    [Role.EXTERNAL]: 'Persona externa',
    [Role.SCHOOL_ADMIN]: 'Admin. de escuela',
    [Role.ADMIN]: 'Administración de la plataforma',
};

const webPointer = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as ViewStyle;
type PressState = { pressed: boolean; hovered?: boolean; focused?: boolean };

export default function ProfileScreen() {
    const tabBarSpace = useTabBarSpace();
    const { user, school, logout } = useAuth();
    const router = useRouter();

    const [productCount, setProductCount] = useState<number | null>(null);
    const [reviewCount, setReviewCount] = useState<number | null>(null);
    const [avgRating, setAvgRating] = useState<number | null>(null);
    const [unreadNotifs, setUnreadNotifs] = useState(0);

    useEffect(() => {
        if (!user) return;
        getMyProducts(user.id, user.schoolId)
            .then((prods) => setProductCount(prods.length))
            .catch(() => setProductCount(null));
        getSellerReviews(user.id, user.schoolId)
            .then((reviews) => {
                setReviewCount(reviews.length);
                setAvgRating(reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null);
            })
            .catch(() => setReviewCount(null));
        return subscribeToNotifications(user.id, (notifs) => {
            setUnreadNotifs(notifs.filter((n) => !n.isRead).length);
        });
    }, [user]);

    if (!user) return null;

    const roleLabel = ROLE_LABELS[user.role] ?? user.role;
    const initials = user.displayName.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
    const externalDays = user.role === Role.EXTERNAL ? daysUntil(user.expiresAt) : null;

    const handleLogout = async () => {
        const ok = await showConfirm('Cerrar sesión', 'Tendrás que volver a iniciar sesión para usar el marketplace.', 'Cerrar sesión');
        if (ok) logout();
    };

    const handleSupport = async () => {
        const subject = `Ayuda y soporte - Marketplace ${school?.shortName ?? ''}`.trim();
        const body = `Hola equipo de soporte,\n\nDatos de mi cuenta:\n- Nombre: ${user.displayName}\n- Correo: ${user.email}\n- ID: ${user.id}\n\n[Describe tu problema o duda aquí]\n`;
        const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        try {
            if (await Linking.canOpenURL(url)) await Linking.openURL(url);
            else if (Platform.OS === 'web') window.location.href = url;
            else showAlert('No se pudo abrir el correo', `Escríbenos a ${SUPPORT_EMAIL}.`);
        } catch {
            showAlert('No se pudo abrir el correo', `Escríbenos a ${SUPPORT_EMAIL}.`);
        }
    };

    return (
        <ScrollView
            style={styles.root}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
        >
            {/* Identidad */}
            <View style={styles.card}>
                <View style={styles.identity}>
                    <View style={styles.avatar}>
                        {user.photoURL ? (
                            <Image source={{ uri: user.photoURL }} style={styles.avatarImage} accessibilityIgnoresInvertColors />
                        ) : (
                            <Text style={styles.avatarText}>{initials}</Text>
                        )}
                    </View>
                    <View style={styles.identityText}>
                        <Text style={styles.name} accessibilityRole="header" numberOfLines={2}>{user.displayName}</Text>
                        <Text style={styles.email} numberOfLines={1}>{user.email}</Text>
                        <View style={styles.pills}>
                            <View style={styles.pill}>
                                <Text style={styles.pillText}>{roleLabel}{school?.shortName ? ` · ${school.shortName}` : ''}</Text>
                            </View>
                            {user.major ? (
                                <View style={[styles.pill, styles.pillNeutral]}>
                                    <Ionicons name="school-outline" size={12} color={colors.textSecondary} />
                                    <Text style={[styles.pillText, styles.pillTextNeutral]} numberOfLines={1}>{user.major}</Text>
                                </View>
                            ) : null}
                        </View>
                    </View>
                </View>

                {user.bio ? <Text style={styles.bio} numberOfLines={3}>{user.bio}</Text> : null}

                {externalDays != null ? (
                    <View style={[styles.notice, externalDays <= 14 && styles.noticeWarn]}>
                        <Ionicons name="time-outline" size={16} color={externalDays <= 14 ? colors.warning : colors.info} />
                        <Text style={styles.noticeText}>
                            {externalDays > 0
                                ? `Tu acceso como persona externa vence en ${externalDays} ${externalDays === 1 ? 'día' : 'días'}. La administración de la escuela puede renovarlo.`
                                : 'Tu acceso como persona externa venció. Pide a la administración de la escuela que lo renueve.'}
                        </Text>
                    </View>
                ) : null}

                {!user.bio && !user.major ? (
                    <Text style={styles.hint}>Agrega tu carrera y una presentación para que te conozcan quienes te compran.</Text>
                ) : null}

                <AppButton
                    title="Editar perfil"
                    variant="secondary"
                    size="sm"
                    onPress={() => router.push('/profile/edit')}
                    style={styles.editBtn}
                    icon={<Ionicons name="create-outline" size={16} color={colors.primary} />}
                />
            </View>

            {/* Cifras */}
            <View style={styles.stats}>
                <Stat
                    value={productCount != null ? String(productCount) : '—'}
                    label={productCount === 1 ? 'Publicación' : 'Publicaciones'}
                    a11y={productCount != null ? `${productCount} ${productCount === 1 ? 'publicación' : 'publicaciones'}` : 'Publicaciones: sin datos'}
                />
                <Stat
                    value={reviewCount != null ? String(reviewCount) : '—'}
                    label={reviewCount === 1 ? 'Reseña' : 'Reseñas'}
                    a11y={reviewCount != null ? `${reviewCount} ${reviewCount === 1 ? 'reseña' : 'reseñas'}` : 'Reseñas: sin datos'}
                />
                <Stat
                    value={avgRating != null ? formatRating(avgRating) : '—'}
                    label="Calificación"
                    icon={avgRating != null}
                    a11y={avgRating != null ? `Calificación: ${describeRating(avgRating)}` : 'Calificación: sin reseñas todavía'}
                />
            </View>

            {/* Menú */}
            <View style={styles.menuCard}>
                <Text style={styles.menuSection} accessibilityRole="header">Mi actividad</Text>
                <MenuItem icon="cube-outline" label="Mis publicaciones" onPress={() => router.push('/products/my-products')} />
                <MenuItem icon="swap-horizontal-outline" label="Mis transacciones" onPress={() => router.push('/transactions/history')} />
                {canInvite(user.role) ? (
                    <MenuItem icon="person-add-outline" label="Invitar a una persona externa" onPress={() => router.push('/invitations')} />
                ) : null}
                {isAdminRole(user.role) ? (
                    <MenuItem icon="shield-checkmark-outline" label="Administración" onPress={() => router.push('/admin/dashboard')} />
                ) : null}
            </View>

            <View style={styles.menuCard}>
                <Text style={styles.menuSection} accessibilityRole="header">Cuenta</Text>
                <MenuItem
                    icon="notifications-outline"
                    label="Notificaciones"
                    onPress={() => router.push('/notifications')}
                    badge={unreadNotifs > 0 ? (unreadNotifs > 99 ? '99+' : String(unreadNotifs)) : undefined}
                    badgeLabel={unreadNotifs > 0 ? `${unreadNotifs} sin leer` : undefined}
                />
                <MenuItem icon="help-circle-outline" label="Ayuda y soporte" detail="Abre tu correo" onPress={handleSupport} />
                <MenuItem icon="log-out-outline" label="Cerrar sesión" onPress={handleLogout} danger />
            </View>

            <Text style={styles.footer}>Marketplace {school?.shortName ?? ''}</Text>
        </ScrollView>
    );
}

function Stat({ value, label, a11y, icon }: { value: string; label: string; a11y: string; icon?: boolean }) {
    return (
        <View style={styles.stat} accessible accessibilityLabel={a11y}>
            <View style={styles.statValueRow}>
                {icon ? <Ionicons name="star" size={16} color={colors.warning} /> : null}
                <Text style={styles.statValue}>{value}</Text>
            </View>
            <Text style={styles.statLabel}>{label}</Text>
        </View>
    );
}

function MenuItem({ icon, label, detail, onPress, badge, badgeLabel, danger }: {
    icon: keyof typeof Ionicons.glyphMap; label: string; detail?: string; onPress: () => void;
    badge?: string; badgeLabel?: string; danger?: boolean;
}) {
    const tint = danger ? colors.error : colors.primary;
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={[label, badgeLabel, detail].filter(Boolean).join(', ')}
            style={({ pressed, hovered, focused }: PressState) => [
                styles.menuItem, (pressed || hovered) && styles.menuItemActive, focused && focusRing, webPointer,
            ]}
        >
            <View style={[styles.menuIcon, danger && styles.menuIconDanger]}>
                <Ionicons name={icon} size={20} color={tint} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={[styles.menuLabel, danger && { color: colors.error }]}>{label}</Text>
                {detail ? <Text style={styles.menuDetail}>{detail}</Text> : null}
            </View>
            {badge ? (
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                </View>
            ) : null}
            {!danger ? <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /> : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: layout.maxFormWidth + 160, alignSelf: 'center' },

    card: {
        backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
        padding: spacing.lg, gap: spacing.md,
    },
    identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    avatar: {
        width: 72, height: 72, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    },
    avatarImage: { width: '100%', height: '100%' },
    avatarText: { fontSize: 26, fontFamily: fontFor('800'), fontWeight: '800', color: colors.primary },
    identityText: { flex: 1, minWidth: 0, gap: 2 },
    name: { fontSize: 22, lineHeight: 28, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    email: { fontSize: 14, fontFamily: fontFor('400'), color: colors.textSecondary },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
    pill: {
        flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%',
        paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
    },
    pillNeutral: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
    pillText: { fontSize: 12, fontFamily: fontFor('700'), fontWeight: '700', color: colors.primary },
    pillTextNeutral: { color: colors.textSecondary, fontFamily: fontFor('600'), fontWeight: '600', flexShrink: 1 },
    bio: { ...typography.presets.body, fontSize: 15, color: colors.text },
    hint: { ...typography.presets.caption, fontSize: 14, color: colors.textSecondary },
    notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.infoLight },
    noticeWarn: { backgroundColor: colors.warningLight },
    noticeText: { ...typography.presets.caption, fontSize: 14, color: colors.text, flex: 1 },
    editBtn: { alignSelf: 'flex-start' },

    stats: { flexDirection: 'row', gap: spacing.sm },
    stat: {
        flex: 1, alignItems: 'center', paddingVertical: spacing.md, gap: 2,
        backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    },
    statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statValue: { fontSize: 22, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
    statLabel: { ...typography.presets.caption, color: colors.textSecondary },

    menuCard: {
        backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
        paddingVertical: spacing.xs, overflow: 'hidden',
    },
    menuSection: {
        fontSize: 14, fontFamily: fontFor('700'), fontWeight: '700', color: colors.textSecondary,
        paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xs,
    },
    menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 56 },
    menuItemActive: { backgroundColor: colors.surfaceAlt },
    menuIcon: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
    menuIconDanger: { backgroundColor: colors.errorLight },
    menuLabel: { ...typography.presets.bodyMedium, color: colors.text },
    menuDetail: { ...typography.presets.caption, color: colors.textSecondary },
    badge: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    badgeText: { fontSize: 12, fontFamily: fontFor('800'), fontWeight: '800', color: colors.textOnDark },
    footer: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center' },
});
