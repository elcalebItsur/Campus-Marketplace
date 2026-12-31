import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { AppButton } from '@/components/ui/AppButton';
import { enablePushNotifications, getPushPermission, PushPermission } from '@/services/pushService';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';

const DISMISS_KEY = 'pushPrompt.dismissedAt';
/** Si la persona dijo "Ahora no", se vuelve a ofrecer después de este tiempo */
const DISMISS_DAYS = 14;

/**
 * Ofrece activar las notificaciones push en contexto (chats y notificaciones),
 * en lugar de pedir el permiso al abrir la app. No se muestra en web, en Expo Go
 * ni si ya están activadas.
 */
export function PushPermissionCard() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const [permission, setPermission] = useState<PushPermission | null>(null);
    const [dismissed, setDismissed] = useState(true);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let alive = true;
        getPushPermission().then((p) => alive && setPermission(p));
        AsyncStorage.getItem(DISMISS_KEY)
            .then((v) => alive && setDismissed(Boolean(v) && Date.now() - Number(v) < DISMISS_DAYS * 86_400_000))
            .catch(() => alive && setDismissed(false));
        return () => { alive = false; };
    }, []);

    if (!user || dismissed || (permission !== 'undetermined' && permission !== 'denied')) return null;

    const dismiss = () => {
        setDismissed(true);
        AsyncStorage.setItem(DISMISS_KEY, String(Date.now())).catch(() => { });
    };

    const enable = async () => {
        setBusy(true);
        const result = await enablePushNotifications(user.id);
        setBusy(false);
        setPermission(result);
        if (result === 'granted') showToast('Listo, te avisaremos de tus mensajes y ventas', 'success');
    };

    const denied = permission === 'denied';
    return (
        <View style={styles.card}>
            <View style={styles.row}>
                <View style={styles.icon} importantForAccessibility="no-hide-descendants">
                    <Ionicons name={denied ? 'notifications-off-outline' : 'notifications-outline'} size={20} color={colors.primary} />
                </View>
                <View style={styles.texts}>
                    <Text style={styles.title} accessibilityRole="header">
                        {denied ? 'Las notificaciones están desactivadas' : 'Entérate al momento'}
                    </Text>
                    <Text style={styles.body}>
                        {denied
                            ? 'Actívalas en los ajustes del teléfono para saber cuando alguien te escriba o confirme una compra.'
                            : 'Te avisamos cuando alguien te escriba o confirme una compra, aunque tengas la app cerrada.'}
                    </Text>
                </View>
            </View>
            <View style={styles.actions}>
                <AppButton title="Ahora no" variant="ghost" size="sm" fullWidth={false} onPress={dismiss} />
                <AppButton
                    title={denied ? 'Abrir ajustes' : 'Activar notificaciones'}
                    size="sm"
                    fullWidth={false}
                    loading={busy}
                    onPress={denied ? () => Linking.openSettings() : enable}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: spacing.lg,
        marginBottom: spacing.md,
        gap: spacing.md,
    },
    row: { flexDirection: 'row', gap: spacing.md },
    icon: {
        width: 36,
        height: 36,
        borderRadius: radius.sm,
        backgroundColor: colors.infoLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    texts: { flex: 1, gap: 2 },
    title: { ...typography.presets.bodyMedium, color: colors.text },
    body: { ...typography.presets.caption, color: colors.textSecondary },
    actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
});
