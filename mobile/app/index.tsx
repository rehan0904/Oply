import { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../hooks/useAuth';
import { colors, fontSize } from '../utils/theme';

export default function Index() {
    const { user, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading) {
            if (user) {
                router.replace('/(main)/');
            } else {
                router.replace('/(auth)/login');
            }
        }
    }, [isLoading, user]);

    return (
        <LinearGradient
            colors={colors.gradientDark}
            style={styles.container}
        >
            <View style={styles.logoContainer}>
                <Text style={styles.logo}>🌐</Text>
                <Text style={styles.title}>Omegle 2.0</Text>
                <Text style={styles.subtitle}>Safe Social Discovery</Text>
            </View>

            <View style={styles.dotsContainer}>
                <View style={[styles.dot, styles.dotActive]} />
                <View style={styles.dot} />
                <View style={styles.dot} />
            </View>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    logoContainer: {
        alignItems: 'center',
    },
    logo: {
        fontSize: 100,
        marginBottom: 24,
    },
    title: {
        fontSize: fontSize.hero,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: fontSize.lg,
        color: colors.textSecondary,
    },
    dotsContainer: {
        position: 'absolute',
        bottom: 100,
        flexDirection: 'row',
        gap: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.textMuted,
    },
    dotActive: {
        backgroundColor: colors.primary,
        width: 24,
    },
});
