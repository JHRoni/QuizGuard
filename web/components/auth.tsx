'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Portal, User } from '@/lib/types';
import { PageLoader } from './ui';

interface AuthValue {
  portal: Portal;
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthCtx = createContext<AuthValue | null>(null);

export function AuthProvider({ portal, children }: { portal: Portal; children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      const d = await api<{ user: User | null }>(`/auth/${portal}/me`);
      setUser(d.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [portal]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await api(`/auth/${portal}/logout`, { method: 'POST' }).catch(() => {});
    setUser(null);
    router.replace(`/${portal}/login`);
  }, [portal, router]);

  return <AuthCtx.Provider value={{ portal, user, loading, refresh, logout }}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth must be inside AuthProvider');
  return v;
}

/** Renders children only for a signed-in user of this portal; otherwise sends them to the login page. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, portal } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !user) router.replace(`/${portal}/login`);
  }, [loading, user, portal, router]);
  if (loading || !user) return <PageLoader label="Checking your session…" />;
  return <>{children}</>;
}
