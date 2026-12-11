/**
 * Mis transacciones: ventas y compras. Desde aquí quien compra confirma que recibió el producto.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, Pressable, ActivityIndicator, Platform, ViewStyle, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Transaction, TransactionStatus } from '@/types/transaction';
import { getSellerTransactions, getBuyerTransactions, updateTransactionStatus } from '@/services/transactionService';
import { createNotification } from '@/services/notificationService';
import { showConfirm } from '@/utils/crossPlatformAlert';
import { formatPrice } from '@/utils/text';
import { AppButton } from '@/components/ui/AppButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { logger } from '@/utils/logger';

type Tab = 'sales' | 'purchases';

const STATUS: Record<TransactionStatus, { label: string; fg: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
    pending: { label: 'Esperando confirmación', fg: colors.warning, bg: colors.warningLight, icon: 'time-outline' },
    completed: { label: 'Completada', fg: colors.success, bg: colors.successLight, icon: 'checkmark-circle-outline' },
    cancelled: { label: 'Cancelada', fg: colors.error, bg: colors.errorLight, icon: 'close-circle-outline' },
};

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

export default function TransactionHistoryScreen() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const router = useRouter();
    const bottomSpace = useBottomSpace();
    const [tab, setTab] = useState<Tab>('sales');
    const [sales, setSales] = useState<Transaction[]>([]);
    const [purchases, setPurchases] = useState<Transaction[]>([]);
    const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
    const [refreshing, setRefreshing] = useState(false);
    const [processingId, setProcessingId] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!user) return;
        try {
            const [s, p] = await Promise.all([getSellerTransactions(user.id), getBuyerTransactions(user.id)]);
            setSales(s);
            setPurchases(p);
            setStatus('ready');
        } catch {
            logger.error('TransactionHistory: load error');
            setStatus('error');
        }
    }, [user]);

    useEffect(() => {
        load();
    }, [load]);

    const refresh = async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
    };

    const confirmReceipt = async (tx: Transaction) => {
        const ok = await showConfirm(
            '¿Ya recibiste el producto?',
            `Confirma solo si ya tienes "${tx.productTitle}". Después podrás calificar a ${tx.sellerName}.`,
            'Sí, lo recibí',
        );
        if (!ok) return;
        setProcessingId(tx.id);
        const { success, error } = await updateTransactionStatus(tx.id, 'completed');
        setProcessingId(null);
        if (!success) {
            showToast(error ?? 'No se pudo confirmar. Intenta de nuevo.', 'error');
            return;
        }
        const now = new Date().toISOString();
        setPurchases((prev) => prev.map((p) => (p.id === tx.id ? { ...p, status: 'completed', completedAt: now } : p)));
        createNotification({
            userId: tx.sellerId,
            type: 'confirmed',
            title: 'Compra confirmada',
            body: `El comprador confirmó la recepción de "${tx.productTitle}".`,
            relatedId: tx.productId,
        });
        showToast('Listo, la compra quedó completada', 'success');
    };

    const data = tab === 'sales' ? sales : purchases;
    const pendingPurchases = purchases.filter((p) => p.status === 'pending').length;

    return (
        <View style={styles.root}>
            <View style={styles.top}>
                <SegmentedControl
                    stretch
                    accessibilityLabel="Tipo de transacción"
                    value={tab}
                    onChange={setTab}
                    options={[
                        { key: 'sales', label: `Ventas (${status === 'ready' ? sales.length : '…'})` },
                        { key: 'purchases', label: `Compras (${status === 'ready' ? purchases.length : '…'})` },
                    ]}
                />
                {tab === 'purchases' && pendingPurchases > 0 ? (
                    <View style={styles.hint}>
                        <Ionicons name="information-circle-outline" size={18} color={colors.info} />
                        <Text style={styles.hintText}>
                            {pendingPurchases === 1 ? 'Tienes 1 compra' : `Tienes ${pendingPurchases} compras`} por confirmar cuando recibas el producto.
                        </Text>
                    </View>
                ) : null}
            </View>

            {status === 'loading' ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando transacciones" />
                </View>
            ) : status === 'error' ? (
                <EmptyState
                    tone="error"
                    icon="cloud-offline-outline"
                    title="No pudimos cargar tus transacciones"
                    body="Revisa tu conexión e intenta de nuevo."
                    actionLabel="Intentar de nuevo"
                    onAction={() => { setStatus('loading'); load(); }}
                />
            ) : (
                <FlatList
                    data={data}
                    keyExtractor={(t) => t.id}
                    contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }, data.length === 0 && { flexGrow: 1 }]}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
                    ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
                    ListEmptyComponent={
                        tab === 'sales' ? (
                            <EmptyState
                                icon="trending-up-outline"
                                title="Aún no registras ventas"
                                body="Cuando marques un producto como vendido desde un chat, aparecerá aquí."
                            />
                        ) : (
                            <EmptyState
                                icon="bag-outline"
                                title="Aún no tienes compras"
                                body="Cuando alguien te marque como comprador, podrás confirmar aquí que recibiste el producto."
                                actionLabel="Explorar productos"
                                onAction={() => router.push('/(tabs)')}
                            />
                        )
                    }
                    renderItem={({ item }) => (
                        <TransactionCard
                            tx={item}
                            isBuyer={tab === 'purchases'}
                            processing={processingId === item.id}
                            onOpen={() => router.push(`/products/${item.productId}`)}
                            onConfirm={() => confirmReceipt(item)}
                        />
                    )}
                />
            )}
        </View>
    );
}

function TransactionCard({ tx, isBuyer, processing, onOpen, onConfirm }: {
    tx: Transaction; isBuyer: boolean; processing: boolean; onOpen: () => void; onConfirm: () => void;
}) {
    const st = STATUS[tx.status] ?? STATUS.pending;
    const [focused, setFocused] = useState(false);
    const other = isBuyer ? `Vende ${tx.sellerName}` : `Compra ${tx.buyerName}`;
    return (
        <View style={styles.card}>
            <Pressable
                onPress={onOpen}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                accessibilityRole="link"
                accessibilityLabel={`${tx.productTitle}, ${formatPrice(tx.price)}, ${other}, ${st.label}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.cardMain, hovered && styles.hover, pressed && styles.pressed, focused && focusRing, webTransition,
                ]}
            >
                <View style={styles.thumb}>
                    {tx.productImage ? (
                        <Image source={{ uri: tx.productImage }} style={styles.thumbImg} />
                    ) : (
                        <Ionicons name={isBuyer ? 'bag-outline' : 'cube-outline'} size={22} color={colors.primary} />
                    )}
                </View>
                <View style={styles.meta}>
                    <Text style={styles.title} numberOfLines={1}>{tx.productTitle}</Text>
                    <Text style={styles.sub} numberOfLines={1}>{other} · {formatDate(tx.createdAt)}</Text>
                    <View style={[styles.badge, { backgroundColor: st.bg }]}>
                        <Ionicons name={st.icon} size={14} color={st.fg} />
                        <Text style={[styles.badgeText, { color: st.fg }]}>
                            {tx.status === 'completed' && tx.completedAt ? `Completada el ${formatDate(tx.completedAt)}` : st.label}
                        </Text>
                    </View>
                </View>
                <Text style={styles.price}>{formatPrice(tx.price)}</Text>
            </Pressable>
            {isBuyer && tx.status === 'pending' ? (
                <View style={styles.actions}>
                    <AppButton
                        title="Confirmar que lo recibí"
                        size="sm"
                        loading={processing}
                        onPress={onConfirm}
                        icon={<Ionicons name="checkmark-done" size={16} color={colors.textOnDark} />}
                    />
                </View>
            ) : null}
        </View>
    );
}

const webTransition = (Platform.OS === 'web' ? { transitionProperty: 'background-color', transitionDuration: '150ms', cursor: 'pointer' } : {}) as ViewStyle;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    top: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
    hint: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', backgroundColor: colors.infoLight, padding: spacing.md, borderRadius: radius.sm },
    hintText: { ...typography.presets.caption, color: colors.text, fontSize: 14, flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    list: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    cardMain: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, alignItems: 'flex-start' },
    hover: { backgroundColor: colors.surfaceAlt },
    pressed: { backgroundColor: colors.backgroundAlt },
    thumb: {
        width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    },
    thumbImg: { width: '100%', height: '100%' },
    meta: { flex: 1, gap: 4 },
    title: { ...typography.presets.bodyMedium, color: colors.text, fontFamily: fontFor('600'), fontWeight: '600' },
    sub: { ...typography.presets.caption, color: colors.textSecondary },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginTop: 2 },
    badgeText: { fontSize: 12, fontFamily: fontFor('600'), fontWeight: '600' },
    price: { ...typography.presets.bodyMedium, color: colors.primary, fontFamily: fontFor('700'), fontWeight: '700' },
    actions: { borderTopWidth: 1, borderTopColor: colors.border, padding: spacing.md },
});
