import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { User } from '@/types/user';
import { School } from '@/types/school';
import { getSchool } from '@/services/schoolService';
import { AccessState, getAccessState } from '@/utils/access';
import { unregisterPushToken } from '@/services/pushService';
import {
    loginUser,
    loginWithGoogleWeb,
    loginWithGoogleNative,
    registerUser,
    logoutUser,
    subscribeToAuthChanges
} from '@/services/authService';

interface AuthContextType {
    user: User | null;
    /** Escuela del usuario actual (nombre para mostrar en la UI). */
    school: School | null;
    /** 'active' = puede usar el marketplace; cualquier otro valor → /account-status. null sin sesión. */
    access: AccessState | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<{ error?: string }>;
    loginWithGoogleWeb: () => Promise<{ error?: string }>;
    loginWithGoogleNative: (idToken: string) => Promise<{ error?: string }>;
    register: (email: string, password: string, displayName: string) => Promise<{ error?: string }>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    school: null,
    access: null,
    isLoading: false,
    login: async () => ({}),
    loginWithGoogleWeb: async () => ({}),
    loginWithGoogleNative: async () => ({}),
    register: async () => ({}),
    logout: () => { },
});

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [school, setSchool] = useState<School | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = subscribeToAuthChanges((user) => {
            setUser(user);
            setIsLoading(false);
        });
        return unsubscribe;
    }, []);

    const access = useMemo(() => (user ? getAccessState(user) : null), [user]);

    const schoolId = user?.schoolId;
    useEffect(() => {
        if (!schoolId) {
            setSchool(null);
            return;
        }
        let cancelled = false;
        getSchool(schoolId).then((s) => { if (!cancelled) setSchool(s); });
        return () => { cancelled = true; };
    }, [schoolId]);

    const login = async (email: string, password: string) => {
        setIsLoading(true);
        try {
            const result = await loginUser(email, password);
            if (result.error) return { error: result.error };
            return {};
        } catch (e) {
            return { error: 'Ocurrió un error inesperado' };
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleWeb = async () => {
        setIsLoading(true);
        try {
            const result = await loginWithGoogleWeb();
            if (result.error) return { error: result.error };
            return {};
        } catch (e) {
            return { error: 'Error inesperado con Google' };
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleNative = async (idToken: string) => {
        setIsLoading(true);
        try {
            const result = await loginWithGoogleNative(idToken);
            if (result.error) return { error: result.error };
            return {};
        } catch (e) {
            return { error: 'Error inesperado con Google' };
        } finally {
            setIsLoading(false);
        }
    };

    const register = async (email: string, password: string, displayName: string) => {
        setIsLoading(true);
        try {
            const result = await registerUser(email, password, displayName);
            if (result.error) return { error: result.error };
            return {};
        } catch (e) {
            return { error: 'Ocurrió un error inesperado' };
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        // Antes de cerrar sesión: las reglas solo dejan borrar el token a su dueño
        if (user) await unregisterPushToken(user.id);
        await logoutUser();
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{
            user,
            school,
            access,
            isLoading,
            login,
            loginWithGoogleWeb: handleGoogleWeb,
            loginWithGoogleNative: handleGoogleNative,
            register,
            logout
        }}>
            {children}
        </AuthContext.Provider>
    );
}
