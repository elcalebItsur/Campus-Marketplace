import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable, Platform } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '@/types/product';
import { subscribeToMyProducts } from '@/services/productService';
import { ProductCard } from '@/components/product/ProductCard';
import { SkeletonCard } from '@/components/ui/SkeletonCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { colors } from '@/theme/colors';
import { layout, spacing } from '@/theme/tokens';
import { useAuth } from '@/context/AuthContext';
import { useBottomSpace } from '@/hooks/useBottomSpace';

type Filter = 'all' | 'active' | 'sold';
const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Todas' },
    { key: 'active', label: 'Activas' },
    { key: 'sold', label: 'Vendidas' },
];
const GAP = 12;

const isActive = (p: Product) => !p.status || p.status === 'active' || p.status === 'reserved';

export default function MyProductsScreen() {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<Filter>('all');
    const [gridWidth, setGridWidth] = useState(0);
    const { user } = useAuth();
    const router = useRouter();
    const bottomSpace = useBottomSpace();

    useEffect(() => {
        if (!user) return;
        setLoading(true);
        return subscribeToMyProducts(user.id, user.schoolId, (data) => {
            setProducts(data.filter((p) => p.status !== 'deleted'));
            setLoading(false);
        });
    }, [user]);

    const counts = useMemo(() => ({
        all: products.length,
        active: products.filter(isActive).length,
        sold: products.filter((p) => p.status === 'sold').length,
    }), [products]);

    const visible = products.filter((p) => filter === 'all' || (filter === 'active' ? isActive(p) : p.status === 'sold'));

    const numColumns = Math.min(4, Math.max(2, Math.floor((gridWidth + GAP) / 170)));
    const cardWidth = gridWidth ? (gridWidth - (numColumns - 1) * GAP) / numColumns : undefined;

    const newButton = (
        <Pressable
            onPress={() => router.push('/(tabs)/publish')}
            accessibilityRole="button"
            accessibilityLabel="Publicar algo nuevo"
            hitSlop={8}
            style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.6 }]}
        >
            <Ionicons name="add" size={24} color={colors.primary} />
        </Pressable>
    );

    return (
        <View style={styles.root}>
            <Stack.Screen options={{ title: 'Mis publicaciones', headerRight: () => newButton }} />
            <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: bottomSpace }]}>
                <View style={styles.container}>
                    <SegmentedControl
                        accessibilityLabel="Filtrar publicaciones"
                        options={FILTERS.map((f) => ({ key: f.key, label: `${f.label} (${loading ? '…' : counts[f.key]})` }))}
                        value={filter}
                        onChange={setFilter}
                    />

                    <View
                        onLayout={({ nativeEvent }) => {
                            const w = Math.round(nativeEvent.layout.width);
                            setGridWidth((c) => (c === w ? c : w));
                        }}
                    >
                        {loading ? (
                            <View style={styles.grid}>
                                {Array.from({ length: numColumns * 2 }).map((_, i) => (
                                    <SkeletonCard key={i} numColumns={numColumns} cardWidth={cardWidth} />
                                ))}
                            </View>
                        ) : products.length === 0 ? (
                            <EmptyState
                                icon="pricetags-outline"
                                title="Aún no publicas nada"
                                body="Lo que publiques aparece aquí para que lo edites o lo marques como vendido."
                                actionLabel="Publicar algo"
                                onAction={() => router.push('/(tabs)/publish')}
                            />
                        ) : visible.length === 0 ? (
                            <EmptyState
                                icon={filter === 'sold' ? 'bag-check-outline' : 'pricetag-outline'}
                                title={filter === 'sold' ? 'Todavía no vendes nada' : 'No tienes publicaciones activas'}
                                body={filter === 'sold' ? 'Cuando confirmes una venta en un chat, aparecerá aquí.' : 'Publica algo para que la comunidad lo vea.'}
                                actionLabel="Ver todas"
                                onAction={() => setFilter('all')}
                            />
                        ) : (
                            <View style={styles.grid}>
                                {visible.map((item) => (
                                    <ProductCard
                                        key={item.id}
                                        product={item}
                                        showStatus
                                        numColumns={numColumns}
                                        cardWidth={cardWidth}
                                        onPress={() => router.push(`/products/${item.id}`)}
                                    />
                                ))}
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingTop: spacing.lg },
    container: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: spacing.lg, gap: spacing.lg },
    headerBtn: { padding: spacing.xs, marginRight: Platform.OS === 'web' ? spacing.md : 0 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
