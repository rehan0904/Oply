import { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/Button';
import { Avatar } from '../../components/Card';
import { useAuth } from '../../hooks/useAuth';
import { colors, spacing, fontSize, borderRadius } from '../../utils/theme';
import { api } from '../../services/api';
import { wsService } from '../../services/websocket';
import { Message } from '../../types';

type MatchStatus = 'idle' | 'searching' | 'matched' | 'chatting';

export default function Chat() {
    const { user } = useAuth();
    const router = useRouter();
    const [status, setStatus] = useState<MatchStatus>('idle');
    const [session, setSession] = useState<any>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [partnerTyping, setPartnerTyping] = useState(false);
    const [message, setMessage] = useState('');
    const [typingTimeout, setTypingTimeoutState] = useState<ReturnType<typeof setTimeout> | null>(null);
    const flatListRef = useRef<FlatList>(null);

    useEffect(() => {
        const unsubscribe = wsService.onMessage((msg) => {
            switch (msg.type) {
                case 'match_found':
                    setSession(msg.payload);
                    setStatus('matched');
                    break;
                case 'session_joined':
                    setStatus('chatting');
                    break;
                case 'message':
                    setMessages(prev => [...prev, msg.payload]);
                    break;
                case 'typing':
                    setPartnerTyping(msg.payload?.isTyping ?? false);
                    break;
                case 'partner_left':
                case 'session_left':
                    setStatus('idle');
                    setSession(null);
                    setMessages([]);
                    break;
            }
        });

        return () => unsubscribe();
    }, []);

    function handleSend() {
        if (message.trim()) {
            wsService.sendMessage(message.trim());
            setMessage('');
            wsService.sendTyping(false);
        }
    }

    function handleTyping(text: string) {
        setMessage(text);

        if (typingTimeout) clearTimeout(typingTimeout);

        wsService.sendTyping(true);

        const timeout = setTimeout(() => {
            wsService.sendTyping(false);
        }, 2000);

        setTypingTimeoutState(timeout);
    }

    function handleLeave() {
        Alert.alert('Leave Chat', 'Are you sure you want to leave?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Leave',
                style: 'destructive',
                onPress: () => {
                    wsService.leaveSession();
                    setStatus('idle');
                    setSession(null);
                    setMessages([]);
                }
            },
        ]);
    }

    async function handleReport() {
        if (!session) return;

        const partnerId = session.user1Id === user?.id ? session.user2Id : session.user1Id;

        Alert.alert('Report User', 'Select a reason:', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Harassment',
                onPress: async () => {
                    try {
                        await api.reportUser(partnerId, 'harassment', session.id);
                        Alert.alert('Reported', 'Thank you for keeping our community safe.');
                        wsService.leaveSession();
                        setStatus('idle');
                        setSession(null);
                        setMessages([]);
                    } catch (e) {
                        Alert.alert('Error', 'Failed to submit report');
                    }
                }
            },
            {
                text: 'Inappropriate',
                onPress: async () => {
                    try {
                        await api.reportUser(partnerId, 'inappropriate_content', session.id);
                        Alert.alert('Reported', 'Thank you for keeping our community safe.');
                        wsService.leaveSession();
                        setStatus('idle');
                        setSession(null);
                        setMessages([]);
                    } catch (e) {
                        Alert.alert('Error', 'Failed to submit report');
                    }
                }
            },
        ]);
    }

    const renderMessage = ({ item }: { item: Message }) => {
        const isOwn = item.senderId === user?.id;

        return (
            <View style={[styles.messageBubble, isOwn ? styles.ownMessage : styles.partnerMessage]}>
                {isOwn ? (
                    <LinearGradient
                        colors={colors.gradientPrimary}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.ownMessageGradient}
                    >
                        <Text style={styles.messageText}>{item.content}</Text>
                        <Text style={styles.messageTime}>
                            {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                    </LinearGradient>
                ) : (
                    <View style={styles.partnerMessageBubble}>
                        <Text style={styles.messageText}>{item.content}</Text>
                        <Text style={styles.messageTime}>
                            {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                    </View>
                )}
            </View>
        );
    };

    // No active chat
    if (status !== 'chatting' && status !== 'matched') {
        return (
            <LinearGradient colors={colors.gradientDark} style={styles.container}>
                <View style={styles.emptyContainer}>
                    <View style={styles.emptyIconContainer}>
                        <LinearGradient colors={colors.gradientPrimary} style={styles.emptyIconGradient}>
                            <Ionicons name="chatbubbles" size={50} color={colors.textPrimary} />
                        </LinearGradient>
                    </View>
                    <Text style={styles.emptyTitle}>No Active Chat</Text>
                    <Text style={styles.emptySubtitle}>
                        Find a match on the Discover tab to start chatting
                    </Text>
                    <Button
                        title="Find a Match"
                        onPress={() => router.push('/(main)/')}
                        icon={<Ionicons name="shuffle" size={20} color={colors.textPrimary} />}
                    />
                </View>
            </LinearGradient>
        );
    }

    return (
        <LinearGradient colors={colors.gradientDark} style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardView}
                keyboardVerticalOffset={90}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerInfo}>
                        <Avatar letter="S" size="sm" online={true} />
                        <View style={styles.headerText}>
                            <Text style={styles.headerTitle}>Stranger</Text>
                            <Text style={styles.sessionCode}>#{session?.sessionCode || '...'}</Text>
                        </View>
                    </View>
                    <View style={styles.headerActions}>
                        <TouchableOpacity style={styles.headerButton} onPress={handleReport}>
                            <Ionicons name="flag" size={20} color={colors.error} />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.headerButton} onPress={handleLeave}>
                            <Ionicons name="exit" size={20} color={colors.textPrimary} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Messages */}
                <FlatList
                    ref={flatListRef}
                    data={messages}
                    renderItem={renderMessage}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.messageList}
                    onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
                    onLayout={() => flatListRef.current?.scrollToEnd()}
                    ListEmptyComponent={
                        <View style={styles.emptyChat}>
                            <Text style={styles.emptyChatText}>Say hello! 👋</Text>
                            <Text style={styles.emptyChatSubtext}>Be kind and respectful</Text>
                        </View>
                    }
                />

                {/* Typing indicator */}
                {partnerTyping && (
                    <View style={styles.typingIndicator}>
                        <View style={styles.typingDots}>
                            <View style={styles.typingDot} />
                            <View style={styles.typingDot} />
                            <View style={styles.typingDot} />
                        </View>
                        <Text style={styles.typingText}>Stranger is typing</Text>
                    </View>
                )}

                {/* Input */}
                <View style={styles.inputContainer}>
                    <TextInput
                        style={styles.input}
                        placeholder="Type a message..."
                        placeholderTextColor={colors.textMuted}
                        value={message}
                        onChangeText={handleTyping}
                        multiline
                        maxLength={1000}
                    />
                    <TouchableOpacity
                        style={[styles.sendButton, !message.trim() && styles.sendButtonDisabled]}
                        onPress={handleSend}
                        disabled={!message.trim()}
                    >
                        <LinearGradient
                            colors={message.trim() ? colors.gradientPrimary : [colors.backgroundCard, colors.backgroundCard]}
                            style={styles.sendButtonGradient}
                        >
                            <Ionicons name="send" size={20} color={message.trim() ? colors.textPrimary : colors.textMuted} />
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    keyboardView: {
        flex: 1,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.lg,
    },
    emptyIconContainer: {
        marginBottom: spacing.lg,
    },
    emptyIconGradient: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyTitle: {
        fontSize: fontSize.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },
    emptySubtitle: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: spacing.xl,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.md,
        paddingTop: spacing.xxl + spacing.sm,
        backgroundColor: colors.backgroundLight,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    headerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    headerText: {
        gap: 2,
    },
    headerTitle: {
        fontSize: fontSize.lg,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    sessionCode: {
        fontSize: fontSize.xs,
        color: colors.textMuted,
    },
    headerActions: {
        flexDirection: 'row',
        gap: spacing.sm,
    },
    headerButton: {
        padding: spacing.sm,
        backgroundColor: colors.backgroundCard,
        borderRadius: borderRadius.md,
    },
    messageList: {
        padding: spacing.md,
        flexGrow: 1,
    },
    emptyChat: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 100,
    },
    emptyChatText: {
        fontSize: fontSize.xl,
        color: colors.textSecondary,
    },
    emptyChatSubtext: {
        fontSize: fontSize.sm,
        color: colors.textMuted,
        marginTop: spacing.xs,
    },
    messageBubble: {
        maxWidth: '80%',
        marginBottom: spacing.sm,
    },
    ownMessage: {
        alignSelf: 'flex-end',
    },
    partnerMessage: {
        alignSelf: 'flex-start',
    },
    ownMessageGradient: {
        padding: spacing.md,
        borderRadius: borderRadius.lg,
        borderBottomRightRadius: borderRadius.sm,
    },
    partnerMessageBubble: {
        padding: spacing.md,
        borderRadius: borderRadius.lg,
        borderBottomLeftRadius: borderRadius.sm,
        backgroundColor: colors.backgroundCard,
    },
    messageText: {
        fontSize: fontSize.md,
        color: colors.textPrimary,
        lineHeight: 22,
    },
    messageTime: {
        fontSize: 10,
        color: 'rgba(255,255,255,0.6)',
        marginTop: spacing.xs,
        alignSelf: 'flex-end',
    },
    typingIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        gap: spacing.sm,
    },
    typingDots: {
        flexDirection: 'row',
        gap: 4,
    },
    typingDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: colors.textMuted,
    },
    typingText: {
        color: colors.textMuted,
        fontSize: fontSize.sm,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        padding: spacing.md,
        backgroundColor: colors.backgroundLight,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        gap: spacing.sm,
    },
    input: {
        flex: 1,
        backgroundColor: colors.backgroundInput,
        borderRadius: borderRadius.xl,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
        color: colors.textPrimary,
        fontSize: fontSize.md,
        maxHeight: 100,
        borderWidth: 1,
        borderColor: colors.border,
    },
    sendButton: {
        overflow: 'hidden',
        borderRadius: borderRadius.full,
    },
    sendButtonGradient: {
        width: 44,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sendButtonDisabled: {
        opacity: 0.7,
    },
});
