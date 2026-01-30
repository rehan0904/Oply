import { z } from 'zod';

// =====================================================
// AUTH VALIDATION SCHEMAS
// =====================================================

export const registerSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .max(100, 'Password too long')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
    username: z.string()
        .min(3, 'Username must be at least 3 characters')
        .max(50, 'Username too long')
        .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores')
        .optional(),
    dateOfBirth: z.string().refine((date) => {
        const dob = new Date(date);
        const now = new Date();
        return dob < now && dob > new Date('1900-01-01');
    }, 'Invalid date of birth'),
});

export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
});

// =====================================================
// MESSAGE VALIDATION
// =====================================================

export const messageSchema = z.object({
    content: z.string()
        .min(1, 'Message cannot be empty')
        .max(1000, 'Message too long'),
    sessionId: z.string().uuid('Invalid session ID'),
});

// =====================================================
// REPORT VALIDATION
// =====================================================

export const reportReasons = [
    'harassment',
    'inappropriate_content',
    'spam',
    'underage_user',
    'threats',
    'impersonation',
    'other'
] as const;

export const reportSchema = z.object({
    reportedId: z.string().uuid('Invalid user ID'),
    sessionId: z.string().uuid('Invalid session ID').optional(),
    reason: z.enum(reportReasons),
    description: z.string().max(1000, 'Description too long').optional(),
});

// =====================================================
// BLOCK VALIDATION
// =====================================================

export const blockSchema = z.object({
    blockedId: z.string().uuid('Invalid user ID'),
});

// =====================================================
// TYPE EXPORTS
// =====================================================

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export type ReportInput = z.infer<typeof reportSchema>;
export type BlockInput = z.infer<typeof blockSchema>;
