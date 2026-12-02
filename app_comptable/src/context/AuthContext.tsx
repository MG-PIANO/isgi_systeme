import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import {
  type ComptableLevel,
  fetchComptableRolesMap,
  resolveComptableLevel
} from '../services/comptableRoleService';
import { supabase } from '../db/supabaseClient';

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

export type LogoutReason = 'manual' | 'inactivity' | null;

interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  comptableLevel?: ComptableLevel;
  location?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (user: User, token: string) => void;
  logout: (reason?: 'manual' | 'inactivity') => void;
  isAuthenticated: boolean;
  comptableLevel: ComptableLevel;
  isPrincipal: boolean;
  refreshUserRole: () => Promise<void>;
  logoutReason: LogoutReason;
  clearLogoutReason: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function clearLegacySessionStorage() {
  try {
    localStorage.removeItem('isgi_user');
    localStorage.removeItem('isgi_token');
    sessionStorage.removeItem('isgi_user');
    sessionStorage.removeItem('isgi_token');
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Session strictement en mémoire : demande le mot de passe à chaque ouverture
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [logoutReason, setLogoutReason] = useState<LogoutReason>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const clearLogoutReason = useCallback(() => {
    setLogoutReason(null);
  }, []);

  const logout = useCallback((reason: 'manual' | 'inactivity' = 'manual') => {
    setUser(null);
    setToken(null);
    setLogoutReason(reason);
    clearLegacySessionStorage();
    supabase.auth.signOut().catch(() => {});
  }, []);

  const refreshUserRole = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [rolesMap, profileRes] = await Promise.all([
        fetchComptableRolesMap(),
        supabase.from('utilisateurs').select('role').eq('id', user.id).maybeSingle()
      ]);

      const remoteRole = profileRes.data?.role || user.role;
      const computedLevel = resolveComptableLevel(
        remoteRole,
        user.id,
        user.email,
        undefined,
        rolesMap
      );

      if (computedLevel !== user.comptableLevel || remoteRole !== user.role) {
        const updatedUser: User = {
          ...user,
          role: remoteRole,
          comptableLevel: computedLevel
        };
        setUser(updatedUser);
      }
    } catch {
      // ignore offline role refresh errors
    }
  }, [user]);

  // Au démarrage de l'application, purger toute session résiduelle pour exiger le mot de passe
  useEffect(() => {
    clearLegacySessionStorage();
    supabase.auth.signOut().catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.id) {
      refreshUserRole();
    }
  }, [user?.id]);

  // Détection d'inactivité : verrouillage automatique après 10 minutes sans activité
  useEffect(() => {
    if (!user) return;

    lastActivityRef.current = Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastThrottle = 0;

    const resetTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        logout('inactivity');
      }, INACTIVITY_TIMEOUT_MS);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastThrottle < 1000) return;
      lastThrottle = now;
      lastActivityRef.current = now;
      resetTimer();
    };

    const checkInactivity = () => {
      if (Date.now() - lastActivityRef.current >= INACTIVITY_TIMEOUT_MS) {
        logout('inactivity');
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        checkInactivity();
      }
    };

    resetTimer();

    const events: Array<keyof WindowEventMap> = [
      'mousedown',
      'mousemove',
      'keydown',
      'scroll',
      'touchstart',
      'click',
      'wheel',
      'pointerdown'
    ];
    events.forEach(ev => window.addEventListener(ev, handleActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    const intervalId = setInterval(checkInactivity, 15000);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      clearInterval(intervalId);
      events.forEach(ev => window.removeEventListener(ev, handleActivity));
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [user, logout]);

  const login = (newUser: User, newToken: string) => {
    const resolvedLevel =
      newUser.comptableLevel ||
      resolveComptableLevel(newUser.role, newUser.id, newUser.email);
    const enrichedUser: User = {
      ...newUser,
      comptableLevel: resolvedLevel
    };
    clearLegacySessionStorage();
    try {
      localStorage.setItem('isgi_last_email', newUser.email);
    } catch {
      // ignore storage errors
    }
    lastActivityRef.current = Date.now();
    setLogoutReason(null);
    setUser(enrichedUser);
    setToken(newToken);
  };

  const comptableLevel: ComptableLevel =
    user?.comptableLevel ||
    resolveComptableLevel(user?.role, user?.id, user?.email);
  const isPrincipal = comptableLevel === 'principal';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        isAuthenticated: !!user,
        comptableLevel,
        isPrincipal,
        refreshUserRole,
        logoutReason,
        clearLogoutReason
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
