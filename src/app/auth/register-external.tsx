/**
 * register-external.tsx — Registro para personas sin correo institucional.
 * Requiere un código de invitación de un miembro y una foto de identificación;
 * la cuenta queda pendiente hasta que un admin de la escuela la aprueba.
 */
import React, { useRef, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
    TouchableOpacity, Image, TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { showAlert, showImageSourcePicker } from '@/utils/crossPlatformAlert';
import { isValidEmailFormat } from '@/utils/validators';
import { isValidInvitationCode, normalizeInvitationCode } from '@/utils/access';
import { registerExternal } from '@/services/externalService';

type Errors = Partial<Record<'code' | 'name' | 'email' | 'phone' | 'password' | 'idImage' | 'consent', string>>;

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
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const emailRef = useRef<TextInput>(null);
    const phoneRef = useRef<TextInput>(null);
    const passwordRef = useRef<TextInput>(null);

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

    const validate = (): Errors => {
        const e: Errors = {};
        if (!isValidInvitationCode(normalizeInvitationCode(code))) e.code = 'El código tiene 10 caracteres, p. ej. ABCDE-FGHJK';
        if (name.trim().length < 3) e.name = 'Escribe tu nombre completo';
        if (!isValidEmailFormat(email)) e.email = 'Correo inválido';
        if (phone.replace(/\D/g, '').length < 10) e.phone = 'Teléfono de 10 dígitos';
        if (password.length < 6) e.password = 'Mínimo 6 caracteres';
        if (!idImageUri) e.idImage = 'Agrega una foto de tu identificación';
        if (!consent) e.consent = 'Necesitamos tu autorización para revisar tu identificación';
        return e;
    };

    const handleSubmit = async () => {
        setSubmitError(null);
        const e = validate();
        setErrors(e);
        if (Object.keys(e).length > 0) return;

        setLoading(true);
        const { error } = await registerExternal({
            code,
            displayName: name.trim(),
            email: email.trim(),
            password,
            phoneNumber: phone.trim(),
            idImageUri: idImageUri!,
        });
        setLoading(false);
        // En éxito el layout lleva a /account-status (cuenta pendiente)
        if (error) setSubmitError(error);
    };

    return (
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.infoBox}>
                    <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                    <Text style={styles.infoText}>
                        Si no tienes correo institucional, puedes entrar con la invitación de un alumno o profesor.
                        Un administrador de la escuela revisará tu identificación antes de activar tu cuenta.
                    </Text>
                </View>

                {submitError && (
                    <View style={styles.errorBox}>
                        <Ionicons name="alert-circle" size={18} color={colors.error} />
                        <Text style={styles.errorBoxText}>{submitError}</Text>
                    </View>
                )}

                <AppInput
                    label="Código de invitación"
                    value={code}
                    onChangeText={setCode}
                    placeholder="ABCDE-FGHJK"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    error={errors.code}
                    leftIcon={<Ionicons name="key-outline" size={18} color={colors.textMuted} />}
                />
                <AppInput
                    label="Nombre completo"
                    value={name}
                    onChangeText={setName}
                    autoComplete="name"
                    textContentType="name"
                    error={errors.name}
                    returnKeyType="next"
                    onSubmitEditing={() => emailRef.current?.focus()}
                />
                <AppInput
                    ref={emailRef}
                    label="Correo"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="tu@correo.com"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    textContentType="emailAddress"
                    autoCorrect={false}
                    error={errors.email}
                    returnKeyType="next"
                    onSubmitEditing={() => phoneRef.current?.focus()}
                />
                <AppInput
                    ref={phoneRef}
                    label="Teléfono"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    error={errors.phone}
                    helperText="Solo lo ve la administración de la escuela"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                />
                <AppInput
                    ref={passwordRef}
                    label="Contraseña"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    error={errors.password}
                    rightIcon={<Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />}
                    onRightIconPress={() => setShowPassword((v) => !v)}
                />

                <Text style={[styles.label, errors.idImage && { color: colors.error }]}>Identificación oficial</Text>
                {idImageUri ? (
                    <View style={styles.idPreviewWrap}>
                        <Image source={{ uri: idImageUri }} style={styles.idPreview} resizeMode="contain" />
                        <TouchableOpacity style={styles.idChange} onPress={() => showImageSourcePicker(() => pickImage('camera'), () => pickImage('gallery'))}>
                            <Text style={styles.idChangeText}>Cambiar foto</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <TouchableOpacity
                        style={[styles.idPicker, errors.idImage && styles.idPickerError]}
                        onPress={() => showImageSourcePicker(() => pickImage('camera'), () => pickImage('gallery'))}
                        accessibilityRole="button"
                        accessibilityLabel="Agregar foto de identificación"
                    >
                        <Ionicons name="id-card-outline" size={32} color={colors.primary} />
                        <Text style={styles.idPickerText}>Toma o elige una foto de tu INE u otra identificación</Text>
                    </TouchableOpacity>
                )}
                {errors.idImage && <Text style={styles.fieldError}>{errors.idImage}</Text>}

                <TouchableOpacity
                    style={styles.consentRow}
                    onPress={() => { setConsent((v) => !v); setErrors((e) => ({ ...e, consent: undefined })); }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: consent }}
                >
                    <Ionicons name={consent ? 'checkbox' : 'square-outline'} size={22} color={errors.consent ? colors.error : colors.primary} />
                    <Text style={styles.consentText}>
                        Autorizo que la administración de la escuela revise mi identificación para verificar mi identidad.
                        La foto se borra en cuanto aprueban o rechazan mi solicitud.
                    </Text>
                </TouchableOpacity>
                {errors.consent && <Text style={styles.fieldError}>{errors.consent}</Text>}

                <AppButton title="Enviar solicitud" onPress={handleSubmit} loading={loading} style={styles.submit} />

                <TouchableOpacity style={styles.backLink} onPress={() => router.replace('/auth/login')}>
                    <Text style={styles.backLinkText}>Ya tengo cuenta · Iniciar sesión</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
    infoBox: { flexDirection: 'row', gap: 10, backgroundColor: colors.infoLight, borderRadius: 12, padding: 14, marginBottom: 20 },
    infoText: { ...typography.presets.caption, color: colors.textSecondary, flex: 1, lineHeight: 18 },
    errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.errorLight, borderRadius: 12, padding: 12, marginBottom: 16 },
    errorBoxText: { ...typography.presets.caption, color: colors.error, flex: 1 },
    label: { ...typography.presets.label, color: colors.textSecondary, marginBottom: 6 },
    idPicker: {
        alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24,
        borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, borderRadius: 12, backgroundColor: colors.inputBg,
    },
    idPickerError: { borderColor: colors.error, backgroundColor: colors.errorLight },
    idPickerText: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'center' },
    idPreviewWrap: { borderRadius: 12, overflow: 'hidden', backgroundColor: colors.backgroundAlt },
    idPreview: { width: '100%', height: 200 },
    idChange: { padding: 10, alignItems: 'center', backgroundColor: colors.surface },
    idChangeText: { ...typography.presets.bodyMedium, color: colors.primary },
    fieldError: { ...typography.presets.caption, color: colors.error, marginTop: 6 },
    consentRow: { flexDirection: 'row', gap: 10, marginTop: 20, alignItems: 'flex-start' },
    consentText: { ...typography.presets.caption, color: colors.textSecondary, flex: 1, lineHeight: 18 },
    submit: { marginTop: 24 },
    backLink: { marginTop: 18, alignItems: 'center' },
    backLinkText: { ...typography.presets.bodyMedium, color: colors.textMuted, textDecorationLine: 'underline' },
});
