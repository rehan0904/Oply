const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

class ApiService {
    private token: string | null = null;

    setToken(token: string | null) {
        this.token = token;
    }

    private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
        const headers: HeadersInit = {
            'Content-Type': 'application/json',
            ...(this.token && { Authorization: `Bearer ${this.token}` }),
            ...options.headers,
        };

        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers,
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }

        return data;
    }

    // Auth endpoints
    async register(email: string, password: string, dateOfBirth: string, username?: string) {
        return this.request<{ user: any; token: string }>('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ email, password, dateOfBirth, username }),
        });
    }

    async login(email: string, password: string) {
        return this.request<{ user: any; token: string }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    }

    async logout() {
        return this.request('/auth/logout', { method: 'POST' });
    }

    async getMe() {
        return this.request<{ user: any }>('/auth/me');
    }

    // Match endpoints
    async startMatch() {
        return this.request<{ success: boolean; session?: any; waiting?: boolean }>('/match/start', {
            method: 'POST',
        });
    }

    async stopMatch() {
        return this.request('/match/stop', { method: 'POST' });
    }

    async getActiveSession() {
        return this.request<{ session: any | null }>('/match/active');
    }

    async endSession(sessionId: string, reason?: string) {
        return this.request(`/match/end/${sessionId}`, {
            method: 'POST',
            body: JSON.stringify({ reason }),
        });
    }

    // Moderation endpoints
    async reportUser(reportedId: string, reason: string, sessionId?: string, description?: string) {
        return this.request('/moderation/report', {
            method: 'POST',
            body: JSON.stringify({ reportedId, reason, sessionId, description }),
        });
    }

    async blockUser(blockedId: string) {
        return this.request('/moderation/block', {
            method: 'POST',
            body: JSON.stringify({ blockedId }),
        });
    }

    async unblockUser(userId: string) {
        return this.request(`/moderation/block/${userId}`, { method: 'DELETE' });
    }

    async getBlockedUsers() {
        return this.request<{ blockedUsers: string[] }>('/moderation/blocked');
    }
}

export const api = new ApiService();
