import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ensureCsrf } from "../lib/api";
import type { Me } from "../types";

interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  display_name?: string;
}

interface AuthContextValue {
  me: Me | undefined;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await api.get("/auth/me/")).data,
    staleTime: 15_000,
  });

  useEffect(() => {
    ensureCsrf();
  }, []);

  const login = useCallback(
    async (identifier: string, password: string) => {
      await api.post("/auth/login/", { identifier, password });
      await queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      await api.post("/auth/register/", payload);
      await queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await api.post("/auth/logout/");
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      me: data,
      loading: isLoading,
      isAuthenticated: Boolean(data?.authenticated),
      isAdmin: Boolean(data?.is_admin),
      login,
      register,
      logout,
      refresh,
    }),
    [data, isLoading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function useActorName(): string {
  const { me } = useAuth();
  return me?.user?.display_name || me?.guest?.display_name || "Guest";
}