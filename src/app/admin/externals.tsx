/**
 * admin/externals.tsx — Revisión y supervisión de personas externas de la escuela.
 *  - Pendientes: ver identificación e invitación, aprobar (con vigencia) o rechazar.
 *  - Activos: vigencia y reportes; renovar o suspender.
 *  - Requieren atención: vencidos, bloqueados por reportes o suspendidos.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Image, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { User } from '@/types/user';
import { isAdminRole } from '@/types/role';
import {
    approveExternal, getVerification, rejectExternal, renewExternal,
    resetReportCount, setUserStatus, subscribeToExternals,
} from '@/services/externalService';
import { AccessState, daysUntil, getAccessState } from '@/utils/access';
import { showAlert, showConfirm } from '@/utils/crossPlatformAlert';
import { DEFAULT_EXTERNAL_VALIDITY_DAYS, EXTERNAL_MAX_REPORTS, EXTERNAL_VALIDITY_OPTIONS } from '@/constants/externals';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { AppButton } from '@/components/ui/AppButton';
import { fontFor } from '@/theme/fonts';
import { radius, spacing } from '@/theme/tokens';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useBottomSpace } from '@/hooks/useBottomSpace';

type Tab = 'pending' | 'active' | 'attention';

const TABS: { key: Tab; label: string }[] = [
    { key: 'pending', label: 'Pendientes' },
    { key: 'active', label: 'Activos' },
    { key: 'attention', label: 'Atención' },
];

const STATE_LABEL: Record<AccessState, { text: string; color: string; bg: string }> = {
    active: { text: 'Activo', color: colors.success, bg: colors.successLight },
    pending: { text: 'Pendiente', color: colors.warning, bg: colors.warningLight },
    rejected: { text: 'Rechazado', color: colors.textSecondary, bg: colors.backgroundAlt },
    suspended: { text: 'Suspendido', color: colors.error, bg: colors.errorLight },
    reported: { text: 'Bloqueado por reportes', color: colors.error, bg: colors.errorLight },
    expired: { text: 'Vencido', color: colors.warning, bg: colors.warningLight },
};

function tabOf(state: AccessState): Tab | null {
    if (state === 'pending') return 'pending';
    if (state === 'active') return 'active';
    if (state === 'rejected') return null;
    return 'attention';
}

function formatDate(iso?: string) {
    return iso ? new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

function ValidityPicker({ value, onChange }: { value: number; onChange: (d: number) => void }) {
    return (
        <View style={styles.chips} accessibilityRole="radiogroup">
            {EXTERNAL_VALIDITY_OPTIONS.map((o) => (
                <TouchableOpacity
                    key={o.days}
                    style={[styles.chip, value === o.days && styles.chipActive]}
                    onPress={() => onChange(o.days)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: value === o.days }}
                    aria-checked={value === o.days}
                >
                    <Text style={[styles.chipText, value === o.days && styles.chipTextActive]}>{o.label}</Text>
                </TouchableOpacity>
            ))}
        </View>
    );
}

function ExternalCard({ external, admin }: { external: User; admin: User }) {
    const state = getAccessState(external);
    const [validity, setValidity] = useState<number>(DEFAULT_EXTERNAL_VALIDITY_DAYS);
    const [idImage, setIdImage] = useState<string | null | undefined>(undefined); // undefined = no cargada
    const [loadingId, setLoadingId] = useState(false);
    const [busy, setBusy] = useState(false);

    const run = async (action: () => Promise<{ success: boolean; error?: string }>) => {
        setBusy(true);
        const { success, error } = await action();
        setBusy(false);
        if (!success) showAlert('No se pudo completar', error ?? 'Intenta de nuevo en un momento.');
    };

    const loadId = async () => {
        setLoadingId(true);
        const v = await getVerification(external.id);
        setIdImage(v?.idImage ?? null);
        setLoadingId(false);
    };

    const approve = async () => {
        const label = EXTERNAL_VALIDITY_OPTIONS.find((o) => o.days === validity)?.label;
        if (await showConfirm('Aprobar cuenta', `${external.displayName} podrá comprar y vender durante ${label}. Su identificación se borrará.`, 'Aprobar')) {
            run(() => approveExternal(external, validity, admin));
        }
    };
    const reject = async () => {
        if (await showConfirm('Rechazar solicitud', `${external.displayName} no podrá entrar. Su identificación se borrará.`, 'Rechazar')) {
            run(() => rejectExternal(external));
        }
    };
    const renew = async () => {
        const label = EXTERNAL_VALIDITY_OPTIONS.find((o) => o.days === validity)?.label;
        if (await showConfirm('Renovar acceso', `La cuenta quedará activa ${label} a partir de hoy.`, 'Renovar')) {
            run(() => renewExternal(external, validity));
        }
    };
    const suspend = async () => {
        if (await showConfirm('Suspender cuenta', `${external.displayName} perderá el acceso hasta que lo reactives.`, 'Suspender')) {
            run(() => setUserStatus(external.id, 'suspended'));
        }
    };

    const days = daysUntil(external.expiresAt);
    const reports = external.reportCount ?? 0;

    return (
        <View style={styles.card}>
            <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{external.displayName}</Text>
                    <Text style={styles.meta}>{external.email}{external.phoneNumber ? ` · ${external.phoneNumber}` : ''}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: STATE_LABEL[state].bg }]}>
                    <Text style={[styles.badgeText, { color: STATE_LABEL[state].color }]}>{STATE_LABEL[state].text}</Text>
                </View>
            </View>

            <View style={styles.facts}>
                <Fact icon="person-add-outline" text={`Invitado por ${external.invitedByName ?? '—'}`} />
                {state === 'pending'
                    ? <Fact icon="time-outline" text={`Solicitó el ${formatDate(external.createdAt)}`} />
                    : <Fact icon="calendar-outline" text={days !== null && days > 0 ? `Vigente hasta ${formatDate(external.expiresAt)} (${days} días)` : `Venció el ${formatDate(external.expiresAt)}`} />}
                {state !== 'pending' && (
                    <Fact
                        icon="flag-outline"
                        text={`${reports} de ${EXTERNAL_MAX_REPORTS} reportes`}
                        color={reports > 0 ? colors.error : undefined}
                    />
                )}
            </View>

            {state === 'pending' && (
                <>
                    {idImage === undefined ? (
                        <TouchableOpacity
                            style={styles.idBtn}
                            onPress={loadId}
                            disabled={loadingId}
                            accessibilityRole="button"
                            accessibilityLabel={`Ver identificación de ${external.displayName}`}
                            accessibilityState={{ disabled: loadingId, busy: loadingId }}
                        >
                            {loadingId
                                ? <ActivityIndicator color={colors.primary} />
                                : <><Ionicons name="id-card-outline" size={18} color={colors.primary} /><Text style={styles.idBtnText}>Ver identificación</Text></>}
                        </TouchableOpacity>
                    ) : idImage ? (
                        <Image source={{ uri: idImage }} style={styles.idImage} resizeMode="contain" accessibilityLabel={`Identificación de ${external.displayName}`} />
                    ) : (
                        <Text style={styles.meta}>No se encontró la identificación.</Text>
                    )}
                    <Text style={styles.fieldLabel}>Vigencia al aprobar</Text>
                    <ValidityPicker value={validity} onChange={setValidity} />
                    <View style={styles.row}>
                        <AppButton title="Rechazar" variant="secondary" onPress={reject} disabled={busy} fullWidth={false} style={styles.flexBtn} />
                        <AppButton title="Aprobar" onPress={approve} loading={busy} fullWidth={false} style={styles.flexBtn} />
                    </View>
                </>
            )}

            {(state === 'active' || state === 'expired') && (
                <>
                    <Text style={styles.fieldLabel}>Renovar por</Text>
                    <ValidityPicker value={validity} onChange={setValidity} />
                    <View style={styles.row}>
                        <AppButton title="Suspender" variant="danger" onPress={suspend} disabled={busy} fullWidth={false} style={styles.flexBtn} />
                        <AppButton title="Renovar" onPress={renew} loading={busy} fullWidth={false} style={styles.flexBtn} />
                    </View>
                </>
            )}

            {state === 'reported' && (
                <>
                    <Text style={styles.hint}>Revisa sus reportes en Reportes. Si eran infundados, restablécelos para devolverle el acceso.</Text>
                    <View style={styles.row}>
                        <AppButton title="Suspender" variant="danger" onPress={suspend} disabled={busy} fullWidth={false} style={styles.flexBtn} />
                        <AppButton title="Restablecer reportes" onPress={() => run(() => resetReportCount(external.id))} loading={busy} fullWidth={false} style={styles.flexBtn} />
                    </View>
                </>
            )}

            {state === 'suspended' && (
                <AppButton title="Reactivar" onPress={() => run(() => setUserStatus(external.id, 'active'))} loading={busy} style={{ marginTop: 12 }} />
            )}
        </View>
    );
}

function Fact({ icon, text, color }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; color?: string }) {
    return (
        <View style={styles.fact}>
            <Ionicons name={icon} size={14} color={color ?? colors.textMuted} />
            <Text style={[styles.factText, color && { color }]}>{text}</Text>
        </View>
    );
}

export default function AdminExternalsScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const bottomSpace = useBottomSpace();
    const [externals, setExternals] = useState<User[] | null>(null);
    const [tab, setTab] = useState<Tab>('pending');

    useEffect(() => {
        if (!user || !isAdminRole(user.role)) { router.back(); return; }
        return subscribeToExternals(user.schoolId, setExternals);
    }, [user?.id, user?.schoolId]);

    const byTab = useMemo(() => {
        const groups: Record<Tab, User[]> = { pending: [], active: [], attention: [] };
        (externals ?? []).forEach((e) => {
            const t = tabOf(getAccessState(e));
            if (t) groups[t].push(e);
        });
        groups.pending.sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // la más antigua primero
        groups.active.sort((a, b) => (a.expiresAt ?? '').localeCompare(b.expiresAt ?? '')); // por vencer primero
        return groups;
    }, [externals]);

    if (!user || !isAdminRole(user.role)) return null;

    return (
        <View style={styles.root}>
            <View style={styles.top}>
                <SegmentedControl
                    stretch
                    accessibilityLabel="Estado de las personas externas"
                    value={tab}
                    onChange={setTab}
                    options={TABS.map((t) => ({
                        key: t.key,
                        label: `${t.label}${byTab[t.key].length > 0 ? ` (${byTab[t.key].length})` : ''}`,
                    }))}
                />
            </View>
            <FlatList
                contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }, externals !== null && byTab[tab].length === 0 && { flexGrow: 1 }]}
                data={byTab[tab]}
                keyExtractor={(e) => e.id}
                renderItem={({ item }) => <ExternalCard external={item} admin={user} />}
                ListEmptyComponent={
                    externals === null
                        ? <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
                        : <EmptyState
                            icon={tab === 'pending' ? 'person-add-outline' : tab === 'active' ? 'people-outline' : 'shield-checkmark-outline'}
                            title={tab === 'pending' ? 'No hay solicitudes por revisar' : tab === 'active' ? 'No hay personas externas activas' : 'Nada requiere atención'}
                            body={tab === 'pending' ? 'Cuando alguien se registre con una invitación, aparecerá aquí para que lo apruebes.' : undefined}
                            actionLabel={tab === 'pending' ? 'Invitar a alguien' : undefined}
                            onAction={tab === 'pending' ? () => router.push('/invitations') : undefined}
                        />
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    top: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    content: { padding: spacing.lg, maxWidth: 720, width: '100%', alignSelf: 'center' },
    card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    name: { ...typography.presets.bodyMedium, color: colors.text },
    meta: { ...typography.presets.caption, color: colors.textMuted, marginTop: 2 },
    badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    badgeText: { fontSize: 12, fontWeight: '700', fontFamily: fontFor('700') },
    facts: { marginTop: 12, gap: 6 },
    fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    factText: { ...typography.presets.caption, color: colors.textSecondary },
    idBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        marginTop: 14, minHeight: 44, padding: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
    },
    idBtnText: { ...typography.presets.bodyMedium, color: colors.primary },
    idImage: { width: '100%', height: 220, marginTop: 14, borderRadius: radius.sm, backgroundColor: colors.backgroundAlt },
    fieldLabel: { ...typography.presets.caption, color: colors.textSecondary, marginTop: 14, marginBottom: 8, fontWeight: '600', fontFamily: fontFor('600') },
    chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { ...typography.presets.label, color: colors.text },
    chipTextActive: { color: colors.textOnDark },
    row: { flexDirection: 'row', gap: 10, marginTop: 14 },
    flexBtn: { flex: 1 },
    hint: { ...typography.presets.caption, color: colors.textSecondary, marginTop: 12, lineHeight: 18 },
});
