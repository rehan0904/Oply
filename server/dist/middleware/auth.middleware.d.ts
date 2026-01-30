import { Request, Response, NextFunction } from 'express';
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
export declare function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void>;
export declare function rateLimitMiddleware(maxRequests: number, windowMs: number): (req: Request, res: Response, next: NextFunction) => void;
/**
 * Error handling middleware
 */
export declare function errorMiddleware(err: Error, req: Request, res: Response, _next: NextFunction): void;
