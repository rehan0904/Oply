"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileReport = fileReport;
exports.blockUser = blockUser;
exports.unblockUser = unblockUser;
exports.getBlockedUsers = getBlockedUsers;
exports.getPendingReports = getPendingReports;
exports.reviewReport = reviewReport;
const drizzle_orm_1 = require("drizzle-orm");
const index_js_1 = require("../db/index.js");
const matching_service_js_1 = require("./matching.service.js");
const MAX_REPORTS_PER_DAY = 3;
/**
 * File a report against another user
 */
async function fileReport(reporterId, input) {
    const { reportedId, sessionId, reason, description } = input;
    // Can't report yourself
    if (reporterId === reportedId) {
        return { success: false, error: 'Cannot report yourself', errorCode: 'SELF_ACTION' };
    }
    // Check report rate limit (3 per day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const reportsToday = await index_js_1.db.query.reports.findMany({
        where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(index_js_1.reports.reporterId, reporterId), (0, drizzle_orm_1.sql) `${index_js_1.reports.createdAt} >= ${today}`),
    });
    if (reportsToday.length >= MAX_REPORTS_PER_DAY) {
        return {
            success: false,
            error: 'Daily report limit reached',
            errorCode: 'RATE_LIMITED'
        };
    }
    // Create report
    await index_js_1.db.insert(index_js_1.reports).values({
        reporterId,
        reportedId,
        sessionId: sessionId || null,
        reason,
        description: description || null,
    });
    // Log the report
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId: reporterId,
        action: 'REPORT_FILED',
        targetUserId: reportedId,
        sessionId: sessionId || null,
        metadata: JSON.stringify({ reason, description }),
    });
    // If there's an active session, terminate it
    if (sessionId) {
        await (0, matching_service_js_1.terminateSession)(sessionId, `Report filed: ${reason}`);
    }
    // Check if user has multiple recent reports (auto-flag for review)
    await checkForAutoModeration(reportedId);
    return { success: true };
}
/**
 * Block another user
 */
async function blockUser(blockerId, input) {
    const { blockedId } = input;
    // Can't block yourself
    if (blockerId === blockedId) {
        return { success: false, error: 'Cannot block yourself', errorCode: 'SELF_ACTION' };
    }
    // Check if already blocked
    const existingBlock = await index_js_1.db.query.blocks.findFirst({
        where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(index_js_1.blocks.blockerId, blockerId), (0, drizzle_orm_1.eq)(index_js_1.blocks.blockedId, blockedId)),
    });
    if (existingBlock) {
        return { success: false, error: 'User already blocked', errorCode: 'ALREADY_BLOCKED' };
    }
    // Create block
    await index_js_1.db.insert(index_js_1.blocks).values({
        blockerId,
        blockedId,
    });
    // Log the block
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId: blockerId,
        action: 'USER_BLOCKED',
        targetUserId: blockedId,
    });
    return { success: true };
}
/**
 * Unblock a user
 */
async function unblockUser(blockerId, blockedId) {
    await index_js_1.db.delete(index_js_1.blocks)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(index_js_1.blocks.blockerId, blockerId), (0, drizzle_orm_1.eq)(index_js_1.blocks.blockedId, blockedId)));
    // Log the unblock
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId: blockerId,
        action: 'USER_UNBLOCKED',
        targetUserId: blockedId,
    });
    return { success: true };
}
/**
 * Get list of blocked users
 */
async function getBlockedUsers(userId) {
    const blockedList = await index_js_1.db.query.blocks.findMany({
        where: (0, drizzle_orm_1.eq)(index_js_1.blocks.blockerId, userId),
    });
    return blockedList.map(b => b.blockedId);
}
/**
 * Check if auto-moderation action is needed
 * (Multiple reports in short time = auto-suspend for review)
 */
async function checkForAutoModeration(userId) {
    const recentReports = await index_js_1.db.query.reports.findMany({
        where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(index_js_1.reports.reportedId, userId), (0, drizzle_orm_1.sql) `${index_js_1.reports.createdAt} >= NOW() - INTERVAL '24 hours'`),
    });
    // If 3+ reports in 24 hours, auto-ban pending review
    if (recentReports.length >= 3) {
        await index_js_1.db.update(index_js_1.users)
            .set({
            isBanned: true,
            banReason: 'Auto-suspended: Multiple reports received - pending review'
        })
            .where((0, drizzle_orm_1.eq)(index_js_1.users.id, userId));
        await index_js_1.db.insert(index_js_1.auditLogs).values({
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
async function getPendingReports() {
    return await index_js_1.db.query.reports.findMany({
        where: (0, drizzle_orm_1.eq)(index_js_1.reports.status, 'PENDING'),
    });
}
/**
 * Review a report (moderator action)
 */
async function reviewReport(reportId, reviewedBy, status, notes) {
    await index_js_1.db.update(index_js_1.reports)
        .set({
        status,
        reviewedBy,
        reviewNotes: notes || null,
        reviewedAt: new Date(),
    })
        .where((0, drizzle_orm_1.eq)(index_js_1.reports.id, reportId));
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId: reviewedBy,
        action: 'REPORT_REVIEWED',
        metadata: JSON.stringify({ reportId, status, notes }),
    });
}
//# sourceMappingURL=moderation.service.js.map