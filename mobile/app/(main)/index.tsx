import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/Button';
import { Card, Badge } from '../../components/Card';
import { useAuth } from '../../hooks/useAuth';
import { colors, spacing, fontSize } from '../../utils/theme';
import { wsService } from '../../services/websocket';

type MatchStatus = 'idle' | 'searching' | 'matched' | 'chatting';

export default function Discover() {
    const { user } = useAuth();
    const router = useRouter();
    const [status, setStatus] = useState<MatchStatus>('idle');
    const [error, setError] = useState<string | null>(null);

    const ageGroup = user?.ageGroup || 'ADULT';
    const isSearching = status === 'searching';

    useEffect(() => {
        const unsubscribe = wsService.onMessage((message) => {
            switch (message.type) {
                case 'searching':
                    setStatus('searching');
                    break;
                case 'match_found':
                    setStatus('matched');
                    if (message.payload?.sessionId) {
                        wsService.joinSession(message.payload.sessionId);
                    }
                    break;
                case 'session_joined':
                    setStatus('chatting');
                    router.push('/(main)/chat');
                    break;
                case 'error':
                    setError(message.payload?.message);
                    setStatus('idle');
                    break;
            }
        });

        return () => unsubscribe();
    }, []);

    function handleFindMatch() {
        setError(null);
        setStatus('searching');
        wsService.findMatch();
    }

    function handleStopSearch() {
        wsService.stopMatch();
        setStatus('idle');
    }

    return (
        <LinearGradient colors={colors.gradientDark} style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerTop}>
                        <View>
                            <Text style={styles.greeting}>
                                Hey{user?.username ? `, ${user.username}` : ''}! 👋
                            </Text>
                            <Text style={styles.subGreeting}>Ready to meet someone new?</Text>
                        </View>
                        <Badge
                            text={ageGroup === 'TEEN' ? 'Teen Zone' : 'Adult Zone'}
                            variant={ageGroup === 'TEEN' ? 'teen' : 'adult'}
                            icon={<Ionicons name="shield-checkmark" size={12} color={ageGroup === 'TEEN' ? colors.success : colors.primary} />}
                        />
                    </View>
                </View>

                {/* Stats Cards */}
                <View style={styles.statsRow}>
                    <Card variant="gradient" style={styles.statCard}>
                        <Ionicons name="people" size={28} color={colors.primary} />
                        <Text style={styles.statNumber}>2.4K</Text>
                        <Text style={styles.statLabel}>Online Now</Text>
                    </Card>
                    <Card variant="gradient" style={styles.statCard}>
                        <Ionicons name="flash" size={28} color={colors.accent} />
                        <Text style={styles.statNumber}>~5s</Text>
                        <Text style={styles.statLabel}>Avg Wait</Text>
                    </Card>
                </View>

                {/* Main Action */}
                <View style={styles.mainAction}>
                    <View style={styles.globeContainer}>
                        <LinearGradient
                            colors={isSearching ? colors.gradientAccent : colors.gradientPrimary}
                            style={styles.globeGradient}
                        >
                            {isSearching ? (
                                <ActivityIndicator size="large" color={colors.textPrimary} />
                            ) : (
                                <Text style={styles.globeEmoji}>🌍</Text>
                            )}
                        </LinearGradient>
                    </View>

                    <Text style={styles.actionTitle}>
                        {isSearching ? 'Searching...' : 'Discover New Connections'}
                    </Text>
                    <Text style={styles.actionSubtitle}>
                        {isSearching
                            ? `Finding someone in the ${ageGroup.toLowerCase()} zone`
                            : 'Tap below to meet someone new in your age group'}
                    </Text>

                    {error && (
                        <Card style={styles.errorCard}>
                            <View style={styles.errorContent}>
                                <Ionicons name="warning" size={20} color={colors.error} />
                                <Text style={styles.errorText}>{error}</Text>
                            </View>
                        </Card>
                    )}

                    <Button
                        title={isSearching ? 'Stop Searching' : 'Find a Match'}
                        onPress={isSearching ? handleStopSearch : handleFindMatch}
                        variant={isSearching ? 'danger' : 'primary'}
                        size="lg"
                        icon={<Ionicons name={isSearching ? 'close' : 'shuffle'} size={22} color={colors.textPrimary} />}
                        style={styles.actionButton}
                    />
                </View>

                {/* Safety Card */}
                <Card variant="outlined" style={styles.safetyCard}>
                    <View style={styles.safetyHeader}>
                        <Ionicons name="shield-checkmark" size={24} color={colors.success} />
                        <Text style={styles.safetyTitle}>Your Safety Matters</Text>
                    </View>
                    <View style={styles.safetyRules}>
                        <Text style={styles.safetyRule}>✓ You're matched only within your age group</Text>
                        <Text style={styles.safetyRule}>✓ Report & block inappropriate users instantly</Text>
                        <Text style={styles.safetyRule}>✓ All chats are monitored for safety</Text>
                    </View>
                </Card>
            </ScrollView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        padding: spacing.lg,
        paddingTop: spacing.xxl + spacing.lg,
    },
    header: {
        marginBottom: spacing.lg,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    greeting: {
        fontSize: fontSize.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    subGreeting: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        marginTop: spacing.xs,
    },
    statsRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginBottom: spacing.xl,
    },
    statCard: {
        flex: 1,
        alignItems: 'center',
        padding: spacing.md,
    },
    statNumber: {
        fontSize: fontSize.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginTop: spacing.sm,
    },
    statLabel: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        marginTop: spacing.xs,
    },
    mainAction: {
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    globeContainer: {
        marginBottom: spacing.lg,
    },
    globeGradient: {
        width: 140,
        height: 140,
        borderRadius: 70,
        justifyContent: 'center',
        alignItems: 'center',
    },
    globeEmoji: {
        fontSize: 70,
    },
    actionTitle: {
        fontSize: fontSize.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        textAlign: 'center',
        marginBottom: spacing.sm,
    },
    actionSubtitle: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: spacing.lg,
        paddingHorizontal: spacing.lg,
    },
    errorCard: {
        backgroundColor: colors.error + '15',
        borderColor: colors.error,
        borderWidth: 1,
        marginBottom: spacing.md,
        width: '100%',
    },
    errorContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    errorText: {
        color: colors.error,
        fontSize: fontSize.sm,
        flex: 1,
    },
    actionButton: {
        minWidth: 200,
    },
    safetyCard: {
        marginBottom: spacing.md,
    },
    safetyHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: spacing.sm,
    },
    safetyTitle: {
        fontSize: fontSize.md,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    safetyRules: {
        gap: spacing.xs,
    },
    safetyRule: {
        fontSize: fontSize.sm,
        color: colors.success,
        lineHeight: 22,
    },
});
