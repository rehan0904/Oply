import { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Card } from '../../components/Card';
import { useAuth } from '../../hooks/useAuth';
import { colors, spacing, fontSize } from '../../utils/theme';

export default function Register() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [username, setUsername] = useState('');
    const [dateOfBirth, setDateOfBirth] = useState('');
    const [loading, setLoading] = useState(false);
    const { register } = useAuth();
    const router = useRouter();

    function validateAge(dob: string): { valid: boolean; age: number } {
        const date = new Date(dob);
        if (isNaN(date.getTime())) return { valid: false, age: 0 };

        const today = new Date();
        let age = today.getFullYear() - date.getFullYear();
        const monthDiff = today.getMonth() - date.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
            age--;
        }

        return { valid: age >= 13, age };
    }

    async function handleRegister() {
        if (!email || !password || !confirmPassword || !dateOfBirth) {
            Alert.alert('Error', 'Please fill in all required fields');
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert('Error', 'Passwords do not match');
            return;
        }

        if (password.length < 8) {
            Alert.alert('Error', 'Password must be at least 8 characters');
            return;
        }

        const { valid } = validateAge(dateOfBirth);
        if (!valid) {
            Alert.alert(
                'Age Requirement',
                'You must be 13 or older to use this app. This is required by law to protect young users.',
                [{ text: 'OK' }]
            );
            return;
        }

        setLoading(true);
        try {
            await register(email, password, dateOfBirth, username || undefined);
            router.replace('/(main)/');
        } catch (error: any) {
            Alert.alert('Registration Failed', error.message || 'Please try again.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <LinearGradient colors={colors.gradientDark} style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardView}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Header */}
                    <View style={styles.header}>
                        <Text style={styles.title}>Create Account</Text>
                        <Text style={styles.subtitle}>Join the safe discovery community</Text>
                    </View>

                    {/* Form */}
                    <View style={styles.form}>
                        <Input
                            label="Email *"
                            placeholder="your@email.com"
                            value={email}
                            onChangeText={setEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                        />

                        <Input
                            label="Username (optional)"
                            placeholder="cooluser123"
                            value={username}
                            onChangeText={setUsername}
                            autoCapitalize="none"
                            autoCorrect={false}
                        />

                        <Input
                            label="Date of Birth *"
                            placeholder="YYYY-MM-DD"
                            value={dateOfBirth}
                            onChangeText={setDateOfBirth}
                            hint="You must be 13 or older to use this app"
                        />

                        <Input
                            label="Password *"
                            placeholder="Min 8 characters"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                        />

                        <Input
                            label="Confirm Password *"
                            placeholder="Repeat password"
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            secureTextEntry
                        />

                        {/* Safety Note */}
                        <Card variant="gradient" style={styles.safetyCard}>
                            <View style={styles.safetyContent}>
                                <View style={styles.safetyIcon}>
                                    <Ionicons name="shield-checkmark" size={24} color={colors.success} />
                                </View>
                                <Text style={styles.safetyText}>
                                    Your safety matters. Users under 18 are matched only with other teens. Adults are matched only with adults.
                                </Text>
                            </View>
                        </Card>

                        <Button
                            title={loading ? 'Creating Account...' : 'Create Account'}
                            onPress={handleRegister}
                            loading={loading}
                            size="lg"
                        />
                    </View>

                    {/* Footer */}
                    <View style={styles.footer}>
                        <Text style={styles.footerText}>Already have an account? </Text>
                        <Link href="/(auth)/login" asChild>
                            <TouchableOpacity>
                                <Text style={styles.footerLink}>Sign In</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>
                </ScrollView>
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
    scrollContent: {
        flexGrow: 1,
        padding: spacing.lg,
        paddingTop: spacing.xxl,
    },
    header: {
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    title: {
        fontSize: fontSize.xxl,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    subtitle: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
    },
    form: {
        gap: spacing.md,
    },
    safetyCard: {
        marginVertical: spacing.sm,
    },
    safetyContent: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
    },
    safetyIcon: {
        marginTop: 2,
    },
    safetyText: {
        flex: 1,
        color: colors.textSecondary,
        fontSize: fontSize.sm,
        lineHeight: 20,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: spacing.xl,
        marginBottom: spacing.lg,
    },
    footerText: {
        color: colors.textSecondary,
        fontSize: fontSize.md,
    },
    footerLink: {
        color: colors.primary,
        fontSize: fontSize.md,
        fontWeight: '600',
    },
});
