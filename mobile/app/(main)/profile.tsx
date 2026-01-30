import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/Button';
import { Card, Badge, Avatar } from '../../components/Card';
import { useAuth } from '../../hooks/useAuth';
import { colors, spacing, fontSize, borderRadius } from '../../utils/theme';

export default function Profile() {
    const { user, logout } = useAuth();
    const router = useRouter();

    const ageGroup = user?.ageGroup || 'ADULT';

    async function handleLogout() {
        Alert.alert('Logout', 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Logout',
                style: 'destructive',
                onPress: async () => {
                    await logout();
                    router.replace('/(auth)/login');
                }
            },
        ]);
    }

    return (
        <LinearGradient colors={colors.gradientDark} style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Profile Header */}
                <View style={styles.header}>
                    <Avatar
                        letter={user?.username?.[0] || user?.email?.[0] || '?'}
                        size="lg"
                        online={true}
                    />
                    <Text style={styles.username}>
                        {user?.username || 'Anonymous User'}
                    </Text>
                    <Text style={styles.email}>
                        {user?.email || ''}
                    </Text>

                    <View style={styles.tagContainer}>
                        <Badge
                            text={ageGroup === 'TEEN' ? 'Teen (13-17)' : 'Adult (18+)'}
                            variant={ageGroup === 'TEEN' ? 'teen' : 'adult'}
                            icon={<Ionicons name={ageGroup === 'TEEN' ? 'shield-checkmark' : 'globe'} size={12} color={ageGroup === 'TEEN' ? colors.success : colors.primary} />}
                        />
                        {user?.safetyMode && (
                            <Badge
                                text="Safety Mode"
                                variant="warning"
                                icon={<Ionicons name="lock-closed" size={12} color={colors.warning} />}
                            />
                        )}
                    </View>
                </View>

                {/* Stats */}
                <View style={styles.statsRow}>
                    <Card variant="gradient" style={styles.statCard}>
                        <Text style={styles.statNumber}>0</Text>
                        <Text style={styles.statLabel}>Chats Today</Text>
                    </Card>
                    <Card variant="gradient" style={styles.statCard}>
                        <Text style={styles.statNumber}>0</Text>
                        <Text style={styles.statLabel}>Friends</Text>
                    </Card>
                    <Card variant="gradient" style={styles.statCard}>
                        <Text style={styles.statNumber}>A+</Text>
                        <Text style={styles.statLabel}>Safety Score</Text>
                    </Card>
                </View>

                {/* Safety Info */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Safety</Text>

                    <Card variant="gradient" style={styles.safetyInfoCard}>
                        <Ionicons name="shield-checkmark" size={28} color={colors.success} />
                        <Text style={styles.safetyInfoText}>
                            {ageGroup === 'TEEN'
                                ? 'As a teen user, you are only matched with other users aged 13-17. Safety mode is always enabled for your protection.'
                                : 'As an adult user, you are only matched with other users aged 18 and above.'}
                        </Text>
                    </Card>
                </View>

                {/* Settings Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Account</Text>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingIconContainer}>
                            <LinearGradient colors={colors.gradientPrimary} style={styles.settingIcon}>
                                <Ionicons name="person" size={18} color={colors.textPrimary} />
                            </LinearGradient>
                        </View>
                        <View style={styles.settingContent}>
                            <Text style={styles.settingLabel}>Edit Profile</Text>
                            <Text style={styles.settingHint}>Change username</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingIconContainer}>
                            <View style={[styles.settingIcon, { backgroundColor: colors.error + '20' }]}>
                                <Ionicons name="ban" size={18} color={colors.error} />
                            </View>
                        </View>
                        <View style={styles.settingContent}>
                            <Text style={styles.settingLabel}>Blocked Users</Text>
                            <Text style={styles.settingHint}>Manage blocked accounts</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                    </TouchableOpacity>
                </View>

                {/* Logout Button */}
                <Button
                    title="Log Out"
                    onPress={handleLogout}
                    variant="danger"
                    icon={<Ionicons name="log-out" size={20} color={colors.error} />}
                    style={styles.logoutButton}
                />

                <Text style={styles.version}>Version 1.0.0</Text>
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
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    username: {
        fontSize: fontSize.xl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginTop: spacing.md,
    },
    email: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginTop: spacing.xs,
        marginBottom: spacing.md,
    },
    tagContainer: {
        flexDirection: 'row',
        gap: spacing.sm,
    },
    statsRow: {
        flexDirection: 'row',
        gap: spacing.sm,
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
    },
    statLabel: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        marginTop: spacing.xs,
        textAlign: 'center',
    },
    section: {
        marginBottom: spacing.lg,
    },
    sectionTitle: {
        fontSize: fontSize.sm,
        fontWeight: '600',
        color: colors.textMuted,
        marginBottom: spacing.md,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    safetyInfoCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
        padding: spacing.md,
    },
    safetyInfoText: {
        flex: 1,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundCard,
        padding: spacing.md,
        borderRadius: borderRadius.lg,
        marginBottom: spacing.sm,
    },
    settingIconContainer: {
        marginRight: spacing.md,
    },
    settingIcon: {
        width: 40,
        height: 40,
        borderRadius: borderRadius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    settingContent: {
        flex: 1,
    },
    settingLabel: {
        fontSize: fontSize.md,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    settingHint: {
        fontSize: fontSize.sm,
        color: colors.textMuted,
        marginTop: 2,
    },
    logoutButton: {
        marginVertical: spacing.lg,
    },
    version: {
        textAlign: 'center',
        color: colors.textMuted,
        fontSize: fontSize.xs,
        marginBottom: spacing.lg,
    },
});
