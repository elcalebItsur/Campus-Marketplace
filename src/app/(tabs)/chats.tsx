import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, FlatList,
    TouchableOpacity, ActivityIndicator, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { useAuth } from '@/context/AuthContext';
import { Chat } from '@/types/chat';
import { subscribeToChats, markChatAsRead } from '@/services/chatService';
import { fontFor } from '@/theme/fonts';
import { formatPrice } from '@/utils/text';
import { useTabBarSpace } from '@/hooks/useTabBarSpace';

function formatTime(iso: string): string {
    const d = new Date(iso);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
    if (diffDays === 0) return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'Ayer';
    if (diffDays < 7) return d.toLocaleDateString('es-MX', { weekday: 'short' });
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
}

export default function ChatsScreen() {
    const tabBarSpace = useTabBarSpace();
    const { user } = useAuth();
    const router = useRouter();
    const [chats, setChats] = useState<Chat[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        setLoading(true);
        const unsub = subscribeToChats(user.id, (data) => {
            setChats(data);
            setLoading(false);
        });
        return unsub;
    }, [user]);

    // Mark chat as read and navigate to it
    const openChat = async (chat: Chat) => {
        if (chat.unreadCount > 0) {
            markChatAsRead(chat.id).catch(() => { });
        }
        router.push(`/chat/${chat.id}`);
    };

    const getOtherName = (chat: Chat): string => {
        if (!user) return '';
        const otherId = chat.participants.find(p => p !== user.id) ?? '';
        return chat.participantsMap[otherId] ?? 'Usuario';
    };

    const getAvatarLetter = (name: string) => name.charAt(0).toUpperCase();

    const getOtherUserId = (chat: Chat): string => {
        if (!user) return '';
        return chat.participants.find(p => p !== user.id) ?? '';
    };

    const renderItem = ({ item }: { item: Chat }) => {
        const otherName = getOtherName(item);
        const otherId = getOtherUserId(item);
        const otherPhoto = item.participantsPhotosMap?.[otherId];
        // Only show unread badge when WE are the recipient (not the sender)
        const hasUnread = item.unreadCount > 0 && item.lastSenderId !== user?.id;

        return (
            <TouchableOpacity
                style={styles.chatRow}
                onPress={() => openChat(item)}
                activeOpacity={0.7}
            >
                {/* Avatar */}
                <UserAvatar 
                    userId={otherId} 
                    userName={otherName} 
                    size={52} 
                    initialPhoto={otherPhoto} 
                />

                {/* Content */}
                <View style={styles.chatContent}>
                    <View style={styles.chatHeader}>
                        <Text style={[styles.chatName, hasUnread && styles.chatNameBold]} numberOfLines={1}>
                            {otherName}
                        </Text>
                        <Text style={styles.chatTime}>{formatTime(item.lastMessageAt)}</Text>
                    </View>

                    <View style={styles.chatProductRow}>
                        <Ionicons name="cube-outline" size={11} color={colors.textSecondary} />
                        <Text style={styles.chatProductTitle} numberOfLines={1}>
                            {item.productTitle} · {formatPrice(item.productPrice)}
                        </Text>
                    </View>

                    <View style={styles.lastMsgRow}>
                        <Text
                            style={[styles.lastMsg, hasUnread && styles.lastMsgBold]}
                            numberOfLines={1}
                        >
                            {item.lastMessage || 'Inicia la conversación...'}
                        </Text>
                        {hasUnread && (
                            <View style={styles.badge}>
                                <Text style={styles.badgeText}>
                                    {item.unreadCount > 9 ? '9+' : item.unreadCount}
                                </Text>
                            </View>
                        )}
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (chats.length === 0) {
        return (
            <View style={styles.center}>
                <View style={styles.emptyIconWrap}>
                    <Ionicons name="chatbubbles-outline" size={52} color={colors.primary} />
                </View>
                <Text style={styles.emptyTitle}>Sin conversaciones</Text>
                <Text style={styles.emptySub}>
                    Cuando contactes a un vendedor, el chat aparecerá aquí
                </Text>
            </View>
        );
    }

    return (
        <FlatList
            data={chats}
            keyExtractor={c => c.id}
            renderItem={renderItem}
            style={styles.list}
            contentContainerStyle={[styles.listContent, { paddingBottom: tabBarSpace }]}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
    );
}

const styles = StyleSheet.create({
    list: { flex: 1, backgroundColor: colors.background },
    listContent: { paddingVertical: 8 },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
        padding: 32,
        backgroundColor: colors.background,
    },
    emptyIconWrap: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: colors.primary + '12',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    emptyTitle: { ...typography.presets.sectionTitle, color: colors.text, fontSize: 18 },
    emptySub: { ...typography.presets.body, color: colors.textMuted, textAlign: 'center', lineHeight: 22, maxWidth: 280 },

    chatRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: Platform.OS === 'android' ? 14 : 14,
        backgroundColor: colors.surface,
        gap: 14,
        minHeight: 76,
    },
    chatContent: { flex: 1, gap: 3 },
    chatHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    chatName: { fontSize: 16, fontWeight: '600', fontFamily: fontFor('600'), color: colors.text, flex: 1, marginRight: 8 },
    chatNameBold: { fontWeight: '800', fontFamily: fontFor('800') },
    chatTime: { fontSize: 12, fontFamily: fontFor(), color: colors.textMuted },
    chatProductRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    chatProductTitle: { fontSize: 12, fontFamily: fontFor(), color: colors.textSecondary, flex: 1 },
    lastMsgRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    lastMsg: { fontSize: 14, fontFamily: fontFor(), color: colors.textMuted, flex: 1, lineHeight: 20 },
    lastMsgBold: { fontWeight: '700', fontFamily: fontFor('700'), color: colors.text },
    badge: {
        backgroundColor: colors.primary,
        borderRadius: 12,
        minWidth: 24,
        height: 24,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 6,
    },
    badgeText: { color: '#fff', fontSize: 12, fontWeight: '800', fontFamily: fontFor('800') },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: 82, opacity: 0.6 },
});
