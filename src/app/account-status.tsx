/**
 * account-status.tsx — Pantalla para cuentas que no pueden usar el marketplace:
 * externos pendientes de aprobación, rechazados, vencidos o bloqueados por
 * reportes, y cuentas suspendidas. El layout redirige aquí según `access`.
 */
import React, { ComponentProps } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { AccessState } from '@/utils/access';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { AppButton } from '@/components/ui/AppButton';

type Content = {
    icon: ComponentProps<typeof Ionicons>['name'];
    tint: string;
    bg: string;
    title: string;
    body: string;
};

function contentFor(access: AccessState, schoolName: string, inviter?: string): Content {
    switch (access) {
        case 'pending':
            return {
                icon: 'hourglass-outline',
                tint: colors.warning,
                bg: colors.warningLight,
                title: 'Tu solicitud está en revisión',
                body: `Un administrador de ${schoolName} revisará tu identificación${inviter ? ` y la invitación de ${inviter}` : ''}. Cuando te aprueben podrás entrar con tu correo y contraseña. Te sugerimos volver a abrir la app más tarde.`,
            };
        case 'rejected':
            return {
                icon: 'close-circle-outline',
                tint: colors.error,
                bg: colors.errorLight,
                title: 'Tu solicitud no fue aprobada',
                body: `Si crees que es un error, pide a quien te invitó que hable con la administración de ${schoolName}.`,
            };
        case 'expired':
            return {
                icon: 'calendar-outline',
                tint: colors.warning,
                bg: colors.warningLight,
                title: 'Tu acceso venció',
                body: `Las cuentas externas se revisan periódicamente. Pide a la administración de ${schoolName} que renueve tu acceso.`,
            };
        case 'reported':
            return {
                icon: 'flag-outline',
                tint: colors.error,
                bg: colors.errorLight,
                title: 'Tu cuenta está en revisión por reportes',
                body: `Varias personas reportaron tu actividad, así que tu acceso se pausó automáticamente. La administración de ${schoolName} lo revisará.`,
            };
        case 'suspended':
        default:
            return {
                icon: 'lock-closed-outline',
                tint: colors.error,
                bg: colors.errorLight,
                title: 'Tu cuenta está suspendida',
                body: `Contacta a la administración de ${schoolName} para más información.`,
            };
    }
}

export default function AccountStatusScreen() {
    const { user, school, access, logout } = useAuth();
    const insets = useSafeAreaInsets();

    if (!user || !access || access === 'active') return null;

    const c = contentFor(access, school?.shortName ?? 'tu escuela', user.invitedByName);

    return (
        <ScrollView
            style={styles.root}
            contentContainerStyle={[styles.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
        >
            <View style={[styles.iconCircle, { backgroundColor: c.bg }]}>
                <Ionicons name={c.icon} size={40} color={c.tint} />
            </View>
            <Text style={styles.title} accessibilityRole="header">{c.title}</Text>
            <Text style={styles.body}>{c.body}</Text>

            <View style={styles.card}>
                <Text style={styles.cardLabel}>Cuenta</Text>
                <Text style={styles.cardValue}>{user.displayName}</Text>
                <Text style={styles.cardSub}>{user.email}</Text>
            </View>

            <AppButton title="Cerrar sesión" variant="secondary" onPress={logout} style={styles.button} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, maxWidth: 520, width: '100%', alignSelf: 'center' },
    iconCircle: { width: 88, height: 88, borderRadius: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    title: { ...typography.presets.sectionTitle, fontSize: 22, color: colors.text, textAlign: 'center', marginBottom: 12 },
    body: { ...typography.presets.body, color: colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
    card: { alignSelf: 'stretch', backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: colors.border },
    cardLabel: { ...typography.presets.label, color: colors.textSecondary, marginBottom: 4 },
    cardValue: { ...typography.presets.bodyMedium, color: colors.text },
    cardSub: { ...typography.presets.caption, color: colors.textSecondary, marginTop: 2 },
    button: { alignSelf: 'stretch' },
});
