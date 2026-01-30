"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startLookingForMatch = startLookingForMatch;
exports.stopLookingForMatch = stopLookingForMatch;
exports.endSession = endSession;
exports.terminateSession = terminateSession;
exports.getActiveSession = getActiveSession;
exports.getSessionById = getSessionById;
exports.skipMatch = skipMatch;
const drizzle_orm_1 = require("drizzle-orm");
const index_js_1 = require("../db/index.js");
const helpers_js_1 = require("../utils/helpers.js");
const MAX_MATCHES_PER_HOUR = 5;
/**
 * Start looking for a match
 */
async function startLookingForMatch(userId) {
    // Get user's presence and check if already looking
    const userPresence = await index_js_1.db.query.presence.findFirst({
        where: (0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId),
    });
    if (!userPresence) {
        return { success: false, error: 'User not found' };
    }
    // Check if already looking
    if (userPresence.lookingForMatch) {
        return { success: false, error: 'Already looking for a match', errorCode: 'ALREADY_MATCHING' };
    }
    // Check rate limit
    if ((0, helpers_js_1.shouldResetRateLimit)(userPresence.hourResetAt)) {
        // Reset rate limit counter
        await index_js_1.db.update(index_js_1.presence)
            .set({
            matchesThisHour: 0,
            hourResetAt: (0, helpers_js_1.getNextRateLimitReset)()
        })
            .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId));
    }
    else if (userPresence.matchesThisHour >= MAX_MATCHES_PER_HOUR) {
        return {
            success: false,
            error: 'Rate limit exceeded. Please try again later.',
            errorCode: 'RATE_LIMITED'
        };
    }
    // Get list of blocked users (both directions)
    const blockedUsers = await index_js_1.db.query.blocks.findMany({
        where: (0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(index_js_1.blocks.blockerId, userId), (0, drizzle_orm_1.eq)(index_js_1.blocks.blockedId, userId)),
    });
    const blockedIds = blockedUsers.map(b => b.blockerId === userId ? b.blockedId : b.blockerId);
    // Find a potential match
    // CRITICAL: Must be same age group for safety
    const potentialMatch = await index_js_1.db.query.presence.findFirst({
        where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(index_js_1.presence.lookingForMatch, true), (0, drizzle_orm_1.eq)(index_js_1.presence.isOnline, true), (0, drizzle_orm_1.eq)(index_js_1.presence.ageGroup, userPresence.ageGroup), (0, drizzle_orm_1.ne)(index_js_1.presence.userId, userId)),
    });
    // Filter out blocked users (if any found)
    if (potentialMatch && blockedIds.includes(potentialMatch.userId)) {
        // Set user as looking and return - they'll be matched by the other user
        await index_js_1.db.update(index_js_1.presence)
            .set({ lookingForMatch: true })
            .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId));
        return { success: true, error: 'Waiting for match...' };
    }
    if (potentialMatch) {
        // Create session
        const session = await createSession(userId, potentialMatch.userId, userPresence.ageGroup);
        // Update both users' presence
        await index_js_1.db.update(index_js_1.presence)
            .set({
            lookingForMatch: false,
            matchesThisHour: (0, drizzle_orm_1.sql) `${index_js_1.presence.matchesThisHour} + 1`,
        })
            .where((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId), (0, drizzle_orm_1.eq)(index_js_1.presence.userId, potentialMatch.userId)));
        // Log the match
        await index_js_1.db.insert(index_js_1.auditLogs).values([
            { userId, action: 'MATCH_MADE', sessionId: session.id, targetUserId: potentialMatch.userId },
            { userId: potentialMatch.userId, action: 'MATCH_MADE', sessionId: session.id, targetUserId: userId },
        ]);
        return { success: true, session };
    }
    // No match found, set user as looking
    await index_js_1.db.update(index_js_1.presence)
        .set({ lookingForMatch: true })
        .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId));
    return { success: true, error: 'Waiting for match...' };
}
/**
 * Stop looking for a match
 */
async function stopLookingForMatch(userId) {
    await index_js_1.db.update(index_js_1.presence)
        .set({ lookingForMatch: false })
        .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId));
}
/**
 * Create a new chat session
 */
async function createSession(user1Id, user2Id, ageGroup) {
    const [session] = await index_js_1.db.insert(index_js_1.sessions).values({
        sessionCode: (0, helpers_js_1.generateSessionCode)(),
        user1Id,
        user2Id,
        ageGroup,
        status: 'ACTIVE',
    }).returning();
    return session;
}
/**
 * End a session
 */
async function endSession(sessionId, endedBy, reason) {
    await index_js_1.db.update(index_js_1.sessions)
        .set({
        status: 'ENDED',
        endedAt: new Date(),
        endedBy,
        terminationReason: reason,
    })
        .where((0, drizzle_orm_1.eq)(index_js_1.sessions.id, sessionId));
    // Log session end
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId: endedBy,
        action: 'SESSION_ENDED',
        sessionId,
        metadata: JSON.stringify({ reason }),
    });
}
/**
 * Terminate a session (forced end due to violation)
 */
async function terminateSession(sessionId, reason) {
    await index_js_1.db.update(index_js_1.sessions)
        .set({
        status: 'TERMINATED',
        endedAt: new Date(),
        terminationReason: reason,
    })
        .where((0, drizzle_orm_1.eq)(index_js_1.sessions.id, sessionId));
}
/**
 * Get active session for user
 */
async function getActiveSession(userId) {
    const session = await index_js_1.db.query.sessions.findFirst({
        where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(index_js_1.sessions.user1Id, userId), (0, drizzle_orm_1.eq)(index_js_1.sessions.user2Id, userId)), (0, drizzle_orm_1.eq)(index_js_1.sessions.status, 'ACTIVE')),
    });
    return session || null;
}
/**
 * Get session by ID
 */
async function getSessionById(sessionId) {
    const session = await index_js_1.db.query.sessions.findFirst({
        where: (0, drizzle_orm_1.eq)(index_js_1.sessions.id, sessionId),
    });
    return session || null;
}
/**
 * Skip current match queue
 */
async function skipMatch(userId) {
    await index_js_1.db.update(index_js_1.presence)
        .set({
        lookingForMatch: false,
        matchesThisHour: (0, drizzle_orm_1.sql) `${index_js_1.presence.matchesThisHour} + 1`,
    })
        .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId));
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId,
        action: 'MATCH_SKIPPED',
    });
}
//# sourceMappingURL=matching.service.js.map