import { useEffect, useState, useCallback } from 'react';
import { wsService } from '../services/websocket';
import { Session, Message, WSMessage } from '../types';

type MatchStatus = 'idle' | 'searching' | 'matched' | 'chatting';

interface UseMatchState {
    status: MatchStatus;
    session: Session | null;
    messages: Message[];
    partnerTyping: boolean;
    error: string | null;
}

export function useMatch() {
    const [state, setState] = useState<UseMatchState>({
        status: 'idle',
        session: null,
        messages: [],
        partnerTyping: false,
        error: null,
    });

    useEffect(() => {
        const unsubscribe = wsService.onMessage(handleWSMessage);
        return () => {
            unsubscribe();
        };
    }, []);

    const handleWSMessage = useCallback((message: WSMessage) => {
        switch (message.type) {
            case 'searching':
                setState(prev => ({ ...prev, status: 'searching' }));
                break;

            case 'match_found':
                setState(prev => ({
                    ...prev,
                    status: 'matched',
                    session: message.payload,
                    messages: [],
                }));
                // Auto-join session
                if (message.payload?.sessionId) {
                    wsService.joinSession(message.payload.sessionId);
                }
                break;

            case 'session_joined':
                setState(prev => ({ ...prev, status: 'chatting' }));
                break;

            case 'partner_joined':
                // Partner has joined the session
                break;

            case 'partner_left':
                setState(prev => ({
                    ...prev,
                    status: 'idle',
                    session: null,
                    messages: [],
                    partnerTyping: false,
                }));
                break;

            case 'search_stopped':
                setState(prev => ({ ...prev, status: 'idle' }));
                break;

            case 'message':
                setState(prev => ({
                    ...prev,
                    messages: [...prev.messages, message.payload],
                }));
                break;

            case 'typing':
                setState(prev => ({
                    ...prev,
                    partnerTyping: message.payload?.isTyping ?? false,
                }));
                break;

            case 'session_left':
                setState(prev => ({
                    ...prev,
                    status: 'idle',
                    session: null,
                    messages: [],
                    partnerTyping: false,
                }));
                break;

            case 'error':
                setState(prev => ({
                    ...prev,
                    error: message.payload?.message || 'An error occurred',
                }));
                break;
        }
    }, []);

    const startSearch = useCallback(() => {
        setState(prev => ({ ...prev, status: 'searching', error: null }));
        wsService.findMatch();
    }, []);

    const stopSearch = useCallback(() => {
        wsService.stopMatch();
        setState(prev => ({ ...prev, status: 'idle' }));
    }, []);

    const leaveSession = useCallback(() => {
        wsService.leaveSession();
        setState({
            status: 'idle',
            session: null,
            messages: [],
            partnerTyping: false,
            error: null,
        });
    }, []);

    const sendMessage = useCallback((content: string) => {
        if (content.trim()) {
            wsService.sendMessage(content.trim());
        }
    }, []);

    const sendTyping = useCallback((isTyping: boolean) => {
        wsService.sendTyping(isTyping);
    }, []);

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    return {
        ...state,
        startSearch,
        stopSearch,
        leaveSession,
        sendMessage,
        sendTyping,
        clearError,
    };
}
