"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateAge = calculateAge;
exports.getAgeGroup = getAgeGroup;
exports.isUnderMinimumAge = isUnderMinimumAge;
exports.generateSessionCode = generateSessionCode;
exports.generateId = generateId;
exports.sanitizeInput = sanitizeInput;
exports.isRateLimited = isRateLimited;
exports.getNextResetTime = getNextResetTime;
exports.formatDate = formatDate;
exports.isValidEmail = isValidEmail;
exports.maskEmail = maskEmail;
exports.determineAgeGroup = determineAgeGroup;
exports.shouldResetRateLimit = shouldResetRateLimit;
exports.getNextRateLimitReset = getNextRateLimitReset;
const crypto_1 = require("crypto");
/**
 * Calculate age from date of birth
 */
function calculateAge(dob) {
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
function getAgeGroup(dob) {
    const age = calculateAge(dob);
    return age < 18 ? 'TEEN' : 'ADULT';
}
/**
 * Check if user is under minimum age (13)
 */
function isUnderMinimumAge(dob) {
    return calculateAge(dob) < 13;
}
/**
 * Generate unique session code
 */
function generateSessionCode() {
    return (0, crypto_1.randomBytes)(4).toString('hex').toUpperCase();
}
/**
 * Generate unique ID
 */
function generateId() {
    return (0, crypto_1.randomBytes)(16).toString('hex');
}
/**
 * Sanitize text input
 */
function sanitizeInput(text) {
    return text
        .trim()
        .replace(/[<>]/g, '')
        .substring(0, 2000);
}
/**
 * Check if rate limit is exceeded
 */
function isRateLimited(count, resetAt, maxCount) {
    if (!resetAt)
        return false;
    const now = new Date();
    if (now > resetAt)
        return false;
    return count >= maxCount;
}
/**
 * Get next rate limit reset time
 */
function getNextResetTime(windowMs) {
    return new Date(Date.now() + windowMs);
}
/**
 * Format date to ISO string
 */
function formatDate(date) {
    return date.toISOString();
}
/**
 * Validate email format
 */
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}
/**
 * Mask email for privacy
 */
function maskEmail(email) {
    const [local, domain] = email.split('@');
    const maskedLocal = local.length > 2
        ? local[0] + '***' + local[local.length - 1]
        : local[0] + '***';
    return `${maskedLocal}@${domain}`;
}
/**
 * Determine age group from date of birth (returns null if under 13)
 */
function determineAgeGroup(dob) {
    const age = calculateAge(dob);
    if (age < 13)
        return null;
    return age < 18 ? 'TEEN' : 'ADULT';
}
/**
 * Check if rate limit window should reset
 */
function shouldResetRateLimit(hourResetAt) {
    if (!hourResetAt)
        return true;
    return new Date() > hourResetAt;
}
/**
 * Get the next rate limit reset time (1 hour from now)
 */
function getNextRateLimitReset() {
    return new Date(Date.now() + 60 * 60 * 1000);
}
//# sourceMappingURL=helpers.js.map