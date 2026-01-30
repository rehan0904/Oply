import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';

// Extend Express Request type
declare global {
    namespace Express {
        interface Request {
            userId?: string;
            userEmail?: string;
        }
    }
}

/**
 * JWT authentication middleware
 */
export async function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'No token provided' });
        return;
    }

    const token = authHeader.substring(7);

    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string };

        if (!decoded.userId) {
            res.status(401).json({ error: 'Invalid token' });
            return;
        }

        req.userId = decoded.userId;
        req.userEmail = decoded.email;
        next();
    } catch (error) {
        console.error('Auth error:', error);
        res.status(401).json({ error: 'Invalid or expired token' });
    }
}

/**
 * Rate limiting middleware
 */
const requestCounts = new Map<string, { count: number; resetAt: Date }>();

export function rateLimitMiddleware(maxRequests: number, windowMs: number) {
    return (req: Request, res: Response, next: NextFunction): void => {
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
export function errorMiddleware(
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction
): void {
    console.error('Error:', err.message);

    if (err.name === 'ZodError') {
        res.status(400).json({
            error: 'Validation error',
            details: (err as any).errors
        });
        return;
    }

    res.status(500).json({ error: 'Internal server error' });
}
