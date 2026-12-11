import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Image, Pressable, ViewStyle } from 'react-native';
import { useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, layout, radius, spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { updateUserProfile } from '@/services/userService';
import { showConfirm } from '@/utils/crossPlatformAlert';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { BIO_MAX, MAJOR_MAX, normalizePhone, validateBio, validateMajor, validatePhone } from '@/utils/profileForm';

// Sugerencias para el ITSUR; en otras escuelas se escribe la carrera a mano
const ITSUR_MAJORS = [
    'Ingeniería en Sistemas Computacionales',
    'Ingeniería Industrial',
    'Ingeniería Electrónica',
    'Ingeniería en Gestión Empresarial',
    'Ingeniería en Sistemas Automotrices',
    'Ingeniería en Semiconductores',
    'Ingeniería Ambiental',
    'Gastronomía',
];

type Field = 'phone' | 'major' | 'bio';

export default function EditProfileScreen() {
    const { user, school } = useAuth();
    const { showToast } = useToast();
    const router = useRouter();
    const navigation = useNavigation();
    const bottomSpace = useBottomSpace();

    const initial = useRef({ phone: user?.phoneNumber ?? '', major: user?.major ?? '', bio: user?.bio ?? '' }).current;
    const [phone, setPhone] = useState(initial.phone);
    const [major, setMajor] = useState(initial.major);
    const [bio, setBio] = useState(initial.bio);
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const [serverError, setServerError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const savedRef = useRef(false);

    const dirty = phone !== initial.phone || major !== initial.major || bio !== initial.bio;
    const dirtyRef = useRef(dirty);
    dirtyRef.current = dirty;

    // Aviso al salir con cambios sin guardar
    useEffect(() => {
        return navigation.addListener('beforeRemove', (e: any) => {
            if (!dirtyRef.current || savedRef.current) return;
            e.preventDefault();
            showConfirm('¿Descartar cambios?', 'Los cambios de tu perfil no se han guardado.', 'Descartar cambios').then((ok) => {
                if (ok) navigation.dispatch(e.data.action);
            });
        });
    }, [navigation]);

    if (!user) return null;

    const initials = user.displayName.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
    const showSuggestions = !school?.shortName || school.shortName.toUpperCase() === 'ITSUR';

    const validateAll = () => {
        const next = { phone: validatePhone(phone), major: validateMajor(major), bio: validateBio(bio) };
        setErrors(next);
        return !next.phone && !next.major && !next.bio;
    };

    const handleSave = async () => {
        if (saving) return;
        setServerError(null);
        if (!validateAll()) return;
        setSaving(true);
        const cleanPhone = phone.trim() ? normalizePhone(phone) : '';
        const { success } = await updateUserProfile(user.id, {
            phoneNumber: cleanPhone,
            major: major.trim(),
            bio: bio.trim(),
        });
        setSaving(false);
        if (!success) {
            setServerError('No se pudieron guardar los cambios. Revisa tu conexión; lo que escribiste sigue aquí.');
            return;
        }
        savedRef.current = true;
        showToast('Perfil actualizado', 'success');
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/profile');
    };

    return (
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
            <ScrollView
                contentContainerStyle={[styles.scroll, { paddingBottom: bottomSpace }]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            >
                <View style={styles.container}>
                    {/* Identidad: viene de la cuenta, no se edita aquí */}
                    <View style={styles.identity}>
                        <View style={styles.avatar}>
                            {user.photoURL ? (
                                <Image source={{ uri: user.photoURL }} style={styles.avatarImg} accessibilityIgnoresInvertColors />
                            ) : (
                                <Text style={styles.avatarText}>{initials}</Text>
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.name} numberOfLines={1}>{user.displayName}</Text>
                            <Text style={styles.email} numberOfLines={1}>{user.email}</Text>
                            <Text style={styles.readonly}>
                                El nombre, el correo y la foto vienen de tu cuenta{school?.shortName ? ` del ${school.shortName}` : ''} y no se cambian aquí.
                            </Text>
                        </View>
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionTitle} accessibilityRole="header">Contacto</Text>
                        <AppInput
                            label="Teléfono (opcional)"
                            value={phone}
                            onChangeText={(t) => { setPhone(t); if (errors.phone && !validatePhone(t)) setErrors((e) => ({ ...e, phone: undefined })); }}
                            onBlur={() => setErrors((e) => ({ ...e, phone: validatePhone(phone) }))}
                            error={errors.phone}
                            placeholder="445 123 4567"
                            keyboardType="phone-pad"
                            inputMode="tel"
                            textContentType="telephoneNumber"
                            autoComplete="tel"
                            maxLength={20}
                            leftIcon={<Ionicons name="call-outline" size={18} color={colors.textMuted} />}
                            helperText="10 dígitos. Lo pueden ver otras personas de tu escuela."
                            containerStyle={{ marginBottom: 0 }}
                        />
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionTitle} accessibilityRole="header">Sobre ti</Text>
                        <AppInput
                            label="Carrera o área (opcional)"
                            value={major}
                            onChangeText={(t) => { setMajor(t); if (errors.major) setErrors((e) => ({ ...e, major: validateMajor(t) })); }}
                            onBlur={() => setErrors((e) => ({ ...e, major: validateMajor(major) }))}
                            error={errors.major}
                            maxLength={MAJOR_MAX + 20}
                            placeholder="Ej. Ingeniería Industrial"
                            leftIcon={<Ionicons name="school-outline" size={18} color={colors.textMuted} />}
                            containerStyle={showSuggestions ? { marginBottom: spacing.sm } : undefined}
                        />
                        {showSuggestions ? (
                            <View style={styles.suggestions} accessibilityLabel="Sugerencias de carrera">
                                {ITSUR_MAJORS.map((m) => (
                                    <Chip key={m} label={m} selected={major === m} onPress={() => setMajor(major === m ? '' : m)} />
                                ))}
                            </View>
                        ) : null}

                        <AppInput
                            label="Presentación (opcional)"
                            value={bio}
                            onChangeText={(t) => { setBio(t); if (errors.bio) setErrors((e) => ({ ...e, bio: validateBio(t) })); }}
                            onBlur={() => setErrors((e) => ({ ...e, bio: validateBio(bio) }))}
                            error={errors.bio}
                            placeholder="Ej. Vendo libros de semestres pasados; entrego en la biblioteca."
                            multiline
                            numberOfLines={4}
                            style={styles.bio}
                            helperText={`Aparece en tu perfil. ${bio.trim().length}/${BIO_MAX}`}
                            containerStyle={{ marginBottom: 0 }}
                        />
                    </View>

                    {serverError ? (
                        <View style={styles.serverError} accessibilityRole="alert" accessibilityLiveRegion="assertive" aria-live="assertive">
                            <Ionicons name="cloud-offline-outline" size={20} color={colors.error} />
                            <Text style={styles.serverErrorText}>{serverError}</Text>
                        </View>
                    ) : null}

                    <AppButton
                        title={serverError ? 'Intentar de nuevo' : 'Guardar cambios'}
                        onPress={handleSave}
                        loading={saving}
                        icon={<Ionicons name={serverError ? 'refresh' : 'checkmark'} size={20} color={colors.textOnDark} />}
                    />
                    {!dirty ? <Text style={styles.hint}>Aún no has cambiado nada.</Text> : null}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    const [focused, setFocused] = useState(false);
    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={selected ? `${label}, seleccionada` : label}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.chip,
                (hovered || pressed) && !selected && styles.chipHover,
                selected && styles.chipSelected,
                focused && focusRing,
                webTransition,
            ]}
        >
            {selected ? <Ionicons name="checkmark" size={14} color={colors.textOnDark} /> : null}
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
        </Pressable>
    );
}

