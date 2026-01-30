import { Router, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db, users, presence } from '../db';
import { authMiddleware, rateLimitMiddleware } from '../middleware/auth.middleware';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';

/**
 * Registration schema
 */
const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    username: z.string().optional(),
    dateOfBirth: z.string(),
});

/**
 * Login schema
 */
const loginSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});

/**
 * Calculate age from date of birth
 */
function calculateAge(dob: Date): number {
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
router.post('/register', rateLimitMiddleware(5, 60000), async (req: Request, res: Response): Promise<void> => {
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
        const existing = await db.query.users.findFirst({
            where: eq(users.email, input.email.toLowerCase()),
        });

        if (existing) {
            res.status(409).json({ error: 'Email already registered' });
            return;
        }

        // Hash password
        const passwordHash = await bcrypt.hash(input.password, 12);

        // Determine age group
        const ageGroup = age < 18 ? 'TEEN' : 'ADULT';

        // Create user
        const [newUser] = await db.insert(users).values({
            email: input.email.toLowerCase(),
            passwordHash,
            username: input.username || null,
            dateOfBirth: dob,
            ageGroup,
            safetyMode: ageGroup === 'TEEN',
        }).returning();

        // Create presence record
        await db.insert(presence).values({
            userId: newUser.id,
            ageGroup: newUser.ageGroup,
            isOnline: true,
        });

        // Generate JWT
        const token = jwt.sign(
            { userId: newUser.id, email: newUser.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        const { passwordHash: _, ...userWithoutPassword } = newUser;
        res.status(201).json({ user: userWithoutPassword, token });
    } catch (error: any) {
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
router.post('/login', rateLimitMiddleware(10, 60000), async (req: Request, res: Response): Promise<void> => {
    try {
        const input = loginSchema.parse(req.body);

        const user = await db.query.users.findFirst({
            where: eq(users.email, input.email.toLowerCase()),
        });

        if (!user) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        const validPassword = await bcrypt.compare(input.password, user.passwordHash);
        if (!validPassword) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        if (user.isBanned) {
            res.status(403).json({ error: 'Account suspended' });
            return;
        }

        // Update last login and presence
        await db.update(users)
            .set({ lastLoginAt: new Date() })
            .where(eq(users.id, user.id));

        await db.update(presence)
            .set({ isOnline: true, lastSeen: new Date() })
            .where(eq(presence.userId, user.id));

        // Generate JWT
        const token = jwt.sign(
            { userId: user.id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        const { passwordHash: _, ...userWithoutPassword } = user;
        res.json({ user: userWithoutPassword, token });
    } catch (error: any) {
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
router.post('/logout', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        await db.update(presence)
            .set({
                isOnline: false,
                lastSeen: new Date(),
                lookingForMatch: false,
            })
            .where(eq(presence.userId, req.userId!));

        res.json({ success: true });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Logout failed' });
    }
});

/**
 * GET /auth/me
 */
router.get('/me', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        const user = await db.query.users.findFirst({
            where: eq(users.id, req.userId!),
        });

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        const { passwordHash: _, ...userWithoutPassword } = user;
        res.json({ user: userWithoutPassword });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Failed to get user' });
    }
});

export default router;
