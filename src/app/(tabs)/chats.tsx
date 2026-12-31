import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, Platform, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { colors } from '@/theme/colors';
import { fontFor } from '@/theme/fonts';
import { focusRing, layout, radius, spacing } from '@/theme/tokens';
import { useAuth } from '@/context/AuthContext';
import { Chat } from '@/types/chat';
import { subscribeToChats, markChatAsRead } from '@/services/chatService';
import { formatPrice } from '@/utils/text';
import { useTabBarSpace } from '@/hooks/useTabBarSpace';
import { PushPermissionCard } from '@/components/notifications/PushPermissionCard';

function formatTime(iso: string): string {
    const d = new Date(iso);
    const now = new Date();
    const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diffDays = Math.round((startOf(now) - startOf(d)) / 86_400_000);
    if (diffDays === 0) return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'Ayer';
    if (diffDays < 7) return d.toLocaleDateString('es-MX', { weekday: 'short' });
    return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

const webPointer = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as ViewStyle;

export default function ChatsScreen() {
    const tabBarSpace = useTabBarSpace();
    const { user } = useAuth();
    const router = useRouter();
    const [chats, setChats] = useState<Chat[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        if (!user) return;
        setLoading(true);
        setLoadError(false);
        return subscribeToChats(user.id, (data, hasError) => {
            setChats(data);
            setLoadError(Boolean(hasError));
            setLoading(false);
        });
    }, [user, retryKey]);

    const openChat = (chat: Chat, hasUnread: boolean) => {
        // Solo quien recibe limpia el contador; si el último mensaje es mío, el contador es de la otra persona
        if (hasUnread) markChatAsRead(chat.id).catch(() => { });
        router.push(`/chat/${chat.id}`);
    };

    if (loading) {
        return (
            <View style={styles.center} accessibilityLabel="Cargando conversaciones" accessibilityLiveRegion="polite">
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (loadError) {
        return (
            <View style={styles.center}>
                <EmptyState
                    tone="error"
                    icon="cloud-offline-outline"
                    title="No pudimos cargar tus chats"
                    body="Revisa tu conexión e inténtalo de nuevo."
                    actionLabel="Intentar de nuevo"
                    onAction={() => setRetryKey((k) => k + 1)}
                />
            </View>
        );
    }

    if (chats.length === 0) {
        return (
            <View style={styles.center}>
                <EmptyState
                    icon="chatbubbles-outline"
                    title="Aún no tienes conversaciones"
                    body="Abre un producto y toca “Escribir al vendedor”. Las conversaciones aparecerán aquí."
                    actionLabel="Explorar productos"
                    onAction={() => router.push('/(tabs)')}
                />
            </View>
        );
    }

    const unreadTotal = chats.filter((c) => c.unreadCount > 0 && c.lastSenderId !== user?.id).length;

    return (
        <FlatList
            data={chats}
            keyExtractor={(c) => c.id}
            style={styles.list}
            contentContainerStyle={[styles.listContent, { paddingBottom: tabBarSpace }]}
            ListHeaderComponent={
                <>
                    <PushPermissionCard />
                    <Text style={styles.summary} accessibilityLiveRegion="polite">
                        {unreadTotal > 0
                            ? `${unreadTotal} ${unreadTotal === 1 ? 'conversación sin leer' : 'conversaciones sin leer'}`
                            : `${chats.length} ${chats.length === 1 ? 'conversación' : 'conversaciones'}`}
                    </Text>
                </>
            }
            renderItem={({ item, index }) => (
                <ChatRow
                    chat={item}
                    myId={user?.id ?? ''}
                    first={index === 0}
                    last={index === chats.length - 1}
                    onPress={openChat}
                />
            )}
        />
    );
}

function ChatRow({ chat, myId, first, last, onPress }: {
    chat: Chat; myId: string; first: boolean; last: boolean; onPress: (chat: Chat, hasUnread: boolean) => void;
}) {
    const [focused, setFocused] = useState(false);
    const otherId = chat.participants.find((p) => p !== myId) ?? '';
    const otherName = chat.participantsMap[otherId] ?? 'Usuario';
    const otherPhoto = chat.participantsPhotosMap?.[otherId];
    // El contador solo es mío si el último mensaje lo mandó la otra persona
    const hasUnread = chat.unreadCount > 0 && chat.lastSenderId !== myId;
    const mineLast = chat.lastSenderId === myId;
    const preview = chat.lastMessage ? `${mineLast ? 'Tú: ' : ''}${chat.lastMessage}` : 'Sin mensajes todavía';
    const time = chat.lastMessageAt ? formatTime(chat.lastMessageAt) : '';

    const label = [
        otherName,
        hasUnread ? `${chat.unreadCount} ${chat.unreadCount === 1 ? 'mensaje sin leer' : 'mensajes sin leer'}` : null,
        `sobre ${chat.productTitle}`,
        preview,
        time,
    ].filter(Boolean).join('. ');

    return (
        <Pressable
            onPress={() => onPress(chat, hasUnread)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.row,
                first && styles.rowFirst,
                last && styles.rowLast,
                !last && styles.rowDivider,
                (pressed || hovered) && styles.rowActive,
                focused && focusRing,
                webPointer,
            ]}
        >
            <UserAvatar userId={otherId} userName={otherName} size={48} initialPhoto={otherPhoto} />
            <View style={styles.rowBody}>
                <View style={styles.rowHeader}>
                    <Text style={[styles.name, hasUnread && styles.nameUnread]} numberOfLines={1}>{otherName}</Text>
                    <Text style={[styles.time, hasUnread && styles.timeUnread]}>{time}</Text>
                </View>
                <View style={styles.productRow}>
                    <Ionicons name="pricetag-outline" size={12} color={colors.textSecondary} />
                    <Text style={styles.product} numberOfLines={1}>
                        {chat.productTitle} · {formatPrice(chat.productPrice)}
                    </Text>
                </View>
                <View style={styles.previewRow}>
                    <Text style={[styles.preview, hasUnread && styles.previewUnread]} numberOfLines={1}>{preview}</Text>
                    {hasUnread ? (
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>{chat.unreadCount > 9 ? '9+' : chat.unreadCount}</Text>
                        </View>
                    ) : null}
                </View>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    list: { flex: 1, backgroundColor: colors.background },
    listContent: { padding: spacing.lg, width: '100%', maxWidth: layout.maxFormWidth + 160, alignSelf: 'center' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
    summary: { fontSize: 14, fontFamily: fontFor('500'), fontWeight: '500', color: colors.textSecondary, marginBottom: spacing.sm },

    row: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md,
        paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 76,
        backgroundColor: colors.surface, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border,
    },
    rowFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
    rowLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
    rowActive: { backgroundColor: colors.surfaceAlt },
    rowBody: { flex: 1, minWidth: 0, gap: 2 },
    rowHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    name: { flex: 1, fontSize: 16, fontFamily: fontFor('600'), fontWeight: '600', color: colors.text },
    nameUnread: { fontFamily: fontFor('800'), fontWeight: '800' },
    time: { fontSize: 12, fontFamily: fontFor('400'), color: colors.textSecondary, fontVariant: ['tabular-nums'] },
    timeUnread: { color: colors.primary, fontFamily: fontFor('700'), fontWeight: '700' },
    productRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    product: { flex: 1, fontSize: 13, fontFamily: fontFor('400'), color: colors.textSecondary },
    previewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    preview: { flex: 1, fontSize: 14, lineHeight: 20, fontFamily: fontFor('400'), color: colors.textSecondary },
    previewUnread: { fontFamily: fontFor('700'), fontWeight: '700', color: colors.text },
    badge: {
        minWidth: 22, height: 22, borderRadius: radius.pill, paddingHorizontal: 6,
        backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    },
    badgeText: { fontSize: 12, fontFamily: fontFor('800'), fontWeight: '800', color: colors.textOnDark },
});
