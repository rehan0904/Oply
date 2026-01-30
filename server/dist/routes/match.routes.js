"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../db");
const auth_middleware_1 = require("../middleware/auth.middleware");
const helpers_1 = require("../utils/helpers");
const router = (0, express_1.Router)();
/**
 * POST /match/start
 * Start looking for a match
 */
router.post('/start', auth_middleware_1.authMiddleware, (0, auth_middleware_1.rateLimitMiddleware)(10, 60000), async (req, res) => {
    try {
        const userId = req.userId;
        // Get user's presence
        const userPresence = await db_1.db.query.presence.findFirst({
            where: (0, drizzle_orm_1.eq)(db_1.presence.userId, userId),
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
        await db_1.db.update(db_1.presence)
            .set({ lookingForMatch: true })
            .where((0, drizzle_orm_1.eq)(db_1.presence.userId, userId));
        // Find a match in the same age group
        const match = await db_1.db.query.presence.findFirst({
            where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(db_1.presence.ageGroup, userPresence.ageGroup), (0, drizzle_orm_1.eq)(db_1.presence.lookingForMatch, true), (0, drizzle_orm_1.eq)(db_1.presence.isOnline, true), (0, drizzle_orm_1.ne)(db_1.presence.userId, userId)),
        });
        if (match) {
            // Create session
            const [session] = await db_1.db.insert(db_1.sessions).values({
                user1Id: userId,
                user2Id: match.userId,
                sessionCode: (0, helpers_1.generateSessionCode)(),
                ageGroup: userPresence.ageGroup,
            }).returning();
            // Update both users
            await db_1.db.update(db_1.presence)
                .set({ lookingForMatch: false })
                .where((0, drizzle_orm_1.eq)(db_1.presence.userId, userId));
            await db_1.db.update(db_1.presence)
                .set({ lookingForMatch: false })
                .where((0, drizzle_orm_1.eq)(db_1.presence.userId, match.userId));
            res.json({
                success: true,
                session: {
                    id: session.id,
                    sessionCode: session.sessionCode,
                    partnerId: match.userId,
                }
            });
        }
        else {
            res.json({ success: true, waiting: true });
        }
    }
    catch (error) {
        console.error('Start match error:', error);
        res.status(500).json({ error: 'Failed to start match' });
    }
});
/**
 * POST /match/stop
 * Stop looking for a match
 */
router.post('/stop', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        await db_1.db.update(db_1.presence)
            .set({ lookingForMatch: false })
            .where((0, drizzle_orm_1.eq)(db_1.presence.userId, req.userId));
        res.json({ success: true });
    }
    catch (error) {
        console.error('Stop match error:', error);
        res.status(500).json({ error: 'Failed to stop match' });
    }
});
/**
 * GET /match/active
 * Get active session
 */
router.get('/active', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const session = await db_1.db.query.sessions.findFirst({
            where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(db_1.sessions.endedAt, null)),
        });
        res.json({ session: session || null });
    }
    catch (error) {
        console.error('Get active session error:', error);
        res.status(500).json({ error: 'Failed to get active session' });
    }
});
/**
 * POST /match/end/:sessionId
 * End a session
 */
router.post('/end/:sessionId', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { reason } = req.body;
        await db_1.db.update(db_1.sessions)
            .set({
            endedAt: new Date(),
            terminationReason: reason || 'USER_LEFT',
        })
            .where((0, drizzle_orm_1.eq)(db_1.sessions.id, sessionId));
        res.json({ success: true });
    }
    catch (error) {
        console.error('End session error:', error);
        res.status(500).json({ error: 'Failed to end session' });
    }
});
exports.default = router;
//# sourceMappingURL=match.routes.js.map