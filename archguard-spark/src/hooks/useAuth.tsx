import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { API_URL } from "@/lib/api";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  alias?: string;
  initial: string;
};

type AuthUserInput = {
  id: string;
  name?: string | null;
  username?: string | null;
  alias?: string | null;
  email?: string | null;
  initial?: string | null;
};

function normalizeAuthUser(input: AuthUserInput): AuthUser {
  const email = input.email?.trim() ?? "";
  const candidateName = input.name?.trim() || input.username?.trim() || "";
  const name = candidateName.toLowerCase() === email.toLowerCase() ? "" : candidateName;
  const alias = input.alias?.trim() || undefined;
  const initial = (alias?.[0] ?? name[0] ?? email[0] ?? "?").toUpperCase();

  return { id: input.id, name, alias, email, initial };
}

function getAuthUserDisplayName(user: AuthUser | null | undefined): string {
  if (!user) return "";
  const alias = user.alias?.trim();
  const name = user.name.trim();
  const emailLocalPart = user.email.trim().split("@")[0];
  return alias || name || emailLocalPart || user.initial.trim();
}

const KEY = "archguard.auth.user";
const LAST_USER_KEY = "archguard.auth.lastUser";

interface AuthCtx {
  user: AuthUser | null;
  displayName: string;
  authenticated: boolean;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: () => void;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>({
  user: null,
  displayName: "",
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
      if (raw) {
        const cached = JSON.parse(raw) as Partial<AuthUser>;
        if (typeof cached.id === "string") {
          const normalized = normalizeAuthUser({
            id: cached.id,
            name: cached.name,
            alias: cached.alias,
            email: cached.email,
          });
          setUser(normalized);
          window.localStorage.setItem(KEY, JSON.stringify(normalized));
          window.localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: normalized.id }));
        }
      }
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
        return response.json() as Promise<{
          user?: {
            id: string;
            username?: string;
            name?: string;
            alias?: string;
            email?: string;
          };
        }>;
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
        const next = normalizeAuthUser({
          id: account.id,
          name: account.name ?? account.username,
          alias: account.alias,
          email: account.email,
        });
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
    if (next) {
      window.localStorage.setItem(KEY, JSON.stringify(next));
      window.localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: next.id }));
    } else {
      window.localStorage.removeItem(KEY);
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: email, email, password, name }),
      });

      const data = (await response.json()) as {
        message?: string;
        user?: AuthUserInput;
      };
      if (!response.ok) {
        throw new Error(data.message || "Incorrect email or password.");
      }
      if (!data.user) throw new Error("The sign-in response did not include an account.");
      persist(normalizeAuthUser({ ...data.user, email: data.user.email ?? email }));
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

      const data = (await response.json()) as {
        message?: string;
        user?: AuthUserInput;
      };
      if (!response.ok) {
        throw new Error(data.message || "Registration failed.");
      }
      if (!data.user) throw new Error("The registration response did not include an account.");
      persist(normalizeAuthUser({ ...data.user, email: data.user.email ?? email }));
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
    () => ({
      user,
      displayName: getAuthUserDisplayName(user),
      authenticated,
      ready,
      login,
      register,
      googleLogin,
      logout,
    }),
    [user, authenticated, ready, login, register, googleLogin, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
