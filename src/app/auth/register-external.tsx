/**
 * register-external.tsx — Registro para personas sin correo institucional.
 * Requiere un código de invitación de un miembro y una foto de identificación;
 * la cuenta queda pendiente hasta que un admin de la escuela la aprueba.
 */
import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Platform, Pressable, Image, TextInput, ViewStyle } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AuthShell, AuthError, AuthLink } from '@/components/auth/AuthShell';
import { showAlert, showImageSourcePicker } from '@/utils/crossPlatformAlert';
import { isValidEmailFormat } from '@/utils/validators';
import { isValidInvitationCode, normalizeInvitationCode } from '@/utils/access';
import { normalizePhone, validatePhone } from '@/utils/profileForm';
import { registerExternal } from '@/services/externalService';

type Field = 'code' | 'name' | 'email' | 'phone' | 'password' | 'idImage' | 'consent';
type Errors = Partial<Record<Field, string>>;

const FIELD_LABELS: Record<Field, string> = {
    code: 'código de invitación',
    name: 'nombre',
    email: 'correo',
    phone: 'teléfono',
    password: 'contraseña',
    idImage: 'identificación',
    consent: 'autorización',
};

const webPointer = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as ViewStyle;

export default function RegisterExternal() {
    const router = useRouter();
    const params = useLocalSearchParams<{ code?: string }>();

    const [code, setCode] = useState(params.code ?? '');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [idImageUri, setIdImageUri] = useState<string | null>(null);
    const [consent, setConsent] = useState(false);
    const [errors, setErrors] = useState<Errors>({});
    const [summary, setSummary] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [focusedBox, setFocusedBox] = useState<'id' | 'consent' | null>(null);

    const nameRef = useRef<TextInput>(null);
    const emailRef = useRef<TextInput>(null);
    const phoneRef = useRef<TextInput>(null);
    const passwordRef = useRef<TextInput>(null);

    // Reglas por campo: se usan al salir del campo y al enviar
    const rules: Record<Field, () => string | undefined> = {
        code: () => (isValidInvitationCode(normalizeInvitationCode(code)) ? undefined : 'El código tiene 10 letras o números, por ejemplo ABCDE-FGHJK.'),
        name: () => (name.trim().length >= 3 ? undefined : 'Escribe tu nombre completo, como aparece en tu identificación.'),
        email: () => (isValidEmailFormat(email) ? undefined : 'Revisa el correo; debe verse como nombre@dominio.com.'),
        phone: () => (phone.trim() ? validatePhone(phone) : 'Escribe un teléfono de 10 dígitos para que la escuela pueda contactarte.'),
        password: () => (password.length >= 6 ? undefined : `Usa al menos 6 caracteres (llevas ${password.length}).`),
        idImage: () => (idImageUri ? undefined : 'Agrega una foto de tu identificación.'),
        consent: () => (consent ? undefined : 'Marca la casilla para que la escuela pueda revisar tu identificación.'),
    };

    const blur = (f: Field) => () => setErrors((e) => ({ ...e, [f]: rules[f]() }));
    // Mientras escribe solo se quita un error que ya se mostró
    const change = (f: Field, set: (v: string) => void) => (v: string) => {
        set(v);
        if (errors[f]) setErrors((e) => ({ ...e, [f]: undefined }));
    };

    const pickImage = async (source: 'camera' | 'gallery') => {
        const perm = source === 'camera'
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (perm.status !== 'granted') {
            showAlert('Permiso requerido', 'Necesitamos acceso para tomar o elegir la foto de tu identificación.');
            return;
        }
        const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, quality: 0.8 };
        const result = source === 'camera'
            ? await ImagePicker.launchCameraAsync(options)
            : await ImagePicker.launchImageLibraryAsync(options);
        if (!result.canceled && result.assets[0]) {
            setIdImageUri(result.assets[0].uri);
            setErrors((e) => ({ ...e, idImage: undefined }));
        }
    };
    const choosePhoto = () => showImageSourcePicker(() => pickImage('camera'), () => pickImage('gallery'));

    const handleSubmit = async () => {
        if (loading) return;
        setSubmitError(null);
        const next: Errors = {};
        (Object.keys(rules) as Field[]).forEach((f) => {
            const msg = rules[f]();
            if (msg) next[f] = msg;
        });
        setErrors(next);
        const bad = Object.keys(next) as Field[];
        if (bad.length) {
            setSummary(bad.length === 1
                ? `Falta corregir: ${FIELD_LABELS[bad[0]]}.`
                : `Faltan ${bad.length} datos: ${bad.map((f) => FIELD_LABELS[f]).join(', ')}.`);
            const refs: Partial<Record<Field, React.RefObject<TextInput | null>>> = { name: nameRef, email: emailRef, phone: phoneRef, password: passwordRef };
            refs[bad[0]]?.current?.focus();
            return;
        }
        setSummary(null);

        setLoading(true);
        const { error } = await registerExternal({
            code,
            displayName: name.trim(),
            email: email.trim(),
            password,
            phoneNumber: normalizePhone(phone),
            idImageUri: idImageUri!,
        });
        setLoading(false);
        // En éxito el layout lleva a /account-status (cuenta pendiente)
        if (error) setSubmitError(`${error} Tus datos siguen aquí; puedes intentarlo de nuevo.`);
    };

    return (
        <AuthShell
            icon="ticket"
            title="Entra con invitación"
            tagline="Para quien no tiene correo de la escuela. Un alumno o docente te comparte un código y la administración revisa tu identificación."
            cardTitle="Tus datos"
            cardSubtitle="Todos los campos son obligatorios"
            backTo="/auth/login"
            footer={<Text style={styles.footerNote}>Tu cuenta se activa cuando la escuela aprueba tu solicitud, normalmente en uno o dos días hábiles.</Text>}
        >
            <AuthError message={submitError ?? summary} />

            <AppInput
                label="Código de invitación"
                value={code}
                onChangeText={change('code', setCode)}
                onBlur={blur('code')}
                placeholder="ABCDE-FGHJK"
                autoCapitalize="characters"
                autoCorrect={false}
                error={errors.code}
                helperText={errors.code ? undefined : 'Pídelo a quien te invitó; vale 7 días y se usa una vez.'}
                returnKeyType="next"
                onSubmitEditing={() => nameRef.current?.focus()}
                leftIcon={<Ionicons name="key-outline" size={18} color={colors.textMuted} />}
            />
            <AppInput
                ref={nameRef}
                label="Nombre completo"
                value={name}
                onChangeText={change('name', setName)}
                onBlur={blur('name')}
                autoComplete="name"
                textContentType="name"
                error={errors.name}
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
                leftIcon={<Ionicons name="person-outline" size={18} color={colors.textMuted} />}
            />
            <AppInput
                ref={emailRef}
                label="Correo"
                value={email}
                onChangeText={change('email', setEmail)}
                onBlur={blur('email')}
                placeholder="tu@correo.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                autoCorrect={false}
                error={errors.email}
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
                leftIcon={<Ionicons name="mail-outline" size={18} color={colors.textMuted} />}
            />
            <AppInput
                ref={phoneRef}
                label="Teléfono"
                value={phone}
                onChangeText={change('phone', setPhone)}
                onBlur={blur('phone')}
                placeholder="445 123 4567"
                keyboardType="phone-pad"
                inputMode="tel"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={20}
                error={errors.phone}
                helperText={errors.phone ? undefined : 'Solo lo ve la administración de la escuela.'}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                leftIcon={<Ionicons name="call-outline" size={18} color={colors.textMuted} />}
            />
            <AppInput
                ref={passwordRef}
                label="Contraseña"
                value={password}
                onChangeText={change('password', setPassword)}
                onBlur={blur('password')}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                textContentType="newPassword"
                error={errors.password}
                helperText={errors.password ? undefined : 'Al menos 6 caracteres.'}
                leftIcon={<Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />}
                rightIcon={<Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />}
                rightIconLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onRightIconPress={() => setShowPassword((v) => !v)}
            />

            {/* Identificación */}
            <Text style={[styles.label, errors.idImage ? { color: colors.error } : null]} nativeID="id-label">Identificación oficial</Text>
            {idImageUri ? (
                <View style={styles.idPreviewWrap}>
                    <Image source={{ uri: idImageUri }} style={styles.idPreview} resizeMode="contain" accessibilityLabel="Foto de tu identificación" />
                    <Pressable
                        onPress={choosePhoto}
                        accessibilityRole="button"
                        accessibilityLabel="Cambiar foto de identificación"
                        onFocus={() => setFocusedBox('id')}
                        onBlur={() => setFocusedBox(null)}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                            styles.idChange, (pressed || hovered) && styles.idChangeActive, focusedBox === 'id' && focusRing, webPointer,
                        ]}
                    >
                        <Ionicons name="camera-outline" size={18} color={colors.primary} />
                        <Text style={styles.idChangeText}>Cambiar foto</Text>
                    </Pressable>
                </View>
            ) : (
                <Pressable
                    onPress={choosePhoto}
                    accessibilityRole="button"
                    accessibilityLabel={`Agregar foto de identificación${errors.idImage ? `. Error: ${errors.idImage}` : ''}`}
                    onFocus={() => setFocusedBox('id')}
                    onBlur={() => setFocusedBox(null)}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                        styles.idPicker,
                        (pressed || hovered) && styles.idPickerActive,
                        errors.idImage ? styles.idPickerError : null,
                        focusedBox === 'id' && focusRing,
                        webPointer,
                    ]}
                >
                    <View style={styles.idIcon}>
                        <Ionicons name="id-card-outline" size={24} color={colors.primary} />
                    </View>
                    <Text style={styles.idPickerTitle}>Agregar foto</Text>
                    <Text style={styles.idPickerText}>INE, pasaporte o licencia. Que se lean el nombre y la foto.</Text>
                </Pressable>
            )}
            {errors.idImage ? <FieldError text={errors.idImage} /> : null}

            {/* Autorización */}
            <Pressable
                onPress={() => { setConsent((v) => !v); setErrors((e) => ({ ...e, consent: undefined })); }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                aria-checked={consent}
                onFocus={() => setFocusedBox('consent')}
                onBlur={() => setFocusedBox(null)}
                style={[styles.consentRow, focusedBox === 'consent' && focusRing, webPointer]}
            >
                <Ionicons
                    name={consent ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={errors.consent ? colors.error : colors.primary}
                />
                <Text style={styles.consentText}>
                    Autorizo que la administración de la escuela revise mi identificación. La foto se borra en cuanto aprueban o rechazan mi solicitud.
                </Text>
            </Pressable>
            {errors.consent ? <FieldError text={errors.consent} /> : null}

            <AppButton
                title="Enviar solicitud"
                onPress={handleSubmit}
                loading={loading}
                style={styles.submit}
                icon={<Ionicons name="send" size={18} color={colors.textOnDark} />}
            />

            <View style={styles.divider} />
            <AuthLink icon="log-in-outline" label="¿Ya tienes cuenta? Inicia sesión" onPress={() => router.replace('/auth/login')} />
        </AuthShell>
    );
}

