/**
 * admin/reports.tsx — Admin report management screen.
 * Lists all pending reports with dismiss / delete-product actions.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { isAdminRole } from '@/types/role';
import { Report, ReportStatus, REPORT_REASON_LABELS } from '@/types/report';
import { getReports, updateReportStatus, adminDeleteProduct } from '@/services/reportService';
import { createNotification } from '@/services/notificationService';
import { showConfirm, showAlert } from '@/utils/crossPlatformAlert';
import { logger } from '@/utils/logger';
import { fontFor } from '@/theme/fonts';
import { radius, spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useToast } from '@/context/ToastContext';
import { useBottomSpace } from '@/hooks/useBottomSpace';

type FilterTab = 'pending' | 'all';

function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}


export default function AdminReportsScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const { showToast } = useToast();
    const bottomSpace = useBottomSpace();
    const [reports, setReports] = useState<Report[]>([]);
    const [filter, setFilter] = useState<FilterTab>('pending');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [acting, setActing] = useState<string | null>(null); // reportId being actioned

    const loadReports = useCallback(async () => {
        if (!user?.schoolId) return;
        const status: ReportStatus | undefined = filter === 'pending' ? 'pending' : undefined;
        const data = await getReports(user.schoolId, status);
        setReports(data);
    }, [filter, user?.schoolId]);

    useEffect(() => {
        if (!user || !isAdminRole(user.role)) { router.back(); return; }
        setLoading(true);
        loadReports().finally(() => setLoading(false));
    }, [user, filter]);

    const onRefresh = async () => { setRefreshing(true); await loadReports(); setRefreshing(false); };

    const handleDismiss = async (report: Report) => {
        try {
            const confirmed = await showConfirm(
                'Descartar reporte',
                `El reporte sobre "${report.targetTitle}" se cerrará sin cambios y se avisará a quien lo hizo.`,
                'Descartar reporte',
                'Cancelar',
            );
            if (!confirmed) return;

            setActing(report.id);
            const { success, error } = await updateReportStatus(report.id, 'dismissed');
            if (success) {
                createNotification({
                    userId: report.reporterId,
                    type: 'report_resolved',
                    title: 'Reporte revisado',
                    body: `Tu reporte sobre "${report.targetTitle}" fue revisado y descartado.`,
                    relatedId: report.targetId,
                });
                showToast('Reporte descartado', 'success');
                await loadReports();
            } else {
                showAlert('No se pudo descartar', error || 'Intenta de nuevo en un momento.');
            }
        } catch (e) {
            logger.error('handleDismiss error');
            showAlert('Algo falló', 'No se pudo procesar el reporte. Intenta de nuevo.');
        } finally {
            setActing(null);
        }
    };

    const handleDeleteProduct = async (report: Report) => {
        if (report.targetType !== 'product') return;

        try {
            const confirmed = await showConfirm(
                '¿Retirar la publicación?',
                `"${report.targetTitle}" dejará de verse en el marketplace. No se puede deshacer.`,
                'Retirar publicación',
                'Cancelar',
            );
            if (!confirmed) return;

            setActing(report.id);
            
            // 1. Mark product as deleted
            const delRes = await adminDeleteProduct(report.targetId);
            if (!delRes.success) {
                showAlert('No se pudo retirar', delRes.error || 'Intenta de nuevo en un momento.');
                setActing(null);
                return;
            }

            // 2. Mark report as reviewed
            const repRes = await updateReportStatus(report.id, 'reviewed');
            
            // 3. Notify
            createNotification({
                userId: report.reporterId,
                type: 'report_resolved',
                title: 'Reporte resuelto',
                body: `La publicación "${report.targetTitle}" fue retirada por un administrador.`,
            });

            showToast('Publicación retirada', 'success');
            await loadReports();
        } catch (e) {
            logger.error('handleDeleteProduct error');
            showAlert('Algo falló', 'No se pudo retirar la publicación. Intenta de nuevo.');
        } finally {
            setActing(null);
        }
    };

    if (!user || !isAdminRole(user.role)) return null;

    return (
        <View style={styles.root}>
            <View style={styles.top}>
                <SegmentedControl
                    accessibilityLabel="Filtrar reportes"
                    value={filter}
                    onChange={setFilter}
                    options={[{ key: 'pending', label: 'Pendientes' }, { key: 'all', label: 'Todos' }]}
                />
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando reportes" />
                </View>
            ) : (
                <FlatList
                    data={reports}
                    keyExtractor={(r) => r.id}
                    contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }, reports.length === 0 && { flexGrow: 1 }]}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
                    ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
                    ListEmptyComponent={
                        <EmptyState
                            icon="shield-checkmark-outline"
                            title={filter === 'pending' ? 'No hay reportes pendientes' : 'Aún no hay reportes'}
                            body={filter === 'pending' ? 'Cuando alguien reporte una publicación o una persona, aparecerá aquí.' : undefined}
                        />
                    }
                    renderItem={({ item }) => (
                        <ReportCard
                            report={item}
                            acting={acting === item.id}
                            onDismiss={() => handleDismiss(item)}
                            onDelete={() => handleDeleteProduct(item)}
                            onOpen={item.targetType === 'product' ? () => router.push(`/products/${item.targetId}`) : undefined}
                        />
                    )}
                />
            )}
        </View>
    );
}

const STATUS: Record<ReportStatus, { label: string; fg: string; bg: string }> = {
    pending: { label: 'Pendiente', fg: colors.warning, bg: colors.warningLight },
    reviewed: { label: 'Resuelto', fg: colors.success, bg: colors.successLight },
    dismissed: { label: 'Descartado', fg: colors.textSecondary, bg: colors.backgroundAlt },
};

function ReportCard({ report, acting, onDismiss, onDelete, onOpen }: {
    report: Report; acting: boolean; onDismiss: () => void; onDelete: () => void; onOpen?: () => void;
}) {
    const st = STATUS[report.status];
    const isProduct = report.targetType === 'product';
    return (
        <View style={styles.card}>
            <View style={styles.cardHeader}>
                <View style={styles.typeBadge}>
                    <Ionicons name={isProduct ? 'pricetag-outline' : 'person-outline'} size={14} color={colors.primary} />
                    <Text style={styles.typeBadgeText}>{isProduct ? 'Publicación' : 'Persona'}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.statusText, { color: st.fg }]}>{st.label}</Text>
                </View>
            </View>

            <Text style={styles.targetTitle} numberOfLines={2}>{report.targetTitle}</Text>
            <Text style={styles.reason}>
                <Text style={styles.reasonLabel}>Motivo: </Text>{REPORT_REASON_LABELS[report.reason]}
            </Text>
            {report.details ? <Text style={styles.details} numberOfLines={3}>“{report.details}”</Text> : null}
            <Text style={styles.meta}>Reportó {report.reporterName} · {formatDate(report.createdAt)}</Text>

            {report.status === 'pending' ? (
                <View style={styles.actions}>
                    {onOpen ? (
                        <AppButton title="Ver publicación" size="sm" variant="ghost" fullWidth={false} onPress={onOpen} />
                    ) : null}
                    <View style={{ flex: 1 }} />
                    <AppButton title="Descartar" size="sm" variant="secondary" fullWidth={false} loading={acting} onPress={onDismiss}
                        accessibilityLabel={`Descartar reporte sobre ${report.targetTitle}`} />
                    {isProduct ? (
                        <AppButton title="Retirar publicación" size="sm" variant="danger" fullWidth={false} disabled={acting} onPress={onDelete}
                            icon={<Ionicons name="trash-outline" size={16} color={colors.textOnDark} />} />
                    ) : null}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    top: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    list: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg },

    card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.xs },
    cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
    typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.primaryTint },
    typeBadgeText: { fontSize: 12, fontFamily: fontFor('600'), fontWeight: '600', color: colors.primary },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
    statusText: { fontSize: 12, fontFamily: fontFor('600'), fontWeight: '600' },

    targetTitle: { ...typography.presets.bodyMedium, color: colors.text, fontFamily: fontFor('700'), fontWeight: '700' },
    reason: { ...typography.presets.body, color: colors.text },
    reasonLabel: { color: colors.textSecondary },
    details: { ...typography.presets.body, color: colors.textSecondary },
    meta: { ...typography.presets.caption, color: colors.textMuted, marginTop: spacing.xs },

    actions: {
        flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm,
        marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border,
    },
});
