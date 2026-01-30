import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '../.env' });

import authRoutes from './routes/auth.routes';
import matchRoutes from './routes/match.routes';
import moderationRoutes from './routes/moderation.routes';
import { setupWebSocket } from './websocket/handler';
import { errorMiddleware } from './middleware/auth.middleware';

const app = express();
const httpServer = createServer(app);

// Middleware
app.use(cors({
    origin: process.env.NODE_ENV === 'production'
        ? ['https://your-app-domain.com']
        : ['http://localhost:8081', 'http://localhost:19006', 'exp://localhost:8081'],
    credentials: true,
}));
app.use(express.json());

// Health check
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/auth', authRoutes);
app.use('/match', matchRoutes);
app.use('/moderation', moderationRoutes);

// Error handling
app.use(errorMiddleware);

// 404 handler
app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
});

// Setup WebSocket
setupWebSocket(httpServer);

// Start server
const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📡 WebSocket ready on ws://localhost:${PORT}`);
    console.log(`🔒 Safety mode: ${process.env.NODE_ENV === 'production' ? 'PRODUCTION' : 'DEVELOPMENT'}`);
});

export { app, httpServer };
