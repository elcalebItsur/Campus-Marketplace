import React, { useEffect, useState } from 'react';
import {
    View, StyleSheet,
    Text, TouchableOpacity, ScrollView, RefreshControl,
    TextInput, useWindowDimensions, Platform, Image, Modal, Pressable,
    NativeSyntheticEvent, NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Product } from '@/types/product';
import { subscribeToProducts, PRODUCTS_PAGE_SIZE } from '@/services/productService';
import { ProductCard } from '@/components/product/ProductCard';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { getSafeTopInset } from '@/utils/pwa';
import { useAuth } from '@/context/AuthContext';
import { isAdminRole } from '@/types/role';
import { AdminDashboardView } from '@/components/admin/AdminDashboardView';
import { useDebounce } from '@/utils/useDebounce';
import { SkeletonCard } from '@/components/ui/SkeletonCard';
import { PWAInstallPrompt } from '@/components/ui/PWAInstallPrompt';
import { filterProducts } from '@/utils/productFilters';
import { EmptyState } from '@/components/ui/EmptyState';
import { AppButton } from '@/components/ui/AppButton';

import type { ComponentProps } from 'react';
import { fontFor } from '@/theme/fonts';
import { CONDITION_LABELS } from '@/constants/products';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { radius, spacing, elevation } from '@/theme/tokens';
import { useTabBarSpace } from '@/hooks/useTabBarSpace';

type CategoryItem = { label: string; icon: ComponentProps<typeof Ionicons>['name'] };
const CATEGORIES: CategoryItem[] = [
    { label: 'Todos', icon: 'grid-outline' },
    { label: 'Libros', icon: 'book-outline' },
    { label: 'Electrónica', icon: 'laptop-outline' },
    { label: 'Ropa', icon: 'shirt-outline' },
    { label: 'Papelería', icon: 'pencil-outline' },
    { label: 'Servicios', icon: 'construct-outline' },
    { label: 'Otros', icon: 'cube-outline' },
];

const GRID_GAP = 12;

