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
import { getSafeTopInset } from '@/utils/pwa';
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
    if (selectedCondition) activeFilters.push(CONDITION_LABELS[selectedCondition as keyof typeof CONDITION_LABELS] || selectedCondition);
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
                        isMobileWeb && styles.topBarMobileWeb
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
                                >
                                    {CATEGORIES.map(cat => {
                                        const isActive = activeCategory === cat.label;
                                        return (
                                            <TouchableOpacity
                                                key={cat.label}
                                                style={[styles.chip, isActive && styles.chipActive]}
                                                onPress={() => setActiveCategory(cat.label)}
                                                activeOpacity={0.75}
                                                accessibilityRole="button"
                                                accessibilityState={{ selected: isActive }}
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
                                        {filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'}
                                        {hasActiveFilters ? ` en ${activeFilters.join(', ')}` : ''}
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
            >
                <View style={styles.modalBackdrop}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowFilters(false)} accessibilityLabel="Cerrar filtros" />
                    <GlassSurface style={styles.filterSheet} accessibilityViewIsModal>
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

                            {/* Condition */}
                            <Text style={styles.filterLabel}>Condición</Text>
                            <View style={styles.conditionRow}>
                                {Object.entries(CONDITION_LABELS).map(([cond, label]) => {
                                    const isActive = selectedCondition === cond;
                                    return (
                                        <TouchableOpacity
                                            key={cond}
                                            style={[styles.conditionChip, isActive && styles.conditionChipActive]}
                                            onPress={() => setSelectedCondition(isActive ? null : cond)}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: isActive }}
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
                                <Text style={styles.resetBtnText}>Quitar filtros</Text>
                            </TouchableOpacity>
                        </ScrollView>

                        <TouchableOpacity 
                            style={styles.applyBtn}
                            onPress={() => setShowFilters(false)}
                        >
                            <Text style={styles.applyBtnText}>Ver {filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'}</Text>
                        </TouchableOpacity>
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
        fontFamily: fontFor('900'),
        color: '#fff',
        marginBottom: 8,
        letterSpacing: 0,
    },
    heroSubtitle: {
        fontSize: 15,
        fontFamily: fontFor(),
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
        fontFamily: fontFor('700'),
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
        fontFamily: fontFor('800'),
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
        fontFamily: fontFor('600'),
        color: colors.text,
    },
    recentPrice: {
        fontSize: 13,
        fontWeight: '700',
        fontFamily: fontFor('700'),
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
        fontFamily: fontFor('900'),
        color: colors.primary,
    },
    statsLabel: {
        fontSize: 13,
        color: colors.textMuted,
        fontWeight: '500',
        fontFamily: fontFor('500'),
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
        fontFamily: fontFor('500'),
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
    categoriesSection: {
        paddingTop: spacing.md,
    },
    categoriesSectionWeb: {
        paddingTop: 0,
    },
    categoriesLabel: {
        fontSize: 12,
        fontWeight: '700',
        fontFamily: fontFor('700'),
        color: colors.textMuted,
        letterSpacing: 0.8,
        paddingHorizontal: 16,
        marginBottom: 8,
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
        fontFamily: fontFor('700'),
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
        backgroundColor: 'rgba(15, 27, 45, 0.28)',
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
        marginBottom: 20,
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
    applyBtn: {
        backgroundColor: colors.primary,
        minHeight: 52,
        borderRadius: radius.sm,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: spacing.sm,
    },
    applyBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
        fontFamily: fontFor('700'),
    },
    resetBtn: {
        alignSelf: 'center',
        marginTop: spacing.xl,
        padding: spacing.sm,
    },
    resetBtnText: {
        fontSize: 15,
        color: colors.primary,
        fontFamily: fontFor('600'),
    },

    // ─── Mobile Web Specific Styles ──────────────────────────────────
    topBarMobileWeb: {},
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
    chipMobileWeb: {
        paddingVertical: 12,
        paddingHorizontal: 18,
    },
});
