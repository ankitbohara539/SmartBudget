'use client';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAccessToken } from '@/src/lib/api/client';
import type { User } from '@/src/types';
interface AuthContextValue {
  user: User | null;
  restoring: boolean;
  login(email: string, password: string): Promise<void>;
  register(fullName: string, email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  setUser(user: User): void;
}
const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(true);
  useEffect(() => {
    api
      .post('/auth/refresh')
      .then(({ data }) => {
        setAccessToken(data.access_token);
        setUser(data.user);
      })
      .catch(() => {
        setAccessToken(null);
        setUser(null);
      })
      .finally(() => setRestoring(false));
  }, []);
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      restoring,
      async login(email, password) {
        const { data } = await api.post('/auth/login', {
          email: email.trim().toLowerCase(),
          password,
        });
        queryClient.clear();
        setAccessToken(data.access_token);
        setUser(data.user);
      },
      async register(fullName, email, password) {
        const { data } = await api.post('/auth/register', {
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        queryClient.clear();
        setAccessToken(data.access_token);
        setUser(data.user);
      },
      async logout() {
        try {
          await api.post('/auth/logout');
        } finally {
          queryClient.clear();
          setAccessToken(null);
          setUser(null);
        }
      },
      setUser,
    }),
    [queryClient, user, restoring],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
