/**
 * Calculate age from date of birth
 */
export declare function calculateAge(dob: Date): number;
/**
 * Determine age group from date of birth
 */
export declare function getAgeGroup(dob: Date): 'TEEN' | 'ADULT';
/**
 * Check if user is under minimum age (13)
 */
export declare function isUnderMinimumAge(dob: Date): boolean;
/**
 * Generate unique session code
 */
export declare function generateSessionCode(): string;
/**
 * Generate unique ID
 */
export declare function generateId(): string;
/**
 * Sanitize text input
 */
export declare function sanitizeInput(text: string): string;
/**
 * Check if rate limit is exceeded
 */
export declare function isRateLimited(count: number, resetAt: Date | null, maxCount: number): boolean;
/**
 * Get next rate limit reset time
 */
export declare function getNextResetTime(windowMs: number): Date;
/**
 * Format date to ISO string
 */
export declare function formatDate(date: Date): string;
/**
 * Validate email format
 */
export declare function isValidEmail(email: string): boolean;
/**
 * Mask email for privacy
 */
export declare function maskEmail(email: string): string;
/**
 * Determine age group from date of birth (returns null if under 13)
 */
export declare function determineAgeGroup(dob: Date): 'TEEN' | 'ADULT' | null;
/**
 * Check if rate limit window should reset
 */
export declare function shouldResetRateLimit(hourResetAt: Date | null): boolean;
/**
 * Get the next rate limit reset time (1 hour from now)
 */
export declare function getNextRateLimitReset(): Date;
