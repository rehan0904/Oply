"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const drizzle_orm_1 = require("drizzle-orm");
const zod_1 = require("zod");
const db_1 = require("../db");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
/**
 * Report schema
 */
const reportSchema = zod_1.z.object({
    reportedId: zod_1.z.string().uuid(),
    reason: zod_1.z.enum(['harassment', 'inappropriate_content', 'spam', 'underage_user', 'other']),
    sessionId: zod_1.z.string().uuid().optional(),
    description: zod_1.z.string().max(500).optional(),
});
/**
 * Block schema
 */
const blockSchema = zod_1.z.object({
    blockedId: zod_1.z.string().uuid(),
});
/**
 * POST /moderation/report
 * Report a user
 */
router.post('/report', auth_middleware_1.authMiddleware, (0, auth_middleware_1.rateLimitMiddleware)(3, 86400000), async (req, res) => {
    try {
        const input = reportSchema.parse(req.body);
        const reporterId = req.userId;
        if (reporterId === input.reportedId) {
            res.status(400).json({ error: 'Cannot report yourself' });
            return;
        }
        // Create report
        const [report] = await db_1.db.insert(db_1.reports).values({
            reporterId,
            reportedId: input.reportedId,
            sessionId: input.sessionId || null,
            reason: input.reason,
            description: input.description || null,
        }).returning();
        // Log the action
        await db_1.db.insert(db_1.auditLogs).values({
            userId: reporterId,
            action: 'REPORT_FILED',
            metadata: JSON.stringify({ reportId: report.id, reason: input.reason }),
        });
        // Check for auto-moderation (3+ reports in 24 hours)
        const recentReports = await db_1.db.query.reports.findMany({
            where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(db_1.reports.reportedId, input.reportedId), (0, drizzle_orm_1.gte)(db_1.reports.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))),
        });
        if (recentReports.length >= 3) {
            await db_1.db.update(db_1.users)
                .set({ isBanned: true })
                .where((0, drizzle_orm_1.eq)(db_1.users.id, input.reportedId));
            await db_1.db.insert(db_1.auditLogs).values({
                userId: input.reportedId,
                action: 'MODERATION_ACTION',
                metadata: JSON.stringify({ type: 'AUTO_SUSPENDED', reportCount: recentReports.length }),
            });
        }
        // End session if provided
        if (input.sessionId) {
            await db_1.db.update(db_1.sessions)
                .set({ endedAt: new Date(), terminationReason: 'REPORTED' })
                .where((0, drizzle_orm_1.eq)(db_1.sessions.id, input.sessionId));
        }
        res.status(201).json({ success: true, reportId: report.id });
    }
    catch (error) {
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
router.post('/block', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const input = blockSchema.parse(req.body);
        const blockerId = req.userId;
        if (blockerId === input.blockedId) {
            res.status(400).json({ error: 'Cannot block yourself' });
            return;
        }
        // Check if already blocked
        const existing = await db_1.db.query.blocks.findFirst({
            where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(db_1.blocks.blockerId, blockerId), (0, drizzle_orm_1.eq)(db_1.blocks.blockedId, input.blockedId)),
        });
        if (existing) {
            res.status(409).json({ error: 'User already blocked' });
            return;
        }
        await db_1.db.insert(db_1.blocks).values({
            blockerId,
            blockedId: input.blockedId,
        });
        res.status(201).json({ success: true });
    }
    catch (error) {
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
router.delete('/block/:userId', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { userId } = req.params;
        const blockerId = req.userId;
        await db_1.db.delete(db_1.blocks)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(db_1.blocks.blockerId, blockerId), (0, drizzle_orm_1.eq)(db_1.blocks.blockedId, userId)));
        res.json({ success: true });
    }
    catch (error) {
        console.error('Unblock error:', error);
        res.status(500).json({ error: 'Failed to unblock user' });
    }
});
/**
 * GET /moderation/blocked
 * Get list of blocked users
 */
router.get('/blocked', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const blockedList = await db_1.db.query.blocks.findMany({
            where: (0, drizzle_orm_1.eq)(db_1.blocks.blockerId, req.userId),
        });
        res.json({ blockedUsers: blockedList.map(b => b.blockedId) });
    }
    catch (error) {
        console.error('Get blocked error:', error);
        res.status(500).json({ error: 'Failed to get blocked users' });
    }
});
exports.default = router;
//# sourceMappingURL=moderation.routes.js.map