function FieldError({ text }: { text: string }) {
    return (
        <View style={styles.fieldErrorRow}>
            <Ionicons name="alert-circle" size={14} color={colors.error} />
            <Text style={styles.fieldError}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    label: { ...typography.presets.label, color: colors.text, marginBottom: spacing.sm, marginTop: spacing.xs },
    idPicker: {
        alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.xl,
        borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: radius.md, backgroundColor: colors.surfaceAlt,
    },
    idPickerActive: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
    idPickerError: { borderColor: colors.error, backgroundColor: colors.errorLight },
    idIcon: {
        width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.primaryTint,
        alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs,
    },
    idPickerTitle: { fontSize: 15, fontFamily: fontFor('700'), fontWeight: '700', color: colors.primary },
    idPickerText: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center' },
    idPreviewWrap: { borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.backgroundAlt },
    idPreview: { width: '100%', height: 200 },
    idChange: {
        flexDirection: 'row', gap: spacing.xs, minHeight: 44, alignItems: 'center', justifyContent: 'center',
        backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
    },
    idChangeActive: { backgroundColor: colors.primaryTint },
    idChangeText: { fontSize: 15, fontFamily: fontFor('600'), fontWeight: '600', color: colors.primary },
    fieldErrorRow: { flexDirection: 'row', gap: 4, alignItems: 'flex-start', marginTop: spacing.xs },
    fieldError: { ...typography.presets.caption, color: colors.error, flex: 1 },
    consentRow: {
        flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg, alignItems: 'flex-start',
        minHeight: 44, paddingVertical: spacing.xs, borderRadius: radius.sm,
    },
    consentText: { ...typography.presets.body, fontSize: 14, lineHeight: 20, color: colors.text, flex: 1 },
    submit: { marginTop: spacing.xl },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.lg },
    footerNote: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center', maxWidth: 420 },
});
