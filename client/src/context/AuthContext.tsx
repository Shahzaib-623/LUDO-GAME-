import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useSettings } from './SettingsContext';

export interface AuthUserStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  captures: number;
}

export interface AuthUser {
  id: string;
  username: string;
  avatar: string;
  isGuest: boolean;
  stats: AuthUserStats;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, avatar: string) => Promise<void>;
  loginAsGuest: (username?: string, avatar?: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const TOKEN_KEY = 'ludo_auth_token';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { updateSettings } = useSettings();
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(token));

  const applyAuth = useCallback(
    (newToken: string, newUser: AuthUser) => {
      setToken(newToken);
      setUser(newUser);
      try {
        localStorage.setItem(TOKEN_KEY, newToken);
      } catch {
        // ignore
      }
      updateSettings({ playerName: newUser.username, playerAvatar: newUser.avatar });
    },
    [updateSettings],
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        logout();
        return;
      }
      const data = (await res.json()) as { user: AuthUser };
      setUser(data.user);
    } catch {
      // keep offline state if server unreachable
    } finally {
      setLoading(false);
    }
  }, [logout, token]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const login = async (username: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const body = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
    if (!res.ok || !body.token || !body.user) {
      throw new Error(body.error ?? 'Login failed');
    }
    applyAuth(body.token, body.user);
  };

  const register = async (username: string, password: string, avatar: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, avatar }),
    });
    const body = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
    if (!res.ok || !body.token || !body.user) {
      throw new Error(body.error ?? 'Registration failed');
    }
    applyAuth(body.token, body.user);
  };

  const loginAsGuest = async (username?: string, avatar?: string) => {
    const res = await fetch('/api/auth/guest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, avatar }),
    });
    const body = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
    if (!res.ok || !body.token || !body.user) {
      throw new Error(body.error ?? 'Guest login failed');
    }
    applyAuth(body.token, body.user);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, loginAsGuest, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
