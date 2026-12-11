import React, { useRef, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, Pressable, Image, TextInput,
    KeyboardAvoidingView, Platform, useWindowDimensions, ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { ComponentProps } from 'react';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { elevation, focusRing, layout, radius, spacing } from '@/theme/tokens';
import { showAlert, showImageSourcePicker } from '@/utils/crossPlatformAlert';
import { CONDITION_LABELS } from '@/constants/products';
import type { ProductCondition } from '@/types/product';
import {
    PRODUCT_DESCRIPTION_MAX, PRODUCT_TITLE_MAX, ProductFormErrors, ProductFormField, ProductFormValues,
    validateProductField, validateProductForm,
} from '@/utils/productForm';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const PRODUCT_CATEGORIES: { key: string; label: string; icon: IconName }[] = [
    { key: 'libros', label: 'Libros', icon: 'book-outline' },
    { key: 'electronica', label: 'Electrónica', icon: 'laptop-outline' },
    { key: 'ropa', label: 'Ropa', icon: 'shirt-outline' },
    { key: 'papeleria', label: 'Papelería', icon: 'pencil-outline' },
    { key: 'servicios', label: 'Servicios', icon: 'construct-outline' },
    { key: 'otros', label: 'Otros', icon: 'cube-outline' },
];

const CONDITION_HINTS: Record<ProductCondition, string> = {
    new: 'Sin uso, en su empaque',
    like_new: 'Poco uso, sin detalles',
    good: 'Uso normal, funciona bien',
    acceptable: 'Uso evidente, pero funcional',
};

const FIELD_LABELS: Record<ProductFormField, string> = {
    title: 'Título',
    price: 'Precio',
    stock: 'Cantidad disponible',
    category: 'Categoría',
    description: 'Descripción',
};

interface ProductFormProps {
    initialValues: ProductFormValues;
    /** Texto del botón principal ("Publicar", "Guardar cambios"). */
    submitLabel: string;
    submitIcon?: IconName;
    /** Recibe los valores ya validados. Si devuelve error, el formulario lo muestra y conserva lo escrito. */
    onSubmit: (values: ProductFormValues) => Promise<{ error?: string } | void>;
    /** Espacio al final del scroll (barra de pestañas o área segura inferior). */
    bottomSpace: number;
    /** Encabezado opcional sobre el formulario (título de la pantalla en pestañas). */
    header?: React.ReactNode;
    /** Se llama cada vez que cambia un valor (para avisos de cambios sin guardar). */
    onChange?: (values: ProductFormValues) => void;
}

/**
 * Formulario de producto compartido por Publicar y Editar.
 * Valida al salir del campo y al enviar; los errores van junto al campo y, al enviar,
 * también en un resumen arriba. Si el servidor falla, lo escrito se conserva.
 */
export function ProductForm({ initialValues, submitLabel, submitIcon = 'checkmark', onSubmit, bottomSpace, header, onChange }: ProductFormProps) {
    const [values, setValues] = useState<ProductFormValues>(initialValues);
    const [errors, setErrors] = useState<ProductFormErrors>({});
    const [showSummary, setShowSummary] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const { width } = useWindowDimensions();
    const wide = width >= 900;

    const scrollRef = useRef<ScrollView>(null);
    const titleRef = useRef<TextInput>(null);
    const priceRef = useRef<TextInput>(null);
    const stockRef = useRef<TextInput>(null);
    const locationRef = useRef<TextInput>(null);
    const descriptionRef = useRef<TextInput>(null);
    const fieldRefs: Partial<Record<ProductFormField, React.RefObject<TextInput | null>>> = {
        title: titleRef, price: priceRef, stock: stockRef, description: descriptionRef,
    };

    const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
        const next = { ...values, [key]: value };
        setValues(next);
        // Mientras escribe solo se quita un error ya mostrado; no se agregan nuevos
        if (errors[key as ProductFormField] && !validateProductField(key as ProductFormField, next)) {
            setErrors((e) => ({ ...e, [key]: undefined }));
        }
        onChange?.(next);
    };

    const validateOnBlur = (field: ProductFormField) => {
        setErrors((e) => ({ ...e, [field]: validateProductField(field, values) }));
    };

    // ─── Imagen ─────────────────────────────────────────────────────────
    const pick = async (source: 'camera' | 'gallery') => {
        const perm = source === 'camera'
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (perm.status !== 'granted') {
            showAlert(
                'Permiso requerido',
                source === 'camera'
                    ? 'Para tomar la foto, permite el acceso a la cámara en la configuración del teléfono.'
                    : 'Para elegir una foto, permite el acceso a tus fotos en la configuración del teléfono.',
            );
            return;
        }
        const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.8 };
        const result = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
        if (!result.canceled && result.assets[0]) set('imageUri', result.assets[0].uri);
    };
    const choosePhoto = () => showImageSourcePicker(() => pick('camera'), () => pick('gallery'));

    // ─── Enviar ─────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (submitting) return;
        const found = validateProductForm(values);
        setErrors(found);
        setServerError(null);
        if (Object.keys(found).length > 0) {
            setShowSummary(true);
            scrollRef.current?.scrollTo({ y: 0, animated: true });
            return;
        }
        setShowSummary(false);
        setSubmitting(true);
        try {
            const result = await onSubmit(values);
            if (result && result.error) setServerError(result.error);
        } catch {
            setServerError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
        } finally {
            setSubmitting(false);
        }
    };

    const errorList = (Object.keys(errors) as ProductFormField[]).filter((k) => errors[k]);

    const focusField = (field: ProductFormField) => {
        const ref = fieldRefs[field];
        if (ref?.current) ref.current.focus();
        else scrollRef.current?.scrollTo({ y: 0, animated: true });
    };

    // ─── Bloques ────────────────────────────────────────────────────────
    const photo = (
        <View style={[styles.section, wide && styles.photoSectionWide]}>
            <Text style={styles.sectionTitle} accessibilityRole="header">Foto <Text style={styles.optional}>(opcional)</Text></Text>
            {values.imageUri ? (
                <View style={styles.previewWrap}>
                    <Image source={{ uri: values.imageUri }} style={styles.preview} accessibilityIgnoresInvertColors accessibilityLabel="Foto del producto" />
                    <View style={styles.previewActions}>
                        <AppButton title="Cambiar foto" size="sm" variant="secondary" fullWidth={false} onPress={choosePhoto}
                            icon={<Ionicons name="camera-outline" size={16} color={colors.text} />} />
                        <AppButton title="Quitar" size="sm" variant="ghost" fullWidth={false} onPress={() => set('imageUri', null)}
                            accessibilityLabel="Quitar foto" />
                    </View>
                </View>
            ) : (
                <PressableCard onPress={choosePhoto} style={styles.dropzone} accessibilityLabel="Agregar foto del producto">
                    <View style={styles.dropzoneIcon}>
                        <Ionicons name="camera-outline" size={26} color={colors.primary} />
                    </View>
                    <Text style={styles.dropzoneTitle}>Agregar foto</Text>
                    <Text style={styles.dropzoneHint}>Una foto clara con buena luz se vende más rápido.</Text>
                </PressableCard>
            )}
        </View>
    );

    const fields = (
        <>
            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Detalles</Text>
                <AppInput
                    ref={titleRef}
                    label="Título"
                    value={values.title}
                    onChangeText={(t) => set('title', t)}
                    onBlur={() => validateOnBlur('title')}
                    error={errors.title}
                    helperText={`${values.title.trim().length}/${PRODUCT_TITLE_MAX}`}
                    maxLength={PRODUCT_TITLE_MAX + 20}
                    placeholder="Ej. Calculadora científica Casio"
                    returnKeyType="next"
                    onSubmitEditing={() => priceRef.current?.focus()}
                />
                <View style={styles.row}>
                    <AppInput
                        ref={priceRef}
                        containerStyle={styles.rowItem}
                        label="Precio (MXN)"
                        value={values.price}
                        onChangeText={(t) => set('price', t)}
                        onBlur={() => validateOnBlur('price')}
                        error={errors.price}
                        placeholder="150"
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        leftIcon={<Text style={styles.currency}>$</Text>}
                        returnKeyType="next"
                        onSubmitEditing={() => stockRef.current?.focus()}
                    />
                    <AppInput
                        ref={stockRef}
                        containerStyle={styles.rowItemSmall}
                        label="Disponibles"
                        accessibilityLabel="Cantidad disponible"
                        value={values.stock}
                        onChangeText={(t) => set('stock', t)}
                        onBlur={() => validateOnBlur('stock')}
                        error={errors.stock}
                        placeholder="1"
                        keyboardType="number-pad"
                        inputMode="numeric"
                        returnKeyType="next"
                        onSubmitEditing={() => locationRef.current?.focus()}
                    />
                </View>
                <AppInput
                    ref={locationRef}
                    label="Punto de entrega (opcional)"
                    value={values.location}
                    onChangeText={(t) => set('location', t)}
                    placeholder="Ej. Biblioteca, edificio A"
                    leftIcon={<Ionicons name="location-outline" size={18} color={colors.textMuted} />}
                    returnKeyType="next"
                    onSubmitEditing={() => descriptionRef.current?.focus()}
                    containerStyle={{ marginBottom: 0 }}
                />
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Categoría</Text>
                <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Categoría">
                    {PRODUCT_CATEGORIES.map((cat) => {
                        const selected = values.category === cat.key;
                        return (
                            <PressableCard
                                key={cat.key}
                                onPress={() => set('category', cat.key)}
                                role="radio"
                                selected={selected}
                                accessibilityLabel={cat.label}
                                style={[styles.chip, selected && styles.chipSelected, errors.category && !selected ? styles.chipError : null]}
                            >
                                <Ionicons name={cat.icon} size={16} color={selected ? colors.textOnDark : colors.primary} />
                                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{cat.label}</Text>
                            </PressableCard>
                        );
                    })}
                </View>
                {errors.category ? <FieldError text={errors.category} /> : null}
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Condición</Text>
                <View style={styles.conditions} accessibilityRole="radiogroup" accessibilityLabel="Condición">
                    {(Object.keys(CONDITION_LABELS) as ProductCondition[]).map((key) => {
                        const selected = values.condition === key;
                        return (
                            <PressableCard
                                key={key}
                                onPress={() => set('condition', key)}
                                role="radio"
                                selected={selected}
                                accessibilityLabel={`${CONDITION_LABELS[key]}: ${CONDITION_HINTS[key]}`}
                                style={[styles.condition, selected && styles.conditionSelected]}
                            >
                                <View style={[styles.radio, selected && styles.radioSelected]}>
                                    {selected ? <View style={styles.radioDot} /> : null}
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.conditionLabel, selected && styles.conditionLabelSelected]}>{CONDITION_LABELS[key]}</Text>
                                    <Text style={styles.conditionHint}>{CONDITION_HINTS[key]}</Text>
                                </View>
                            </PressableCard>
                        );
                    })}
                </View>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Descripción</Text>
                <AppInput
                    ref={descriptionRef}
                    accessibilityLabel="Descripción"
                    value={values.description}
                    onChangeText={(t) => set('description', t)}
                    onBlur={() => validateOnBlur('description')}
                    error={errors.description}
                    helperText={`Estado, detalles y lo que incluye. ${values.description.trim().length}/${PRODUCT_DESCRIPTION_MAX}`}
                    placeholder="Ej. La usé un semestre, incluye funda y pilas nuevas."
                    multiline
                    numberOfLines={5}
                    style={styles.textarea}
                    containerStyle={{ marginBottom: 0 }}
                />
            </View>

            {serverError ? (
                <View style={styles.serverError} accessibilityLiveRegion="assertive" aria-live="assertive">
                    <Ionicons name="cloud-offline-outline" size={20} color={colors.error} />
                    <Text style={styles.serverErrorText}>{serverError} Tus datos siguen aquí.</Text>
                </View>
            ) : null}

            <AppButton
                title={serverError ? 'Intentar de nuevo' : submitLabel}
                onPress={handleSubmit}
                loading={submitting}
                icon={<Ionicons name={serverError ? 'refresh' : submitIcon} size={20} color={colors.textOnDark} />}
            />
        </>
    );

    return (
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={[styles.scroll, { paddingBottom: bottomSpace }]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            >
                <View style={[styles.container, wide && styles.containerWide]}>
                    {header}

                    {showSummary && errorList.length > 0 ? (
                        <View style={styles.summary} accessibilityRole="alert" accessibilityLiveRegion="assertive" aria-live="assertive">
                            <View style={styles.summaryHead}>
                                <Ionicons name="alert-circle" size={20} color={colors.error} />
                                <Text style={styles.summaryTitle}>
                                    {errorList.length === 1 ? 'Falta corregir 1 campo' : `Faltan corregir ${errorList.length} campos`}
                                </Text>
                            </View>
                            {errorList.map((f) => (
                                <Pressable key={f} onPress={() => focusField(f)} accessibilityRole="link" style={styles.summaryItem}>
                                    <Text style={styles.summaryText}>
                                        <Text style={styles.summaryLink}>{FIELD_LABELS[f]}</Text>: {errors[f]}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    ) : null}

                    {wide ? (
                        <View style={styles.columns}>
                            <View style={styles.photoColumn}>{photo}</View>
                            <View style={styles.fieldsColumn}>{fields}</View>
                        </View>
                    ) : (
                        <>
                            {photo}
                            {fields}
                        </>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

function FieldError({ text }: { text: string }) {
    return (
        <View style={styles.fieldError} accessibilityLiveRegion="polite" aria-live="polite">
            <Ionicons name="alert-circle" size={15} color={colors.error} />
            <Text style={styles.fieldErrorText}>{text}</Text>
        </View>
    );
}

/** Superficie presionable con hover, pressed y foco visibles (flat). */
function PressableCard({
    children, onPress, style, role = 'button', selected, accessibilityLabel,
}: {
    children: React.ReactNode;
    onPress: () => void;
    style?: any;
    role?: 'button' | 'radio';
    selected?: boolean;
    accessibilityLabel: string;
}) {
    const [focused, setFocused] = useState(false);
    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole={role}
            accessibilityState={role === 'radio' ? { checked: !!selected } : undefined}
            // react-native-web omite aria-checked cuando es false; se declara explícito
            aria-checked={role === 'radio' ? !!selected : undefined}
            accessibilityLabel={accessibilityLabel}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                style,
                hovered && !selected && styles.hover,
                pressed && !selected && styles.pressed,
                focused && focusRing,
                webTransition,
            ]}
        >
            {children}
        </Pressable>
    );
}

const webTransition = (Platform.OS === 'web'
    ? { transitionProperty: 'background-color, border-color', transitionDuration: '150ms', cursor: 'pointer' }
    : {}) as ViewStyle;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingTop: spacing.lg },
    container: { width: '100%', maxWidth: layout.maxFormWidth, alignSelf: 'center', paddingHorizontal: spacing.lg },
    containerWide: { maxWidth: 1000 },
    columns: { flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' },
    photoColumn: { width: 340 },
    fieldsColumn: { flex: 1 },

    section: {
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        padding: spacing.lg,
        marginBottom: spacing.md,
        ...elevation.flat,
    },
    photoSectionWide: { marginBottom: 0 },
    sectionTitle: { ...typography.presets.sectionTitle, color: colors.text, marginBottom: spacing.md },
    optional: { ...typography.presets.caption, color: colors.textMuted, fontSize: 14 },

    dropzone: {
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: colors.borderStrong,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.lg,
        alignItems: 'center',
        gap: spacing.xs,
    },
    dropzoneIcon: {
        width: 52, height: 52, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs,
    },
    dropzoneTitle: { ...typography.presets.bodyMedium, color: colors.primary, fontFamily: fontFor('700'), fontWeight: '700' },
    dropzoneHint: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center' },
    previewWrap: { gap: spacing.md },
    preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm, backgroundColor: colors.backgroundAlt },
    previewActions: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },

    row: { flexDirection: 'row', gap: spacing.md },
    rowItem: { flex: 1.4 },
    rowItemSmall: { flex: 1 },
    currency: { fontSize: 16, fontWeight: '700', fontFamily: fontFor('700'), color: colors.textSecondary },
    textarea: { minHeight: 120, textAlignVertical: 'top' },

    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        minHeight: 44, paddingHorizontal: 14, borderRadius: radius.pill,
        borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
    },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipError: { borderColor: colors.error },
    chipText: { ...typography.presets.label, color: colors.text },
    chipTextSelected: { color: colors.textOnDark },

    conditions: { gap: spacing.sm },
    condition: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md,
        minHeight: 56, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
        borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    },
    conditionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
    radio: {
        width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.borderStrong,
        alignItems: 'center', justifyContent: 'center',
    },
    radioSelected: { borderColor: colors.primary },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
    conditionLabel: { ...typography.presets.bodyMedium, color: colors.text },
    conditionLabelSelected: { color: colors.primary, fontFamily: fontFor('700'), fontWeight: '700' },
    conditionHint: { ...typography.presets.caption, color: colors.textSecondary },

    hover: { backgroundColor: colors.surfaceAlt },
    pressed: { backgroundColor: colors.backgroundAlt },

    fieldError: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
    fieldErrorText: { ...typography.presets.caption, color: colors.error, flex: 1 },

    summary: {
        backgroundColor: colors.errorLight, borderRadius: radius.md, borderWidth: 1, borderColor: colors.error,
        padding: spacing.lg, marginBottom: spacing.md, gap: spacing.xs,
    },
    summaryHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
    summaryTitle: { ...typography.presets.bodyMedium, color: colors.error, fontFamily: fontFor('700'), fontWeight: '700' },
    summaryItem: { paddingVertical: 2 },
    summaryLink: { ...typography.presets.body, color: colors.error, textDecorationLine: 'underline', fontFamily: fontFor('600'), fontWeight: '600' },
    summaryText: { ...typography.presets.body, color: colors.text, flexShrink: 1 },

    serverError: {
        flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start',
        backgroundColor: colors.errorLight, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.md,
    },
    serverErrorText: { ...typography.presets.body, color: colors.text, flex: 1 },
});
