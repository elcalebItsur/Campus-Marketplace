import React, { useEffect, useState } from 'react';
import {
    View, FlatList, StyleSheet, ActivityIndicator,
    Text, TouchableOpacity, ScrollView, RefreshControl,
    TextInput, useWindowDimensions, Platform, Image, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Product } from '@/types/product';
import { subscribeToProducts } from '@/services/productService';
import { ProductCard } from '@/components/product/ProductCard';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { getSafeTopInset, getSafeBottomInset } from '@/utils/pwa';
import { useAuth } from '@/context/AuthContext';
import { isAdminRole } from '@/types/role';
import { AdminDashboardView } from '@/components/admin/AdminDashboardView';
import { useDebounce } from '@/utils/useDebounce';
import { SkeletonCard } from '@/components/ui/SkeletonCard';
import { PWAInstallPrompt } from '@/components/ui/PWAInstallPrompt';
import { filterProducts } from '@/utils/productFilters';
import { formatPrice } from '@/utils/text';
import { logger } from '@/utils/logger';

import type { ComponentProps } from 'react';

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
const CONDITION_LABELS: Record<string, string> = {
    new: 'Nuevo',
    good: 'Buen estado',
    fair: 'Desgastado',
};

export default function HomeScreen() {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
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

    const fallbackGridWidth = Math.max(width - (isLargeScreen ? 670 : 0), 0);
    const availableGridWidth = Math.max((gridWidth || fallbackGridWidth) - 32, 0);
    const numColumns = Math.min(4, Math.max(1, Math.floor((availableGridWidth + 10) / 170)));
    const cardWidth = (availableGridWidth - (numColumns - 1) * 10) / numColumns;

    useEffect(() => {
        if (!schoolId) return;
        setLoading(true);
        setLoadError(false);
        const unsubscribe = subscribeToProducts(schoolId, (data, hasError) => {
            setProducts(data);
            setLoadError(Boolean(hasError));
            setLoading(false);
            setRefreshing(false);
        });

        return () => unsubscribe();
    }, [refreshKey, schoolId]);

    const handleRefresh = () => {
        setRefreshing(true);
        setLoading(true);
        setLoadError(false);
        setRefreshKey(current => current + 1);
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
    if (selectedCondition) activeFilters.push(CONDITION_LABELS[selectedCondition] || selectedCondition);
    const hasActiveFilters = activeFilters.length > 0;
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
            <View style={[styles.list, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }]}>
                {skeletons.map((_, i) => (
                    <SkeletonCard key={`skel-${i}`} numColumns={numColumns} cardWidth={cardWidth} />
                ))}
            </View>
        );
    };

    if (isAdminRole(user?.role) && !showMarketplace) {
        return (
            <View style={styles.root}>
                <View style={[styles.topBar, { paddingTop: insets.top + 10, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                    <View>
                        <Text style={styles.greetingSmall}>Vista de Administrador</Text>
                        <Text style={styles.greetingBig}>Dashboard Global</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.marketplaceToggle}
                        onPress={() => setShowMarketplace(true)}
                    >
                        <Ionicons name="cart-outline" size={20} color={colors.primary} />
                        <Text style={styles.toggleText}>Ver Marketplace</Text>
                    </TouchableOpacity>
                </View>
                <AdminDashboardView />
            </View>
        );
    }

    return (
        <View style={[styles.root, !isLargeScreen && { backgroundColor: colors.primary }]}>
            <ScrollView 
                showsVerticalScrollIndicator={false}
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
                    !isLargeScreen && { paddingBottom: isMobileWeb ? (70 + getSafeBottomInset(insets.bottom)) : Math.max(insets.bottom + 80, 100) }
                ]}
            >
                <View style={[isLargeScreen && styles.mainContentWrapperWeb]}>
                    <View style={[
                        styles.topBar,
                        { paddingTop: getSafeTopInset(insets.top) + 6 },
                        isLargeScreen && styles.topBarWeb,
                        isMobileWeb && styles.topBarMobileWeb
                    ]}>
                        {/* Branding row */}
                        <View style={styles.brandRow}>
                            <View style={styles.brandLeft}>
                                {!isLargeScreen && (
                                    <View style={styles.brandIconWrap}>
                                        <Ionicons name="storefront-outline" size={22} color={colors.textOnDark} />
                                    </View>
                                )}
                                <View>
                                    <Text style={[styles.brandTitle, isLargeScreen && styles.brandTitleWeb]}>
                                        {isLargeScreen ? 'Explorar Productos' : 'Marketplace'}
                                    </Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <Ionicons name="hand-left-outline" size={11} color={isLargeScreen ? colors.textMuted : "rgba(255,255,255,0.6)"} />
                                        <Text style={[styles.greetingSmall, isLargeScreen && styles.greetingSmallWeb]}>Hola, {firstName}</Text>
                                    </View>
                                </View>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                {isAdminRole(user?.role) && (
                                    <TouchableOpacity
                                        style={[styles.notificationBtn, isLargeScreen && styles.notificationBtnWeb]}
                                        onPress={() => setShowMarketplace(false)}
                                    >
                                        <Ionicons name="stats-chart" size={20} color={isLargeScreen ? colors.text : colors.textOnDark} />
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    style={[styles.notificationBtn, isLargeScreen && styles.notificationBtnWeb]}
                                    onPress={() => router.push('/notifications')}
                                >
                                    <Ionicons name="notifications-outline" size={22} color={isLargeScreen ? colors.text : colors.textOnDark} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.profileHeaderBtn, isLargeScreen && styles.profileHeaderBtnWeb]}
                                    onPress={() => router.push('/(tabs)/profile')}
                                    activeOpacity={0.7}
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
                        {!isLargeScreen && <Text style={styles.greetingBig}>¿Qué buscas hoy?</Text>}
                    </View>

                    {/* PWA Install Prompt for Mobile Web */}
                    {isMobileWeb && <PWAInstallPrompt />}

                    {/* Banner Hero - Only for Web Large Screens */}
                    {isLargeScreen && (
                        <View style={styles.heroBanner}>
                            <View style={styles.heroContent}>
                                <Text style={styles.heroTitle}>Marketplace Escolar {school?.shortName ?? ''}</Text>
                                <Text style={styles.heroSubtitle}>Compra y vende tus materiales escolares de forma segura con tus compañeros.</Text>
                                <TouchableOpacity 
                                    style={styles.heroButton}
                                    onPress={() => router.push('/(tabs)/publish')}
                                >
                                    <Text style={styles.heroButtonText}>Vender algo ahora</Text>
                                    <Ionicons name="arrow-forward" size={18} color="#fff" />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.heroDecoration}>
                                <Ionicons name="cart" size={120} color="rgba(255,255,255,0.15)" />
                            </View>
                        </View>
                    )}

                    <View style={[isLargeScreen && styles.twoColumnLayout]}>
                        <View style={[isLargeScreen && styles.leftColumn]}>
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
                                            placeholder="Buscar productos..."
                                            placeholderTextColor={colors.textMuted}
                                            value={searchQuery}
                                            onChangeText={setSearchQuery}
                                            returnKeyType="search"
                                            autoCorrect={false}
                                        />
                                        {searchQuery.length > 0 && (
                                            <TouchableOpacity onPress={() => setSearchQuery('')}>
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
                                    >
                                        <Ionicons name="options-outline" size={20} color={(minPrice || maxPrice || selectedCondition) ? '#fff' : colors.primary} />
                                        {(isLargeScreen || isMobileWeb) && <Text style={[styles.filterBtnText, (minPrice || maxPrice || selectedCondition) && { color: '#fff' }]}>Filtros</Text>}
                                    </TouchableOpacity>
                                </View>
                                
                                {/* Search Suggestions Dropdown */}
                                {searchQuery.length > 1 && (
                                    <View style={styles.suggestionsBox}>
                                        {CATEGORIES.filter(c => c.label !== 'Todos' && normalize(c.label).includes(normalize(searchQuery)))
                                            .map(c => (
                                                <TouchableOpacity 
                                                    key={c.label} 
                                                    style={styles.suggestionItem}
                                                    onPress={() => {
                                                        setActiveCategory(c.label);
                                                        setSearchQuery('');
                                                    }}
                                                >
                                                    <Ionicons name={c.icon} size={16} color={colors.textMuted} />
                                                    <Text style={styles.suggestionText}>Buscar en <Text style={{ fontWeight: '700' }}>{c.label}</Text></Text>
                                                </TouchableOpacity>
                                            ))
                                        }
                                    </View>
                                )}
                            </View>

                            <View style={[styles.categoriesSection, isLargeScreen && styles.categoriesSectionWeb]}>
                                <Text style={styles.categoriesLabel}>Categorías</Text>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.categoriesRow}
                                >
                                    {CATEGORIES.map(cat => {
                                        const isActive = activeCategory === cat.label;
                                        return (
                                            <TouchableOpacity
                                                key={cat.label}
                                                style={[styles.chip, isActive && styles.chipActive]}
                                                onPress={() => setActiveCategory(cat.label)}
                                                activeOpacity={0.75}
                                            >
                                                <Ionicons
                                                    name={cat.icon}
                                                    size={14}
                                                    color={isActive ? '#fff' : colors.primary}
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
                                        {filteredProducts.length} {filteredProducts.length === 1 ? 'resultado' : 'resultados'}
                                        {hasActiveFilters ? ` | ${activeFilters.join(' | ')}` : ' disponibles'}
                                    </Text>
                                    {hasActiveFilters && (
                                        <TouchableOpacity onPress={clearFilters} accessibilityRole="button">
                                            <Text style={styles.clearFiltersText}>Limpiar</Text>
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
                                    <View style={styles.center}>
                                        <Ionicons name="cloud-offline-outline" size={56} color={colors.textMuted} />
                                        <Text style={styles.emptyTitle}>No pudimos cargar los productos</Text>
                                        <Text style={styles.emptySubtitle}>Revisa tu conexión e intenta de nuevo.</Text>
                                        <TouchableOpacity
                                            style={styles.retryButton}
                                            onPress={handleRefresh}
                                            accessibilityRole="button"
                                        >
                                            <Ionicons name="refresh" size={18} color="#fff" />
                                            <Text style={styles.retryButtonText}>Intentar de nuevo</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : filteredProducts.length === 0 ? (
                                    <View style={styles.center}>
                                        <Ionicons
                                            name={debouncedSearch.trim() ? 'search-outline' : 'file-tray-outline'}
                                            size={64}
                                            color={colors.border}
                                        />
                                        <Text style={styles.emptyTitle}>
                                            {debouncedSearch.trim() ? 'Sin resultados' : 'Sin productos aquí'}
                                        </Text>
                                        <Text style={styles.emptySubtitle}>
                                            {debouncedSearch.trim()
                                                ? 'Intenta con otro término de búsqueda o cambia la categoría.'
                                                : activeCategory !== 'Todos'
                                                    ? `No hay productos en "${activeCategory}" aún.`
                                                    : 'Sé el primero en publicar algo.'}
                                        </Text>
                                    </View>
                                ) : (
                                    <View style={[styles.list, { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }]}>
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
                            </View>
                        </View>

                        {/* Right Sidebar - Web only */}
                        {isLargeScreen && (
                            <View style={styles.rightSidebar}>
                                <View style={styles.sidebarSection}>
                                    <Text style={styles.sidebarSectionTitle}>Recién llegados</Text>
                                    {products.slice(0, 3).map(p => (
                                        <TouchableOpacity 
                                            key={`recent-${p.id}`} 
                                            style={styles.recentItem}
                                            onPress={() => router.push(`/products/${p.id}`)}
                                        >
                                            <Image source={{ uri: p.images?.[0] }} style={styles.recentThumb as any} />
                                            <View style={styles.recentInfo}>
                                                <Text style={styles.recentTitle} numberOfLines={1}>{p.title}</Text>
                                                <Text style={styles.recentPrice}>{formatPrice(p.price)}</Text>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <View style={styles.sidebarSection}>
                                    <View style={styles.statsCard}>
                                        <Ionicons name="stats-chart" size={24} color={colors.primary} />
                                        <View>
                                            <Text style={styles.statsValue}>{products.length}</Text>
                                            <Text style={styles.statsLabel}>Productos activos</Text>
                                        </View>
                                    </View>
                                </View>

                                <View style={styles.sidebarSection}>
                                    <Text style={styles.sidebarSectionTitle}>Tips para vender</Text>
                                    <View style={styles.tipCard}>
                                        <Ionicons name="bulb-outline" size={20} color={colors.accent} />
                                        <Text style={styles.tipText}>Usa buenas fotos con luz natural para vender más rápido.</Text>
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>

            {/* Advanced Filters Modal */}
            <Modal
                visible={showFilters}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowFilters(false)}
            >
                <View style={styles.modalBackdrop}>
                    <View style={styles.filterSheet}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>Filtros Avanzados</Text>
                            <TouchableOpacity onPress={() => setShowFilters(false)}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={styles.sheetContent}>
                            {/* Price Range */}
                            <Text style={styles.filterLabel}>Rango de Precio</Text>
                            <View style={styles.priceInputs}>
                                <View style={styles.priceField}>
                                    <Text style={styles.pricePrefix}>$</Text>
                                    <TextInput
                                        style={styles.priceInput}
                                        placeholder="Min"
                                        keyboardType="numeric"
                                        value={minPrice}
                                        onChangeText={setMinPrice}
                                    />
                                </View>
                                <View style={styles.priceField}>
                                    <Text style={styles.pricePrefix}>$</Text>
                                    <TextInput
                                        style={styles.priceInput}
                                        placeholder="Max"
                                        keyboardType="numeric"
                                        value={maxPrice}
                                        onChangeText={setMaxPrice}
                                    />
                                </View>
                            </View>

                            {/* Condition */}
                            <Text style={styles.filterLabel}>Estado del Producto</Text>
                            <View style={styles.conditionRow}>
                                {Object.entries(CONDITION_LABELS).map(([cond, label]) => {
                                    const isActive = selectedCondition === cond;
                                    return (
                                        <TouchableOpacity
                                            key={cond}
                                            style={[styles.conditionChip, isActive && styles.conditionChipActive]}
                                            onPress={() => setSelectedCondition(isActive ? null : cond)}
                                        >
                                            <Text style={[styles.conditionChipText, isActive && styles.conditionChipTextActive]}>
                                                {label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            <TouchableOpacity 
                                style={styles.resetBtn}
                                onPress={clearFilters}
                            >
                                <Text style={styles.resetBtnText}>Limpiar todos los filtros</Text>
                            </TouchableOpacity>
                        </ScrollView>

                        <TouchableOpacity 
                            style={styles.applyBtn}
                            onPress={() => setShowFilters(false)}
                        >
                            <Text style={styles.applyBtnText}>Ver resultados</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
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
        maxWidth: 1400,
        paddingHorizontal: 20,
    },
    heroBanner: {
        backgroundColor: colors.primary,
        borderRadius: 18,
        paddingVertical: 24,
        paddingHorizontal: 32,
        marginBottom: 22,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        overflow: 'hidden',
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 8,
    },
    heroContent: {
        flex: 1,
        zIndex: 2,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: '900',
        color: '#fff',
        marginBottom: 8,
        letterSpacing: 0,
    },
    heroSubtitle: {
        fontSize: 15,
        color: 'rgba(255,255,255,0.85)',
        marginBottom: 14,
        maxWidth: 560,
        lineHeight: 22,
    },
    heroButton: {
        backgroundColor: colors.accent,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        alignSelf: 'flex-start',
    },
    heroButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '700',
    },
    heroDecoration: {
        position: 'absolute',
        right: -20,
        bottom: -20,
        zIndex: 1,
    },
    twoColumnLayout: {
        flexDirection: 'row',
        gap: 30,
    },
    leftColumn: {
        flex: 1,
    },
    rightSidebar: {
        width: 320,
        gap: 24,
    },
    sidebarSection: {
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: 20,
        borderWidth: 1,
        borderColor: colors.border,
    },
    topBar: {
        paddingHorizontal: 16,
        paddingBottom: 14,
        backgroundColor: colors.primary,
    },
    topBarWeb: {
        backgroundColor: 'transparent',
        paddingHorizontal: 0,
        paddingTop: 40,
        paddingBottom: 20,
    },
    marketplaceToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: colors.surface,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
    },
    toggleText: {
        fontSize: 14,
        fontWeight: '600',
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
    brandIconWrap: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    sidebarSectionTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: colors.text,
        marginBottom: 16,
    },
    recentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 12,
    },
    recentThumb: {
        width: 50,
        height: 50,
        borderRadius: 10,
        backgroundColor: colors.background,
    },
    recentInfo: {
        flex: 1,
    },
    recentTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.text,
    },
    recentPrice: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.primary,
        marginTop: 2,
    },
    statsCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    statsValue: {
        fontSize: 24,
        fontWeight: '900',
        color: colors.primary,
    },
    statsLabel: {
        fontSize: 13,
        color: colors.textMuted,
        fontWeight: '500',
    },
    tipCard: {
        flexDirection: 'row',
        gap: 12,
        backgroundColor: colors.accent + '10',
        padding: 14,
        borderRadius: 12,
        borderLeftWidth: 4,
        borderLeftColor: colors.accent,
    },
    tipText: {
        flex: 1,
        fontSize: 13,
        color: colors.textSecondary,
        lineHeight: 18,
        fontWeight: '500',
    },
    brandTitle: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: -0.3,
        lineHeight: 20,
    },
    brandTitleWeb: {
        color: colors.text,
        fontSize: 24,
        fontWeight: '900',
        letterSpacing: -0.8,
    },
    greetingSmall: {
        color: 'rgba(255,255,255,0.65)',
        fontSize: 11,
        fontWeight: '500',
    },
    greetingSmallWeb: {
        color: colors.textMuted,
        fontSize: 13,
    },
    greetingBig: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        marginTop: 8,
        opacity: 0.95,
        letterSpacing: -0.2,
    },
    notificationBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    notificationBtnWeb: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
    },
    profileHeaderBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.3)',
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
        color: '#fff',
        fontSize: 16,
        fontWeight: '800',
    },
    searchBarWrapper: {
        backgroundColor: colors.primary,
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    searchBarWrapperWeb: {
        backgroundColor: 'transparent',
        paddingHorizontal: 0,
        paddingBottom: 20,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.surface,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    searchBarWeb: {
        borderRadius: 16,
        borderWidth: 1.5,
        borderColor: colors.border,
        paddingVertical: 14,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: colors.text,
        paddingVertical: 2,
    },
    searchResultsBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        paddingVertical: 8,
        marginBottom: 4,
    },
    searchResultsText: {
        ...typography.presets.caption,
        flex: 1,
        color: colors.textSecondary,
        fontWeight: '600',
    },
    clearFiltersText: {
        ...typography.presets.label,
        color: colors.primary,
    },
    categoriesSection: {
        backgroundColor: colors.surface,
        paddingTop: 12,
        paddingBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    categoriesSectionWeb: {
        backgroundColor: 'transparent',
        borderBottomWidth: 0,
        paddingTop: 0,
        marginBottom: 10,
    },
    categoriesLabel: {
        fontSize: 11,
        fontWeight: '700',
        color: colors.textMuted,
        textTransform: 'uppercase',
        letterSpacing: 0.8,
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    categoriesRow: {
        paddingHorizontal: 0,
        paddingBottom: 12,
        gap: 10,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 22,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    chipActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    chipText: {
        fontSize: 13,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    chipTextActive: {
        color: '#fff',
        fontWeight: '700',
    },
    gridContainer: {
        marginTop: 10,
    },
    list: {
        paddingHorizontal: 16,
        paddingBottom: 20,
    },
    columnWrapper: {
        justifyContent: 'space-between',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 60,
    },
    loadingText: {
        ...typography.presets.caption,
        color: colors.textMuted,
        marginTop: 8,
    },
    emptyTitle: {
        ...typography.presets.sectionTitle,
        color: colors.text,
        fontSize: 22,
        marginTop: 12,
    },
    emptySubtitle: {
        ...typography.presets.body,
        color: colors.textSecondary,
        textAlign: 'center',
        paddingHorizontal: 40,
        maxWidth: 400,
    },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: colors.primary,
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        marginTop: 8,
    },
    retryButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '700',
    },

    // ─── Filter & Search Phase 2 Styles ─────────────────────────────────
    filterBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
        paddingHorizontal: 16,
        height: 50,
        borderRadius: 14,
    },
    filterBtnActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    filterBtnText: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.primary,
    },
    suggestionsBox: {
        position: 'absolute',
        top: 60,
        left: 0,
        right: 0,
        backgroundColor: colors.surface,
        borderRadius: 12,
        padding: 8,
        zIndex: 100,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        borderWidth: 1,
        borderColor: colors.border,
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
        color: colors.text,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    filterSheet: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 24,
        maxHeight: '80%',
    },
    sheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    sheetTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: colors.text,
    },
    sheetContent: {
        marginBottom: 20,
    },
    filterLabel: {
        fontSize: 15,
        fontWeight: '700',
        color: colors.text,
        marginBottom: 12,
        marginTop: 16,
    },
    priceInputs: {
        flexDirection: 'row',
        gap: 12,
    },
    priceField: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundAlt,
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 50,
        borderWidth: 1,
        borderColor: colors.border,
    },
    pricePrefix: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.textSecondary,
        marginRight: 4,
    },
    priceInput: {
        flex: 1,
        fontSize: 15,
        color: colors.text,
    },
    conditionRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    conditionChip: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: colors.backgroundAlt,
        borderWidth: 1,
        borderColor: colors.border,
    },
    conditionChipActive: {
        backgroundColor: colors.primary + '15',
        borderColor: colors.primary,
    },
    conditionChipText: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    conditionChipTextActive: {
        color: colors.primary,
        fontWeight: '700',
    },
    applyBtn: {
        backgroundColor: colors.primary,
        height: 56,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    applyBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    resetBtn: {
        alignSelf: 'center',
        marginTop: 30,
        padding: 10,
    },
    resetBtnText: {
        fontSize: 14,
        color: colors.error,
        fontWeight: '600',
        textDecorationLine: 'underline',
    },

    // ─── Mobile Web Specific Styles ──────────────────────────────────
    topBarMobileWeb: {
        backgroundColor: colors.primary,
        // Extend background behind status bar / dynamic island in PWA mode
        // The paddingTop is handled dynamically via insets in the component
    },
    searchBarWrapperMobileWeb: {
        // @ts-ignore: sticky is supported in web
        position: Platform.OS === 'web' ? 'sticky' : 'relative',
        top: 0,
        zIndex: 100,
        backgroundColor: colors.primary,
        // When sticky activates, we need top padding to clear the Dynamic Island / status bar.
        // This padding is only visible when the bar is stuck to the top.
        paddingTop: Platform.OS === 'web' ? 'env(safe-area-inset-top, 0px)' as any : 0,
        paddingBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
    },
    searchBarMobileWeb: {
        height: 48,
    },
    filterBtnMobileWeb: {
        height: 48,
        paddingHorizontal: 12,
    },
    chipMobileWeb: {
        paddingVertical: 12,
        paddingHorizontal: 18,
    },
});
