import type { Session } from '../db/schema.js';
export interface MatchResult {
    success: boolean;
    session?: Session;
    error?: string;
    errorCode?: 'RATE_LIMITED' | 'NO_MATCH' | 'ALREADY_MATCHING' | 'BANNED';
}
/**
 * Start looking for a match
 */
export declare function startLookingForMatch(userId: string): Promise<MatchResult>;
/**
 * Stop looking for a match
 */
export declare function stopLookingForMatch(userId: string): Promise<void>;
/**
 * End a session
 */
export declare function endSession(sessionId: string, endedBy: string, reason?: string): Promise<void>;
/**
 * Terminate a session (forced end due to violation)
 */
export declare function terminateSession(sessionId: string, reason: string): Promise<void>;
/**
 * Get active session for user
 */
export declare function getActiveSession(userId: string): Promise<Session | null>;
/**
 * Get session by ID
 */
export declare function getSessionById(sessionId: string): Promise<Session | null>;
/**
 * Skip current match queue
 */
export declare function skipMatch(userId: string): Promise<void>;
