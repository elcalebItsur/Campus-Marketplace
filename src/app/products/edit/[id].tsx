import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams, Stack, useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { ProductForm } from '@/components/product/ProductForm';
import { getProductById, updateProduct } from '@/services/productService';
import { uploadImage } from '@/services/storageService';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { showConfirm } from '@/utils/crossPlatformAlert';
import { logger } from '@/utils/logger';
import { ProductFormValues, isProductFormDirty, parsePrice, parseStock } from '@/utils/productForm';

type LoadState = { status: 'loading' } | { status: 'error'; message: string; retry?: boolean } | { status: 'ready'; values: ProductFormValues };

export default function EditProductScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useAuth();
    const { showToast } = useToast();
    const router = useRouter();
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const dirtyRef = useRef(false);
    const savedRef = useRef(false);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setState({ status: 'loading' });
        getProductById(id)
            .then((product) => {
                if (cancelled) return;
                if (!product) return setState({ status: 'error', message: 'Esta publicación ya no existe.' });
                if (user && product.sellerId !== user.id) {
                    return setState({ status: 'error', message: 'Solo quien publicó el producto puede editarlo.' });
                }
                setState({
                    status: 'ready',
                    values: {
                        title: product.title,
                        price: String(product.price),
                        stock: String(product.stock ?? 1),
                        location: product.location ?? '',
                        description: product.description,
                        category: product.category,
                        condition: product.condition,
                        imageUri: product.images?.[0] ?? null,
                    },
                });
            })
            .catch(() => {
                logger.error('EditProduct: load error');
                if (!cancelled) setState({ status: 'error', message: 'No pudimos cargar el producto. Revisa tu conexión.', retry: true });
            });
        return () => {
            cancelled = true;
        };
    }, [id, user, attempt]);

    // Aviso al salir con cambios sin guardar
    useEffect(() => {
        const unsub = navigation.addListener('beforeRemove', (e: any) => {
            if (!dirtyRef.current || savedRef.current) return;
            e.preventDefault();
            showConfirm('¿Descartar cambios?', 'Los cambios que hiciste no se han guardado.', 'Descartar cambios').then((ok) => {
                if (ok) navigation.dispatch(e.data.action);
            });
        });
        return unsub;
    }, [navigation]);

    const handleSave = async (v: ProductFormValues) => {
        if (state.status !== 'ready') return;
        let image = v.imageUri;
        if (image && image !== state.values.imageUri && !image.startsWith('data:') && !image.startsWith('http')) {
            const uploaded = await uploadImage(image);
            if (!uploaded) return { error: 'No se pudo procesar la foto. Intenta con otra.' };
            image = uploaded;
        }
        const { success, error } = await updateProduct(id, {
            title: v.title.trim(),
            price: parsePrice(v.price),
            description: v.description.trim(),
            category: v.category,
            condition: v.condition,
            stock: parseStock(v.stock),
            location: v.location.trim() || undefined,
            images: image ? [image] : [],
        });
        if (!success) return { error: error || 'No se pudieron guardar los cambios.' };
        savedRef.current = true;
        showToast('Cambios guardados', 'success');
        router.back();
    };

    return (
        <View style={styles.root}>
            <Stack.Screen options={{ title: 'Editar publicación' }} />
            {state.status === 'loading' ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Cargando producto" />
                </View>
            ) : state.status === 'error' ? (
                <View style={styles.center}>
                    <Ionicons name="alert-circle-outline" size={48} color={colors.textMuted} />
                    <Text style={styles.errorTitle}>{state.message}</Text>
                    <View style={styles.errorActions}>
                        <AppButton title="Volver" variant="secondary" fullWidth={false} onPress={() => (router.canGoBack() ? router.back() : router.replace('/products/my-products'))} />
                        {state.retry ? (
                            <AppButton title="Intentar de nuevo" fullWidth={false} onPress={() => setAttempt((a) => a + 1)} />
                        ) : null}
                    </View>
                </View>
            ) : (
                <ProductForm
                    initialValues={state.values}
                    submitLabel="Guardar cambios"
                    onSubmit={handleSave}
                    bottomSpace={Math.max(insets.bottom, spacing.lg) + spacing.lg}
                    onChange={(v) => { dirtyRef.current = isProductFormDirty(state.values, v); }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
    errorTitle: { ...typography.presets.bodyMedium, color: colors.text, textAlign: 'center', maxWidth: 360 },
    errorActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
