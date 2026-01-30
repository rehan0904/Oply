import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db, users, presence, auditLogs } from '../db/index.js';
import type { AgeGroup, User } from '../db/schema.js';
import { determineAgeGroup, calculateAge } from '../utils/helpers.js';
import type { RegisterInput, LoginInput } from '../utils/validation.js';

const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRES_IN = '7d';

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
export async function registerUser(input: RegisterInput): Promise<AuthResult> {
    const { email, password, username, dateOfBirth } = input;

    // Parse date of birth
    const dob = new Date(dateOfBirth);

    // Determine age group (returns null if under 13)
    const ageGroup = determineAgeGroup(dob);

    // COPPA compliance: Block under 13
    if (ageGroup === null) {
        return {
            success: false,
            error: 'You must be 13 or older to use this app',
            errorCode: 'UNDER_13',
        };
    }

    // Check if email already exists
    const existingUser = await db.query.users.findFirst({
        where: eq(users.email, email.toLowerCase()),
    });

    if (existingUser) {
        return {
            success: false,
            error: 'An account with this email already exists',
            errorCode: 'EMAIL_EXISTS',
        };
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Determine safety mode (always true for teens)
    const safetyMode = ageGroup === 'TEEN' ? true : false;

    // Create user
    const [newUser] = await db.insert(users).values({
        email: email.toLowerCase(),
        passwordHash,
        username: username || null,
        dateOfBirth: dob,
        ageGroup,
        safetyMode,
    }).returning();

    // Create presence record
    await db.insert(presence).values({
        userId: newUser.id,
        ageGroup: newUser.ageGroup,
        isOnline: true,
        lastSeen: new Date(),
    });

    // Log registration
    await db.insert(auditLogs).values({
        userId: newUser.id,
        action: 'USER_REGISTERED',
        metadata: JSON.stringify({ ageGroup, age: calculateAge(dob) }),
    });

    // Generate JWT
    const token = generateToken(newUser);

    // Return user without password hash
    const { passwordHash: _, ...userWithoutPassword } = newUser;

    return {
        success: true,
        token,
        user: userWithoutPassword,
    };
}

/**
 * Login user
 */
export async function loginUser(input: LoginInput): Promise<AuthResult> {
    const { email, password } = input;

    // Find user by email
    const user = await db.query.users.findFirst({
        where: eq(users.email, email.toLowerCase()),
    });

    if (!user) {
        return {
            success: false,
            error: 'Invalid email or password',
            errorCode: 'INVALID_CREDENTIALS',
        };
    }

    // Check if banned
    if (user.isBanned) {
        return {
            success: false,
            error: 'Your account has been suspended',
            errorCode: 'USER_BANNED',
        };
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);

    if (!isValid) {
        return {
            success: false,
            error: 'Invalid email or password',
            errorCode: 'INVALID_CREDENTIALS',
        };
    }

    // Update last login
    await db.update(users)
        .set({ lastLoginAt: new Date() })
        .where(eq(users.id, user.id));

    // Update presence
    await db.update(presence)
        .set({ isOnline: true, lastSeen: new Date() })
        .where(eq(presence.userId, user.id));

    // Log login
    await db.insert(auditLogs).values({
        userId: user.id,
        action: 'USER_LOGIN',
    });

    // Generate token
    const token = generateToken(user);

    // Return user without password hash
    const { passwordHash: _, ...userWithoutPassword } = user;

    return {
        success: true,
        token,
        user: userWithoutPassword,
    };
}

/**
 * Logout user (update presence)
 */
export async function logoutUser(userId: string): Promise<void> {
    await db.update(presence)
        .set({
            isOnline: false,
            lastSeen: new Date(),
            lookingForMatch: false,
        })
        .where(eq(presence.userId, userId));
}

/**
 * Verify JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
    try {
        const payload = jwt.verify(token, JWT_SECRET) as JWTPayload;
        return payload;
    } catch {
        return null;
    }
}

/**
 * Generate JWT token for user
 */
function generateToken(user: User): string {
    const payload: JWTPayload = {
        userId: user.id,
        email: user.email,
        ageGroup: user.ageGroup,
        safetyMode: user.safetyMode,
    };

    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Get user by ID (without password)
 */
export async function getUserById(userId: string): Promise<Omit<User, 'passwordHash'> | null> {
    const user = await db.query.users.findFirst({
        where: eq(users.id, userId),
    });

    if (!user) return null;

    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
}
