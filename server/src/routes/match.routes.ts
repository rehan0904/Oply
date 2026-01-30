import { Router, Request, Response } from 'express';
import { eq, and, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db, sessions, presence } from '../db';
import { authMiddleware, rateLimitMiddleware } from '../middleware/auth.middleware';
import { generateSessionCode } from '../utils/helpers';

const router = Router();

/**
 * POST /match/start
 * Start looking for a match
 */
router.post('/start', authMiddleware, rateLimitMiddleware(10, 60000), async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.userId!;

        // Get user's presence
        const userPresence = await db.query.presence.findFirst({
            where: eq(presence.userId, userId),
        });

        if (!userPresence) {
            res.status(404).json({ error: 'Presence not found' });
            return;
        }

        // Check rate limit
        const now = new Date();
        if (userPresence.hourResetAt && now < userPresence.hourResetAt) {
            if (userPresence.matchesThisHour >= 5) {
                res.status(429).json({ error: 'Rate limit reached. Please wait before finding another match.' });
                return;
            }
        }

        // Set looking for match
        await db.update(presence)
            .set({ lookingForMatch: true })
            .where(eq(presence.userId, userId));

        // Find a match in the same age group
        const match = await db.query.presence.findFirst({
            where: and(
                eq(presence.ageGroup, userPresence.ageGroup),
                eq(presence.lookingForMatch, true),
                eq(presence.isOnline, true),
                ne(presence.userId, userId)
            ),
        });

        if (match) {
            // Create session
            const [session] = await db.insert(sessions).values({
                user1Id: userId,
                user2Id: match.userId,
                sessionCode: generateSessionCode(),
                ageGroup: userPresence.ageGroup,
            }).returning();

            // Update both users
            await db.update(presence)
                .set({ lookingForMatch: false })
                .where(eq(presence.userId, userId));

            await db.update(presence)
                .set({ lookingForMatch: false })
                .where(eq(presence.userId, match.userId));

            res.json({
                success: true,
                session: {
                    id: session.id,
                    sessionCode: session.sessionCode,
                    partnerId: match.userId,
                }
            });
        } else {
            res.json({ success: true, waiting: true });
        }
    } catch (error) {
        console.error('Start match error:', error);
        res.status(500).json({ error: 'Failed to start match' });
    }
});

/**
 * POST /match/stop
 * Stop looking for a match
 */
router.post('/stop', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        await db.update(presence)
            .set({ lookingForMatch: false })
            .where(eq(presence.userId, req.userId!));

        res.json({ success: true });
    } catch (error) {
        console.error('Stop match error:', error);
        res.status(500).json({ error: 'Failed to stop match' });
    }
});

/**
 * GET /match/active
 * Get active session
 */
router.get('/active', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.userId!;

        const session = await db.query.sessions.findFirst({
            where: and(
                eq(sessions.endedAt, null as any),
                // User is either user1 or user2
            ),
        });

        res.json({ session: session || null });
    } catch (error) {
        console.error('Get active session error:', error);
        res.status(500).json({ error: 'Failed to get active session' });
    }
});

/**
 * POST /match/end/:sessionId
 * End a session
 */
router.post('/end/:sessionId', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        const { sessionId } = req.params;
        const { reason } = req.body;

        await db.update(sessions)
            .set({
                endedAt: new Date(),
                terminationReason: reason || 'USER_LEFT',
            })
            .where(eq(sessions.id, sessionId));

        res.json({ success: true });
    } catch (error) {
        console.error('End session error:', error);
        res.status(500).json({ error: 'Failed to end session' });
    }
});

export default router;
