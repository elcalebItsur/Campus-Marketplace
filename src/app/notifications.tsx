/**
 * Notificaciones: agrupadas por día, con estado leído/no leído y acceso al contenido relacionado.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, SectionList, Pressable, ActivityIndicator, Platform, ViewStyle } from 'react-native';
import { useRouter, Stack, Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';
import { AppNotification, NotificationType } from '@/types/notification';
import { subscribeToNotifications, markNotificationRead, markAllNotificationsRead } from '@/services/notificationService';
import { EmptyState } from '@/components/ui/EmptyState';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { formatDayLabel, formatRelativeTime } from '@/utils/date';
import { notificationRoute } from '@/utils/notificationRoute';
import { PushPermissionCard } from '@/components/notifications/PushPermissionCard';

const TYPE_CONFIG: Record<NotificationType, { icon: keyof typeof Ionicons.glyphMap; fg: string; bg: string; label: string }> = {
    message: { icon: 'chatbubble-outline', fg: colors.primary, bg: colors.primaryTint, label: 'Mensaje' },
    sold: { icon: 'pricetag-outline', fg: colors.primary, bg: colors.accentLight, label: 'Venta' },
    confirmed: { icon: 'checkmark-circle-outline', fg: colors.success, bg: colors.successLight, label: 'Compra confirmada' },
    report_resolved: { icon: 'flag-outline', fg: colors.warning, bg: colors.warningLight, label: 'Reporte' },
    general: { icon: 'information-circle-outline', fg: colors.textSecondary, bg: colors.backgroundAlt, label: 'Aviso' },
};

export default function NotificationsScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const bottomSpace = useBottomSpace();
    const [notifs, setNotifs] = useState<AppNotification[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        return subscribeToNotifications(user.id, (data) => {
            setNotifs(data);
            setLoading(false);
        });
    }, [user]);

    const sections = useMemo(() => {
        const groups = new Map<string, AppNotification[]>();
        for (const n of notifs) {
            const key = formatDayLabel(new Date(n.createdAt));
            groups.set(key, [...(groups.get(key) ?? []), n]);
        }
        return Array.from(groups, ([title, data]) => ({ title, data }));
    }, [notifs]);

    const unreadCount = notifs.filter((n) => !n.isRead).length;

    const open = async (n: AppNotification) => {
        if (!n.isRead) markNotificationRead(n.id);
        const route = notificationRoute(n.type, n.relatedId);
        if (route) router.push(route as Href);
    };

    const markAll = unreadCount > 0 ? (
        <Pressable
            onPress={() => user && markAllNotificationsRead(user.id)}
            accessibilityRole="button"
            accessibilityLabel={`Marcar las ${unreadCount} como leídas`}
            hitSlop={8}
            style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.6 }]}
        >
            <Ionicons name="checkmark-done" size={20} color={colors.primary} />
            <Text style={styles.headerBtnText}>Leer todas</Text>
        </Pressable>
    ) : null;

    return (
        <View style={styles.root}>
            <Stack.Screen options={{ title: 'Notificaciones', headerRight: () => markAll }} />
            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando notificaciones" />
                </View>
            ) : notifs.length === 0 ? (
                <EmptyState
                    icon="notifications-outline"
                    title="Estás al día"
                    body="Aquí te avisamos de mensajes nuevos, ventas y compras confirmadas."
                />
            ) : (
                <SectionList
                    sections={sections}
                    keyExtractor={(n) => n.id}
                    stickySectionHeadersEnabled={false}
                    ListHeaderComponent={<PushPermissionCard />}
                    contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
                    renderSectionHeader={({ section }) => (
                        <Text style={styles.sectionTitle} accessibilityRole="header">{section.title}</Text>
                    )}
                    renderItem={({ item, index, section }) => (
                        <NotificationRow
                            n={item}
                            first={index === 0}
                            last={index === section.data.length - 1}
                            onPress={() => open(item)}
                        />
                    )}
                />
            )}
        </View>
    );
}

function NotificationRow({ n, first, last, onPress }: { n: AppNotification; first: boolean; last: boolean; onPress: () => void }) {
    const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.general;
    const [focused, setFocused] = useState(false);
    const time = formatRelativeTime(new Date(n.createdAt));
    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="button"
            accessibilityLabel={`${n.isRead ? '' : 'Sin leer. '}${cfg.label}: ${n.title}. ${n.body}. ${time}`}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.row,
                first && styles.rowFirst,
                last && styles.rowLast,
                !last && styles.rowDivider,
                hovered && styles.rowHover,
                pressed && styles.rowPressed,
                focused && focusRing,
                webTransition,
            ]}
        >
            <View style={[styles.icon, { backgroundColor: cfg.bg }]}>
                <Ionicons name={cfg.icon} size={20} color={cfg.fg} />
            </View>
            <View style={styles.text}>
                <View style={styles.titleRow}>
                    <Text style={[styles.title, !n.isRead && styles.titleUnread]} numberOfLines={1}>{n.title}</Text>
                    <Text style={styles.time}>{time}</Text>
                </View>
                <Text style={styles.body} numberOfLines={2}>{n.body}</Text>
            </View>
            {!n.isRead ? <View style={styles.dot} /> : null}
        </Pressable>
    );
}

const webTransition = (Platform.OS === 'web' ? { transitionProperty: 'background-color', transitionDuration: '150ms', cursor: 'pointer' } : {}) as ViewStyle;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    list: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
    headerBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, marginRight: Platform.OS === 'web' ? spacing.md : 0 },
    headerBtnText: { ...typography.presets.label, color: colors.primary },
    sectionTitle: { ...typography.presets.label, color: colors.textSecondary, marginTop: spacing.lg, marginBottom: spacing.sm },
    row: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md,
        paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
        backgroundColor: colors.surface, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border,
    },
    rowFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
    rowLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
    rowHover: { backgroundColor: colors.surfaceAlt },
    rowPressed: { backgroundColor: colors.backgroundAlt },
    icon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    text: { flex: 1, gap: 2 },
    titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
    title: { ...typography.presets.bodyMedium, color: colors.text, flex: 1 },
    titleUnread: { fontFamily: fontFor('700'), fontWeight: '700' },
    time: { ...typography.presets.caption, color: colors.textMuted },
    body: { ...typography.presets.caption, color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
});
