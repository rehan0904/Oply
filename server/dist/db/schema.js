"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blocksRelations = exports.reportsRelations = exports.messagesRelations = exports.sessionsRelations = exports.usersRelations = exports.messages = exports.auditLogs = exports.blocks = exports.reports = exports.sessions = exports.presence = exports.users = exports.auditActionEnum = exports.reportStatusEnum = exports.sessionStatusEnum = exports.ageGroupEnum = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
const drizzle_orm_1 = require("drizzle-orm");
// =====================================================
// ENUMS - Age Groups and Status Types
// =====================================================
exports.ageGroupEnum = (0, pg_core_1.pgEnum)('age_group', ['TEEN', 'ADULT']);
exports.sessionStatusEnum = (0, pg_core_1.pgEnum)('session_status', ['ACTIVE', 'ENDED', 'TERMINATED']);
exports.reportStatusEnum = (0, pg_core_1.pgEnum)('report_status', ['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED']);
exports.auditActionEnum = (0, pg_core_1.pgEnum)('audit_action', [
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
exports.users = (0, pg_core_1.pgTable)('users', {
    id: (0, pg_core_1.uuid)('id').primaryKey().defaultRandom(),
    email: (0, pg_core_1.varchar)('email', { length: 255 }).notNull().unique(),
    passwordHash: (0, pg_core_1.text)('password_hash').notNull(),
    username: (0, pg_core_1.varchar)('username', { length: 50 }),
    // Age safety - CRITICAL for compliance
    dateOfBirth: (0, pg_core_1.timestamp)('date_of_birth').notNull(),
    ageGroup: (0, exports.ageGroupEnum)('age_group').notNull(),
    // Safety settings
    safetyMode: (0, pg_core_1.boolean)('safety_mode').notNull().default(true),
    isVerified: (0, pg_core_1.boolean)('is_verified').notNull().default(false),
    isBanned: (0, pg_core_1.boolean)('is_banned').notNull().default(false),
    banReason: (0, pg_core_1.text)('ban_reason'),
    // Timestamps
    createdAt: (0, pg_core_1.timestamp)('created_at').notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)('updated_at').notNull().defaultNow(),
    lastLoginAt: (0, pg_core_1.timestamp)('last_login_at'),
}, (table) => ({
    emailIdx: (0, pg_core_1.uniqueIndex)('users_email_idx').on(table.email),
    ageGroupIdx: (0, pg_core_1.index)('users_age_group_idx').on(table.ageGroup),
}));
// =====================================================
// PRESENCE TABLE - Online status and matchmaking
// =====================================================
exports.presence = (0, pg_core_1.pgTable)('presence', {
    userId: (0, pg_core_1.uuid)('user_id').primaryKey().references(() => exports.users.id, { onDelete: 'cascade' }),
    isOnline: (0, pg_core_1.boolean)('is_online').notNull().default(false),
    lastSeen: (0, pg_core_1.timestamp)('last_seen').notNull().defaultNow(),
    // Matchmaking state
    lookingForMatch: (0, pg_core_1.boolean)('looking_for_match').notNull().default(false),
    ageGroup: (0, exports.ageGroupEnum)('age_group').notNull(),
    // Rate limiting
    matchesThisHour: (0, pg_core_1.integer)('matches_this_hour').notNull().default(0),
    hourResetAt: (0, pg_core_1.timestamp)('hour_reset_at').notNull().defaultNow(),
}, (table) => ({
    // CRITICAL: Index for fast matching within age groups
    matchingIdx: (0, pg_core_1.index)('presence_matching_idx').on(table.lookingForMatch, table.ageGroup, table.isOnline),
}));
// =====================================================
// SESSIONS TABLE - Chat sessions between users
// =====================================================
exports.sessions = (0, pg_core_1.pgTable)('sessions', {
    id: (0, pg_core_1.uuid)('id').primaryKey().defaultRandom(),
    sessionCode: (0, pg_core_1.varchar)('session_code', { length: 20 }).notNull().unique(),
    // Participants - both must be same age group
    user1Id: (0, pg_core_1.uuid)('user1_id').notNull().references(() => exports.users.id),
    user2Id: (0, pg_core_1.uuid)('user2_id').notNull().references(() => exports.users.id),
    ageGroup: (0, exports.ageGroupEnum)('age_group').notNull(),
    // Session state
    status: (0, exports.sessionStatusEnum)('status').notNull().default('ACTIVE'),
    startedAt: (0, pg_core_1.timestamp)('started_at').notNull().defaultNow(),
    endedAt: (0, pg_core_1.timestamp)('ended_at'),
    // Termination details
    endedBy: (0, pg_core_1.uuid)('ended_by').references(() => exports.users.id),
    terminationReason: (0, pg_core_1.text)('termination_reason'),
}, (table) => ({
    user1Idx: (0, pg_core_1.index)('sessions_user1_idx').on(table.user1Id),
    user2Idx: (0, pg_core_1.index)('sessions_user2_idx').on(table.user2Id),
    statusIdx: (0, pg_core_1.index)('sessions_status_idx').on(table.status),
}));
// =====================================================
// REPORTS TABLE - User reports for moderation
// =====================================================
exports.reports = (0, pg_core_1.pgTable)('reports', {
    id: (0, pg_core_1.uuid)('id').primaryKey().defaultRandom(),
    // Reporter and reported
    reporterId: (0, pg_core_1.uuid)('reporter_id').notNull().references(() => exports.users.id),
    reportedId: (0, pg_core_1.uuid)('reported_id').notNull().references(() => exports.users.id),
    sessionId: (0, pg_core_1.uuid)('session_id').references(() => exports.sessions.id),
    // Report details
    reason: (0, pg_core_1.varchar)('reason', { length: 100 }).notNull(),
    description: (0, pg_core_1.text)('description'),
    status: (0, exports.reportStatusEnum)('status').notNull().default('PENDING'),
    // Moderation response
    reviewedBy: (0, pg_core_1.uuid)('reviewed_by'),
    reviewNotes: (0, pg_core_1.text)('review_notes'),
    reviewedAt: (0, pg_core_1.timestamp)('reviewed_at'),
    // Timestamps
    createdAt: (0, pg_core_1.timestamp)('created_at').notNull().defaultNow(),
}, (table) => ({
    reporterIdx: (0, pg_core_1.index)('reports_reporter_idx').on(table.reporterId),
    reportedIdx: (0, pg_core_1.index)('reports_reported_idx').on(table.reportedId),
    statusIdx: (0, pg_core_1.index)('reports_status_idx').on(table.status),
}));
// =====================================================
// BLOCKS TABLE - User blocking
// =====================================================
exports.blocks = (0, pg_core_1.pgTable)('blocks', {
    id: (0, pg_core_1.uuid)('id').primaryKey().defaultRandom(),
    blockerId: (0, pg_core_1.uuid)('blocker_id').notNull().references(() => exports.users.id, { onDelete: 'cascade' }),
    blockedId: (0, pg_core_1.uuid)('blocked_id').notNull().references(() => exports.users.id, { onDelete: 'cascade' }),
    createdAt: (0, pg_core_1.timestamp)('created_at').notNull().defaultNow(),
}, (table) => ({
    // Ensure unique block relationship
    uniqueBlock: (0, pg_core_1.uniqueIndex)('blocks_unique_idx').on(table.blockerId, table.blockedId),
    blockerIdx: (0, pg_core_1.index)('blocks_blocker_idx').on(table.blockerId),
    blockedIdx: (0, pg_core_1.index)('blocks_blocked_idx').on(table.blockedId),
}));
// =====================================================
// AUDIT LOGS TABLE - All moderation actions
// =====================================================
exports.auditLogs = (0, pg_core_1.pgTable)('audit_logs', {
    id: (0, pg_core_1.uuid)('id').primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)('user_id').references(() => exports.users.id),
    action: (0, exports.auditActionEnum)('action').notNull(),
    // Context
    targetUserId: (0, pg_core_1.uuid)('target_user_id').references(() => exports.users.id),
    sessionId: (0, pg_core_1.uuid)('session_id').references(() => exports.sessions.id),
    metadata: (0, pg_core_1.text)('metadata'), // JSON string for additional context
    // Request info
    ipAddress: (0, pg_core_1.varchar)('ip_address', { length: 45 }),
    userAgent: (0, pg_core_1.text)('user_agent'),
    createdAt: (0, pg_core_1.timestamp)('created_at').notNull().defaultNow(),
}, (table) => ({
    userIdx: (0, pg_core_1.index)('audit_logs_user_idx').on(table.userId),
    actionIdx: (0, pg_core_1.index)('audit_logs_action_idx').on(table.action),
    createdAtIdx: (0, pg_core_1.index)('audit_logs_created_at_idx').on(table.createdAt),
}));
// =====================================================
// MESSAGES TABLE - Chat messages (stored for moderation)
// =====================================================
exports.messages = (0, pg_core_1.pgTable)('messages', {
    id: (0, pg_core_1.uuid)('id').primaryKey().defaultRandom(),
    sessionId: (0, pg_core_1.uuid)('session_id').notNull().references(() => exports.sessions.id, { onDelete: 'cascade' }),
    senderId: (0, pg_core_1.uuid)('sender_id').notNull().references(() => exports.users.id),
    content: (0, pg_core_1.text)('content').notNull(),
    createdAt: (0, pg_core_1.timestamp)('created_at').notNull().defaultNow(),
    // Moderation flags
    isFlagged: (0, pg_core_1.boolean)('is_flagged').notNull().default(false),
    flagReason: (0, pg_core_1.text)('flag_reason'),
}, (table) => ({
    sessionIdx: (0, pg_core_1.index)('messages_session_idx').on(table.sessionId),
    senderIdx: (0, pg_core_1.index)('messages_sender_idx').on(table.senderId),
}));
// =====================================================
// RELATIONS
// =====================================================
exports.usersRelations = (0, drizzle_orm_1.relations)(exports.users, ({ one, many }) => ({
    presence: one(exports.presence, {
        fields: [exports.users.id],
        references: [exports.presence.userId],
    }),
    sessionsAsUser1: many(exports.sessions, { relationName: 'user1Sessions' }),
    sessionsAsUser2: many(exports.sessions, { relationName: 'user2Sessions' }),
    reportsFiled: many(exports.reports, { relationName: 'reportsFiled' }),
    reportsReceived: many(exports.reports, { relationName: 'reportsReceived' }),
    blocksInitiated: many(exports.blocks, { relationName: 'blocksInitiated' }),
    blocksReceived: many(exports.blocks, { relationName: 'blocksReceived' }),
    auditLogs: many(exports.auditLogs),
    messages: many(exports.messages),
}));
exports.sessionsRelations = (0, drizzle_orm_1.relations)(exports.sessions, ({ one, many }) => ({
    user1: one(exports.users, {
        fields: [exports.sessions.user1Id],
        references: [exports.users.id],
        relationName: 'user1Sessions',
    }),
    user2: one(exports.users, {
        fields: [exports.sessions.user2Id],
        references: [exports.users.id],
        relationName: 'user2Sessions',
    }),
    messages: many(exports.messages),
    reports: many(exports.reports),
}));
exports.messagesRelations = (0, drizzle_orm_1.relations)(exports.messages, ({ one }) => ({
    session: one(exports.sessions, {
        fields: [exports.messages.sessionId],
        references: [exports.sessions.id],
    }),
    sender: one(exports.users, {
        fields: [exports.messages.senderId],
        references: [exports.users.id],
    }),
}));
exports.reportsRelations = (0, drizzle_orm_1.relations)(exports.reports, ({ one }) => ({
    reporter: one(exports.users, {
        fields: [exports.reports.reporterId],
        references: [exports.users.id],
        relationName: 'reportsFiled',
    }),
    reported: one(exports.users, {
        fields: [exports.reports.reportedId],
        references: [exports.users.id],
        relationName: 'reportsReceived',
    }),
    session: one(exports.sessions, {
        fields: [exports.reports.sessionId],
        references: [exports.sessions.id],
    }),
}));
exports.blocksRelations = (0, drizzle_orm_1.relations)(exports.blocks, ({ one }) => ({
    blocker: one(exports.users, {
        fields: [exports.blocks.blockerId],
        references: [exports.users.id],
        relationName: 'blocksInitiated',
    }),
    blocked: one(exports.users, {
        fields: [exports.blocks.blockedId],
        references: [exports.users.id],
        relationName: 'blocksReceived',
    }),
}));
//# sourceMappingURL=schema.js.map