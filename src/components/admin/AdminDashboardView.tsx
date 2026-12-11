import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl, Platform, ViewStyle, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, layout, radius, spacing } from '@/theme/tokens';
import { getAdminStats, AdminStats } from '@/services/adminService';
import { EmptyState } from '@/components/ui/EmptyState';

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Panel de administración de la escuela: primero lo que requiere acción (reportes, externos),
 * luego las cifras generales. Se usa en Inicio (admins) y en /admin/dashboard.
 */
export function AdminDashboardView({ bottomSpace = spacing.xxl }: { bottomSpace?: number }) {
    const { user, school } = useAuth();
    const router = useRouter();
    const { width } = useWindowDimensions();
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
    const [refreshing, setRefreshing] = useState(false);
    const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

    const schoolId = user?.schoolId;
    const load = useCallback(async () => {
        if (!schoolId) return;
        const s = await getAdminStats(schoolId);
        if (s) {
            setStats(s);
            setUpdatedAt(new Date());
            setStatus('ready');
        } else {
            setStatus('error');
        }
    }, [schoolId]);

    useEffect(() => {
        load();
    }, [load]);

    const onRefresh = async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
    };

    if (!user) return null;

    const kpiColumns = width >= 900 ? 4 : 2;
    const completion = stats && stats.totalTransactions > 0
        ? Math.round((stats.completedTransactions / stats.totalTransactions) * 100)
        : null;
    const pendingTotal = (stats?.pendingReports ?? 0) + (stats?.pendingExternals ?? 0);

    return (
        <ScrollView
            style={styles.root}
            contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
        >
            <View style={styles.container}>
                <View style={styles.header}>
                    <Text style={styles.title} accessibilityRole="header">
                        Administración{school?.shortName ? ` · ${school.shortName}` : ''}
                    </Text>
                    <Text style={styles.subtitle}>
                        {updatedAt
                            ? `Actualizado a las ${updatedAt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`
                            : 'Resumen de tu escuela'}
                    </Text>
                </View>

                {status === 'loading' ? (
                    <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: spacing.xxl }} accessibilityLabel="Cargando panel" />
                ) : status === 'error' || !stats ? (
                    <EmptyState
                        tone="error"
                        icon="cloud-offline-outline"
                        title="No pudimos cargar las cifras"
                        body="Revisa tu conexión. Las cifras no se muestran para no confundirte con datos viejos."
                        actionLabel="Intentar de nuevo"
                        onAction={() => { setStatus('loading'); load(); }}
                    />
                ) : (
                    <>
                        <Text style={styles.sectionTitle} accessibilityRole="header">
                            {pendingTotal > 0 ? 'Necesita tu atención' : 'Todo al día'}
                        </Text>
                        <View style={styles.list}>
                            <TaskRow
                                icon="flag-outline"
                                title="Reportes"
                                detail={stats.pendingReports > 0
                                    ? `${stats.pendingReports} ${stats.pendingReports === 1 ? 'pendiente' : 'pendientes'} de revisar`
                                    : 'Sin reportes pendientes'}
                                count={stats.pendingReports}
                                onPress={() => router.push('/admin/reports')}
                            />
                            <TaskRow
                                icon="person-add-outline"
                                title="Personas externas"
                                detail={stats.pendingExternals > 0
                                    ? `${stats.pendingExternals} ${stats.pendingExternals === 1 ? 'solicitud' : 'solicitudes'} por aprobar`
                                    : 'Sin solicitudes por aprobar'}
                                count={stats.pendingExternals}
                                onPress={() => router.push('/admin/externals')}
                            />
                            <TaskRow
                                icon="mail-outline"
                                title="Invitar a una persona externa"
                                detail="Genera un código de un solo uso"
                                onPress={() => router.push('/invitations')}
                                last
                            />
                        </View>

                        <Text style={styles.sectionTitle} accessibilityRole="header">Cifras de la escuela</Text>
                        <View style={styles.kpis}>
                            <Kpi columns={kpiColumns} icon="people-outline" label="Personas registradas" value={stats.totalUsers} />
                            <Kpi columns={kpiColumns} icon="pricetags-outline" label="Productos activos" value={stats.activeProducts} />
                            <Kpi columns={kpiColumns} icon="swap-horizontal-outline" label="Ventas registradas" value={stats.totalTransactions} />
                            <Kpi
                                columns={kpiColumns}
                                icon="checkmark-done-outline"
                                label="Ventas completadas"
                                value={stats.completedTransactions}
                                context={completion !== null ? `${completion}% del total` : undefined}
                            />
                        </View>
                    </>
                )}
            </View>
        </ScrollView>
    );
}

