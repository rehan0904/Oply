import { pgTable, uuid, varchar, text, timestamp, boolean, pgEnum, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// =====================================================
// ENUMS - Age Groups and Status Types
// =====================================================

export const ageGroupEnum = pgEnum('age_group', ['TEEN', 'ADULT']);
export const sessionStatusEnum = pgEnum('session_status', ['ACTIVE', 'ENDED', 'TERMINATED']);
export const reportStatusEnum = pgEnum('report_status', ['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED']);
export const auditActionEnum = pgEnum('audit_action', [
    'USER_REGISTERED',
    'USER_LOGIN',
    'SESSION_STARTED',
    'SESSION_ENDED',
    'REPORT_FILED',
    'REPORT_REVIEWED',
    'USER_BLOCKED',
    'USER_UNBLOCKED',
    'MATCH_MADE',
    'MATCH_SKIPPED',
    'MODERATION_ACTION'
]);

// =====================================================
// USERS TABLE
// =====================================================

export const users = pgTable('users', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    username: varchar('username', { length: 50 }),

    // Age safety - CRITICAL for compliance
    dateOfBirth: timestamp('date_of_birth').notNull(),
    ageGroup: ageGroupEnum('age_group').notNull(),

    // Safety settings
    safetyMode: boolean('safety_mode').notNull().default(true),
    isVerified: boolean('is_verified').notNull().default(false),
    isBanned: boolean('is_banned').notNull().default(false),
    banReason: text('ban_reason'),

    // Timestamps
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    lastLoginAt: timestamp('last_login_at'),
}, (table) => ({
    emailIdx: uniqueIndex('users_email_idx').on(table.email),
    ageGroupIdx: index('users_age_group_idx').on(table.ageGroup),
}));

// =====================================================
// PRESENCE TABLE - Online status and matchmaking
// =====================================================

export const presence = pgTable('presence', {
    userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
    isOnline: boolean('is_online').notNull().default(false),
    lastSeen: timestamp('last_seen').notNull().defaultNow(),

    // Matchmaking state
    lookingForMatch: boolean('looking_for_match').notNull().default(false),
    ageGroup: ageGroupEnum('age_group').notNull(),

    // Rate limiting
    matchesThisHour: integer('matches_this_hour').notNull().default(0),
    hourResetAt: timestamp('hour_reset_at').notNull().defaultNow(),
}, (table) => ({
    // CRITICAL: Index for fast matching within age groups
    matchingIdx: index('presence_matching_idx').on(table.lookingForMatch, table.ageGroup, table.isOnline),
}));

// =====================================================
// SESSIONS TABLE - Chat sessions between users
// =====================================================

export const sessions = pgTable('sessions', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionCode: varchar('session_code', { length: 20 }).notNull().unique(),

    // Participants - both must be same age group
    user1Id: uuid('user1_id').notNull().references(() => users.id),
    user2Id: uuid('user2_id').notNull().references(() => users.id),
    ageGroup: ageGroupEnum('age_group').notNull(),

    // Session state
    status: sessionStatusEnum('status').notNull().default('ACTIVE'),
    startedAt: timestamp('started_at').notNull().defaultNow(),
    endedAt: timestamp('ended_at'),

    // Termination details
    endedBy: uuid('ended_by').references(() => users.id),
    terminationReason: text('termination_reason'),
}, (table) => ({
    user1Idx: index('sessions_user1_idx').on(table.user1Id),
    user2Idx: index('sessions_user2_idx').on(table.user2Id),
    statusIdx: index('sessions_status_idx').on(table.status),
}));

// =====================================================
// REPORTS TABLE - User reports for moderation
// =====================================================

export const reports = pgTable('reports', {
    id: uuid('id').primaryKey().defaultRandom(),

    // Reporter and reported
    reporterId: uuid('reporter_id').notNull().references(() => users.id),
    reportedId: uuid('reported_id').notNull().references(() => users.id),
    sessionId: uuid('session_id').references(() => sessions.id),

    // Report details
    reason: varchar('reason', { length: 100 }).notNull(),
    description: text('description'),
    status: reportStatusEnum('status').notNull().default('PENDING'),

    // Moderation response
    reviewedBy: uuid('reviewed_by'),
    reviewNotes: text('review_notes'),
    reviewedAt: timestamp('reviewed_at'),

    // Timestamps
    createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
    reporterIdx: index('reports_reporter_idx').on(table.reporterId),
    reportedIdx: index('reports_reported_idx').on(table.reportedId),
    statusIdx: index('reports_status_idx').on(table.status),
}));

