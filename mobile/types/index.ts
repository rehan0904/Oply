export interface User {
    id: string;
    email: string;
    username: string | null;
    ageGroup: 'TEEN' | 'ADULT';
    safetyMode: boolean;
    createdAt: string;
}

export interface Session {
    id: string;
    sessionCode: string;
    user1Id: string;
    user2Id: string;
    ageGroup: 'TEEN' | 'ADULT';
    status: 'ACTIVE' | 'ENDED' | 'TERMINATED';
    startedAt: string;
    endedAt?: string;
}

export interface Message {
    id: string;
    content: string;
    senderId: string;
    createdAt: string;
}

export interface AuthState {
    token: string | null;
    user: User | null;
    isLoading: boolean;
}

export interface WSMessage {
    type: string;
    payload?: any;
}
