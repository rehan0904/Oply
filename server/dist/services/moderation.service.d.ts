import { reports } from '../db/index.js';
import type { ReportInput, BlockInput } from '../utils/validation.js';
export interface ModerationResult {
    success: boolean;
    error?: string;
    errorCode?: 'RATE_LIMITED' | 'ALREADY_BLOCKED' | 'SELF_ACTION';
}
/**
 * File a report against another user
 */
export declare function fileReport(reporterId: string, input: ReportInput): Promise<ModerationResult>;
/**
 * Block another user
 */
export declare function blockUser(blockerId: string, input: BlockInput): Promise<ModerationResult>;
/**
 * Unblock a user
 */
export declare function unblockUser(blockerId: string, blockedId: string): Promise<ModerationResult>;
/**
 * Get list of blocked users
 */
export declare function getBlockedUsers(userId: string): Promise<string[]>;
/**
 * Get pending reports for moderation dashboard
 */
export declare function getPendingReports(): Promise<typeof reports.$inferSelect[]>;
/**
 * Review a report (moderator action)
 */
export declare function reviewReport(reportId: string, reviewedBy: string, status: 'RESOLVED' | 'DISMISSED', notes?: string): Promise<void>;
