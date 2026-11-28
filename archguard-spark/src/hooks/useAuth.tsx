import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { API_URL } from "@/lib/api";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

const KEY = "archguard.auth.user";

interface AuthCtx {
  user: AuthUser | null;
  authenticated: boolean;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: () => void;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>({
  user: null,
  authenticated: false,
  ready: false,
  login: async () => {},
  register: async () => {},
  googleLogin: () => {
    window.location.href = `${API_URL}/auth/google`;
  },
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [ready, setReady] = useState(false);
  const authMutationVersion = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const requestVersion = authMutationVersion.current;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) setUser(JSON.parse(raw) as AuthUser);
    } catch {
      /* ignore */
    }

    // Google OAuth returns to the app with the API session cookie. Refresh the
    // local account from the API session before treating this browser as signed in.
    void fetch(`${API_URL}/api/me`, { credentials: "include" })
      .then(async (response) => {
        if (cancelled || requestVersion !== authMutationVersion.current) return null;
        if (!response.ok) {
          if (!cancelled && response.status === 401) {
            setUser(null);
            setAuthenticated(false);
            window.localStorage.removeItem(KEY);
          }
          return null;
        }
        return response.json() as Promise<{ user?: { id: string; username?: string; name?: string; email?: string } }>;
      })
      .then((data) => {
        if (cancelled || requestVersion !== authMutationVersion.current) return;
        const account = data?.user;
        if (!account) {
          setUser(null);
          setAuthenticated(false);
          window.localStorage.removeItem(KEY);
          return;
        }
        const next = {
          id: account.id,
          name: account.username ?? account.name ?? account.email,
          email: account.email ?? "",
        };
        setUser(next);
        setAuthenticated(true);
        window.localStorage.setItem(KEY, JSON.stringify(next));
      })
      .catch(() => {
        if (!cancelled && requestVersion === authMutationVersion.current) setAuthenticated(false);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: AuthUser | null) => {
    authMutationVersion.current += 1;
    setUser(next);
    setAuthenticated(Boolean(next));
    if (next) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: email, email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Incorrect email or password.");
      }

      persist({
        id: data.user.id,
        name: data.user.username,
        email: data.user.email ?? email,
      });
    },
    [persist],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await fetch(`${API_URL}/api/signup`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: email, email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Registration failed.");
      }

      persist({ id: data.user.id, name: data.user.username, email: data.user.email ?? email });
    },
    [persist],
  );

  const googleLogin = useCallback(() => {
    window.location.href = `${API_URL}/auth/google`;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${API_URL}/api/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // ignore logout errors to keep UX smooth
    }
    persist(null);
  }, [persist]);

  const value = useMemo(
    () => ({ user, authenticated, ready, login, register, googleLogin, logout }),
    [user, authenticated, ready, login, register, googleLogin, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
