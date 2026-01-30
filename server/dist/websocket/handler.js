"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupWebSocket = setupWebSocket;
const ws_1 = require("ws");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../db");
const helpers_1 = require("../utils/helpers");
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';
const connectedUsers = new Map();
function setupWebSocket(server) {
    const wss = new ws_1.WebSocketServer({ server });
    wss.on('connection', (ws, _req) => {
        ws.isAlive = true;
        ws.on('pong', () => {
            ws.isAlive = true;
        });
        ws.on('message', async (data) => {
            try {
                const message = JSON.parse(data.toString());
                await handleMessage(ws, message);
            }
            catch (error) {
                console.error('WS message error:', error);
                ws.send(JSON.stringify({ type: 'error', payload: { message: 'Invalid message format' } }));
            }
        });
        ws.on('close', async () => {
            if (ws.userId) {
                connectedUsers.delete(ws.userId);
                await updatePresence(ws.userId, false);
            }
        });
        ws.on('error', (error) => {
            console.error('WS error:', error);
        });
    });
    // Heartbeat to detect broken connections
    const interval = setInterval(() => {
        wss.clients.forEach((client) => {
            const ws = client;
            if (!ws.isAlive) {
                if (ws.userId)
                    connectedUsers.delete(ws.userId);
                return ws.terminate();
            }
            ws.isAlive = false;
            ws.ping();
        });
    }, 30000);
    wss.on('close', () => clearInterval(interval));
    return wss;
}
async function handleMessage(ws, message) {
    const { type, payload } = message;
    switch (type) {
        case 'auth':
            await handleAuth(ws, payload);
            break;
        case 'find_match':
            if (!ws.userId) {
                ws.send(JSON.stringify({ type: 'error', payload: { message: 'Not authenticated' } }));
                return;
            }
            await handleFindMatch(ws);
            break;
        case 'stop_match':
            if (!ws.userId)
                return;
            await handleStopMatch(ws);
            break;
        case 'join_session':
            if (!ws.userId)
                return;
            await handleJoinSession(ws, payload);
            break;
        case 'leave_session':
            if (!ws.userId)
                return;
            await handleLeaveSession(ws);
            break;
        case 'message':
            if (!ws.userId || !ws.sessionId)
                return;
            await handleChatMessage(ws, payload);
            break;
        case 'typing':
            if (!ws.userId || !ws.sessionId)
                return;
            await handleTyping(ws, payload);
            break;
    }
}
async function handleAuth(ws, payload) {
    try {
        const decoded = jsonwebtoken_1.default.verify(payload.token, JWT_SECRET);
        if (!decoded.userId) {
            ws.send(JSON.stringify({ type: 'error', payload: { message: 'Invalid token' } }));
            return;
        }
        ws.userId = decoded.userId;
        // Close existing connection for this user
        const existingSocket = connectedUsers.get(decoded.userId);
        if (existingSocket && existingSocket !== ws) {
            existingSocket.close();
        }
        connectedUsers.set(decoded.userId, ws);
        // Update presence
        await db_1.db.update(db_1.presence)
            .set({ isOnline: true, lastSeen: new Date() })
            .where((0, drizzle_orm_1.eq)(db_1.presence.userId, decoded.userId));
        ws.send(JSON.stringify({ type: 'authenticated', payload: { userId: decoded.userId } }));
    }
    catch (error) {
        console.error('WS auth error:', error);
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Authentication failed' } }));
    }
}
async function handleFindMatch(ws) {
    try {
        const userPresence = await db_1.db.query.presence.findFirst({
            where: (0, drizzle_orm_1.eq)(db_1.presence.userId, ws.userId),
        });
        if (!userPresence) {
            ws.send(JSON.stringify({ type: 'error', payload: { message: 'Presence not found' } }));
            return;
        }
        // Check rate limit
        const now = new Date();
        if (userPresence.hourResetAt && now < userPresence.hourResetAt) {
            if (userPresence.matchesThisHour >= 5) {
                ws.send(JSON.stringify({
                    type: 'error',
                    payload: { message: 'Rate limit reached. Please wait before finding another match.' }
                }));
                return;
            }
        }
        // Set looking for match
        await db_1.db.update(db_1.presence)
            .set({ lookingForMatch: true })
            .where((0, drizzle_orm_1.eq)(db_1.presence.userId, ws.userId));
        ws.send(JSON.stringify({ type: 'searching' }));
        // Find a match in the same age group
        const match = await db_1.db.query.presence.findFirst({
            where: (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(db_1.presence.ageGroup, userPresence.ageGroup), (0, drizzle_orm_1.eq)(db_1.presence.lookingForMatch, true), (0, drizzle_orm_1.eq)(db_1.presence.isOnline, true), (0, drizzle_orm_1.ne)(db_1.presence.userId, ws.userId)),
        });
        if (match) {
            // Create session
            const [session] = await db_1.db.insert(db_1.sessions).values({
                user1Id: ws.userId,
                user2Id: match.userId,
                sessionCode: (0, helpers_1.generateSessionCode)(),
                ageGroup: userPresence.ageGroup,
            }).returning();
            // Update both users
            await db_1.db.update(db_1.presence)
                .set({ lookingForMatch: false })
                .where((0, drizzle_orm_1.eq)(db_1.presence.userId, ws.userId));
            await db_1.db.update(db_1.presence)
                .set({ lookingForMatch: false })
                .where((0, drizzle_orm_1.eq)(db_1.presence.userId, match.userId));
            const sessionPayload = {
                sessionId: session.id,
                sessionCode: session.sessionCode,
                user1Id: session.user1Id,
                user2Id: session.user2Id,
            };
            ws.send(JSON.stringify({ type: 'match_found', payload: sessionPayload }));
            const matchSocket = connectedUsers.get(match.userId);
            if (matchSocket) {
                matchSocket.send(JSON.stringify({ type: 'match_found', payload: sessionPayload }));
            }
        }
    }
    catch (error) {
        console.error('Find match error:', error);
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Match failed' } }));
    }
}
async function handleStopMatch(ws) {
    await db_1.db.update(db_1.presence)
        .set({ lookingForMatch: false })
        .where((0, drizzle_orm_1.eq)(db_1.presence.userId, ws.userId));
    ws.send(JSON.stringify({ type: 'match_stopped' }));
}
async function handleJoinSession(ws, payload) {
    ws.sessionId = payload.sessionId;
    ws.send(JSON.stringify({ type: 'session_joined', payload: { sessionId: payload.sessionId } }));
}
async function handleLeaveSession(ws) {
    if (!ws.sessionId)
        return;
    const session = await db_1.db.query.sessions.findFirst({
        where: (0, drizzle_orm_1.eq)(db_1.sessions.id, ws.sessionId),
    });
    if (session) {
        const partnerId = session.user1Id === ws.userId ? session.user2Id : session.user1Id;
        const partnerSocket = connectedUsers.get(partnerId);
        if (partnerSocket) {
            partnerSocket.send(JSON.stringify({ type: 'partner_left' }));
            partnerSocket.sessionId = undefined;
        }
        await db_1.db.update(db_1.sessions)
            .set({
            endedAt: new Date(),
            terminationReason: 'USER_LEFT',
        })
            .where((0, drizzle_orm_1.eq)(db_1.sessions.id, ws.sessionId));
    }
    ws.sessionId = undefined;
    ws.send(JSON.stringify({ type: 'session_left' }));
}
async function handleChatMessage(ws, payload) {
    const content = payload.content?.trim();
    if (!content || content.length > 1000)
        return;
    const [message] = await db_1.db.insert(db_1.messages).values({
        sessionId: ws.sessionId,
        senderId: ws.userId,
        content,
    }).returning();
    const session = await db_1.db.query.sessions.findFirst({
        where: (0, drizzle_orm_1.eq)(db_1.sessions.id, ws.sessionId),
    });
    if (!session)
        return;
    const partnerId = session.user1Id === ws.userId ? session.user2Id : session.user1Id;
    const partnerSocket = connectedUsers.get(partnerId);
    const messagePayload = {
        id: message.id,
        sessionId: message.sessionId,
        senderId: message.senderId,
        content: message.content,
        createdAt: message.createdAt,
    };
    ws.send(JSON.stringify({ type: 'message', payload: messagePayload }));
    if (partnerSocket) {
        partnerSocket.send(JSON.stringify({ type: 'message', payload: messagePayload }));
    }
}
async function handleTyping(ws, payload) {
    const session = await db_1.db.query.sessions.findFirst({
        where: (0, drizzle_orm_1.eq)(db_1.sessions.id, ws.sessionId),
    });
    if (!session)
        return;
    const partnerId = session.user1Id === ws.userId ? session.user2Id : session.user1Id;
    const partnerSocket = connectedUsers.get(partnerId);
    if (partnerSocket) {
        partnerSocket.send(JSON.stringify({
            type: 'typing',
            payload: { isTyping: payload.isTyping }
        }));
    }
}
async function updatePresence(userId, isOnline) {
    await db_1.db.update(db_1.presence)
        .set({
        isOnline,
        lastSeen: new Date(),
        lookingForMatch: false,
    })
        .where((0, drizzle_orm_1.eq)(db_1.presence.userId, userId));
}
//# sourceMappingURL=handler.js.map