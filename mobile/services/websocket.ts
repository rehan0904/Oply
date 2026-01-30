import { WSMessage, Message } from '../types';

const WS_URL = process.env.EXPO_PUBLIC_WS_URL || 'ws://localhost:3000';

type MessageHandler = (message: WSMessage) => void;

class WebSocketService {
    private ws: WebSocket | null = null;
    private token: string | null = null;
    private messageHandlers: Set<MessageHandler> = new Set();
    private reconnectAttempts = 0;
    private maxReconnectAttempts = 5;
    private reconnectTimeout: NodeJS.Timeout | null = null;

    setToken(token: string | null) {
        this.token = token;
    }

    connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            if (this.ws?.readyState === WebSocket.OPEN) {
                resolve();
                return;
            }

            try {
                this.ws = new WebSocket(WS_URL);

                this.ws.onopen = () => {
                    console.log('WebSocket connected');
                    this.reconnectAttempts = 0;

                    // Authenticate immediately
                    if (this.token) {
                        this.send({ type: 'auth', payload: { token: this.token } });
                    }

                    resolve();
                };

                this.ws.onmessage = (event) => {
                    try {
                        const message: WSMessage = JSON.parse(event.data);
                        this.messageHandlers.forEach((handler) => handler(message));
                    } catch (error) {
                        console.error('Failed to parse WebSocket message:', error);
                    }
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    reject(error);
                };

                this.ws.onclose = () => {
                    console.log('WebSocket disconnected');
                    this.attemptReconnect();
                };
            } catch (error) {
                reject(error);
            }
        });
    }

    private attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('Max reconnect attempts reached');
            return;
        }

        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
        this.reconnectAttempts++;

        this.reconnectTimeout = setTimeout(() => {
            console.log(`Attempting reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
            this.connect().catch(console.error);
        }, delay);
    }

    disconnect() {
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
        }
        this.reconnectAttempts = this.maxReconnectAttempts; // Prevent reconnect
        this.ws?.close();
        this.ws = null;
    }

    send(message: WSMessage) {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        } else {
            console.warn('WebSocket not connected');
        }
    }

    onMessage(handler: MessageHandler): () => void {
        this.messageHandlers.add(handler);
        return () => this.messageHandlers.delete(handler);
    }

    // Convenience methods
    findMatch() {
        this.send({ type: 'find_match' });
    }

    stopMatch() {
        this.send({ type: 'stop_match' });
    }

    joinSession(sessionId: string) {
        this.send({ type: 'join_session', payload: { sessionId } });
    }

    leaveSession() {
        this.send({ type: 'leave_session' });
    }

    sendMessage(content: string) {
        this.send({ type: 'message', payload: { content } });
    }

    sendTyping(isTyping: boolean) {
        this.send({ type: 'typing', payload: { isTyping } });
    }
}

export const wsService = new WebSocketService();
