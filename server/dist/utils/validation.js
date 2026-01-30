"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blockSchema = exports.reportSchema = exports.reportReasons = exports.messageSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
// =====================================================
// AUTH VALIDATION SCHEMAS
// =====================================================
exports.registerSchema = zod_1.z.object({
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string()
        .min(8, 'Password must be at least 8 characters')
        .max(100, 'Password too long')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
    username: zod_1.z.string()
        .min(3, 'Username must be at least 3 characters')
        .max(50, 'Username too long')
        .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores')
        .optional(),
    dateOfBirth: zod_1.z.string().refine((date) => {
        const dob = new Date(date);
        const now = new Date();
        return dob < now && dob > new Date('1900-01-01');
    }, 'Invalid date of birth'),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string().min(1, 'Password is required'),
});
// =====================================================
// MESSAGE VALIDATION
// =====================================================
exports.messageSchema = zod_1.z.object({
    content: zod_1.z.string()
        .min(1, 'Message cannot be empty')
        .max(1000, 'Message too long'),
    sessionId: zod_1.z.string().uuid('Invalid session ID'),
});
// =====================================================
// REPORT VALIDATION
// =====================================================
exports.reportReasons = [
    'harassment',
    'inappropriate_content',
    'spam',
    'underage_user',
    'threats',
    'impersonation',
    'other'
];
exports.reportSchema = zod_1.z.object({
    reportedId: zod_1.z.string().uuid('Invalid user ID'),
    sessionId: zod_1.z.string().uuid('Invalid session ID').optional(),
    reason: zod_1.z.enum(exports.reportReasons),
    description: zod_1.z.string().max(1000, 'Description too long').optional(),
});
// =====================================================
// BLOCK VALIDATION
// =====================================================
exports.blockSchema = zod_1.z.object({
    blockedId: zod_1.z.string().uuid('Invalid user ID'),
});
//# sourceMappingURL=validation.js.map