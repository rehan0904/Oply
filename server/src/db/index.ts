import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

// Initialize Neon client
const sql = neon(process.env.DATABASE_URL!) as NeonQueryFunction<boolean, boolean>;

// Initialize Drizzle with schema
export const db = drizzle(sql, { schema });

// Export tables individually for easier imports
export const users = schema.users;
export const presence = schema.presence;
export const sessions = schema.sessions;
export const messages = schema.messages;
export const reports = schema.reports;
export const blocks = schema.blocks;
export const auditLogs = schema.auditLogs;

// Export relations
export const usersRelations = schema.usersRelations;
export const sessionsRelations = schema.sessionsRelations;
