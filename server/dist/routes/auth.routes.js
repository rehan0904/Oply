"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const drizzle_orm_1 = require("drizzle-orm");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const db_1 = require("../db");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';
/**
 * Registration schema
 */
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    username: zod_1.z.string().optional(),
    dateOfBirth: zod_1.z.string(),
});
/**
 * Login schema
 */
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string(),
});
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
 * POST /auth/register
 */
router.post('/register', (0, auth_middleware_1.rateLimitMiddleware)(5, 60000), async (req, res) => {
    try {
        const input = registerSchema.parse(req.body);
        const dob = new Date(input.dateOfBirth);
        const age = calculateAge(dob);
        // Age verification
        if (age < 13) {
            res.status(403).json({
                error: 'You must be 13 or older to use this app. This is required by law.'
            });
            return;
        }
        // Check if email exists
        const existing = await db_1.db.query.users.findFirst({
            where: (0, drizzle_orm_1.eq)(db_1.users.email, input.email.toLowerCase()),
        });
        if (existing) {
            res.status(409).json({ error: 'Email already registered' });
            return;
        }
        // Hash password
        const passwordHash = await bcryptjs_1.default.hash(input.password, 12);
        // Determine age group
        const ageGroup = age < 18 ? 'TEEN' : 'ADULT';
        // Create user
        const [newUser] = await db_1.db.insert(db_1.users).values({
            email: input.email.toLowerCase(),
            passwordHash,
            username: input.username || null,
            dateOfBirth: dob,
            ageGroup,
            safetyMode: ageGroup === 'TEEN',
        }).returning();
        // Create presence record
        await db_1.db.insert(db_1.presence).values({
            userId: newUser.id,
            ageGroup: newUser.ageGroup,
            isOnline: true,
        });
        // Generate JWT
        const token = jsonwebtoken_1.default.sign({ userId: newUser.id, email: newUser.email }, JWT_SECRET, { expiresIn: '7d' });
        const { passwordHash: _, ...userWithoutPassword } = newUser;
        res.status(201).json({ user: userWithoutPassword, token });
    }
    catch (error) {
        if (error.name === 'ZodError') {
            res.status(400).json({ error: 'Validation error', details: error.errors });
            return;
        }
        console.error('Register error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
});
/**
 * POST /auth/login
 */
router.post('/login', (0, auth_middleware_1.rateLimitMiddleware)(10, 60000), async (req, res) => {
    try {
        const input = loginSchema.parse(req.body);
        const user = await db_1.db.query.users.findFirst({
            where: (0, drizzle_orm_1.eq)(db_1.users.email, input.email.toLowerCase()),
        });
        if (!user) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        const validPassword = await bcryptjs_1.default.compare(input.password, user.passwordHash);
        if (!validPassword) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        if (user.isBanned) {
            res.status(403).json({ error: 'Account suspended' });
            return;
        }
        // Update last login and presence
        await db_1.db.update(db_1.users)
            .set({ lastLoginAt: new Date() })
            .where((0, drizzle_orm_1.eq)(db_1.users.id, user.id));
        await db_1.db.update(db_1.presence)
            .set({ isOnline: true, lastSeen: new Date() })
            .where((0, drizzle_orm_1.eq)(db_1.presence.userId, user.id));
        // Generate JWT
        const token = jsonwebtoken_1.default.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
        const { passwordHash: _, ...userWithoutPassword } = user;
        res.json({ user: userWithoutPassword, token });
    }
    catch (error) {
        if (error.name === 'ZodError') {
            res.status(400).json({ error: 'Validation error', details: error.errors });
            return;
        }
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});
/**
 * POST /auth/logout
 */
router.post('/logout', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        await db_1.db.update(db_1.presence)
            .set({
            isOnline: false,
            lastSeen: new Date(),
            lookingForMatch: false,
        })
            .where((0, drizzle_orm_1.eq)(db_1.presence.userId, req.userId));
        res.json({ success: true });
    }
    catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Logout failed' });
    }
});
/**
 * GET /auth/me
 */
router.get('/me', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const user = await db_1.db.query.users.findFirst({
            where: (0, drizzle_orm_1.eq)(db_1.users.id, req.userId),
        });
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        const { passwordHash: _, ...userWithoutPassword } = user;
        res.json({ user: userWithoutPassword });
    }
    catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Failed to get user' });
    }
});
exports.default = router;
//# sourceMappingURL=auth.routes.js.map