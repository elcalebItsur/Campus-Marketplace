/**
 * invitations.tsx — Un miembro genera códigos para invitar a personas externas
 * y ve si ya se usaron. Quien invita aparece en la solicitud que revisa el admin.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Share, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { Invitation } from '@/types/invitation';
import { canInvite } from '@/types/role';
import { createInvitation, revokeInvitation, subscribeToMyInvitations } from '@/services/invitationService';
import { formatInvitationCode, daysUntil } from '@/utils/access';
import { showAlert, showConfirm } from '@/utils/crossPlatformAlert';
import { INVITATION_VALID_DAYS } from '@/constants/externals';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { AppButton } from '@/components/ui/AppButton';
import { radius, spacing } from '@/theme/tokens';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useToast } from '@/context/ToastContext';

type InvitationState = 'used' | 'expired' | 'open';

function stateOf(inv: Invitation): InvitationState {
    if (inv.usedBy) return 'used';
    if (new Date(inv.expiresAt).getTime() <= Date.now()) return 'expired';
    return 'open';
}

export default function InvitationsScreen() {
    const { user, school } = useAuth();
    const [invitations, setInvitations] = useState<Invitation[] | null>(null);
    const [creating, setCreating] = useState(false);
    const bottomSpace = useBottomSpace();
    const { showToast } = useToast();

    useEffect(() => {
        if (!user) return;
        return subscribeToMyInvitations(user.id, setInvitations);
    }, [user?.id]);

    if (!user || !canInvite(user.role)) return null;

    const shareCode = (code: string) => {
        const formatted = formatInvitationCode(code);
        Share.share({
            message: `Te invito al Marketplace ${school?.shortName ?? ''}. Regístrate en la app con "¿No tienes correo institucional?" y usa el código ${formatted}. Vence en ${INVITATION_VALID_DAYS} días.`,
        }).catch(() => showAlert('Código de invitación', formatted));
    };

    const handleCreate = async () => {
        setCreating(true);
        const { code, error } = await createInvitation(user);
        setCreating(false);
        if (error || !code) {
            showAlert('No se pudo crear el código', error ?? 'Intenta de nuevo en un momento.');
            return;
        }
        shareCode(code);
    };

    const handleRevoke = async (inv: Invitation) => {
        const ok = await showConfirm('Cancelar invitación', `El código ${formatInvitationCode(inv.code)} dejará de funcionar.`, 'Cancelar invitación', 'Volver');
        if (!ok) return;
        const { error } = await revokeInvitation(inv.code);
        if (error) showAlert('No se pudo cancelar', error);
        else showToast('Invitación cancelada', 'success');
    };

    const renderItem = ({ item }: { item: Invitation }) => {
        const state = stateOf(item);
        const days = daysUntil(item.expiresAt);
        return (
            <View style={styles.card}>
                <View style={styles.cardMain}>
                    <Text style={styles.code} selectable>{formatInvitationCode(item.code)}</Text>
                    <Text style={styles.cardSub}>
                        {state === 'used' && `Usada por ${item.usedByName ?? 'una persona'}`}
                        {state === 'expired' && 'Venció sin usarse'}
                        {state === 'open' && `Disponible · vence en ${days} día${days === 1 ? '' : 's'}`}
                    </Text>
                </View>
                {state === 'open' && (
                    <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => shareCode(item.code)} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={`Compartir código ${formatInvitationCode(item.code)}`}>
                            <Ionicons name="share-outline" size={20} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleRevoke(item)} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={`Cancelar invitación ${formatInvitationCode(item.code)}`}>
                            <Ionicons name="trash-outline" size={20} color={colors.error} />
                        </TouchableOpacity>
                    </View>
                )}
                {state === 'used' && <Ionicons name="checkmark-circle" size={22} color={colors.success} accessibilityLabel="Usada" />}
            </View>
        );
    };

    return (
        <FlatList
            style={styles.root}
            contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
            data={invitations ?? []}
            keyExtractor={(i) => i.code}
            renderItem={renderItem}
            ListHeaderComponent={
                <View>
                    <View style={styles.infoBox}>
                        <Ionicons name="people-outline" size={20} color={colors.primary} />
                        <Text style={styles.infoText}>
                            Invita a alguien sin correo institucional (familiar, egresado, proveedor). Cada código sirve
                            para una persona y vence en {INVITATION_VALID_DAYS} días. La administración verá que la invitaste
                            antes de aprobarla, así que invita solo a personas de confianza.
                        </Text>
                    </View>
                    <AppButton
                        title="Generar código"
                        onPress={handleCreate}
                        loading={creating}
                        icon={<Ionicons name="add" size={20} color={colors.textOnDark} />}
                        style={styles.createBtn}
                    />
                    {invitations && invitations.length > 0 && <Text style={styles.sectionTitle}>Mis invitaciones</Text>}
                </View>
            }
            ListEmptyComponent={
                invitations === null
                    ? <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
                    : <Text style={styles.empty}>Aún no has invitado a nadie. Los códigos que generes aparecerán aquí.</Text>
            }
        />
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
    infoBox: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.infoLight, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.lg },
    infoText: { ...typography.presets.caption, color: colors.text, fontSize: 14, flex: 1, lineHeight: 20 },
    createBtn: { marginBottom: spacing.sm },
    sectionTitle: { ...typography.presets.label, color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.sm },
    card: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md,
        backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.sm,
        borderWidth: 1, borderColor: colors.border,
    },
    cardMain: { flex: 1 },
    code: {
        fontSize: 18, fontWeight: '700', letterSpacing: 1.5, color: colors.text,
        fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' }),
    },
    cardSub: { ...typography.presets.caption, color: colors.textSecondary, marginTop: 4 },
    cardActions: { flexDirection: 'row', gap: 4 },
    iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
    empty: { ...typography.presets.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
});
