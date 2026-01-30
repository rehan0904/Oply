import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';
import { wsService } from '../services/websocket';

interface User {
    id: string;
    email: string;
    username: string | null;
    ageGroup: 'TEEN' | 'ADULT';
    safetyMode: boolean;
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (email: string, password: string, dateOfBirth: string, username?: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        loadStoredAuth();
    }, []);

    useEffect(() => {
        if (token) {
            api.setToken(token);
            wsService.connect(token);
        }
    }, [token]);

    async function loadStoredAuth() {
        try {
            const storedToken = await AsyncStorage.getItem('auth_token');
            const storedUser = await AsyncStorage.getItem('auth_user');

            if (storedToken && storedUser) {
                setToken(storedToken);
                setUser(JSON.parse(storedUser));
                api.setToken(storedToken);
            }
        } catch (error) {
            console.error('Failed to load auth:', error);
        } finally {
            setIsLoading(false);
        }
    }

    async function login(email: string, password: string) {
        const response = await api.login(email, password);

        await AsyncStorage.setItem('auth_token', response.token);
        await AsyncStorage.setItem('auth_user', JSON.stringify(response.user));

        setToken(response.token);
        setUser(response.user);
    }

    async function register(email: string, password: string, dateOfBirth: string, username?: string) {
        const response = await api.register(email, password, dateOfBirth, username);

        await AsyncStorage.setItem('auth_token', response.token);
        await AsyncStorage.setItem('auth_user', JSON.stringify(response.user));

        setToken(response.token);
        setUser(response.user);
    }

    async function logout() {
        try {
            await api.logout();
        } catch (error) {
            console.error('Logout API error:', error);
        }

        wsService.disconnect();
        await AsyncStorage.removeItem('auth_token');
        await AsyncStorage.removeItem('auth_user');

        setToken(null);
        setUser(null);
    }

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
}
