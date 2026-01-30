"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerUser = registerUser;
exports.loginUser = loginUser;
exports.logoutUser = logoutUser;
exports.verifyToken = verifyToken;
exports.getUserById = getUserById;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const drizzle_orm_1 = require("drizzle-orm");
const index_js_1 = require("../db/index.js");
const helpers_js_1 = require("../utils/helpers.js");
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '7d';
/**
 * Register a new user with age verification
 */
async function registerUser(input) {
    const { email, password, username, dateOfBirth } = input;
    // Parse date of birth
    const dob = new Date(dateOfBirth);
    // Determine age group (returns null if under 13)
    const ageGroup = (0, helpers_js_1.determineAgeGroup)(dob);
    // COPPA compliance: Block under 13
    if (ageGroup === null) {
        return {
            success: false,
            error: 'You must be 13 or older to use this app',
            errorCode: 'UNDER_13',
        };
    }
    // Check if email already exists
    const existingUser = await index_js_1.db.query.users.findFirst({
        where: (0, drizzle_orm_1.eq)(index_js_1.users.email, email.toLowerCase()),
    });
    if (existingUser) {
        return {
            success: false,
            error: 'An account with this email already exists',
            errorCode: 'EMAIL_EXISTS',
        };
    }
    // Hash password
    const passwordHash = await bcryptjs_1.default.hash(password, 12);
    // Determine safety mode (always true for teens)
    const safetyMode = ageGroup === 'TEEN' ? true : false;
    // Create user
    const [newUser] = await index_js_1.db.insert(index_js_1.users).values({
        email: email.toLowerCase(),
        passwordHash,
        username: username || null,
        dateOfBirth: dob,
        ageGroup,
        safetyMode,
    }).returning();
    // Create presence record
    await index_js_1.db.insert(index_js_1.presence).values({
        userId: newUser.id,
        ageGroup: newUser.ageGroup,
        isOnline: true,
        lastSeen: new Date(),
    });
    // Log registration
    await index_js_1.db.insert(index_js_1.auditLogs).values({
        userId: newUser.id,
        action: 'USER_REGISTERED',
        metadata: JSON.stringify({ ageGroup, age: (0, helpers_js_1.calculateAge)(dob) }),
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
async function loginUser(input) {
    const { email, password } = input;
    // Find user by email
    const user = await index_js_1.db.query.users.findFirst({
        where: (0, drizzle_orm_1.eq)(index_js_1.users.email, email.toLowerCase()),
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
    const isValid = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!isValid) {
        return {
            success: false,
            error: 'Invalid email or password',
            errorCode: 'INVALID_CREDENTIALS',
        };
    }
    // Update last login
    await index_js_1.db.update(index_js_1.users)
        .set({ lastLoginAt: new Date() })
        .where((0, drizzle_orm_1.eq)(index_js_1.users.id, user.id));
    // Update presence
    await index_js_1.db.update(index_js_1.presence)
        .set({ isOnline: true, lastSeen: new Date() })
        .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, user.id));
    // Log login
    await index_js_1.db.insert(index_js_1.auditLogs).values({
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
async function logoutUser(userId) {
    await index_js_1.db.update(index_js_1.presence)
        .set({
        isOnline: false,
        lastSeen: new Date(),
        lookingForMatch: false,
    })
        .where((0, drizzle_orm_1.eq)(index_js_1.presence.userId, userId));
}
/**
 * Verify JWT token
 */
function verifyToken(token) {
    try {
        const payload = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        return payload;
    }
    catch {
        return null;
    }
}
/**
 * Generate JWT token for user
 */
function generateToken(user) {
    const payload = {
        userId: user.id,
        email: user.email,
        ageGroup: user.ageGroup,
        safetyMode: user.safetyMode,
    };
    return jsonwebtoken_1.default.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}
/**
 * Get user by ID (without password)
 */
async function getUserById(userId) {
    const user = await index_js_1.db.query.users.findFirst({
        where: (0, drizzle_orm_1.eq)(index_js_1.users.id, userId),
    });
    if (!user)
        return null;
    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
}
//# sourceMappingURL=auth.service.js.map