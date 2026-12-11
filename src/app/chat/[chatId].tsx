import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, FlatList, TextInput, Pressable, KeyboardAvoidingView,
    Platform, ActivityIndicator, Image, useWindowDimensions, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '@/config/firebase';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius, spacing } from '@/theme/tokens';
import { useAuth } from '@/context/AuthContext';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ChatMessage, Chat } from '@/types/chat';
import { subscribeToMessages, sendMessage, markChatAsRead } from '@/services/chatService';
import { formatPrice } from '@/utils/text';
import { formatDayLabel } from '@/utils/date';

const MAX_LENGTH = 1000;
const QUICK_REPLIES = ['¿Sigue disponible?', '¿Dónde nos vemos en la escuela?', '¿Aceptas otra oferta?'];
const webPointer = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as ViewStyle;

type Row = ChatMessage | { type: 'header'; date: string; id: string };

function formatMsgTime(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

export default function ChatRoomScreen() {
    const { chatId } = useLocalSearchParams<{ chatId: string }>();
    const { user } = useAuth();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width: screenWidth } = useWindowDimensions();

    const [chat, setChat] = useState<Chat | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [retryKey, setRetryKey] = useState(0);
    const [inputFocused, setInputFocused] = useState(false);

    const inputRef = useRef<TextInput>(null);
    const maxBubbleWidth = Math.min(screenWidth * 0.78, 520);

    useEffect(() => {
        if (!chatId) return;
        getDoc(doc(db, 'chats', chatId))
            .then((snap) => { if (snap.exists()) setChat({ id: snap.id, ...snap.data() } as Chat); })
            .catch(() => { /* la tira del producto es opcional */ });
    }, [chatId]);

    useEffect(() => {
        if (!chatId) return;
        setLoading(true);
        setLoadError(false);
        return subscribeToMessages(chatId, (msgs, hasError) => {
            setMessages(msgs);
            setLoadError(Boolean(hasError));
            setLoading(false);
        });
    }, [chatId, retryKey]);

    // Marca como leído mientras la conversación está abierta, solo si el último mensaje es de la otra persona
    const lastMessage = messages[messages.length - 1];
    useEffect(() => {
        if (chatId && lastMessage && lastMessage.senderId !== user?.id) {
            markChatAsRead(chatId).catch(() => { });
        }
    }, [chatId, lastMessage?.id, user?.id]);

    const handleSend = useCallback(async (override?: string) => {
        const body = (override ?? text).trim();
        if (!chatId || !user || !body || sending) return;
        setSending(true);
        setSendError(null);
        const { success, error } = await sendMessage(chatId, user.id, user.displayName, body, user.photoURL);
        setSending(false);
        if (success) {
            if (override === undefined) setText('');
            inputRef.current?.focus();
        } else {
            // El texto se queda en la caja para reintentar
            if (override !== undefined) setText(body);
            setSendError(`${error ?? 'No se pudo enviar.'} Tu mensaje sigue en la caja; inténtalo de nuevo.`);
        }
    }, [chatId, user, text, sending]);

    const otherId = chat && user ? chat.participants.find((p) => p !== user.id) ?? '' : '';
    const otherName = chat ? chat.participantsMap[otherId] ?? 'Usuario' : 'Chat';
    const otherPhoto = chat?.participantsPhotosMap?.[otherId] || null;

    // Lista invertida: lo más nuevo primero, con encabezados de día
    const rows = useMemo(() => {
        const out: Row[] = [];
        let lastDate = '';
        messages.forEach((m) => {
            const date = formatDayLabel(new Date(m.createdAt));
            if (date !== lastDate) {
                out.push({ type: 'header', date, id: `header-${date}-${m.id}` });
                lastDate = date;
            }
            out.push(m);
        });
        return out.reverse();
    }, [messages]);
    const indexById = useMemo(() => new Map(messages.map((m, i) => [m.id, i])), [messages]);

    const renderMessage = (item: ChatMessage) => {
        const i = indexById.get(item.id) ?? 0;
        const prev = messages[i - 1];
        const next = messages[i + 1];
        const isMe = item.senderId === user?.id;
        const firstInGroup = prev?.senderId !== item.senderId;
        const lastInGroup = next?.senderId !== item.senderId;
        const time = formatMsgTime(item.createdAt);
        const status = isMe ? (item.isRead ? 'Leído' : 'Enviado') : '';

        return (
            <View
                style={[styles.msgRow, isMe ? styles.msgRowMe : styles.msgRowOther, lastInGroup && styles.msgRowGroupEnd]}
                accessible
                accessibilityLabel={`${isMe ? 'Tú' : item.senderName}, ${time}: ${item.text}${status ? `. ${status}` : ''}`}
            >
                {!isMe ? (
                    <View style={styles.avatarSlot}>
                        {lastInGroup ? (
                            <UserAvatar
                                userId={item.senderId}
                                userName={item.senderName}
                                size={28}
                                initialPhoto={item.senderPhoto || chat?.participantsPhotosMap?.[item.senderId]}
                            />
                        ) : null}
                    </View>
                ) : null}
                <View style={[
                    styles.bubble,
                    { maxWidth: maxBubbleWidth },
                    isMe ? styles.bubbleMe : styles.bubbleOther,
                    !firstInGroup && (isMe ? styles.bubbleMeJoinTop : styles.bubbleOtherJoinTop),
                    !lastInGroup && (isMe ? styles.bubbleMeJoinBottom : styles.bubbleOtherJoinBottom),
                ]}>
                    <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]} selectable>{item.text}</Text>
                    <View style={styles.bubbleFooter}>
                        <Text style={[styles.bubbleTime, isMe && styles.bubbleTimeMe]}>{time}</Text>
                        {isMe ? (
                            <Ionicons
                                name={item.isRead ? 'checkmark-done' : 'checkmark'}
                                size={15}
                                color={item.isRead ? colors.accent : colors.textOnDark}
                                style={{ marginLeft: 4, opacity: item.isRead ? 1 : 0.8 }}
                            />
                        ) : null}
                    </View>
                </View>
            </View>
        );
    };

    const canSend = text.trim().length > 0 && !sending;
    const nearLimit = text.length > MAX_LENGTH - 100;

    return (
        <>
            <Stack.Screen
                options={{
                    headerTitle: () => (
                        <View style={styles.headerTitleRow}>
                            <UserAvatar userId={otherId} userName={otherName} size={32} initialPhoto={otherPhoto} />
                            <Text style={styles.headerName} numberOfLines={1} accessibilityRole="header">{otherName}</Text>
                        </View>
                    ),
                    headerTintColor: colors.primary,
                }}
            />

            <KeyboardAvoidingView
                style={styles.root}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
            >
                {chat ? (
                    <Pressable
                        onPress={() => router.push(`/products/${chat.productId}`)}
                        accessibilityRole="link"
                        accessibilityLabel={`Ver producto: ${chat.productTitle}, ${formatPrice(chat.productPrice)}`}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.productStrip, (pressed || hovered) && styles.productStripActive, webPointer]}
                    >
                        <View style={styles.column}>
                            <View style={styles.productStripInner}>
                                {chat.productImage ? (
                                    <Image source={{ uri: chat.productImage }} style={styles.thumb} />
                                ) : (
                                    <View style={[styles.thumb, styles.thumbFallback]}>
                                        <Ionicons name="cube-outline" size={18} color={colors.textSecondary} />
                                    </View>
                                )}
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text style={styles.productTitle} numberOfLines={1}>{chat.productTitle}</Text>
                                    <Text style={styles.productPrice}>{formatPrice(chat.productPrice)}</Text>
                                </View>
                                <View style={styles.viewProduct}>
                                    <Text style={styles.viewProductText}>Ver producto</Text>
                                    <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                                </View>
                            </View>
                        </View>
                    </Pressable>
                ) : null}

                {loading ? (
                    <View style={styles.center} accessibilityLabel="Cargando mensajes" accessibilityLiveRegion="polite">
                        <ActivityIndicator color={colors.primary} size="large" />
                    </View>
                ) : loadError ? (
                    <EmptyState
                        tone="error"
                        icon="cloud-offline-outline"
                        title="No pudimos cargar los mensajes"
                        body="Revisa tu conexión e inténtalo de nuevo."
                        actionLabel="Intentar de nuevo"
                        onAction={() => setRetryKey((k) => k + 1)}
                    />
                ) : messages.length === 0 ? (
                    <View style={styles.center}>
                        <EmptyState
                            icon="chatbubble-ellipses-outline"
                            title="Empieza la conversación"
                            body="Pregunta por el producto o propón un lugar de la escuela para verse."
                        />
                        <View style={styles.quickReplies}>
                            {QUICK_REPLIES.map((q) => (
                                <Pressable
                                    key={q}
                                    onPress={() => handleSend(q)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Enviar: ${q}`}
                                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.quickReply, (pressed || hovered) && styles.quickReplyActive, webPointer]}
                                >
                                    <Text style={styles.quickReplyText}>{q}</Text>
                                </Pressable>
                            ))}
                        </View>
                    </View>
                ) : (
                    <FlatList
                        data={rows}
                        inverted
                        keyExtractor={(m) => m.id}
                        renderItem={({ item }) =>
                            'type' in item ? (
                                <View style={styles.dateHeader}>
                                    <Text style={styles.dateHeaderText} accessibilityRole="header">{item.date}</Text>
                                </View>
                            ) : renderMessage(item)
                        }
                        contentContainerStyle={styles.messageList}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    />
                )}

                {/* Caja de mensaje */}
                <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
                    <View style={styles.column}>
                        {sendError ? (
                            <View style={styles.sendError} accessibilityRole="alert" accessibilityLiveRegion="assertive">
                                <Ionicons name="alert-circle" size={16} color={colors.error} />
                                <Text style={styles.sendErrorText}>{sendError}</Text>
                            </View>
                        ) : null}
                        <View style={styles.inputRow}>
                            <View style={[styles.inputWrapper, inputFocused && styles.inputWrapperFocused]}>
                                <TextInput
                                    ref={inputRef}
                                    style={styles.textInput}
                                    value={text}
                                    onChangeText={(t) => { setText(t); if (sendError) setSendError(null); }}
                                    onFocus={() => setInputFocused(true)}
                                    onBlur={() => setInputFocused(false)}
                                    placeholder="Escribe un mensaje"
                                    placeholderTextColor={colors.placeholder}
                                    accessibilityLabel="Mensaje"
                                    multiline
                                    maxLength={MAX_LENGTH}
                                    blurOnSubmit={false}
                                    // En web, Enter envía y Mayús+Enter hace salto de línea
                                    onKeyPress={(e: any) => {
                                        if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
                                            e.preventDefault?.();
                                            handleSend();
                                        }
                                    }}
                                />
                            </View>
                            <Pressable
                                onPress={() => handleSend()}
                                disabled={!canSend}
                                accessibilityRole="button"
                                accessibilityLabel="Enviar mensaje"
                                accessibilityState={{ disabled: !canSend, busy: sending }}
                                style={({ pressed, hovered, focused }: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
                                    styles.sendBtn,
                                    canSend && (pressed || hovered) && styles.sendBtnActive,
                                    !canSend && styles.sendBtnDisabled,
                                    focused && focusRing,
                                    webPointer,
                                ]}
                            >
                                {sending
                                    ? <ActivityIndicator size="small" color={colors.textOnDark} />
                                    : <Ionicons name="send" size={20} color={canSend ? colors.textOnDark : colors.textSecondary} />}
                            </Pressable>
                        </View>
                        {nearLimit ? (
                            <Text style={styles.counter} accessibilityLiveRegion="polite">{text.length}/{MAX_LENGTH}</Text>
                        ) : null}
                    </View>
                </View>
            </KeyboardAvoidingView>
        </>
    );
}

const BUBBLE_R = 18;
const JOIN_R = 6;

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg },
    column: { width: '100%', maxWidth: 820, alignSelf: 'center' },

    headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: 260 },
    headerName: { flexShrink: 1, color: colors.text, fontSize: 16, fontFamily: fontFor('700'), fontWeight: '700' },

    productStrip: {
        backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    productStripActive: { backgroundColor: colors.surfaceAlt },
    productStripInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    thumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.backgroundAlt },
    thumbFallback: { justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
    productTitle: { fontSize: 14, fontFamily: fontFor('700'), fontWeight: '700', color: colors.text },
    productPrice: { fontSize: 13, fontFamily: fontFor('700'), fontWeight: '700', color: colors.primary, marginTop: 1, fontVariant: ['tabular-nums'] },
    viewProduct: {
        flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36, paddingHorizontal: spacing.md,
        borderRadius: radius.pill, backgroundColor: colors.primaryTint,
    },
    viewProductText: { fontSize: 13, fontFamily: fontFor('700'), fontWeight: '700', color: colors.primary },

    quickReplies: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm, maxWidth: 480, marginTop: -spacing.lg },
    quickReply: {
        minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, justifyContent: 'center',
        borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
    },
    quickReplyActive: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
    quickReplyText: { fontSize: 14, fontFamily: fontFor('600'), fontWeight: '600', color: colors.primary },

    dateHeader: { alignItems: 'center', marginVertical: spacing.lg },
    dateHeaderText: { fontSize: 13, fontFamily: fontFor('600'), fontWeight: '600', color: colors.textSecondary },

    messageList: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, width: '100%', maxWidth: 820, alignSelf: 'center' },
    msgRow: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 1 },
    msgRowGroupEnd: { marginBottom: spacing.sm },
    msgRowMe: { justifyContent: 'flex-end' },
    msgRowOther: { justifyContent: 'flex-start' },
    avatarSlot: { width: 28, marginRight: spacing.sm },

    bubble: { borderRadius: BUBBLE_R, paddingHorizontal: 14, paddingVertical: spacing.sm },
    bubbleMe: { backgroundColor: colors.primary, marginLeft: 48 },
    bubbleOther: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: 48 },
    bubbleMeJoinTop: { borderTopRightRadius: JOIN_R },
    bubbleMeJoinBottom: { borderBottomRightRadius: JOIN_R },
    bubbleOtherJoinTop: { borderTopLeftRadius: JOIN_R },
    bubbleOtherJoinBottom: { borderBottomLeftRadius: JOIN_R },
    bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fontFor('400'), color: colors.text },
    bubbleTextMe: { color: colors.textOnDark },
    bubbleFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 2 },
    bubbleTime: { fontSize: 12, fontFamily: fontFor('400'), color: colors.textSecondary, fontVariant: ['tabular-nums'] },
    bubbleTimeMe: { color: colors.textOnDark, opacity: 0.85 },

    inputBar: {
        paddingHorizontal: spacing.md, paddingTop: spacing.sm,
        backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
    },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
    inputWrapper: {
        flex: 1, backgroundColor: colors.inputBg, borderRadius: 24,
        borderWidth: 1, borderColor: colors.borderStrong,
    },
    inputWrapperFocused: { borderColor: colors.borderFocus, borderWidth: 2, margin: -1 },
    textInput: {
        paddingHorizontal: spacing.lg, paddingVertical: Platform.OS === 'android' ? 10 : 12,
        minHeight: 46, maxHeight: 140, fontSize: 16, lineHeight: 22, fontFamily: fontFor('400'), color: colors.text,
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
    },
    sendBtn: {
        width: 46, height: 46, borderRadius: radius.pill, backgroundColor: colors.primary,
        justifyContent: 'center', alignItems: 'center',
    },
    sendBtnActive: { backgroundColor: colors.primaryLight },
    sendBtnDisabled: { backgroundColor: colors.backgroundAlt },
    counter: { ...typography.presets.caption, color: colors.textSecondary, textAlign: 'right', marginTop: 4 },
    sendError: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginBottom: spacing.sm },
    sendErrorText: { ...typography.presets.caption, color: colors.error, flex: 1 },
});
