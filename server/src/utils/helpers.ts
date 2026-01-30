import { randomBytes } from 'crypto';

/**
 * Calculate age from date of birth
 */
export function calculateAge(dob: Date): number {
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    return age;
}

/**
 * Determine age group from date of birth
 */
export function getAgeGroup(dob: Date): 'TEEN' | 'ADULT' {
    const age = calculateAge(dob);
    return age < 18 ? 'TEEN' : 'ADULT';
}

/**
 * Check if user is under minimum age (13)
 */
export function isUnderMinimumAge(dob: Date): boolean {
    return calculateAge(dob) < 13;
}

/**
 * Generate unique session code
 */
export function generateSessionCode(): string {
    return randomBytes(4).toString('hex').toUpperCase();
}

/**
 * Generate unique ID
 */
export function generateId(): string {
    return randomBytes(16).toString('hex');
}

/**
 * Sanitize text input
 */
export function sanitizeInput(text: string): string {
    return text
        .trim()
        .replace(/[<>]/g, '')
        .substring(0, 2000);
}

/**
 * Check if rate limit is exceeded
 */
export function isRateLimited(
    count: number,
    resetAt: Date | null,
    maxCount: number
): boolean {
    if (!resetAt) return false;
    const now = new Date();
    if (now > resetAt) return false;
    return count >= maxCount;
}

/**
 * Get next rate limit reset time
 */
export function getNextResetTime(windowMs: number): Date {
    return new Date(Date.now() + windowMs);
}

/**
 * Format date to ISO string
 */
export function formatDate(date: Date): string {
    return date.toISOString();
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Mask email for privacy
 */
export function maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    const maskedLocal = local.length > 2
        ? local[0] + '***' + local[local.length - 1]
        : local[0] + '***';
    return `${maskedLocal}@${domain}`;
}

/**
 * Determine age group from date of birth (returns null if under 13)
 */
export function determineAgeGroup(dob: Date): 'TEEN' | 'ADULT' | null {
    const age = calculateAge(dob);
    if (age < 13) return null;
    return age < 18 ? 'TEEN' : 'ADULT';
}

/**
 * Check if rate limit window should reset
 */
export function shouldResetRateLimit(hourResetAt: Date | null): boolean {
    if (!hourResetAt) return true;
    return new Date() > hourResetAt;
}

/**
 * Get the next rate limit reset time (1 hour from now)
 */
export function getNextRateLimitReset(): Date {
    return new Date(Date.now() + 60 * 60 * 1000);
}

