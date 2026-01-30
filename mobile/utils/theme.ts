// Theme colors for consistent styling
export const colors = {
    // Primary palette
    primary: '#6c5ce7',
    primaryDark: '#5b4cdb',
    primaryLight: '#a29bfe',

    // Accent colors
    accent: '#00cec9',
    accentPink: '#fd79a8',
    accentOrange: '#fdcb6e',

    // Status colors
    success: '#00b894',
    warning: '#f39c12',
    error: '#e74c3c',
    info: '#74b9ff',

    // Background colors
    background: '#0f0f1a',
    backgroundLight: '#1a1a2e',
    backgroundCard: '#16213e',
    backgroundInput: '#0d0d15',

    // Text colors
    textPrimary: '#ffffff',
    textSecondary: '#a0a0b0',
    textMuted: '#666680',

    // Border colors
    border: '#2d3a5a',
    borderLight: '#3d4a6a',

    // Gradient arrays
    gradientPrimary: ['#6c5ce7', '#a29bfe'] as const,
    gradientAccent: ['#00cec9', '#55efc4'] as const,
    gradientDark: ['#1a1a2e', '#0f0f1a'] as const,
    gradientPurplePink: ['#6c5ce7', '#fd79a8'] as const,
};

export const spacing = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
};

export const borderRadius = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
};

export const fontSize = {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    hero: 36,
};
