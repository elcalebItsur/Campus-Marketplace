import React, { useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, ActivityIndicator, Pressable, Share,
    useWindowDimensions, Image, Modal, FlatList, Platform, Animated, ViewStyle,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '@/config/firebase';
import { Product } from '@/types/product';
import { Review } from '@/types/review';
import { Transaction } from '@/types/transaction';
import { ReportReason, REPORT_REASON_LABELS } from '@/types/report';
import { getProductById, deleteProduct, subscribeToProductById, reduceProductStock } from '@/services/productService';
import { getOrCreateChat, sendMessage } from '@/services/chatService';
import { subscribeToSellerReviews, hasReviewed } from '@/services/reviewService';
import { createTransaction, getChatBuyersForProduct, getPendingTransaction, updateTransactionStatus } from '@/services/transactionService';
import { createReport } from '@/services/reportService';
import { createNotification } from '@/services/notificationService';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { elevation, focusRing, radius, spacing } from '@/theme/tokens';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { AppButton } from '@/components/ui/AppButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ReviewModal } from '@/components/ui/ReviewModal';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { categoryIcon } from '@/components/product/ProductCard';
import { conditionLabel } from '@/constants/products';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { showAlert, showConfirm } from '@/utils/crossPlatformAlert';
import { describeRating, formatPrice, formatRating } from '@/utils/text';
import { logger } from '@/utils/logger';

type PressState = { pressed: boolean; hovered?: boolean };
const webPointer = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as ViewStyle;

export default function ProductDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const { user, school } = useAuth();
    const { showToast } = useToast();
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const reduceMotion = useReducedMotion();

    const [product, setProduct] = useState<Product | null>(null);
    const [loading, setLoading] = useState(true);
    const [reviews, setReviews] = useState<Review[]>([]);
    const [alreadyReviewed, setAlreadyReviewed] = useState(false);
    const [pendingTx, setPendingTx] = useState<Transaction | null>(null);

    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [carouselWidth, setCarouselWidth] = useState(0);
    const carouselRef = useRef<FlatList<string>>(null);

    const [busy, setBusy] = useState<null | 'sell' | 'delete' | 'confirm' | 'contact'>(null);
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [showBuyerModal, setShowBuyerModal] = useState(false);
    const [chatBuyers, setChatBuyers] = useState<Array<{ uid: string; name: string }>>([]);
    const [saleQuantity, setSaleQuantity] = useState(1);
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportReason, setReportReason] = useState<ReportReason | null>(null);
    const [reportError, setReportError] = useState<string | null>(null);
    const [reportSubmitting, setReportSubmitting] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    const isDesktop = width > 900;
    const imageHeight = isDesktop ? Math.max(480, height - 160) : Math.min(width * 0.75, 420);
    const slideWidth = carouselWidth || (isDesktop ? width * 0.45 : width);
    const isOwner = product?.sellerId === user?.id;
    const stock = product?.stock ?? 1;

    useEffect(() => {
        if (!id) return;
        setLoading(true);
        // Lectura única para contar la visita
        getProductById(id).catch(() => logger.error('getProductById failed'));
        const unsubscribe = subscribeToProductById(id, (data) => {
            setProduct(data ?? null);
            // Si se vendió y no es mío, ¿soy quien lo compró?
            if (data && data.status === 'sold' && user && data.sellerId !== user.id) {
                getPendingTransaction(data.id, user.id).then(setPendingTx);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, [id, user]);

    useEffect(() => {
        if (!product?.sellerId || !product.schoolId) return;
        return subscribeToSellerReviews(product.sellerId, product.schoolId, setReviews);
    }, [product?.sellerId, product?.schoolId]);

    useEffect(() => {
        if (!user || !product) return;
        hasReviewed(user.id, product.id, product.schoolId).then(setAlreadyReviewed);
    }, [user, product?.id]);

    useEffect(() => {
        if (loading || !product) return;
        if (reduceMotion) {
            fadeAnim.setValue(1);
            slideAnim.setValue(0);
            return;
        }
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
        ]).start();
    }, [loading, product, reduceMotion]);

    // ─── Acciones ────────────────────────────────────────────────────────────
    const handleContact = async () => {
        if (!user || !product || busy) return;
        setBusy('contact');
        try {
            let sellerPhoto: string | null = null;
            try {
                const sellerDoc = await getDoc(doc(db, 'users', product.sellerId));
                if (sellerDoc.exists()) sellerPhoto = sellerDoc.data().photoURL || null;
            } catch {
                logger.error('Error fetching seller photo');
            }
            const { chatId, isNew, error } = await getOrCreateChat({
                buyerId: user.id,
                buyerName: user.displayName,
                buyerPhoto: user.photoURL,
                sellerId: product.sellerId,
                sellerName: product.sellerName,
                sellerPhoto,
                schoolId: product.schoolId,
                productId: product.id,
                productTitle: product.title,
                productImage: product.images?.[0],
                productPrice: product.price,
            });
            if (error || !chatId) {
                showToast(error ?? 'No se pudo abrir el chat. Inténtalo de nuevo.', 'error');
                return;
            }
            if (isNew) {
                await sendMessage(chatId, user.id, user.displayName, `Hola, me interesa "${product.title}". ¿Sigue disponible?`, user.photoURL);
            }
            router.push(`/chat/${chatId}`);
        } catch (e) {
            logger.error('Contact seller error:', e);
            showToast('No se pudo abrir el chat. Revisa tu conexión e inténtalo de nuevo.', 'error');
        } finally {
            setBusy(null);
        }
    };

    const handleMarkAsSold = async () => {
        if (!product || !user || busy) return;
        let buyers: Array<{ uid: string; name: string }> = [];
        try {
            buyers = await getChatBuyersForProduct(user.id, product.id);
        } catch (e) {
            logger.warn('Could not fetch chat buyers:', e);
        }
        setSaleQuantity(1);
        if (buyers.length === 0 && stock <= 1) {
            const ok = await showConfirm(
                'Marcar como vendido',
                `"${product.title}" dejará de aparecer en el inicio. Nadie te ha escrito por este producto, así que la venta se registra sin comprador.`,
                'Marcar como vendido',
            );
            if (ok) doSell(1);
            return;
        }
        setChatBuyers(buyers);
        setShowBuyerModal(true);
    };

    const doSell = async (quantity: number, buyerId?: string, buyerName?: string) => {
        if (!product || !user) return;
        setShowBuyerModal(false);
        setBusy('sell');
        try {
            const { success, error } = await reduceProductStock(product.id, quantity);
            if (!success) {
                showToast(error || 'No se pudo actualizar el inventario. Inténtalo de nuevo.', 'error');
                return;
            }
            await createTransaction({
                productId: product.id,
                productTitle: product.title,
                productImage: product.images?.[0],
                price: product.price,
                sellerId: user.id,
                sellerName: user.displayName,
                schoolId: product.schoolId,
                buyerId: buyerId ?? 'anonymous',
                buyerName: buyerName ?? 'Comprador externo',
                quantity,
            });
            if (buyerId) {
                createNotification({
                    userId: buyerId,
                    type: 'sold',
                    title: 'Tu compra fue registrada',
                    body: `Se registró ${quantity > 1 ? `la compra de ${quantity} unidades de` : 'tu compra de'} "${product.title}". Confirma cuando lo recibas.`,
                    relatedId: product.id,
                });
            }
            showToast(
                buyerName
                    ? `Venta registrada a ${buyerName}`
                    : `Venta registrada${quantity > 1 ? ` (${quantity} unidades)` : ''}`,
                'success',
            );
        } catch {
            logger.error('doSell error');
            showToast('No se pudo registrar la venta. Inténtalo de nuevo.', 'error');
        } finally {
            setBusy(null);
        }
    };

    const handleSellWithoutBuyer = async () => {
        const qty = saleQuantity;
        setShowBuyerModal(false);
        const ok = await showConfirm(
            'Registrar sin comprador',
            `Se descontará${qty > 1 ? `n ${qty} unidades` : ' 1 unidad'} del inventario. Nadie podrá calificarte por esta venta.`,
            'Registrar venta',
        );
        if (ok) doSell(qty);
    };

    const handleDeleteProduct = async () => {
        if (!product || busy) return;
        const ok = await showConfirm(
            'Eliminar publicación',
            `"${product.title}" se borrará para siempre y desaparecerá del inicio y de los chats. No se puede deshacer.`,
            'Eliminar publicación',
            'Conservar',
        );
        if (!ok) return;
        setBusy('delete');
        const { success, error } = await deleteProduct(product.id);
        setBusy(null);
        if (success) {
            showToast('Publicación eliminada', 'success');
            router.replace('/');
        } else {
            showToast(error ?? 'No se pudo eliminar la publicación. Inténtalo de nuevo.', 'error');
        }
    };

    const handleConfirmTransaction = async () => {
        if (!pendingTx || busy) return;
        const ok = await showConfirm('Confirmar que lo recibiste', 'La compra se marcará como completada y ya no se puede cambiar.', 'Sí, lo recibí');
        if (!ok) return;
        setBusy('confirm');
        const { success, error } = await updateTransactionStatus(pendingTx.id, 'completed');
        setBusy(null);
        if (!success) {
            showToast(error ?? 'No se pudo confirmar. Inténtalo de nuevo.', 'error');
            return;
        }
        setPendingTx(null);
        if (product) {
            createNotification({
                userId: product.sellerId,
                type: 'confirmed',
                title: 'Compra confirmada',
                body: `Quien compró "${product.title}" confirmó que lo recibió.`,
                relatedId: product.id,
            });
        }
        showToast('Compra completada. Gracias por confirmar.', 'success');
    };

    const handleShare = async () => {
        if (!product) return;
        const text = `${product.title} — ${formatPrice(product.price)} en Marketplace ${school?.shortName ?? ''}`.trim();
        try {
            if (Platform.OS === 'web') {
                const url = typeof window !== 'undefined' ? window.location.href : '';
                const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
                if (nav?.share) {
                    await nav.share({ title: product.title, text, url });
                } else if (nav?.clipboard) {
                    await nav.clipboard.writeText(url);
                    showToast('Enlace copiado', 'success');
                }
                return;
            }
            await Share.share({ title: product.title, message: text });
        } catch (e: any) {
            if (e?.name !== 'AbortError') showToast('No se pudo compartir.', 'error');
        }
    };

    const openReport = () => {
        setReportReason(null);
        setReportError(null);
        setShowReportModal(true);
    };

    const handleSubmitReport = async () => {
        if (!product || !user || reportSubmitting) return;
        if (!reportReason) {
            setReportError('Elige un motivo para enviar el reporte.');
            return;
        }
        setReportError(null);
        setReportSubmitting(true);
        const { success, error } = await createReport({
            reporterId: user.id,
            reporterName: user.displayName,
            schoolId: product.schoolId,
            targetType: 'product',
            targetId: product.id,
            targetTitle: product.title,
            targetUserId: product.sellerId,
            reason: reportReason,
        });
        setReportSubmitting(false);
        if (success) {
            setShowReportModal(false);
            showToast('Reporte enviado. La administración de tu escuela lo revisará.', 'success');
        } else {
            setReportError(`${error ?? 'No se pudo enviar el reporte.'} Inténtalo de nuevo.`);
        }
    };

    const goToImage = (index: number) => {
        if (!product?.images?.length) return;
        const i = Math.max(0, Math.min(product.images.length - 1, index));
        carouselRef.current?.scrollToOffset({ offset: i * slideWidth, animated: !reduceMotion });
        setActiveImageIndex(i);
    };

    // ─── Estados ─────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <View style={styles.center} accessibilityLabel="Cargando producto" accessibilityLiveRegion="polite">
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!product) {
        return (
            <View style={styles.root}>
                <Stack.Screen options={{ title: 'Producto' }} />
                <EmptyState
                    icon="search-outline"
                    title="Esta publicación ya no existe"
                    body="Puede que quien la publicó la haya eliminado."
                    actionLabel="Ir al inicio"
                    onAction={() => router.replace('/')}
                />
            </View>
        );
    }

    const liveRating = reviews.length > 0
        ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        : (product.sellerRating ?? null);
    const images = product.images ?? [];
    const isActive = product.status === 'active';
    const showActionBar = !isDesktop && !isOwner && isActive;

    return (
        <>
            <Stack.Screen
                options={{
                    title: product.title,
                    headerRight: () => (
                        <Pressable
                            onPress={handleShare}
                            style={({ pressed, hovered }: PressState) => [styles.headerBtn, (pressed || hovered) && styles.headerBtnActive, webPointer]}
                            accessibilityRole="button"
                            accessibilityLabel="Compartir publicación"
                        >
                            <Ionicons name="share-outline" size={22} color={colors.primary} />
                        </Pressable>
                    ),
                }}
            />

            <View style={[styles.root, isDesktop && styles.rootDesktop]}>
                {/* Fotos */}
                <View
                    style={[styles.imageContainer, { height: imageHeight }, isDesktop && styles.imageContainerDesktop]}
                    onLayout={(e) => {
                        const w = Math.round(e.nativeEvent.layout.width);
                        setCarouselWidth((cur) => (cur === w ? cur : w));
                    }}
                >
                    {images.length > 0 ? (
                        <>
                            <FlatList
                                ref={carouselRef}
                                data={images}
                                horizontal
                                pagingEnabled
                                showsHorizontalScrollIndicator={false}
                                keyExtractor={(_, index) => `img-${index}`}
                                onScroll={(e) => {
                                    const i = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
                                    if (i !== activeImageIndex) setActiveImageIndex(i);
                                }}
                                scrollEventThrottle={32}
                                style={{ height: imageHeight, width: '100%' }}
                                renderItem={({ item, index }) => (
                                    <View style={{ width: slideWidth, height: imageHeight }}>
                                        <Image
                                            source={{ uri: item }}
                                            style={styles.image}
                                            resizeMode="cover"
                                            accessibilityLabel={`Foto ${index + 1} de ${images.length}: ${product.title}`}
                                        />
                                    </View>
                                )}
                            />
                            {images.length > 1 ? (
                                <>
                                    {Platform.OS === 'web' ? (
                                        <>
                                            <CarouselArrow side="left" disabled={activeImageIndex === 0} onPress={() => goToImage(activeImageIndex - 1)} />
                                            <CarouselArrow side="right" disabled={activeImageIndex === images.length - 1} onPress={() => goToImage(activeImageIndex + 1)} />
                                        </>
                                    ) : null}
                                    <View style={styles.counter} accessibilityLabel={`Foto ${activeImageIndex + 1} de ${images.length}`}>
                                        <Text style={styles.counterText}>{activeImageIndex + 1} / {images.length}</Text>
                                    </View>
                                </>
                            ) : null}
                        </>
                    ) : (
                        <View style={styles.imageFallback} accessibilityLabel="Sin fotos">
                            <Ionicons name={categoryIcon(product.category)} size={72} color={colors.primary} />
                        </View>
                    )}
                    {product.status === 'sold' ? (
                        <View style={styles.soldOverlay}>
                            <Text style={styles.soldOverlayText}>Vendido</Text>
                        </View>
                    ) : null}
                </View>

                {/* Detalle */}
                <ScrollView
                    style={isDesktop ? styles.contentDesktop : styles.scrollView}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: showActionBar ? 96 + insets.bottom : spacing.xl + insets.bottom }}
                >
                    <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                        <View style={styles.priceRow}>
                            <View style={styles.priceTag}>
                                <Text style={styles.price}>{formatPrice(product.price)}</Text>
                            </View>
                            <View style={styles.pill}>
                                <Ionicons name="sparkles-outline" size={14} color={colors.textSecondary} />
                                <Text style={styles.pillText}>{conditionLabel(product.condition)}</Text>
                            </View>
                        </View>

                        <Text style={styles.title} accessibilityRole="header">{product.title}</Text>

                        <View style={styles.metaRow}>
                            <View style={styles.pill}>
                                <Ionicons name={categoryIcon(product.category)} size={14} color={colors.textSecondary} />
                                <Text style={styles.pillText}>{product.category}</Text>
                            </View>
                            {product.location ? (
                                <View style={styles.metaItem}>
                                    <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                                    <Text style={styles.metaText}>{product.location}</Text>
                                </View>
                            ) : null}
                            {isActive && stock > 1 ? (
                                <View style={styles.metaItem}>
                                    <Ionicons name="layers-outline" size={14} color={colors.textSecondary} />
                                    <Text style={styles.metaText}>{stock} disponibles</Text>
                                </View>
                            ) : null}
                            <View style={styles.metaItem}>
                                <Ionicons name="eye-outline" size={14} color={colors.textSecondary} />
                                <Text style={styles.metaText}>{product.viewCount ?? 0} {product.viewCount === 1 ? 'vista' : 'vistas'}</Text>
                            </View>
                        </View>

                        <View style={styles.divider} />

                        <Text style={styles.sectionLabel} accessibilityRole="header">Descripción</Text>
                        <Text style={styles.description}>{product.description}</Text>

                        <View style={styles.divider} />

                        <Text style={styles.sectionLabel} accessibilityRole="header">Quién lo vende</Text>
                        <View style={styles.sellerCard}>
                            <UserAvatar userId={product.sellerId} userName={product.sellerName} size={48} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.sellerName}>{isOwner ? `${product.sellerName} (tú)` : product.sellerName}</Text>
                                {liveRating != null ? (
                                    <View style={styles.ratingRow} accessible accessibilityLabel={describeRating(liveRating, reviews.length || undefined)}>
                                        <Ionicons name="star" size={14} color={colors.warning} />
                                        <Text style={styles.ratingText}>
                                            {formatRating(liveRating)}
                                            {reviews.length > 0 ? ` · ${reviews.length} ${reviews.length === 1 ? 'reseña' : 'reseñas'}` : ''}
                                        </Text>
                                    </View>
                                ) : (
                                    <Text style={styles.ratingText}>Sin reseñas todavía</Text>
                                )}
                            </View>
                        </View>

                        <View style={styles.divider} />

                        {/* Acciones */}
                        {isOwner ? (
                            <View style={styles.actionsCol}>
                                {isActive ? (
                                    <>
                                        <AppButton
                                            title={stock > 1 ? 'Registrar venta' : 'Marcar como vendido'}
                                            onPress={handleMarkAsSold}
                                            loading={busy === 'sell'}
                                            icon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.textOnDark} />}
                                        />
                                        <View style={styles.ownerRow}>
                                            <AppButton
                                                title="Editar"
                                                variant="secondary"
                                                onPress={() => router.push(`/products/edit/${product.id}`)}
                                                style={{ flex: 1 }}
                                                icon={<Ionicons name="create-outline" size={18} color={colors.primary} />}
                                            />
                                            <AppButton
                                                title="Eliminar"
                                                variant="danger"
                                                onPress={handleDeleteProduct}
                                                loading={busy === 'delete'}
                                                style={{ flex: 1 }}
                                                icon={<Ionicons name="trash-outline" size={18} color={colors.textOnDark} />}
                                            />
                                        </View>
                                    </>
                                ) : (
                                    <Banner tone="success" icon="checkmark-circle" text="Vendiste este producto. Ya no aparece en el inicio." />
                                )}
                            </View>
                        ) : product.status === 'sold' && pendingTx?.status === 'pending' ? (
                            <View style={styles.purchaseCard}>
                                <View style={styles.purchaseHeader}>
                                    <Ionicons name="bag-check-outline" size={22} color={colors.success} />
                                    <Text style={styles.purchaseTitle} accessibilityRole="header">Tu compra está registrada</Text>
                                </View>
                                <Text style={styles.purchaseBody}>Quien lo vende la marcó a tu nombre. Confírmalo cuando tengas el producto en tus manos.</Text>
                                <AppButton
                                    title="Confirmar que lo recibí"
                                    onPress={handleConfirmTransaction}
                                    loading={busy === 'confirm'}
                                    icon={<Ionicons name="checkmark" size={18} color={colors.textOnDark} />}
                                />
                            </View>
                        ) : isActive ? (
                            <View style={styles.actionsCol}>
                                {isDesktop ? (
                                    <AppButton
                                        title="Escribir al vendedor"
                                        loading={busy === 'contact'}
                                        onPress={handleContact}
                                        icon={<Ionicons name="chatbubble-outline" size={18} color={colors.textOnDark} />}
                                    />
                                ) : null}
                                {!alreadyReviewed ? (
                                    <AppButton
                                        title="Calificar al vendedor"
                                        variant="secondary"
                                        onPress={() => setShowReviewModal(true)}
                                        icon={<Ionicons name="star-outline" size={18} color={colors.primary} />}
                                    />
                                ) : (
                                    <Banner tone="success" icon="checkmark-circle" text="Ya calificaste a este vendedor." />
                                )}
                            </View>
                        ) : (
                            <Banner tone="neutral" icon="information-circle-outline" text="Este producto ya se vendió." />
                        )}

                        {!isOwner && isActive && user ? (
                            <Pressable
                                onPress={openReport}
                                accessibilityRole="button"
                                style={({ pressed, hovered }: PressState) => [styles.reportBtn, (pressed || hovered) && styles.reportBtnActive, webPointer]}
                            >
                                <Ionicons name="flag-outline" size={16} color={colors.textSecondary} />
                                <Text style={styles.reportBtnText}>Reportar publicación</Text>
                            </Pressable>
                        ) : null}

                        {reviews.length > 0 ? (
                            <View>
                                <View style={styles.divider} />
                                <Text style={styles.sectionLabel} accessibilityRole="header">
                                    Reseñas del vendedor <Text style={styles.sectionCount}>({reviews.length})</Text>
                                </Text>
                                {reviews.slice(0, 5).map((review) => (
                                    <View key={review.id} style={styles.reviewCard}>
                                        <View style={styles.reviewHeader}>
                                            <UserAvatar userId={review.reviewerId} userName={review.reviewerName} size={36} />
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.reviewerName}>{review.reviewerName}</Text>
                                                <View style={styles.starsRow} accessible accessibilityLabel={describeRating(review.rating)}>
                                                    {[1, 2, 3, 4, 5].map((n) => (
                                                        <Ionicons
                                                            key={n}
                                                            name={n <= review.rating ? 'star' : 'star-outline'}
                                                            size={14}
                                                            color={n <= review.rating ? colors.warning : colors.borderStrong}
                                                        />
                                                    ))}
                                                </View>
                                            </View>
                                            <Text style={styles.reviewDate}>
                                                {new Date(review.createdAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                                            </Text>
                                        </View>
                                        {review.comment ? <Text style={styles.reviewComment}>{review.comment}</Text> : null}
                                        <View style={styles.reviewProductRow}>
                                            <Ionicons name="cube-outline" size={12} color={colors.textSecondary} />
                                            <Text style={styles.reviewProduct} numberOfLines={1}>{review.productTitle}</Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        ) : null}
                    </Animated.View>
                </ScrollView>

                {/* Barra fija de cristal: precio y acción principal siempre a la vista en móvil */}
                {showActionBar ? (
                    <GlassSurface style={[styles.actionBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
                        <View style={styles.actionBarPrice}>
                            <Text style={styles.actionBarPriceText}>{formatPrice(product.price)}</Text>
                            <Text style={styles.actionBarCondition} numberOfLines={1}>{conditionLabel(product.condition)}</Text>
                        </View>
                        <AppButton
                            title="Escribir al vendedor"
                            loading={busy === 'contact'}
                            onPress={handleContact}
                            fullWidth={false}
                            style={styles.actionBarBtn}
                            icon={<Ionicons name="chatbubble-outline" size={18} color={colors.textOnDark} />}
                        />
                    </GlassSurface>
                ) : null}
            </View>

            {!isOwner && user ? (
                <ReviewModal
                    visible={showReviewModal}
                    onClose={() => setShowReviewModal(false)}
                    onSuccess={() => {
                        setShowReviewModal(false);
                        setAlreadyReviewed(true);
                        showToast('Reseña publicada. Gracias por calificar.', 'success');
                    }}
                    sellerId={product.sellerId}
                    sellerName={product.sellerName}
                    schoolId={product.schoolId}
                    reviewerId={user.id}
                    reviewerName={user.displayName}
                    productId={product.id}
                    productTitle={product.title}
                />
            ) : null}

            {/* Reportar */}
            <Sheet visible={showReportModal} onClose={() => setShowReportModal(false)} title="Reportar publicación" bottomInset={insets.bottom}>
                <Text style={styles.sheetBody}>La administración de tu escuela revisará el reporte y decidirá si quita la publicación.</Text>
                <Text style={styles.sheetLabel} nativeID="report-reason-label">Motivo</Text>
                <View accessibilityRole="radiogroup" aria-labelledby="report-reason-label" style={styles.optionList}>
                    {(Object.keys(REPORT_REASON_LABELS) as ReportReason[]).map((r) => {
                        const selected = reportReason === r;
                        return (
                            <Pressable
                                key={r}
                                onPress={() => { setReportReason(r); setReportError(null); }}
                                accessibilityRole="radio"
                                accessibilityState={{ checked: selected }}
                                aria-checked={selected}
                                style={({ pressed, hovered }: PressState) => [
                                    styles.option, (pressed || hovered) && styles.optionHover, selected && styles.optionSelected, webPointer,
                                ]}
                            >
                                <View style={[styles.radio, selected && styles.radioOn]}>
                                    {selected ? <View style={styles.radioDot} /> : null}
                                </View>
                                <Text style={styles.optionText}>{REPORT_REASON_LABELS[r]}</Text>
                            </Pressable>
                        );
                    })}
                </View>
                {reportError ? <Banner tone="error" icon="alert-circle" text={reportError} live /> : null}
                <View style={styles.sheetActions}>
                    <AppButton title="Cancelar" variant="ghost" onPress={() => setShowReportModal(false)} fullWidth={false} />
                    <AppButton title="Enviar reporte" onPress={handleSubmitReport} loading={reportSubmitting} fullWidth={false} style={{ flexGrow: 1 }} />
                </View>
            </Sheet>

            {/* Registrar venta */}
            <Sheet
                visible={showBuyerModal}
                onClose={() => setShowBuyerModal(false)}
                title={chatBuyers.length > 0 ? '¿A quién se lo vendiste?' : 'Registrar venta'}
                bottomInset={insets.bottom}
            >
                {stock > 1 ? (
                    <View style={styles.qtySection}>
                        <Text style={styles.sheetLabel} nativeID="qty-label">Cantidad</Text>
                        <View style={styles.qtyControls}>
                            <StepperButton icon="remove" label="Quitar una unidad" disabled={saleQuantity <= 1} onPress={() => setSaleQuantity((q) => Math.max(1, q - 1))} />
                            <Text style={styles.qtyText} accessibilityLiveRegion="polite" aria-live="polite" accessibilityLabel={`${saleQuantity} de ${stock}`}>{saleQuantity}</Text>
                            <StepperButton icon="add" label="Agregar una unidad" disabled={saleQuantity >= stock} onPress={() => setSaleQuantity((q) => Math.min(stock, q + 1))} />
                            <Text style={styles.qtyAvailable}>de {stock} disponibles</Text>
                        </View>
                    </View>
                ) : null}

                {chatBuyers.length > 0 ? (
                    <>
                        <Text style={styles.sheetBody}>Personas que te escribieron por este producto. Podrán calificarte y confirmar que lo recibieron.</Text>
                        <ScrollView style={styles.buyerList} contentContainerStyle={{ gap: spacing.sm }}>
                            {chatBuyers.map((b) => (
                                <Pressable
                                    key={b.uid}
                                    onPress={() => doSell(saleQuantity, b.uid, b.name)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Vender a ${b.name}`}
                                    style={({ pressed, hovered }: PressState) => [styles.option, (pressed || hovered) && styles.optionHover, webPointer]}
                                >
                                    <UserAvatar userId={b.uid} userName={b.name} size={36} />
                                    <Text style={styles.optionText}>{b.name}</Text>
                                    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                                </Pressable>
                            ))}
                        </ScrollView>
                        <AppButton title="Registrar sin comprador" variant="ghost" onPress={handleSellWithoutBuyer} />
                    </>
                ) : (
                    <>
                        <Text style={styles.sheetBody}>Nadie te ha escrito por este producto, así que la venta se registra sin comprador.</Text>
                        <View style={styles.sheetActions}>
                            <AppButton title="Cancelar" variant="ghost" onPress={() => setShowBuyerModal(false)} fullWidth={false} />
                            <AppButton
                                title={`Registrar ${saleQuantity} ${saleQuantity === 1 ? 'unidad' : 'unidades'}`}
                                onPress={() => doSell(saleQuantity)}
                                fullWidth={false}
                                style={{ flexGrow: 1 }}
                            />
                        </View>
                    </>
                )}
            </Sheet>
        </>
    );
}

// ─── Piezas locales ──────────────────────────────────────────────────────────

function Sheet({ visible, onClose, title, children, bottomInset }: {
    visible: boolean; onClose: () => void; title: string; children: React.ReactNode; bottomInset: number;
}) {
    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} {...(Platform.OS === 'web' ? ({ 'aria-label': title } as object) : null)}>
            <View style={styles.backdrop}>
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
                <GlassSurface opaque style={[styles.sheet, { paddingBottom: Math.max(bottomInset, spacing.lg) + spacing.sm }]} accessibilityViewIsModal={Platform.OS !== 'web'}>
                    <View style={styles.sheetHeader}>
                        <Text style={styles.sheetTitle} accessibilityRole="header">{title}</Text>
                        <Pressable
                            onPress={onClose}
                            accessibilityRole="button"
                            accessibilityLabel="Cerrar"
                            style={({ pressed, hovered }: PressState) => [styles.closeBtn, (pressed || hovered) && styles.headerBtnActive, webPointer]}
                        >
                            <Ionicons name="close" size={22} color={colors.text} />
                        </Pressable>
                    </View>
                    {children}
                </GlassSurface>
            </View>
        </Modal>
    );
}

function Banner({ tone, icon, text, live }: {
    tone: 'success' | 'error' | 'neutral'; icon: React.ComponentProps<typeof Ionicons>['name']; text: string; live?: boolean;
}) {
    const palette = {
        success: { bg: colors.successLight, fg: colors.success },
        error: { bg: colors.errorLight, fg: colors.error },
        neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
    }[tone];
    return (
        <View
            style={[styles.banner, { backgroundColor: palette.bg }]}
            accessibilityRole={live ? 'alert' : undefined}
            accessibilityLiveRegion={live ? 'polite' : undefined}
        >
            <Ionicons name={icon} size={18} color={palette.fg} />
            <Text style={[styles.bannerText, { color: tone === 'neutral' ? colors.text : palette.fg }]}>{text}</Text>
        </View>
    );
}

function StepperButton({ icon, label, disabled, onPress }: { icon: 'add' | 'remove'; label: string; disabled: boolean; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            style={({ pressed, hovered }: PressState) => [styles.qtyBtn, (pressed || hovered) && !disabled && styles.optionHover, disabled && { opacity: 0.4 }, webPointer]}
        >
            <Ionicons name={icon} size={20} color={colors.primary} />
        </Pressable>
    );
}

function CarouselArrow({ side, disabled, onPress }: { side: 'left' | 'right'; disabled: boolean; onPress: () => void }) {
    const [focused, setFocused] = useState(false);
    if (disabled) return null;
    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="button"
            accessibilityLabel={side === 'left' ? 'Foto anterior' : 'Foto siguiente'}
            style={[styles.arrow, side === 'left' ? { left: spacing.md } : { right: spacing.md }, focused && focusRing, webPointer]}
        >
            <GlassSurface style={styles.arrowInner}>
                <Ionicons name={side === 'left' ? 'chevron-back' : 'chevron-forward'} size={22} color={colors.text} />
            </GlassSurface>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    rootDesktop: { flexDirection: 'row', padding: spacing.xl, gap: spacing.xl, maxWidth: 1280, width: '100%', alignSelf: 'center' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
    headerBtn: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    headerBtnActive: { backgroundColor: colors.primaryTint },

    imageContainer: { width: '100%', backgroundColor: colors.backgroundAlt, overflow: 'hidden' },
    imageContainerDesktop: { width: '45%', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
    image: { width: '100%', height: '100%' },
    imageFallback: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primaryTint },
    counter: {
        position: 'absolute', bottom: spacing.md, right: spacing.md,
        backgroundColor: colors.overlay, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2,
    },
    counterText: { fontSize: 13, fontFamily: fontFor('600'), fontWeight: '600', color: colors.textOnDark, fontVariant: ['tabular-nums'] },
    arrow: { position: 'absolute', top: '50%', marginTop: -22, borderRadius: radius.pill },
    arrowInner: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
    soldOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center' },
    soldOverlayText: { color: colors.textOnDark, fontSize: 28, fontFamily: fontFor('800'), fontWeight: '800' },

    scrollView: { flex: 1 },
    contentDesktop: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
    content: { padding: spacing.xl, width: '100%', maxWidth: 720, alignSelf: 'center' },

    priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
    priceTag: { backgroundColor: colors.accent, borderRadius: radius.xs, paddingHorizontal: spacing.sm, paddingVertical: 2 },
    price: { fontSize: 26, fontFamily: fontFor('800'), fontWeight: '800', color: colors.primary, fontVariant: ['tabular-nums'] },
    pill: {
        flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, minHeight: 32,
        borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    },
    pillText: { fontSize: 14, fontFamily: fontFor('600'), fontWeight: '600', color: colors.textSecondary },
    title: { fontSize: 26, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, lineHeight: 32, letterSpacing: -0.3, marginBottom: spacing.md },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    metaText: { fontSize: 14, fontFamily: fontFor('400'), color: colors.textSecondary },

    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xl },
    sectionLabel: { fontSize: 17, fontFamily: fontFor('700'), fontWeight: '700', color: colors.text, marginBottom: spacing.md },
    sectionCount: { fontFamily: fontFor('400'), fontWeight: '400', color: colors.textSecondary },
    description: { ...typography.presets.body, color: colors.text, lineHeight: 26, fontSize: 16 },

    sellerCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    sellerName: { ...typography.presets.bodyMedium, color: colors.text },
    ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    ratingText: { ...typography.presets.caption, fontSize: 14, color: colors.textSecondary },

    actionsCol: { gap: spacing.md },
    ownerRow: { flexDirection: 'row', gap: spacing.md },
    banner: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm },
    bannerText: { ...typography.presets.body, fontSize: 15, flex: 1 },

    purchaseCard: {
        gap: spacing.md, padding: spacing.lg, borderRadius: radius.md,
        backgroundColor: colors.successLight, borderWidth: 1, borderColor: colors.success,
    },
    purchaseHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    purchaseTitle: { fontSize: 18, fontFamily: fontFor('700'), fontWeight: '700', color: colors.text, flex: 1 },
    purchaseBody: { ...typography.presets.body, color: colors.text },

    reportBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        minHeight: 44, marginTop: spacing.md, borderRadius: radius.sm, alignSelf: 'center', paddingHorizontal: spacing.md,
    },
    reportBtnActive: { backgroundColor: colors.surfaceAlt },
    reportBtnText: { fontSize: 14, fontFamily: fontFor('600'), fontWeight: '600', color: colors.textSecondary },

    reviewCard: {
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
        borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.sm, gap: spacing.sm,
    },
    reviewHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    reviewerName: { ...typography.presets.bodyMedium, color: colors.text },
    starsRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
    reviewDate: { ...typography.presets.caption, color: colors.textSecondary },
    reviewComment: { ...typography.presets.body, color: colors.text, lineHeight: 22 },
    reviewProductRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    reviewProduct: { ...typography.presets.caption, color: colors.textSecondary, flex: 1 },

    actionBar: {
        position: 'absolute', left: 0, right: 0, bottom: 0,
        flexDirection: 'row', alignItems: 'center', gap: spacing.md,
        paddingHorizontal: spacing.lg, paddingTop: spacing.md,
        borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0,
        ...elevation.floating,
    },
    actionBarPrice: { flex: 1, minWidth: 0 },
    actionBarPriceText: { fontSize: 20, fontFamily: fontFor('800'), fontWeight: '800', color: colors.primary, fontVariant: ['tabular-nums'] },
    actionBarCondition: { fontSize: 13, fontFamily: fontFor('400'), color: colors.textSecondary },
    actionBarBtn: { flexShrink: 0 },

    // Hojas (reportar / registrar venta)
    backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' },
    sheet: {
        width: '100%', maxWidth: 560, maxHeight: '85%',
        borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
        borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0,
        padding: spacing.xl, gap: spacing.md,
    },
    sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
    sheetTitle: { fontSize: 20, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, flex: 1 },
    closeBtn: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
    sheetBody: { ...typography.presets.body, fontSize: 15, color: colors.textSecondary },
    sheetLabel: { ...typography.presets.label, color: colors.text },
    sheetActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    optionList: { gap: spacing.sm },
    option: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.md,
        borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    },
    optionHover: { backgroundColor: colors.surfaceAlt },
    optionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
    optionText: { ...typography.presets.bodyMedium, color: colors.text, flex: 1 },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
    radioOn: { borderColor: colors.primary },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
    buyerList: { maxHeight: 280 },
    qtySection: { gap: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    qtyControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    qtyBtn: {
        width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
    },
    qtyText: { fontSize: 20, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, minWidth: 32, textAlign: 'center', fontVariant: ['tabular-nums'] },
    qtyAvailable: { ...typography.presets.caption, fontSize: 14, color: colors.textSecondary },
});
