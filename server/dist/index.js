"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpServer = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const http_1 = require("http");
const dotenv_1 = __importDefault(require("dotenv"));
// Load environment variables
dotenv_1.default.config({ path: '../.env' });
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const match_routes_1 = __importDefault(require("./routes/match.routes"));
const moderation_routes_1 = __importDefault(require("./routes/moderation.routes"));
const handler_1 = require("./websocket/handler");
const auth_middleware_1 = require("./middleware/auth.middleware");
const app = (0, express_1.default)();
exports.app = app;
const httpServer = (0, http_1.createServer)(app);
exports.httpServer = httpServer;
// Middleware
app.use((0, cors_1.default)({
    origin: process.env.NODE_ENV === 'production'
        ? ['https://your-app-domain.com']
        : ['http://localhost:8081', 'http://localhost:19006', 'exp://localhost:8081'],
    credentials: true,
}));
app.use(express_1.default.json());
// Health check
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// API Routes
app.use('/auth', auth_routes_1.default);
app.use('/match', match_routes_1.default);
app.use('/moderation', moderation_routes_1.default);
// Error handling
app.use(auth_middleware_1.errorMiddleware);
// 404 handler
app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
});
// Setup WebSocket
(0, handler_1.setupWebSocket)(httpServer);
// Start server
const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📡 WebSocket ready on ws://localhost:${PORT}`);
    console.log(`🔒 Safety mode: ${process.env.NODE_ENV === 'production' ? 'PRODUCTION' : 'DEVELOPMENT'}`);
});
//# sourceMappingURL=index.js.map