import React from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps } from 'react-native';
import { colors, borderRadius, fontSize, spacing } from '../utils/theme';

interface InputProps extends TextInputProps {
    label?: string;
    error?: string;
    hint?: string;
}

export function Input({ label, error, hint, style, ...props }: InputProps) {
    return (
        <View style={styles.container}>
            {label && <Text style={styles.label}>{label}</Text>}
            <TextInput
                style={[
                    styles.input,
                    error && styles.inputError,
                    style,
                ]}
                placeholderTextColor={colors.textMuted}
                {...props}
            />
            {hint && !error && <Text style={styles.hint}>{hint}</Text>}
            {error && <Text style={styles.error}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        gap: spacing.xs,
    },
    label: {
        color: colors.textPrimary,
        fontSize: fontSize.sm,
        fontWeight: '600',
        marginBottom: spacing.xs,
    },
    input: {
        backgroundColor: colors.backgroundInput,
        borderRadius: borderRadius.md,
        padding: spacing.md,
        color: colors.textPrimary,
        fontSize: fontSize.md,
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    inputError: {
        borderColor: colors.error,
    },
    hint: {
        color: colors.textMuted,
        fontSize: fontSize.xs,
        marginTop: spacing.xs,
    },
    error: {
        color: colors.error,
        fontSize: fontSize.xs,
        marginTop: spacing.xs,
    },
});
