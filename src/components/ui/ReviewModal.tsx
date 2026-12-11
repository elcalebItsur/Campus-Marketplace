/**
 * ReviewModal — hoja para calificar a quien vende (de 1 a 5 estrellas y comentario opcional).
 * Se abre desde el detalle del producto.
 */
import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, KeyboardAvoidingView, Platform, ScrollView, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';
import { addReview } from '@/services/reviewService';
import { AppButton } from './AppButton';
import { AppInput } from './AppInput';
import { GlassSurface } from './GlassSurface';

interface Props {
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
    sellerId: string;
    sellerName: string;
    schoolId: string;
    reviewerId: string;
    reviewerName: string;
    productId: string;
    productTitle: string;
}

const STAR_LABELS = ['', 'Malo', 'Regular', 'Bueno', 'Muy bueno', 'Excelente'];
const COMMENT_MAX = 400;
const webPointer = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as ViewStyle;

export function ReviewModal({
    visible, onClose, onSuccess,
    sellerId, sellerName, schoolId, reviewerId, reviewerName,
    productId, productTitle,
}: Props) {
    const insets = useSafeAreaInsets();
    const [rating, setRating] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(false);
    const [ratingError, setRatingError] = useState<string | null>(null);
    const [serverError, setServerError] = useState<string | null>(null);
    const [focusedStar, setFocusedStar] = useState<number | null>(null);

    const reset = () => {
        setRating(0);
        setComment('');
        setRatingError(null);
        setServerError(null);
        setLoading(false);
    };

    const handleClose = () => {
        if (loading) return;
        reset();
        onClose();
    };

    const handleSubmit = async () => {
        if (loading) return;
        if (rating === 0) {
            setRatingError('Elige de 1 a 5 estrellas.');
            return;
        }
        setServerError(null);
        setLoading(true);
        const { success, error } = await addReview({
            sellerId, schoolId, reviewerId, reviewerName,
            rating, comment: comment.trim(), productId, productTitle,
        });
        setLoading(false);
        if (success) {
            reset();
            onSuccess();
        } else {
            setServerError(`${error ?? 'No se pudo publicar la reseña.'} Lo que escribiste sigue aquí.`);
        }
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose} {...(Platform.OS === 'web' ? ({ 'aria-label': `Calificar a ${sellerName}` } as object) : null)}>
            <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} accessible={false} importantForAccessibility="no" />
                <GlassSurface opaque style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]} accessibilityViewIsModal={Platform.OS !== 'web'}>
                    <View style={styles.header}>
                        <Text style={styles.title} accessibilityRole="header">Calificar a {sellerName}</Text>
                        <Pressable
                            onPress={handleClose}
                            accessibilityRole="button"
                            accessibilityLabel="Cerrar"
                            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.closeBtn, (pressed || hovered) && styles.closeBtnActive, webPointer]}
                        >
                            <Ionicons name="close" size={22} color={colors.text} />
                        </Pressable>
                    </View>

                    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
                        <Text style={styles.context}>Por “{productTitle}”. Tu reseña aparece en sus publicaciones con tu nombre.</Text>

                        <View>
                            <Text style={[styles.label, ratingError ? { color: colors.error } : null]} nativeID="rating-label">Calificación</Text>
                            <View style={styles.starsRow} accessibilityRole="radiogroup" aria-labelledby="rating-label">
                                {([1, 2, 3, 4, 5] as const).map((n) => {
                                    const on = n <= rating;
                                    return (
                                        <Pressable
                                            key={n}
                                            onPress={() => { setRating(n); setRatingError(null); }}
                                            onFocus={() => setFocusedStar(n)}
                                            onBlur={() => setFocusedStar(null)}
                                            accessibilityRole="radio"
                                            accessibilityLabel={`${n} ${n === 1 ? 'estrella' : 'estrellas'}: ${STAR_LABELS[n]}`}
                                            accessibilityState={{ checked: rating === n }}
                                            aria-checked={rating === n}
                                            style={[styles.star, focusedStar === n && focusRing, webPointer]}
                                        >
                                            <Ionicons
                                                name={on ? 'star' : 'star-outline'}
                                                size={34}
                                                color={on ? colors.accent : ratingError ? colors.error : colors.borderStrong}
                                            />
                                        </Pressable>
                                    );
                                })}
                            </View>
                            {ratingError ? (
                                <View style={styles.errorRow} accessibilityLiveRegion="polite">
                                    <Ionicons name="alert-circle" size={14} color={colors.error} />
                                    <Text style={styles.errorText}>{ratingError}</Text>
                                </View>
                            ) : (
                                <Text style={styles.starLabel}>{rating ? STAR_LABELS[rating] : 'Toca una estrella'}</Text>
                            )}
                        </View>

                        <AppInput
                            label="Comentario (opcional)"
                            value={comment}
                            onChangeText={setComment}
                            placeholder="Ej. Puntual, el libro estaba como en las fotos."
                            multiline
                            numberOfLines={4}
                            maxLength={COMMENT_MAX}
                            style={styles.comment}
                            helperText={`${comment.length}/${COMMENT_MAX}`}
                            containerStyle={{ marginBottom: 0 }}
                        />

                        {serverError ? (
                            <View style={styles.serverError} accessibilityRole="alert" accessibilityLiveRegion="assertive">
                                <Ionicons name="alert-circle" size={18} color={colors.error} />
                                <Text style={styles.serverErrorText}>{serverError}</Text>
                            </View>
                        ) : null}

                        <View style={styles.actions}>
                            <AppButton title="Cancelar" variant="ghost" onPress={handleClose} fullWidth={false} />
                            <AppButton
                                title="Publicar reseña"
                                onPress={handleSubmit}
                                loading={loading}
                                fullWidth={false}
                                style={{ flexGrow: 1 }}
                                icon={<Ionicons name="star" size={18} color={colors.textOnDark} />}
                            />
                        </View>
                    </ScrollView>
                </GlassSurface>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' },
    sheet: {
        width: '100%', maxWidth: 560, maxHeight: '90%',
        borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
        borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0,
        padding: spacing.xl, gap: spacing.md,
    },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
    title: { fontSize: 20, fontFamily: fontFor('800'), fontWeight: '800', color: colors.text, flex: 1 },
    closeBtn: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
    closeBtnActive: { backgroundColor: colors.primaryTint },
    context: { ...typography.presets.body, fontSize: 15, color: colors.textSecondary },
    label: { ...typography.presets.label, color: colors.text, marginBottom: spacing.sm },
    starsRow: { flexDirection: 'row', gap: spacing.xs },
    star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
    starLabel: { ...typography.presets.bodyMedium, color: colors.textSecondary, marginTop: spacing.xs },
    errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs },
    errorText: { ...typography.presets.caption, color: colors.error },
    comment: { minHeight: 100, textAlignVertical: 'top' },
    serverError: {
        flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md,
        borderRadius: radius.sm, backgroundColor: colors.errorLight, borderWidth: 1, borderColor: colors.error,
    },
    serverErrorText: { ...typography.presets.caption, fontSize: 14, color: colors.error, flex: 1 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
