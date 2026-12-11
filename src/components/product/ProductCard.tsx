import React from 'react';
import { View, Text, Image, StyleSheet, Pressable, useWindowDimensions, Platform, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '@/types/product';
import { colors } from '@/theme/colors';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';
import { formatPrice, normalizeText } from '@/utils/text';
import { UserAvatar } from '../ui/UserAvatar';

interface ProductCardProps {
    product: Product;
    onPress: () => void;
    showStatus?: boolean;
    numColumns?: number;
    cardWidth?: number;
}

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
    libros: 'book-outline',
    electronica: 'laptop-outline',
    ropa: 'shirt-outline',
    papeleria: 'pencil-outline',
    servicios: 'construct-outline',
    otros: 'cube-outline',
};

export function categoryIcon(category?: string): keyof typeof Ionicons.glyphMap {
    return CATEGORY_ICONS[normalizeText(category ?? '')] ?? 'cube-outline';
}

const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
    active: { label: 'Activo', bg: colors.successLight, fg: colors.success },
    sold: { label: 'Vendido', bg: colors.tagBg, fg: colors.textSecondary },
    reserved: { label: 'Apartado', bg: colors.warningLight, fg: colors.warning },
};

/**
 * Tarjeta de producto (Flat): superficie blanca, borde de 1px, sin sombra.
 * La etiqueta dorada del precio es el elemento distintivo del sistema: dorado = dinero / vender.
 */
export const ProductCard: React.FC<ProductCardProps> = ({ product, onPress, showStatus = false, numColumns = 2, cardWidth: measured }) => {
    const { width } = useWindowDimensions();
    const cardWidth = measured ?? (width - spacing.lg * 2 - (numColumns - 1) * 12) / numColumns;
    const imageUri = product.images?.[0];
    const hasImage = !!imageUri && (imageUri.startsWith('data:') || imageUri.startsWith('http'));
    const status = STATUS[product.status];
    const price = formatPrice(product.price);

    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="link"
            accessibilityLabel={`${product.title}, ${price}, ${product.category}, vende ${product.sellerName}${showStatus && status ? `, ${status.label}` : ''}`}
            style={(state) => {
                const { hovered, focused } = state as typeof state & { hovered?: boolean; focused?: boolean };
                return [
                    styles.card,
                    { width: cardWidth },
                    hovered && styles.cardHover,
                    state.pressed && styles.cardPressed,
                    focused && focusRing,
                ];
            }}
        >
            <View style={styles.imageContainer}>
                {hasImage ? (
                    <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors />
                ) : (
                    <View style={styles.imageFallback}>
                        <Ionicons name={categoryIcon(product.category)} size={40} color={colors.primary} />
                    </View>
                )}
                {showStatus && status && (
                    <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                        <Text style={[styles.statusText, { color: status.fg }]}>{status.label}</Text>
                    </View>
                )}
            </View>

            <View style={styles.content}>
                <View style={styles.priceTag}>
                    <Text style={styles.priceText}>{price}</Text>
                </View>
                <Text style={styles.title} numberOfLines={2}>
                    {product.title}
                </Text>
                <View style={styles.metaRow}>
                    <Ionicons name={categoryIcon(product.category)} size={14} color={colors.textMuted} />
                    <Text style={styles.metaText} numberOfLines={1}>{product.category}</Text>
                </View>
                <View style={styles.sellerRow}>
                    <UserAvatar userId={product.sellerId} userName={product.sellerName} size={20} />
                    <Text style={styles.sellerName} numberOfLines={1}>{product.sellerName}</Text>
                </View>
            </View>
        </Pressable>
    );
};

const webTransition = Platform.OS === 'web'
    ? ({ transitionProperty: 'border-color, background-color', transitionDuration: '150ms', cursor: 'pointer' } as ViewStyle)
    : null;

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
        ...webTransition,
    },
    cardHover: { borderColor: colors.borderStrong },
    cardPressed: { backgroundColor: colors.surfaceAlt },
    imageContainer: {
        width: '100%',
        aspectRatio: 1,
        backgroundColor: colors.tagBg,
    },
    image: { width: '100%', height: '100%' },
    imageFallback: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primaryTint,
    },
    statusBadge: {
        position: 'absolute',
        top: spacing.sm,
        left: spacing.sm,
        borderRadius: radius.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
    },
    statusText: { fontSize: 12, fontFamily: fontFor('600') },
    content: {
        padding: spacing.md,
        gap: 6,
    },
    // Etiqueta de precio: dorado con texto azul (6.1:1)
    priceTag: {
        alignSelf: 'flex-start',
        backgroundColor: colors.accent,
        borderRadius: radius.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
    },
    priceText: {
        fontSize: 16,
        fontFamily: fontFor('800'),
        color: colors.primary,
        fontVariant: ['tabular-nums'],
    },
    title: {
        fontSize: 15,
        fontFamily: fontFor('600'),
        color: colors.text,
        lineHeight: 20,
        minHeight: 40,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metaText: {
        flex: 1,
        fontSize: 13,
        fontFamily: fontFor('400'),
        color: colors.textMuted,
    },
    sellerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingTop: spacing.sm,
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    sellerName: {
        flex: 1,
        fontSize: 13,
        fontFamily: fontFor('500'),
        color: colors.textSecondary,
    },
});
