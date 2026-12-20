import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import * as SecureStoreNative from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {
  createHttpClient,
  toTokenPair,
  ApiError,
  type AuthTokensResponse,
  type HttpClient,
  type TokenPair,
} from '@mealdirect/core';

/** Which backend login an app uses: POST /auth/<role>/login. */
export type AppRole = 'admin' | 'vendor' | 'rider' | 'customer';

type Status = 'loading' | 'signedOut' | 'signedIn';

type StoredUser = { id: string; email?: string | null };

type AuthCtx = {
  status: Status;
  user: StoredUser | null;
  http: HttpClient;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /**
   * Take the tokens from a signup or accept-invite response. Returns false when
   * the response carries no session (the email must be confirmed first).
   */
  adoptSession: (data: AuthTokensResponse, email: string) => Promise<boolean>;
  /** Force a token refresh, e.g. after onboarding adds a vendor or rider claim. */
  refreshNow: () => Promise<boolean>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

// Tokens live in the Android Keystore-backed SecureStore, never AsyncStorage.
// The web build (dev previews only) has no keystore, so it uses localStorage.
const SecureStore =
  Platform.OS === 'web'
    ? {
        getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        setItemAsync: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        deleteItemAsync: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : SecureStoreNative;

const keys = (role: AppRole) => ({
  access: `md_${role}_access`,
  refresh: `md_${role}_refresh`,
  expires: `md_${role}_expires`,
  user: `md_${role}_user`,
});

export function AuthProvider({
  role,
  baseUrl,
  children,
  onSignedOut,
}: {
  role: AppRole;
  baseUrl: string;
  children: ReactNode;
  /** Clear caches etc. when the session ends. */
  onSignedOut?: () => void;
}) {
  const k = keys(role);
  const tokensRef = useRef<TokenPair | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<StoredUser | null>(null);
  const onSignedOutRef = useRef(onSignedOut);
  onSignedOutRef.current = onSignedOut;

  const persist = useCallback(
    async (t: TokenPair | null) => {
      tokensRef.current = t;
      if (t) {
        await SecureStore.setItemAsync(k.access, t.accessToken);
        await SecureStore.setItemAsync(k.refresh, t.refreshToken);
        if (t.expiresAt) await SecureStore.setItemAsync(k.expires, String(t.expiresAt));
        else await SecureStore.deleteItemAsync(k.expires);
      } else {
        await Promise.all([
          SecureStore.deleteItemAsync(k.access),
          SecureStore.deleteItemAsync(k.refresh),
          SecureStore.deleteItemAsync(k.expires),
          SecureStore.deleteItemAsync(k.user),
        ]);
      }
    },
    [k.access, k.refresh, k.expires, k.user],
  );

  const http = useMemo(
    () =>
      createHttpClient({
        baseUrl,
        getTokens: () => tokensRef.current,
        setTokens: persist,
        newIdempotencyKey: () => Crypto.randomUUID(),
        onSessionExpired: () => {
          setUser(null);
          setStatus('signedOut');
          onSignedOutRef.current?.();
        },
      }),
    [baseUrl, persist],
  );

  // Restore a saved session on launch.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [access, refresh, expires, userJson] = await Promise.all([
          SecureStore.getItemAsync(k.access),
          SecureStore.getItemAsync(k.refresh),
          SecureStore.getItemAsync(k.expires),
          SecureStore.getItemAsync(k.user),
        ]);
        if (!alive) return;
        if (access && refresh) {
          tokensRef.current = { accessToken: access, refreshToken: refresh, expiresAt: expires ? Number(expires) : undefined };
          setUser(userJson ? (JSON.parse(userJson) as StoredUser) : null);
          setStatus('signedIn');
        } else {
          setStatus('signedOut');
        }
      } catch {
        if (alive) setStatus('signedOut');
      }
    })();
    return () => {
      alive = false;
    };
  }, [k.access, k.refresh, k.expires, k.user]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await http.publicPost<AuthTokensResponse>(`/auth/${role}/login`, { email: email.trim(), password });
      const pair = toTokenPair(data);
      if (!pair) throw new ApiError(data?.message || 'Login response missing tokens.', 'NO_TOKENS', 502);
      await persist(pair);
      const u: StoredUser | null = data.user ? { id: data.user.id, email: data.user.email ?? email.trim() } : null;
      if (u) await SecureStore.setItemAsync(k.user, JSON.stringify(u));
      setUser(u);
      setStatus('signedIn');
    },
    [http, role, persist, k.user],
  );

  const adoptSession = useCallback(
    async (data: AuthTokensResponse, email: string) => {
      const pair = toTokenPair(data);
      if (!pair) return false;
      await persist(pair);
      const u: StoredUser | null = data.user ? { id: data.user.id, email: data.user.email ?? email.trim() } : null;
      if (u) await SecureStore.setItemAsync(k.user, JSON.stringify(u));
      setUser(u);
      setStatus('signedIn');
      return true;
    },
    [persist, k.user],
  );

  const refreshNow = useCallback(async () => (await http.refresh()) === 'ok', [http]);

  const logout = useCallback(async () => {
    try {
      if (tokensRef.current) await http.request('/auth/logout', { method: 'POST' });
    } catch {
      /* best effort: local sign-out happens regardless */
    }
    await persist(null);
    setUser(null);
    setStatus('signedOut');
    onSignedOutRef.current?.();
  }, [http, persist]);

  const value = useMemo<AuthCtx>(
    () => ({ status, user, http, login, logout, adoptSession, refreshNow }),
    [status, user, http, login, logout, adoptSession, refreshNow],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
