import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import Constants from 'expo-constants';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@mealdirect/ui';
import {
  canPerform,
  createAdminApi,
  hasRole,
  type AdminAction,
  type AdminApi,
  type AdminRole,
  type AdminSession,
  type Campus,
} from '@mealdirect/core/admin';

export const API_URL: string =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? 'https://api.mealdirectly.com/v1';

export function useAdminApi(): AdminApi {
  const { http } = useAuth();
  return useMemo(() => createAdminApi(http), [http]);
}

type AdminCtx = {
  session?: AdminSession;
  isLoading: boolean;
  error: unknown;
  isSuperAdmin: boolean;
  campuses: Campus[];
  campusName: (id?: string | null) => string;
  /** Campus filter for scoped lists (null = all campuses, super admin only). */
  scopeCampusId: string | null;
  setScopeCampusId: (id: string | null) => void;
  can: (action: AdminAction) => boolean;
  hasAnyRole: (roles?: AdminRole[]) => boolean;
  refetch: () => void;
};

const Ctx = createContext<AdminCtx | null>(null);

export function useAdmin(): AdminCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const api = useAdminApi();
  const sessionQ = useQuery({ queryKey: ['session'], queryFn: () => api.getSession() });
  const campusesQ = useQuery({ queryKey: ['campuses'], queryFn: () => api.getCampuses({ limit: 100 }) });
  const [scope, setScope] = useState<string | null>(null);

  const session = sessionQ.data?.data;
  const isSuperAdmin = session?.role === 'super_admin';
  // campus_admin is locked to its own campus; super_admin defaults to all.
  const scopeCampusId = isSuperAdmin ? scope : session?.campusId ?? null;
  const campusData = campusesQ.data?.data;

  const value = useMemo<AdminCtx>(() => {
    const campuses = campusData ?? [];
    const names = new Map(campuses.map((c) => [c.id, c.name]));
    return {
      session,
      isLoading: sessionQ.isLoading,
      error: sessionQ.error,
      isSuperAdmin,
      campuses,
      campusName: (id) => (id ? names.get(id) ?? id.slice(0, 8) : '—'),
      scopeCampusId,
      setScopeCampusId: setScope,
      can: (action) => canPerform(session, action),
      hasAnyRole: (roles) => hasRole(session, roles),
      refetch: () => {
        void sessionQ.refetch();
        void campusesQ.refetch();
      },
    };
  }, [session, sessionQ, campusesQ, isSuperAdmin, campusData, scopeCampusId]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
