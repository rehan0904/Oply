import { Router, Request, Response } from 'express';
import { eq, and, gte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, reports, blocks, sessions, auditLogs, users } from '../db';
import { authMiddleware, rateLimitMiddleware } from '../middleware/auth.middleware';

const router = Router();

/**
 * Report schema
 */
const reportSchema = z.object({
    reportedId: z.string().uuid(),
    reason: z.enum(['harassment', 'inappropriate_content', 'spam', 'underage_user', 'other']),
    sessionId: z.string().uuid().optional(),
    description: z.string().max(500).optional(),
});

/**
 * Block schema
 */
const blockSchema = z.object({
    blockedId: z.string().uuid(),
});

/**
 * POST /moderation/report
 * Report a user
 */
router.post('/report', authMiddleware, rateLimitMiddleware(3, 86400000), async (req: Request, res: Response): Promise<void> => {
    try {
        const input = reportSchema.parse(req.body);
        const reporterId = req.userId!;

        if (reporterId === input.reportedId) {
            res.status(400).json({ error: 'Cannot report yourself' });
            return;
        }

        // Create report
        const [report] = await db.insert(reports).values({
            reporterId,
            reportedId: input.reportedId,
            sessionId: input.sessionId || null,
            reason: input.reason,
            description: input.description || null,
        }).returning();

        // Log the action
        await db.insert(auditLogs).values({
            userId: reporterId,
            action: 'REPORT_FILED',
            metadata: JSON.stringify({ reportId: report.id, reason: input.reason }),
        });

        // Check for auto-moderation (3+ reports in 24 hours)
        const recentReports = await db.query.reports.findMany({
            where: and(
                eq(reports.reportedId, input.reportedId),
                gte(reports.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))
            ),
        });

        if (recentReports.length >= 3) {
            await db.update(users)
                .set({ isBanned: true })
                .where(eq(users.id, input.reportedId));

            await db.insert(auditLogs).values({
                userId: input.reportedId,
                action: 'MODERATION_ACTION',
                metadata: JSON.stringify({ type: 'AUTO_SUSPENDED', reportCount: recentReports.length }),
            });
        }

        // End session if provided
        if (input.sessionId) {
            await db.update(sessions)
                .set({ endedAt: new Date(), terminationReason: 'REPORTED' })
                .where(eq(sessions.id, input.sessionId));
        }

        res.status(201).json({ success: true, reportId: report.id });
    } catch (error: any) {
        if (error.name === 'ZodError') {
            res.status(400).json({ error: 'Validation error', details: error.errors });
            return;
        }
        console.error('Report error:', error);
        res.status(500).json({ error: 'Failed to submit report' });
    }
});

/**
 * POST /moderation/block
 * Block a user
 */
router.post('/block', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        const input = blockSchema.parse(req.body);
        const blockerId = req.userId!;

        if (blockerId === input.blockedId) {
            res.status(400).json({ error: 'Cannot block yourself' });
            return;
        }

        // Check if already blocked
        const existing = await db.query.blocks.findFirst({
            where: and(
                eq(blocks.blockerId, blockerId),
                eq(blocks.blockedId, input.blockedId)
            ),
        });

        if (existing) {
            res.status(409).json({ error: 'User already blocked' });
            return;
        }

        await db.insert(blocks).values({
            blockerId,
            blockedId: input.blockedId,
        });

        res.status(201).json({ success: true });
    } catch (error: any) {
        if (error.name === 'ZodError') {
            res.status(400).json({ error: 'Validation error', details: error.errors });
            return;
        }
        console.error('Block error:', error);
        res.status(500).json({ error: 'Failed to block user' });
    }
});

/**
 * DELETE /moderation/block/:userId
 * Unblock a user
 */
router.delete('/block/:userId', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        const { userId } = req.params;
        const blockerId = req.userId!;

        await db.delete(blocks)
            .where(and(
                eq(blocks.blockerId, blockerId),
                eq(blocks.blockedId, userId)
            ));

        res.json({ success: true });
    } catch (error) {
        console.error('Unblock error:', error);
        res.status(500).json({ error: 'Failed to unblock user' });
    }
});

/**
 * GET /moderation/blocked
 * Get list of blocked users
 */
router.get('/blocked', authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
        const blockedList = await db.query.blocks.findMany({
            where: eq(blocks.blockerId, req.userId!),
        });

        res.json({ blockedUsers: blockedList.map(b => b.blockedId) });
    } catch (error) {
        console.error('Get blocked error:', error);
        res.status(500).json({ error: 'Failed to get blocked users' });
    }
});

export default router;
