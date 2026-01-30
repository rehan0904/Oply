"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMiddleware = authMiddleware;
exports.rateLimitMiddleware = rateLimitMiddleware;
exports.errorMiddleware = errorMiddleware;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';
/**
 * JWT authentication middleware
 */
async function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'No token provided' });
        return;
    }
    const token = authHeader.substring(7);
    try {
        const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        if (!decoded.userId) {
            res.status(401).json({ error: 'Invalid token' });
            return;
        }
        req.userId = decoded.userId;
        req.userEmail = decoded.email;
        next();
    }
    catch (error) {
        console.error('Auth error:', error);
        res.status(401).json({ error: 'Invalid or expired token' });
    }
}
/**
 * Rate limiting middleware
 */
const requestCounts = new Map();
function rateLimitMiddleware(maxRequests, windowMs) {
    return (req, res, next) => {
        const key = req.userId || req.ip || 'unknown';
        const now = new Date();
        const record = requestCounts.get(key);
        if (!record || now > record.resetAt) {
            requestCounts.set(key, {
                count: 1,
                resetAt: new Date(now.getTime() + windowMs)
            });
            next();
            return;
        }
        if (record.count >= maxRequests) {
            res.status(429).json({ error: 'Too many requests. Please slow down.' });
            return;
        }
        record.count++;
        next();
    };
}
/**
 * Error handling middleware
 */
function errorMiddleware(err, req, res, _next) {
    console.error('Error:', err.message);
    if (err.name === 'ZodError') {
        res.status(400).json({
            error: 'Validation error',
            details: err.errors
        });
        return;
    }
    res.status(500).json({ error: 'Internal server error' });
}
//# sourceMappingURL=auth.middleware.js.map