export default function HomeScreen() {
    const tabBarSpace = useTabBarSpace();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [maxItems, setMaxItems] = useState(PRODUCTS_PAGE_SIZE);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [activeCategory, setActiveCategory] = useState<string>('Todos');
    const [showMarketplace, setShowMarketplace] = useState(false);
    const [gridWidth, setGridWidth] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [selectedCondition, setSelectedCondition] = useState<string | null>(null);
    const debouncedSearch = useDebounce(searchQuery, 300);
    const { user, school } = useAuth();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const schoolId = user?.schoolId;

    const isLargeScreen = width > 1080;
    const isMobileWeb = Platform.OS === 'web' && width <= 800;

    const fallbackGridWidth = Math.max(width - (isLargeScreen ? 320 : 0), 0);
    const availableGridWidth = Math.max((gridWidth || fallbackGridWidth) - 32, 0);
    const numColumns = Math.min(5, Math.max(2, Math.floor((availableGridWidth + GRID_GAP) / 170)));
    const cardWidth = (availableGridWidth - (numColumns - 1) * GRID_GAP) / numColumns;

    useEffect(() => {
        if (!schoolId) return;
        setLoadError(false);
        const unsubscribe = subscribeToProducts(schoolId, maxItems, (data, { hasMore: more, hasError }) => {
            setProducts(data);
            setHasMore(more);
            setLoadError(Boolean(hasError));
            setLoading(false);
            setLoadingMore(false);
            setRefreshing(false);
        });

        return () => unsubscribe();
    }, [refreshKey, schoolId, maxItems]);

    const handleRefresh = () => {
        setRefreshing(true);
        setLoading(true);
        setLoadError(false);
        setMaxItems(PRODUCTS_PAGE_SIZE);
        setRefreshKey(current => current + 1);
    };

    // Pide la siguiente página; la suscripción se renueva con más productos
    const loadMore = () => {
        if (!hasMore || loadingMore || loading || loadError) return;
        setLoadingMore(true);
        setMaxItems(current => current + PRODUCTS_PAGE_SIZE);
    };

    // Carga la siguiente página cuando faltan ~2 pantallas para el final
    const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
        if (layoutMeasurement.height + contentOffset.y >= contentSize.height - layoutMeasurement.height * 2) {
            loadMore();
        }
    };

    const normalize = (s: string) =>
        s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    // Combined filter: category + search text + price + condition
    const filteredProducts = filterProducts(products, {
        category: activeCategory,
        searchText: debouncedSearch,
        minPrice,
        maxPrice,
        condition: selectedCondition
    });
    const activeFilters: string[] = [];
    if (activeCategory !== 'Todos') activeFilters.push(activeCategory);
    if (searchQuery.trim()) activeFilters.push(`"${searchQuery.trim()}"`);
    if (minPrice || maxPrice) activeFilters.push(`Precio ${minPrice || '0'}-${maxPrice || 'sin máximo'}`);
    if (selectedCondition) activeFilters.push(CONDITION_LABELS[selectedCondition as keyof typeof CONDITION_LABELS] || selectedCondition);
    const hasActiveFilters = activeFilters.length > 0;
    const categoryMatches = CATEGORIES.filter(c => c.label !== 'Todos' && c.label !== activeCategory && normalize(c.label).includes(normalize(searchQuery)));
    const productWord = (n: number) => (n === 1 ? 'producto' : 'productos');
    const countLabel = hasMore
        ? (hasActiveFilters
            ? `${filteredProducts.length} ${productWord(filteredProducts.length)} en ${activeFilters.join(', ')}, entre los ${products.length} más recientes`
            : `Los ${products.length} productos más recientes`)
        : `${filteredProducts.length} ${productWord(filteredProducts.length)}${hasActiveFilters ? ` en ${activeFilters.join(', ')}` : ''}`;
    const priceRangeError = minPrice && maxPrice && parseFloat(minPrice) > parseFloat(maxPrice)
        ? 'El precio mínimo es mayor que el máximo; no habrá resultados.'
        : null;
    const clearFilters = () => {
        setActiveCategory('Todos');
        setSearchQuery('');
        setMinPrice('');
        setMaxPrice('');
        setSelectedCondition(null);
    };

    const firstName = user?.displayName?.split(' ')[0] || 'Estudiante';

    const renderSkeletons = () => {
        const skeletons = Array(8).fill(null);
        return (
            <View style={[styles.list, { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP }]}>
                {skeletons.map((_, i) => (
                    <SkeletonCard key={`skel-${i}`} numColumns={numColumns} cardWidth={cardWidth} />
                ))}
            </View>
        );
    };

    if (isAdminRole(user?.role) && !showMarketplace) {
        return (
            <View style={styles.root}>
                <View style={[styles.topBar, styles.topBarBordered, { paddingTop: insets.top + 10, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                    <View style={styles.brandLeft}>
                        <View style={styles.brandMark} importantForAccessibility="no-hide-descendants">
                            <Ionicons name="shield-checkmark" size={18} color={colors.textOnDark} />
                        </View>
                        <Text style={styles.brandTitle}>Hola, {firstName}</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.marketplaceToggle}
                        onPress={() => setShowMarketplace(true)}
                        accessibilityRole="button"
                    >
                        <Ionicons name="cart-outline" size={20} color={colors.primary} />
                        <Text style={styles.toggleText}>Ver marketplace</Text>
                    </TouchableOpacity>
                </View>
                <AdminDashboardView bottomSpace={tabBarSpace} />
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <ScrollView 
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={200}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.primary}
                        colors={[colors.primary]}
                    />
                }
                style={{ backgroundColor: colors.background }}
                contentContainerStyle={[
                    isLargeScreen && styles.scrollContentWeb,
                    { paddingBottom: tabBarSpace }
                ]}
            >
                <View style={[isLargeScreen && styles.mainContentWrapperWeb]}>
                    <View style={[
                        styles.topBar,
                        { paddingTop: getSafeTopInset(insets.top) + 6 },
                        isLargeScreen && styles.topBarWeb,
                                            ]}>
                        {/* Branding row */}
                        <View style={styles.brandRow}>
                            <View style={styles.brandLeft}>
                                {!isLargeScreen && (
                                    <View style={styles.brandMark} importantForAccessibility="no-hide-descendants">
                                        <Ionicons name="storefront" size={18} color={colors.textOnDark} />
                                    </View>
                                )}
                                <View>
                                    <Text style={[styles.brandTitle, isLargeScreen && styles.brandTitleWeb]} accessibilityRole="header">
                                        {isLargeScreen ? `Hola, ${firstName}` : `Marketplace ${school?.shortName ?? ''}`.trim()}
                                    </Text>
                                    {isLargeScreen ? (
                                        <Text style={[styles.greetingSmall, styles.greetingSmallWeb]}>
                                            Lo que la comunidad {school?.shortName ? `del ${school.shortName} ` : ''}está vendiendo hoy
                                        </Text>
                                    ) : null}
                                </View>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                {isAdminRole(user?.role) && (
                                    <TouchableOpacity
                                        style={[styles.notificationBtn, isLargeScreen && styles.notificationBtnWeb]}
                                        onPress={() => setShowMarketplace(false)}
                                        accessibilityRole="button"
                                        accessibilityLabel="Ver panel de administración"
                                    >
                                        <Ionicons name="stats-chart" size={20} color={colors.text} />
                                    </TouchableOpacity>
                                )}
                                {isLargeScreen && (
                                    <TouchableOpacity
                                        style={styles.sellBtnWeb}
                                        onPress={() => router.push('/(tabs)/publish')}
                                        accessibilityRole="button"
                                    >
                                        <Ionicons name="add" size={18} color={colors.primary} />
                                        <Text style={styles.sellBtnWebText}>Vender algo</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    style={[styles.notificationBtn, isLargeScreen && styles.notificationBtnWeb]}
                                    onPress={() => router.push('/notifications')}
                                    accessibilityRole="button"
                                    accessibilityLabel="Notificaciones"
                                >
                                    <Ionicons name="notifications-outline" size={22} color={colors.text} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.profileHeaderBtn, isLargeScreen && styles.profileHeaderBtnWeb]}
                                    onPress={() => router.push('/(tabs)/profile')}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel="Mi perfil"
                                >
                                    {user?.photoURL ? (
                                        <Image source={{ uri: user.photoURL }} style={styles.profileHeaderImage as any} />
                                    ) : (
                                        <View style={styles.profileHeaderFallback}>
                                            <Text style={styles.profileHeaderFallbackText}>
                                                {firstName.charAt(0).toUpperCase()}
                                            </Text>
                                        </View>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                        {!isLargeScreen && <Text style={styles.greetingBig}>Hola, {firstName}. ¿Qué buscas hoy?</Text>}
                    </View>

                    {/* PWA Install Prompt for Mobile Web */}
                    {isMobileWeb && <PWAInstallPrompt />}

                    <View>
                        <View>
                            <View style={[
                                styles.searchBarWrapper, 
                                isLargeScreen && styles.searchBarWrapperWeb,
                                isMobileWeb && styles.searchBarWrapperMobileWeb
                            ]}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    <View style={[
                                        styles.searchBar, 
                                        { flex: 1 }, 
                                        isLargeScreen && styles.searchBarWeb,
                                        isMobileWeb && styles.searchBarMobileWeb
                                    ]}>
                                        <Ionicons name="search-outline" size={20} color={colors.textMuted} />
                                        <TextInput
                                            style={styles.searchInput}
                                            placeholder="Buscar productos"
                                            placeholderTextColor={colors.placeholder}
                                            accessibilityLabel="Buscar productos"
                                            value={searchQuery}
                                            onChangeText={setSearchQuery}
                                            returnKeyType="search"
                                            autoCorrect={false}
                                        />
                                        {searchQuery.length > 0 && (
                                            <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={10}>
                                                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                    <TouchableOpacity 
                                        style={[
                                            styles.filterBtn, 
                                            (minPrice || maxPrice || selectedCondition) && styles.filterBtnActive,
                                            isMobileWeb && styles.filterBtnMobileWeb
                                        ]}
                                        onPress={() => setShowFilters(true)}
                                        accessibilityRole="button"
                                        accessibilityLabel={(minPrice || maxPrice || selectedCondition) ? 'Filtros (activos)' : 'Filtros'}
                                    >
                                        <Ionicons name="options-outline" size={20} color={(minPrice || maxPrice || selectedCondition) ? colors.textOnDark : colors.primary} />
                                        {(isLargeScreen || isMobileWeb) && <Text style={[styles.filterBtnText, (minPrice || maxPrice || selectedCondition) && { color: colors.textOnDark }]}>Filtros</Text>}
                                    </TouchableOpacity>
                                </View>
                                
                                {/* Search Suggestions Dropdown */}
                                {searchQuery.length > 1 && categoryMatches.length > 0 && (
                                    <View style={styles.suggestionsBox}>
                                        {categoryMatches
                                            .map(c => (
                                                <TouchableOpacity 
                                                    key={c.label}
                                                    style={styles.suggestionItem}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Buscar en ${c.label}`}
                                                    onPress={() => {
                                                        setActiveCategory(c.label);
                                                        setSearchQuery('');
                                                    }}
                                                >
                                                    <Ionicons name={c.icon} size={16} color={colors.textMuted} />
                                                    <Text style={styles.suggestionText}>Buscar en <Text style={{ fontWeight: '700', fontFamily: fontFor('700') }}>{c.label}</Text></Text>
                                                </TouchableOpacity>
                                            ))
                                        }
                                    </View>
                                )}
                            </View>

                            <View style={[styles.categoriesSection, isLargeScreen && styles.categoriesSectionWeb]}>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.categoriesRow}
                                    accessibilityRole="radiogroup"
                                    accessibilityLabel="Categoría"
                                >
                                    {CATEGORIES.map(cat => {
                                        const isActive = activeCategory === cat.label;
                                        return (
                                            <TouchableOpacity
                                                key={cat.label}
                                                style={[styles.chip, isActive && styles.chipActive]}
                                                onPress={() => setActiveCategory(cat.label)}
                                                activeOpacity={0.75}
                                                accessibilityRole="radio"
                                                accessibilityState={{ checked: isActive }}
                                                aria-checked={isActive}
                                            >
                                                <Ionicons
                                                    name={cat.icon}
                                                    size={14}
                                                    color={isActive ? colors.textOnDark : colors.primary}
                                                />
                                                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                                                    {cat.label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>
                            </View>

                            {!loading && (
                                <View style={styles.searchResultsBanner}>
                                    <Text style={styles.searchResultsText}>
                                        {countLabel}
                                    </Text>
                                    {hasActiveFilters && (
                                        <TouchableOpacity onPress={clearFilters} accessibilityRole="button" hitSlop={10}>
                                            <Text style={styles.clearFiltersText}>Quitar filtros</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            )}

                            {/* Products grid */}
                            <View
                                style={styles.gridContainer}
                                onLayout={({ nativeEvent }) => {
                                    const nextWidth = Math.round(nativeEvent.layout.width);
                                    setGridWidth(current => current === nextWidth ? current : nextWidth);
                                }}
                            >
                                {loading ? (
                                    renderSkeletons()
                                ) : loadError ? (
                                    <EmptyState
                                        tone="error"
                                        icon="cloud-offline-outline"
                                        title="No pudimos cargar los productos"
                                        body="Revisa tu conexión e inténtalo de nuevo."
                                        actionLabel="Intentar de nuevo"
                                        onAction={handleRefresh}
                                    />
                                ) : filteredProducts.length === 0 ? (
                                    hasActiveFilters ? (
                                        <EmptyState
                                            icon="search-outline"
                                            title="Nada coincide con tu búsqueda"
                                            body={!products.length
                                                ? 'Todavía no hay productos publicados en tu escuela.'
                                                : hasMore
                                                    ? `Entre los ${products.length} productos más recientes no hay ninguno con ${activeFilters.join(', ')}. Carga más para buscar en los anteriores.`
                                                    : `Hay ${products.length} ${products.length === 1 ? 'producto publicado' : 'productos publicados'}, pero ninguno con ${activeFilters.join(', ')}.`}
                                            actionLabel="Quitar filtros"
                                            onAction={clearFilters}
                                        />
                                    ) : (
                                        <EmptyState
                                            icon="storefront-outline"
                                            title="Aún no hay productos"
                                            body="Cuando alguien de tu escuela publique algo, aparecerá aquí. Puedes ser la primera persona."
                                            actionLabel="Vender algo"
                                            onAction={() => router.push('/(tabs)/publish')}
                                        />
                                    )
                                ) : (
                                    <View style={[styles.list, { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP }]}>
                                        {filteredProducts.map(item => (
                                            <ProductCard
                                                key={item.id}
                                                product={item}
                                                onPress={() => router.push(`/products/${item.id}`)}
                                                numColumns={numColumns}
                                                cardWidth={cardWidth}
                                            />
                                        ))}
                                    </View>
                                )}

                                {!loading && !loadError && hasMore ? (
                                    <View style={styles.loadMore}>
                                        <AppButton
                                            title={loadingMore ? 'Cargando más productos' : 'Cargar más productos'}
                                            variant="secondary"
                                            onPress={loadMore}
                                            loading={loadingMore}
                                            fullWidth={false}
                                            accessibilityHint={`Se muestran ${products.length}. Agrega los ${PRODUCTS_PAGE_SIZE} anteriores.`}
                                        />
                                    </View>
                                ) : !loading && !loadError && products.length > PRODUCTS_PAGE_SIZE ? (
                                    <Text style={styles.endOfList}>Ya viste todo el catálogo.</Text>
                                ) : null}
                            </View>
                        </View>

                    </View>
                </View>
            </ScrollView>

            {/* Advanced Filters Modal */}
            <Modal
                visible={showFilters}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowFilters(false)}
                {...(Platform.OS === 'web' ? ({ 'aria-label': 'Filtros' } as object) : null)}
            >
                <View style={styles.modalBackdrop}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowFilters(false)} accessible={false} importantForAccessibility="no" />
                    <GlassSurface opaque style={[styles.filterSheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]} accessibilityViewIsModal={Platform.OS !== 'web'}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle} accessibilityRole="header">Filtros</Text>
                            <TouchableOpacity onPress={() => setShowFilters(false)} accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={10}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={styles.sheetContent}>
                            {/* Price Range */}
                            <Text style={styles.filterLabel}>Precio</Text>
                            <View style={styles.priceInputs}>
                                <View style={styles.priceField}>
                                    <Text style={styles.pricePrefix}>$</Text>
                                    <TextInput
                                        style={styles.priceInput}
                                        placeholder="Mínimo"
                                        accessibilityLabel="Precio mínimo"
                                        placeholderTextColor={colors.placeholder}
                                        keyboardType="numeric"
                                        value={minPrice}
                                        onChangeText={setMinPrice}
                                    />
                                </View>
                                <View style={styles.priceField}>
                                    <Text style={styles.pricePrefix}>$</Text>
                                    <TextInput
                                        style={styles.priceInput}
                                        placeholder="Máximo"
                                        accessibilityLabel="Precio máximo"
                                        placeholderTextColor={colors.placeholder}
                                        keyboardType="numeric"
                                        value={maxPrice}
                                        onChangeText={setMaxPrice}
                                    />
                                </View>
                            </View>

                            {priceRangeError ? (
                                <View style={styles.rangeErrorRow} accessibilityLiveRegion="polite" aria-live="polite">
                                    <Ionicons name="alert-circle" size={14} color={colors.error} />
                                    <Text style={styles.rangeError}>{priceRangeError}</Text>
                                </View>
                            ) : null}

                            {/* Condition */}
                            <Text style={styles.filterLabel} nativeID="condition-label">Condición</Text>
                            <View style={styles.conditionRow} accessibilityRole="radiogroup" aria-labelledby="condition-label">
                                {([[null, 'Cualquiera'], ...Object.entries(CONDITION_LABELS)] as [string | null, string][]).map(([cond, label]) => {
                                    const isActive = selectedCondition === cond;
                                    return (
                                        <TouchableOpacity
                                            key={cond ?? 'any'}
                                            style={[styles.conditionChip, isActive && styles.conditionChipActive]}
                                            onPress={() => setSelectedCondition(cond)}
                                            accessibilityRole="radio"
                                            accessibilityState={{ checked: isActive }}
                                            aria-checked={isActive}
                                        >
                                            <Text style={[styles.conditionChipText, isActive && styles.conditionChipTextActive]}>
                                                {label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                        </ScrollView>

                        <View style={styles.sheetActions}>
                            {hasActiveFilters ? (
                                <AppButton title="Quitar filtros" variant="ghost" onPress={clearFilters} fullWidth={false} style={styles.sheetReset} />
                            ) : null}
                            <AppButton
                                title={filteredProducts.length ? `Ver ${filteredProducts.length} ${filteredProducts.length === 1 ? 'producto' : 'productos'}` : 'Sin resultados con estos filtros'}
                                onPress={() => setShowFilters(false)}
                                fullWidth={false}
                                style={styles.sheetApply}
                            />
                        </View>
                    </GlassSurface>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    sellBtnWeb: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: colors.accent,
        paddingHorizontal: spacing.lg,
        height: 40,
        borderRadius: radius.sm,
    },
    sellBtnWebText: {
        color: colors.primary,
        fontSize: 15,
        fontFamily: fontFor('700'),
    },
    root: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scrollContentWeb: {
        alignItems: 'center',
        paddingBottom: 40,
    },
    mainContentWrapperWeb: {
        width: '100%',
        maxWidth: 1200,
        paddingHorizontal: spacing.lg,
    },
    topBar: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
        backgroundColor: colors.surface,
    },
    topBarWeb: {
        backgroundColor: 'transparent',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.xxl,
        paddingBottom: spacing.xl,
    },
    marketplaceToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: colors.surface,
        paddingHorizontal: 12,
        minHeight: 40,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.borderStrong,
    },
    topBarBordered: {
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    toggleText: {
        fontSize: 14,
        fontWeight: '600',
        fontFamily: fontFor('600'),
        color: colors.primary,
    },
    brandRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
    },
    brandLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    brandMark: {
        width: 32,
        height: 32,
        borderRadius: radius.xs,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    brandTitle: {
        color: colors.primary,
        fontSize: 16,
        fontFamily: fontFor('700'),
        lineHeight: 20,
    },
    brandTitleWeb: {
        color: colors.text,
        fontSize: 30,
        fontFamily: fontFor('800'),
        letterSpacing: -0.6,
        lineHeight: 36,
    },
    greetingSmall: {
        color: colors.textSecondary,
        fontSize: 12,
        fontWeight: '500',
        fontFamily: fontFor('500'),
    },
    greetingSmallWeb: {
        color: colors.textSecondary,
        fontSize: 15,
        fontFamily: fontFor('400'),
        marginTop: 2,
    },
    greetingBig: {
        color: colors.text,
        fontSize: 24,
        fontFamily: fontFor('800'),
        letterSpacing: -0.4,
        lineHeight: 30,
        marginTop: spacing.md,
        marginBottom: spacing.xs,
    },
    notificationBtn: {
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        backgroundColor: colors.background,
        justifyContent: 'center',
        alignItems: 'center',
    },
    notificationBtnWeb: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    profileHeaderBtn: {
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
    },
    profileHeaderBtnWeb: {
        borderColor: colors.border,
    },
    profileHeaderImage: {
        width: '100%',
        height: '100%',
    },
    profileHeaderFallback: {
        width: '100%',
        height: '100%',
        backgroundColor: colors.accent,
        justifyContent: 'center',
        alignItems: 'center',
    },
    profileHeaderFallbackText: {
        color: colors.primary,
        fontSize: 16,
        fontFamily: fontFor('800'),
    },
    searchBarWrapper: {
        backgroundColor: colors.surface,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        zIndex: 10,
    },
    searchBarWrapperWeb: {
        backgroundColor: 'transparent',
        borderBottomWidth: 0,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.lg,
        zIndex: 10,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        backgroundColor: colors.surface,
        borderRadius: radius.sm,
        paddingHorizontal: 14,
        minHeight: 48,
        borderWidth: 1,
        borderColor: colors.borderStrong,
    },
    searchBarWeb: {
        borderWidth: 1,
        borderColor: colors.borderStrong,
    },
    searchInput: {
        flex: 1,
        minWidth: 0,
        fontSize: 16,
        fontFamily: fontFor('400'),
        color: colors.text,
        paddingVertical: 10,
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
    },
    searchResultsBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
    },
    searchResultsText: {
        ...typography.presets.caption,
        flex: 1,
        color: colors.textSecondary,
        fontSize: 14,
    },
    clearFiltersText: {
        ...typography.presets.label,
        color: colors.primary,
    },
    loadMore: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        alignItems: 'center',
    },
    endOfList: {
        ...typography.presets.caption,
        color: colors.textSecondary,
        textAlign: 'center',
        paddingTop: spacing.lg,
    },
    categoriesSection: {
        paddingTop: spacing.md,
    },
    categoriesSectionWeb: {
        paddingTop: 0,
    },
    categoriesRow: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.xs,
        gap: spacing.sm,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        minHeight: 40,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    chipActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    chipText: {
        fontSize: 14,
        fontFamily: fontFor('500'),
        color: colors.text,
    },
    chipTextActive: {
        color: colors.textOnDark,
        fontFamily: fontFor('600'),
    },
    gridContainer: {
        marginTop: spacing.md,
    },
    list: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.xl,
    },

    // ─── Filter & Search Phase 2 Styles ─────────────────────────────────
    filterBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        paddingHorizontal: 14,
        height: 48,
        borderRadius: radius.sm,
    },
    filterBtnActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    filterBtnText: {
        fontSize: 15,
        fontFamily: fontFor('600'),
        color: colors.primary,
    },
    suggestionsBox: {
        position: 'absolute',
        top: 56,
        left: spacing.lg,
        right: spacing.lg,
        backgroundColor: colors.surface,
        borderRadius: radius.sm,
        padding: spacing.xs,
        zIndex: 100,
        borderWidth: 1,
        borderColor: colors.border,
        ...elevation.floating,
    },
    suggestionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 8,
    },
    suggestionText: {
        fontSize: 14,
        fontFamily: fontFor(),
        color: colors.text,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: 'flex-end',
        alignItems: 'center',
    },
    filterSheet: {
        width: '100%',
        maxWidth: 560,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        padding: spacing.xl,
        maxHeight: '85%',
    },
    sheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    sheetTitle: {
        fontSize: 22,
        fontFamily: fontFor('800'),
        color: colors.text,
    },
    sheetContent: {
        marginBottom: spacing.lg,
    },
    sheetActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        justifyContent: 'flex-end',
    },
    sheetReset: {},
    sheetApply: {
        flexGrow: 1,
    },
    rangeErrorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: spacing.sm,
    },
    rangeError: {
        ...typography.presets.caption,
        color: colors.error,
        flex: 1,
    },
    filterLabel: {
        fontSize: 15,
        fontFamily: fontFor('700'),
        color: colors.text,
        marginBottom: spacing.md,
        marginTop: spacing.lg,
    },
    priceInputs: {
        flexDirection: 'row',
        gap: 12,
    },
    priceField: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: radius.sm,
        paddingHorizontal: spacing.md,
        height: 48,
        borderWidth: 1,
        borderColor: colors.borderStrong,
    },
    pricePrefix: {
        fontSize: 16,
        fontWeight: '700',
        fontFamily: fontFor('700'),
        color: colors.textSecondary,
        marginRight: 4,
    },
    priceInput: {
        flex: 1,
        fontSize: 16,
        fontFamily: fontFor('400'),
        color: colors.text,
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
    },
    conditionRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    conditionChip: {
        paddingHorizontal: spacing.lg,
        minHeight: 40,
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    conditionChipActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    conditionChipText: {
        fontSize: 14,
        fontWeight: '600',
        fontFamily: fontFor('600'),
        color: colors.textSecondary,
    },
    conditionChipTextActive: {
        color: colors.textOnDark,
        fontFamily: fontFor('600'),
    },

    // ─── Mobile Web Specific Styles ──────────────────────────────────
    // En navegador móvil la búsqueda queda fija arriba al hacer scroll (flat: borde, sin sombra)
    searchBarWrapperMobileWeb: {
        // @ts-ignore: sticky solo existe en web
        position: Platform.OS === 'web' ? 'sticky' : 'relative',
        top: 0,
        zIndex: 100,
        paddingTop: spacing.sm,
        paddingBottom: spacing.md,
    },
    searchBarMobileWeb: {
        height: 48,
    },
    filterBtnMobileWeb: {
        height: 48,
        paddingHorizontal: 12,
    },
});