function TaskRow({ icon, title, detail, count, onPress, last }: {
    icon: IconName; title: string; detail: string; count?: number; onPress: () => void; last?: boolean;
}) {
    const [focused, setFocused] = useState(false);
    const urgent = (count ?? 0) > 0;
    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="link"
            accessibilityLabel={`${title}. ${detail}`}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.row, !last && styles.rowDivider, hovered && styles.hover, pressed && styles.pressed, focused && focusRing, webTransition,
            ]}
        >
            <View style={[styles.rowIcon, urgent && styles.rowIconUrgent]}>
                <Ionicons name={icon} size={20} color={urgent ? colors.error : colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{title}</Text>
                <Text style={[styles.rowDetail, urgent && styles.rowDetailUrgent]}>{detail}</Text>
            </View>
            {urgent ? (
                <View style={styles.count}><Text style={styles.countText}>{count! > 99 ? '99+' : count}</Text></View>
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
    );
}

function Kpi({ icon, label, value, context, columns }: { icon: IconName; label: string; value: number; context?: string; columns: number }) {
    return (
        <View
            style={[styles.kpi, { flexBasis: columns === 4 ? '23%' : '47%' }]}
            accessible
            accessibilityLabel={`${label}: ${value.toLocaleString('es-MX')}${context ? `, ${context}` : ''}`}
        >
            <Ionicons name={icon} size={20} color={colors.textSecondary} />
            <Text style={styles.kpiValue}>{value.toLocaleString('es-MX')}</Text>
            <Text style={styles.kpiLabel}>{label}</Text>
            {context ? <Text style={styles.kpiContext}>{context}</Text> : null}
        </View>
    );
}

const webTransition = (Platform.OS === 'web' ? { transitionProperty: 'background-color', transitionDuration: '150ms', cursor: 'pointer' } : {}) as ViewStyle;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: { paddingTop: spacing.lg },
    container: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: spacing.lg },
    header: { marginBottom: spacing.sm },
    title: { ...typography.presets.screenTitle, color: colors.text },
    subtitle: { ...typography.presets.caption, color: colors.textSecondary, marginTop: 2, fontSize: 14 },
    sectionTitle: { ...typography.presets.label, color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.sm },

    list: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', maxWidth: 720 },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 64 },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
    hover: { backgroundColor: colors.surfaceAlt },
    pressed: { backgroundColor: colors.backgroundAlt },
    rowIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
    rowIconUrgent: { backgroundColor: colors.errorLight },
    rowTitle: { ...typography.presets.bodyMedium, color: colors.text, fontFamily: fontFor('600'), fontWeight: '600' },
    rowDetail: { ...typography.presets.caption, color: colors.textSecondary, fontSize: 14 },
    rowDetailUrgent: { color: colors.error },
    count: { backgroundColor: colors.error, borderRadius: radius.pill, minWidth: 26, height: 26, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
    countText: { color: colors.textOnDark, fontSize: 13, fontFamily: fontFor('700'), fontWeight: '700' },

    kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    kpi: {
        flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
        padding: spacing.lg, gap: 2,
    },
    kpiValue: { fontSize: 28, lineHeight: 34, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, marginTop: spacing.sm, fontVariant: ['tabular-nums'] },
    kpiLabel: { ...typography.presets.caption, color: colors.textSecondary, fontSize: 14 },
    kpiContext: { ...typography.presets.caption, color: colors.textMuted },
});
