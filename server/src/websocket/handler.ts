import { WebSocket, WebSocketServer } from 'ws';
import { IncomingMessage } from 'http';
import jwt from 'jsonwebtoken';
import { eq, and, ne } from 'drizzle-orm';
import { db, presence, sessions, messages } from '../db';
import { generateSessionCode } from '../utils/helpers';

const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-key';

interface AuthenticatedSocket extends WebSocket {
    userId?: string;
    sessionId?: string;
    isAlive?: boolean;
}

const connectedUsers = new Map<string, AuthenticatedSocket>();

export function setupWebSocket(server: any): WebSocketServer {
    const wss = new WebSocketServer({ server });

    wss.on('connection', (ws: AuthenticatedSocket, _req: IncomingMessage) => {
        ws.isAlive = true;

        ws.on('pong', () => {
            ws.isAlive = true;
        });

        ws.on('message', async (data) => {
            try {
                const message = JSON.parse(data.toString());
                await handleMessage(ws, message);
            } catch (error) {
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
            const ws = client as AuthenticatedSocket;
            if (!ws.isAlive) {
                if (ws.userId) connectedUsers.delete(ws.userId);
                return ws.terminate();
            }
            ws.isAlive = false;
            ws.ping();
        });
    }, 30000);

    wss.on('close', () => clearInterval(interval));

    return wss;
}

async function handleMessage(ws: AuthenticatedSocket, message: any) {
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
            if (!ws.userId) return;
            await handleStopMatch(ws);
            break;

        case 'join_session':
            if (!ws.userId) return;
            await handleJoinSession(ws, payload);
            break;

        case 'leave_session':
            if (!ws.userId) return;
            await handleLeaveSession(ws);
            break;

        case 'message':
            if (!ws.userId || !ws.sessionId) return;
            await handleChatMessage(ws, payload);
            break;

        case 'typing':
            if (!ws.userId || !ws.sessionId) return;
            await handleTyping(ws, payload);
            break;
    }
}

async function handleAuth(ws: AuthenticatedSocket, payload: { token: string }) {
    try {
        const decoded = jwt.verify(payload.token, JWT_SECRET) as { userId: string };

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
        await db.update(presence)
            .set({ isOnline: true, lastSeen: new Date() })
            .where(eq(presence.userId, decoded.userId));

        ws.send(JSON.stringify({ type: 'authenticated', payload: { userId: decoded.userId } }));
    } catch (error) {
        console.error('WS auth error:', error);
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Authentication failed' } }));
    }
}

async function handleFindMatch(ws: AuthenticatedSocket) {
    try {
        const userPresence = await db.query.presence.findFirst({
            where: eq(presence.userId, ws.userId!),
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
        await db.update(presence)
            .set({ lookingForMatch: true })
            .where(eq(presence.userId, ws.userId!));

        ws.send(JSON.stringify({ type: 'searching' }));

        // Find a match in the same age group
        const match = await db.query.presence.findFirst({
            where: and(
                eq(presence.ageGroup, userPresence.ageGroup),
                eq(presence.lookingForMatch, true),
                eq(presence.isOnline, true),
                ne(presence.userId, ws.userId!)
            ),
        });

        if (match) {
            // Create session
            const [session] = await db.insert(sessions).values({
                user1Id: ws.userId!,
                user2Id: match.userId,
                sessionCode: generateSessionCode(),
                ageGroup: userPresence.ageGroup,
            }).returning();

            // Update both users
            await db.update(presence)
                .set({ lookingForMatch: false })
                .where(eq(presence.userId, ws.userId!));

            await db.update(presence)
                .set({ lookingForMatch: false })
                .where(eq(presence.userId, match.userId));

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
    } catch (error) {
        console.error('Find match error:', error);
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Match failed' } }));
    }
}

async function handleStopMatch(ws: AuthenticatedSocket) {
    await db.update(presence)
        .set({ lookingForMatch: false })
        .where(eq(presence.userId, ws.userId!));

    ws.send(JSON.stringify({ type: 'match_stopped' }));
}

async function handleJoinSession(ws: AuthenticatedSocket, payload: { sessionId: string }) {
    ws.sessionId = payload.sessionId;
    ws.send(JSON.stringify({ type: 'session_joined', payload: { sessionId: payload.sessionId } }));
}

async function handleLeaveSession(ws: AuthenticatedSocket) {
    if (!ws.sessionId) return;

    const session = await db.query.sessions.findFirst({
        where: eq(sessions.id, ws.sessionId),
    });

    if (session) {
        const partnerId = session.user1Id === ws.userId ? session.user2Id : session.user1Id;
        const partnerSocket = connectedUsers.get(partnerId);

        if (partnerSocket) {
            partnerSocket.send(JSON.stringify({ type: 'partner_left' }));
            (partnerSocket as AuthenticatedSocket).sessionId = undefined;
        }

        await db.update(sessions)
            .set({
                endedAt: new Date(),
                terminationReason: 'USER_LEFT',
            })
            .where(eq(sessions.id, ws.sessionId));
    }

    ws.sessionId = undefined;
    ws.send(JSON.stringify({ type: 'session_left' }));
}

async function handleChatMessage(ws: AuthenticatedSocket, payload: { content: string }) {
    const content = payload.content?.trim();
    if (!content || content.length > 1000) return;

    const [message] = await db.insert(messages).values({
        sessionId: ws.sessionId!,
        senderId: ws.userId!,
        content,
    }).returning();

    const session = await db.query.sessions.findFirst({
        where: eq(sessions.id, ws.sessionId!),
    });

    if (!session) return;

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

async function handleTyping(ws: AuthenticatedSocket, payload: { isTyping: boolean }) {
    const session = await db.query.sessions.findFirst({
        where: eq(sessions.id, ws.sessionId!),
    });

    if (!session) return;

    const partnerId = session.user1Id === ws.userId ? session.user2Id : session.user1Id;
    const partnerSocket = connectedUsers.get(partnerId);

    if (partnerSocket) {
        partnerSocket.send(JSON.stringify({
            type: 'typing',
            payload: { isTyping: payload.isTyping }
        }));
    }
}

async function updatePresence(userId: string, isOnline: boolean) {
    await db.update(presence)
        .set({
            isOnline,
            lastSeen: new Date(),
            lookingForMatch: false,
        })
        .where(eq(presence.userId, userId));
}
