import { eq, and, ne, or, sql } from 'drizzle-orm';
import { db, presence, sessions, blocks, users, auditLogs } from '../db/index.js';
import type { AgeGroup, Session } from '../db/schema.js';
import { generateSessionCode, shouldResetRateLimit, getNextRateLimitReset } from '../utils/helpers.js';

const MAX_MATCHES_PER_HOUR = 5;

export interface MatchResult {
    success: boolean;
    session?: Session;
    error?: string;
    errorCode?: 'RATE_LIMITED' | 'NO_MATCH' | 'ALREADY_MATCHING' | 'BANNED';
}

/**
 * Start looking for a match
 */
export async function startLookingForMatch(userId: string): Promise<MatchResult> {
    // Get user's presence and check if already looking
    const userPresence = await db.query.presence.findFirst({
        where: eq(presence.userId, userId),
    });

    if (!userPresence) {
        return { success: false, error: 'User not found' };
    }

    // Check if already looking
    if (userPresence.lookingForMatch) {
        return { success: false, error: 'Already looking for a match', errorCode: 'ALREADY_MATCHING' };
    }

    // Check rate limit
    if (shouldResetRateLimit(userPresence.hourResetAt)) {
        // Reset rate limit counter
        await db.update(presence)
            .set({
                matchesThisHour: 0,
                hourResetAt: getNextRateLimitReset()
            })
            .where(eq(presence.userId, userId));
    } else if (userPresence.matchesThisHour >= MAX_MATCHES_PER_HOUR) {
        return {
            success: false,
            error: 'Rate limit exceeded. Please try again later.',
            errorCode: 'RATE_LIMITED'
        };
    }

    // Get list of blocked users (both directions)
    const blockedUsers = await db.query.blocks.findMany({
        where: or(
            eq(blocks.blockerId, userId),
            eq(blocks.blockedId, userId)
        ),
    });

    const blockedIds = blockedUsers.map(b =>
        b.blockerId === userId ? b.blockedId : b.blockerId
    );

    // Find a potential match
    // CRITICAL: Must be same age group for safety
    const potentialMatch = await db.query.presence.findFirst({
        where: and(
            eq(presence.lookingForMatch, true),
            eq(presence.isOnline, true),
            eq(presence.ageGroup, userPresence.ageGroup),
            ne(presence.userId, userId),
        ),
    });

    // Filter out blocked users (if any found)
    if (potentialMatch && blockedIds.includes(potentialMatch.userId)) {
        // Set user as looking and return - they'll be matched by the other user
        await db.update(presence)
            .set({ lookingForMatch: true })
            .where(eq(presence.userId, userId));

        return { success: true, error: 'Waiting for match...' };
    }

    if (potentialMatch) {
        // Create session
        const session = await createSession(userId, potentialMatch.userId, userPresence.ageGroup);

        // Update both users' presence
        await db.update(presence)
            .set({
                lookingForMatch: false,
                matchesThisHour: sql`${presence.matchesThisHour} + 1`,
            })
            .where(or(
                eq(presence.userId, userId),
                eq(presence.userId, potentialMatch.userId)
            ));

        // Log the match
        await db.insert(auditLogs).values([
            { userId, action: 'MATCH_MADE', sessionId: session.id, targetUserId: potentialMatch.userId },
            { userId: potentialMatch.userId, action: 'MATCH_MADE', sessionId: session.id, targetUserId: userId },
        ]);

        return { success: true, session };
    }

    // No match found, set user as looking
    await db.update(presence)
        .set({ lookingForMatch: true })
        .where(eq(presence.userId, userId));

    return { success: true, error: 'Waiting for match...' };
}

/**
 * Stop looking for a match
 */
export async function stopLookingForMatch(userId: string): Promise<void> {
    await db.update(presence)
        .set({ lookingForMatch: false })
        .where(eq(presence.userId, userId));
}

/**
 * Create a new chat session
 */
async function createSession(user1Id: string, user2Id: string, ageGroup: AgeGroup): Promise<Session> {
    const [session] = await db.insert(sessions).values({
        sessionCode: generateSessionCode(),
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
export async function endSession(sessionId: string, endedBy: string, reason?: string): Promise<void> {
    await db.update(sessions)
        .set({
            status: 'ENDED',
            endedAt: new Date(),
            endedBy,
            terminationReason: reason,
        })
        .where(eq(sessions.id, sessionId));

    // Log session end
    await db.insert(auditLogs).values({
        userId: endedBy,
        action: 'SESSION_ENDED',
        sessionId,
        metadata: JSON.stringify({ reason }),
    });
}

/**
 * Terminate a session (forced end due to violation)
 */
export async function terminateSession(sessionId: string, reason: string): Promise<void> {
    await db.update(sessions)
        .set({
            status: 'TERMINATED',
            endedAt: new Date(),
            terminationReason: reason,
        })
        .where(eq(sessions.id, sessionId));
}

/**
 * Get active session for user
 */
export async function getActiveSession(userId: string): Promise<Session | null> {
    const session = await db.query.sessions.findFirst({
        where: and(
            or(
                eq(sessions.user1Id, userId),
                eq(sessions.user2Id, userId)
            ),
            eq(sessions.status, 'ACTIVE')
        ),
    });

    return session || null;
}

/**
 * Get session by ID
 */
export async function getSessionById(sessionId: string): Promise<Session | null> {
    const session = await db.query.sessions.findFirst({
        where: eq(sessions.id, sessionId),
    });

    return session || null;
}

/**
 * Skip current match queue
 */
export async function skipMatch(userId: string): Promise<void> {
    await db.update(presence)
        .set({
            lookingForMatch: false,
            matchesThisHour: sql`${presence.matchesThisHour} + 1`,
        })
        .where(eq(presence.userId, userId));

    await db.insert(auditLogs).values({
        userId,
        action: 'MATCH_SKIPPED',
    });
}
