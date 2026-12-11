import React, { useState } from 'react';
import { View, Text, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { layout, spacing } from '@/theme/tokens';
import { createProduct } from '@/services/productService';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTabBarSpace } from '@/hooks/useTabBarSpace';
import { ProductForm } from '@/components/product/ProductForm';
import { EMPTY_PRODUCT_FORM, ProductFormValues, parsePrice, parseStock } from '@/utils/productForm';

export default function PublishScreen() {
    const tabBarSpace = useTabBarSpace();
    const { user, school } = useAuth();
    const { showToast } = useToast();
    const router = useRouter();
    const { width } = useWindowDimensions();
    const isDesktopWeb = Platform.OS === 'web' && width > layout.desktopBreakpoint;
    // Cambiar la key vacía el formulario después de publicar
    const [formKey, setFormKey] = useState(0);

    const handlePublish = async (v: ProductFormValues) => {
        if (!user) return { error: 'Tu sesión expiró. Vuelve a iniciar sesión para publicar.' };
        const { success, error } = await createProduct({
            title: v.title.trim(),
            price: parsePrice(v.price),
            description: v.description.trim(),
            category: v.category,
            condition: v.condition,
            stock: parseStock(v.stock),
            location: v.location.trim() || undefined,
            images: v.imageUri ? [v.imageUri] : [],
            sellerId: user.id,
            sellerName: user.displayName,
            schoolId: user.schoolId,
            sellerRating: 0,
            isFeatured: false,
        });
        if (!success) return { error: error || 'No se pudo publicar. Intenta de nuevo.' };

        showToast(`Publicado. Ya lo ve la comunidad${school?.shortName ? ` del ${school.shortName}` : ''}.`, 'success');
        setFormKey((k) => k + 1);
        router.push('/products/my-products');
    };

    return (
        <View style={styles.root}>
            <ProductForm
                key={formKey}
                initialValues={EMPTY_PRODUCT_FORM}
                submitLabel="Publicar"
                submitIcon="cloud-upload-outline"
                onSubmit={handlePublish}
                bottomSpace={tabBarSpace}
                header={isDesktopWeb ? (
                    <View style={styles.header}>
                        <Text style={styles.title} accessibilityRole="header">Vender algo</Text>
                        <Text style={styles.subtitle}>Completa los datos; solo la foto y el punto de entrega son opcionales.</Text>
                    </View>
                ) : (
                    <Text style={styles.subtitleMobile}>Solo la foto y el punto de entrega son opcionales.</Text>
                )}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: { marginBottom: spacing.lg, marginTop: spacing.sm },
    title: { ...typography.presets.screenTitle, color: colors.text },
    subtitle: { ...typography.presets.body, color: colors.textSecondary, marginTop: spacing.xs },
    subtitleMobile: { ...typography.presets.caption, color: colors.textSecondary, marginBottom: spacing.md, fontSize: 14 },
});