// =====================================================
// BLOCKS TABLE - User blocking
// =====================================================

export const blocks = pgTable('blocks', {
    id: uuid('id').primaryKey().defaultRandom(),
    blockerId: uuid('blocker_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
    // Ensure unique block relationship
    uniqueBlock: uniqueIndex('blocks_unique_idx').on(table.blockerId, table.blockedId),
    blockerIdx: index('blocks_blocker_idx').on(table.blockerId),
    blockedIdx: index('blocks_blocked_idx').on(table.blockedId),
}));

// =====================================================
// AUDIT LOGS TABLE - All moderation actions
// =====================================================

export const auditLogs = pgTable('audit_logs', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id),
    action: auditActionEnum('action').notNull(),

    // Context
    targetUserId: uuid('target_user_id').references(() => users.id),
    sessionId: uuid('session_id').references(() => sessions.id),
    metadata: text('metadata'), // JSON string for additional context

    // Request info
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),

    createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
    userIdx: index('audit_logs_user_idx').on(table.userId),
    actionIdx: index('audit_logs_action_idx').on(table.action),
    createdAtIdx: index('audit_logs_created_at_idx').on(table.createdAt),
}));

// =====================================================
// MESSAGES TABLE - Chat messages (stored for moderation)
// =====================================================

export const messages = pgTable('messages', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id').notNull().references(() => users.id),
    content: text('content').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),

    // Moderation flags
    isFlagged: boolean('is_flagged').notNull().default(false),
    flagReason: text('flag_reason'),
}, (table) => ({
    sessionIdx: index('messages_session_idx').on(table.sessionId),
    senderIdx: index('messages_sender_idx').on(table.senderId),
}));

// =====================================================
// RELATIONS
// =====================================================

export const usersRelations = relations(users, ({ one, many }) => ({
    presence: one(presence, {
        fields: [users.id],
        references: [presence.userId],
    }),
    sessionsAsUser1: many(sessions, { relationName: 'user1Sessions' }),
    sessionsAsUser2: many(sessions, { relationName: 'user2Sessions' }),
    reportsFiled: many(reports, { relationName: 'reportsFiled' }),
    reportsReceived: many(reports, { relationName: 'reportsReceived' }),
    blocksInitiated: many(blocks, { relationName: 'blocksInitiated' }),
    blocksReceived: many(blocks, { relationName: 'blocksReceived' }),
    auditLogs: many(auditLogs),
    messages: many(messages),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
    user1: one(users, {
        fields: [sessions.user1Id],
        references: [users.id],
        relationName: 'user1Sessions',
    }),
    user2: one(users, {
        fields: [sessions.user2Id],
        references: [users.id],
        relationName: 'user2Sessions',
    }),
    messages: many(messages),
    reports: many(reports),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
    session: one(sessions, {
        fields: [messages.sessionId],
        references: [sessions.id],
    }),
    sender: one(users, {
        fields: [messages.senderId],
        references: [users.id],
    }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
    reporter: one(users, {
        fields: [reports.reporterId],
        references: [users.id],
        relationName: 'reportsFiled',
    }),
    reported: one(users, {
        fields: [reports.reportedId],
        references: [users.id],
        relationName: 'reportsReceived',
    }),
    session: one(sessions, {
        fields: [reports.sessionId],
        references: [sessions.id],
    }),
}));

export const blocksRelations = relations(blocks, ({ one }) => ({
    blocker: one(users, {
        fields: [blocks.blockerId],
        references: [users.id],
        relationName: 'blocksInitiated',
    }),
    blocked: one(users, {
        fields: [blocks.blockedId],
        references: [users.id],
        relationName: 'blocksReceived',
    }),
}));

// =====================================================
// TYPE EXPORTS
// =====================================================

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;
export type Block = typeof blocks.$inferSelect;
export type NewBlock = typeof blocks.$inferInsert;
export type Presence = typeof presence.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;

export type AgeGroup = 'TEEN' | 'ADULT';
export type SessionStatus = 'ACTIVE' | 'ENDED' | 'TERMINATED';
export type ReportStatus = 'PENDING' | 'REVIEWED' | 'RESOLVED' | 'DISMISSED';
