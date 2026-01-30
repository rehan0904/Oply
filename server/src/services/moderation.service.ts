import { eq, and, sql } from 'drizzle-orm';
import { db, reports, blocks, auditLogs, sessions, users } from '../db/index.js';
import type { ReportInput, BlockInput } from '../utils/validation.js';
import { terminateSession } from './matching.service.js';

const MAX_REPORTS_PER_DAY = 3;

export interface ModerationResult {
    success: boolean;
    error?: string;
    errorCode?: 'RATE_LIMITED' | 'ALREADY_BLOCKED' | 'SELF_ACTION';
}

/**
 * File a report against another user
 */
export async function fileReport(
    reporterId: string,
    input: ReportInput
): Promise<ModerationResult> {
    const { reportedId, sessionId, reason, description } = input;

    // Can't report yourself
    if (reporterId === reportedId) {
        return { success: false, error: 'Cannot report yourself', errorCode: 'SELF_ACTION' };
    }

    // Check report rate limit (3 per day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const reportsToday = await db.query.reports.findMany({
        where: and(
            eq(reports.reporterId, reporterId),
            sql`${reports.createdAt} >= ${today}`
        ),
    });

    if (reportsToday.length >= MAX_REPORTS_PER_DAY) {
        return {
            success: false,
            error: 'Daily report limit reached',
            errorCode: 'RATE_LIMITED'
        };
    }

    // Create report
    await db.insert(reports).values({
        reporterId,
        reportedId,
        sessionId: sessionId || null,
        reason,
        description: description || null,
    });

    // Log the report
    await db.insert(auditLogs).values({
        userId: reporterId,
        action: 'REPORT_FILED',
        targetUserId: reportedId,
        sessionId: sessionId || null,
        metadata: JSON.stringify({ reason, description }),
    });

    // If there's an active session, terminate it
    if (sessionId) {
        await terminateSession(sessionId, `Report filed: ${reason}`);
    }

    // Check if user has multiple recent reports (auto-flag for review)
    await checkForAutoModeration(reportedId);

    return { success: true };
}

/**
 * Block another user
 */
export async function blockUser(
    blockerId: string,
    input: BlockInput
): Promise<ModerationResult> {
    const { blockedId } = input;

    // Can't block yourself
    if (blockerId === blockedId) {
        return { success: false, error: 'Cannot block yourself', errorCode: 'SELF_ACTION' };
    }

    // Check if already blocked
    const existingBlock = await db.query.blocks.findFirst({
        where: and(
            eq(blocks.blockerId, blockerId),
            eq(blocks.blockedId, blockedId)
        ),
    });

    if (existingBlock) {
        return { success: false, error: 'User already blocked', errorCode: 'ALREADY_BLOCKED' };
    }

    // Create block
    await db.insert(blocks).values({
        blockerId,
        blockedId,
    });

    // Log the block
    await db.insert(auditLogs).values({
        userId: blockerId,
        action: 'USER_BLOCKED',
        targetUserId: blockedId,
    });

    return { success: true };
}

/**
 * Unblock a user
 */
export async function unblockUser(blockerId: string, blockedId: string): Promise<ModerationResult> {
    await db.delete(blocks)
        .where(and(
            eq(blocks.blockerId, blockerId),
            eq(blocks.blockedId, blockedId)
        ));

    // Log the unblock
    await db.insert(auditLogs).values({
        userId: blockerId,
        action: 'USER_UNBLOCKED',
        targetUserId: blockedId,
    });

    return { success: true };
}

/**
 * Get list of blocked users
 */
export async function getBlockedUsers(userId: string): Promise<string[]> {
    const blockedList = await db.query.blocks.findMany({
        where: eq(blocks.blockerId, userId),
    });

    return blockedList.map(b => b.blockedId);
}

/**
 * Check if auto-moderation action is needed
 * (Multiple reports in short time = auto-suspend for review)
 */
async function checkForAutoModeration(userId: string): Promise<void> {
    const recentReports = await db.query.reports.findMany({
        where: and(
            eq(reports.reportedId, userId),
            sql`${reports.createdAt} >= NOW() - INTERVAL '24 hours'`
        ),
    });

    // If 3+ reports in 24 hours, auto-ban pending review
    if (recentReports.length >= 3) {
        await db.update(users)
            .set({
                isBanned: true,
                banReason: 'Auto-suspended: Multiple reports received - pending review'
            })
            .where(eq(users.id, userId));

        await db.insert(auditLogs).values({
            targetUserId: userId,
            action: 'MODERATION_ACTION',
            metadata: JSON.stringify({
                action: 'AUTO_SUSPEND',
                reason: 'Multiple reports in 24 hours',
                reportCount: recentReports.length,
            }),
        });
    }
}

/**
 * Get pending reports for moderation dashboard
 */
export async function getPendingReports(): Promise<typeof reports.$inferSelect[]> {
    return await db.query.reports.findMany({
        where: eq(reports.status, 'PENDING'),
    });
}

/**
 * Review a report (moderator action)
 */
export async function reviewReport(
    reportId: string,
    reviewedBy: string,
    status: 'RESOLVED' | 'DISMISSED',
    notes?: string
): Promise<void> {
    await db.update(reports)
        .set({
            status,
            reviewedBy,
            reviewNotes: notes || null,
            reviewedAt: new Date(),
        })
        .where(eq(reports.id, reportId));

    await db.insert(auditLogs).values({
        userId: reviewedBy,
        action: 'REPORT_REVIEWED',
        metadata: JSON.stringify({ reportId, status, notes }),
    });
}
