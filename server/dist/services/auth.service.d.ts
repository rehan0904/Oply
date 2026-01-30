import type { AgeGroup, User } from '../db/schema.js';
import type { RegisterInput, LoginInput } from '../utils/validation.js';
export interface JWTPayload {
    userId: string;
    email: string;
    ageGroup: AgeGroup;
    safetyMode: boolean;
}
export interface AuthResult {
    success: boolean;
    token?: string;
    user?: Omit<User, 'passwordHash'>;
    error?: string;
    errorCode?: 'UNDER_13' | 'INVALID_CREDENTIALS' | 'EMAIL_EXISTS' | 'USER_BANNED';
}
/**
 * Register a new user with age verification
 */
export declare function registerUser(input: RegisterInput): Promise<AuthResult>;
/**
 * Login user
 */
export declare function loginUser(input: LoginInput): Promise<AuthResult>;
/**
 * Logout user (update presence)
 */
export declare function logoutUser(userId: string): Promise<void>;
/**
 * Verify JWT token
 */
export declare function verifyToken(token: string): JWTPayload | null;
/**
 * Get user by ID (without password)
 */
export declare function getUserById(userId: string): Promise<Omit<User, 'passwordHash'> | null>;