const webTransition = (Platform.OS === 'web' ? { transitionProperty: 'background-color', transitionDuration: '150ms', cursor: 'pointer' } : {}) as ViewStyle;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingTop: spacing.lg },
    container: { width: '100%', maxWidth: layout.maxFormWidth, alignSelf: 'center', paddingHorizontal: spacing.lg },

    identity: {
        flexDirection: 'row', gap: spacing.lg, alignItems: 'center',
        backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
        padding: spacing.lg, marginBottom: spacing.md,
    },
    avatar: {
        width: 64, height: 64, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    },
    avatarImg: { width: '100%', height: '100%' },
    avatarText: { fontSize: 24, fontFamily: fontFor('800'), fontWeight: '800', color: colors.primary },
    name: { ...typography.presets.bodyMedium, fontSize: 17, color: colors.text, fontFamily: fontFor('700'), fontWeight: '700' },
    email: { ...typography.presets.caption, fontSize: 14, color: colors.textSecondary, marginTop: 2 },
    readonly: { ...typography.presets.caption, color: colors.textMuted, marginTop: spacing.sm },

    section: {
        backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
        padding: spacing.lg, marginBottom: spacing.md,
    },
    sectionTitle: { ...typography.presets.sectionTitle, color: colors.text, marginBottom: spacing.md },

    suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill,
        borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    },
    chipHover: { backgroundColor: colors.surfaceAlt },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 13, fontFamily: fontFor('500'), fontWeight: '500', color: colors.text },
    chipTextSelected: { color: colors.textOnDark, fontFamily: fontFor('600'), fontWeight: '600' },

    bio: { minHeight: 110, textAlignVertical: 'top' },

    serverError: {
        flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start',
        backgroundColor: colors.errorLight, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.md,
    },
    serverErrorText: { ...typography.presets.body, color: colors.text, flex: 1 },
    hint: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
});
