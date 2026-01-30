import React from 'react';
import {
    TouchableOpacity,
    Text,
    StyleSheet,
    ActivityIndicator,
    ViewStyle,
    TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, borderRadius, fontSize, spacing } from '../utils/theme';

interface ButtonProps {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    disabled?: boolean;
    icon?: React.ReactNode;
    style?: ViewStyle;
    textStyle?: TextStyle;
}

export function Button({
    title,
    onPress,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    icon,
    style,
    textStyle,
}: ButtonProps) {
    const isDisabled = disabled || loading;

    const sizeStyles = {
        sm: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
        md: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
        lg: { paddingVertical: spacing.lg, paddingHorizontal: spacing.xl },
    };

    const textSizes = {
        sm: fontSize.sm,
        md: fontSize.md,
        lg: fontSize.lg,
    };

    if (variant === 'primary') {
        return (
            <TouchableOpacity
                onPress={onPress}
                disabled={isDisabled}
                style={[{ opacity: isDisabled ? 0.6 : 1 }, style]}
                activeOpacity={0.8}
            >
                <LinearGradient
                    colors={colors.gradientPrimary}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.button, sizeStyles[size]]}
                >
                    {loading ? (
                        <ActivityIndicator color={colors.textPrimary} />
                    ) : (
                        <>
                            {icon}
                            <Text style={[styles.buttonText, { fontSize: textSizes[size] }, textStyle]}>
                                {title}
                            </Text>
                        </>
                    )}
                </LinearGradient>
            </TouchableOpacity>
        );
    }

    const variantStyles = {
        secondary: {
            container: styles.secondaryButton,
            text: styles.secondaryText,
        },
        outline: {
            container: styles.outlineButton,
            text: styles.outlineText,
        },
        danger: {
            container: styles.dangerButton,
            text: styles.dangerText,
        },
    };

    const currentStyle = variantStyles[variant];

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={isDisabled}
            style={[
                styles.button,
                sizeStyles[size],
                currentStyle.container,
                { opacity: isDisabled ? 0.6 : 1 },
                style,
            ]}
            activeOpacity={0.8}
        >
            {loading ? (
                <ActivityIndicator color={variant === 'danger' ? colors.error : colors.textPrimary} />
            ) : (
                <>
                    {icon}
                    <Text style={[styles.buttonText, { fontSize: textSizes[size] }, currentStyle.text, textStyle]}>
                        {title}
                    </Text>
                </>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: borderRadius.lg,
        gap: spacing.sm,
    },
    buttonText: {
        color: colors.textPrimary,
        fontWeight: '700',
    },
    secondaryButton: {
        backgroundColor: colors.backgroundCard,
        borderWidth: 1,
        borderColor: colors.border,
    },
    secondaryText: {
        color: colors.textPrimary,
    },
    outlineButton: {
        backgroundColor: 'transparent',
        borderWidth: 2,
        borderColor: colors.primary,
    },
    outlineText: {
        color: colors.primary,
    },
    dangerButton: {
        backgroundColor: 'rgba(231, 76, 60, 0.15)',
        borderWidth: 1,
        borderColor: colors.error,
    },
    dangerText: {
        color: colors.error,
    },
});
