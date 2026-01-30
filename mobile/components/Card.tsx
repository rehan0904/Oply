import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, borderRadius, spacing, fontSize } from '../utils/theme';

interface CardProps {
    children: React.ReactNode;
    variant?: 'default' | 'gradient' | 'outlined';
    style?: ViewStyle;
}

export function Card({ children, variant = 'default', style }: CardProps) {
    if (variant === 'gradient') {
        return (
            <LinearGradient
                colors={['rgba(108, 92, 231, 0.1)', 'rgba(108, 92, 231, 0.02)']}
                style={[styles.card, styles.gradientCard, style]}
            >
                {children}
            </LinearGradient>
        );
    }

    return (
        <View style={[
            styles.card,
            variant === 'outlined' && styles.outlinedCard,
            style,
        ]}>
            {children}
        </View>
    );
}

interface BadgeProps {
    text: string;
    variant?: 'primary' | 'success' | 'warning' | 'teen' | 'adult';
    icon?: React.ReactNode;
}

export function Badge({ text, variant = 'primary', icon }: BadgeProps) {
    const variantColors = {
        primary: colors.primary,
        success: colors.success,
        warning: colors.warning,
        teen: colors.success,
        adult: colors.primary,
    };

    return (
        <View style={[styles.badge, { backgroundColor: variantColors[variant] + '20', borderColor: variantColors[variant] }]}>
            {icon}
            <Text style={[styles.badgeText, { color: variantColors[variant] }]}>{text}</Text>
        </View>
    );
}

interface AvatarProps {
    letter: string;
    size?: 'sm' | 'md' | 'lg';
    online?: boolean;
}

export function Avatar({ letter, size = 'md', online }: AvatarProps) {
    const sizes = {
        sm: { container: 36, text: 14, indicator: 10 },
        md: { container: 56, text: 22, indicator: 14 },
        lg: { container: 80, text: 32, indicator: 18 },
    };

    const s = sizes[size];

    return (
        <View style={{ position: 'relative' }}>
            <LinearGradient
                colors={colors.gradientPurplePink}
                style={[styles.avatar, { width: s.container, height: s.container, borderRadius: s.container / 2 }]}
            >
                <Text style={[styles.avatarText, { fontSize: s.text }]}>
                    {letter.toUpperCase()}
                </Text>
            </LinearGradient>
            {online !== undefined && (
                <View style={[
                    styles.onlineIndicator,
                    {
                        width: s.indicator,
                        height: s.indicator,
                        borderRadius: s.indicator / 2,
                        backgroundColor: online ? colors.success : colors.textMuted,
                    }
                ]} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.backgroundCard,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
    },
    gradientCard: {
        borderWidth: 1,
        borderColor: colors.primary + '30',
    },
    outlinedCard: {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: colors.border,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.sm + 4,
        paddingVertical: spacing.xs + 2,
        borderRadius: borderRadius.full,
        borderWidth: 1,
        gap: spacing.xs,
    },
    badgeText: {
        fontSize: fontSize.xs,
        fontWeight: '600',
    },
    avatar: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        color: colors.textPrimary,
        fontWeight: 'bold',
    },
    onlineIndicator: {
        position: 'absolute',
        bottom: 2,
        right: 2,
        borderWidth: 2,
        borderColor: colors.background,
    },
});
