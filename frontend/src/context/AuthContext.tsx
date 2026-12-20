import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  fetchMe,
  getAuthToken,
  loginUser,
  registerCitizen,
  setAuthToken,
} from "../api/client";
import type { UserPublic, UserRole } from "../types/issue";

export type { UserRole };

interface AuthContextValue {
  user: UserPublic | null;
  session: UserPublic | null; // alias for compatibility with existing navbars
  loading: boolean;
  login: (
    identifier: string,
    password: string,
    portal?: "citizen" | "authority"
  ) => Promise<UserPublic>;
  register: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<UserPublic>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getAuthToken()));

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    fetchMe()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        setAuthToken(null);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (identifier: string, password: string, portal?: "citizen" | "authority") => {
      const res = await loginUser(identifier, password, portal);
      setAuthToken(res.accessToken);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      const res = await registerCitizen(email, password, displayName);
      setAuthToken(res.accessToken);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const signOut = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      session: user,
      loading,
      login,
      register,
      signOut,
    }),
    [user, loading, login, register, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
