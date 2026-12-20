import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import * as SecureStoreNative from 'expo-secure-store';
import { darkPalette, lightPalette, type Palette } from './theme';

export type ThemeMode = 'system' | 'light' | 'dark';

type ThemeCtx = { c: Palette; mode: ThemeMode; setMode: (m: ThemeMode) => void };

const Ctx = createContext<ThemeCtx>({ c: lightPalette, mode: 'system', setMode: () => {} });
const KEY = 'md_theme_mode';

const store =
  Platform.OS === 'web'
    ? {
        get: async () => globalThis.localStorage?.getItem(KEY) ?? null,
        set: async (v: string) => globalThis.localStorage?.setItem(KEY, v),
      }
    : { get: () => SecureStoreNative.getItemAsync(KEY), set: (v: string) => SecureStoreNative.setItemAsync(KEY, v) };

/** Light / dark / follow-phone theme, remembered on the device (like the web toggle). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    void store.get().then((v) => {
      if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
    });
  }, []);

  const value = useMemo<ThemeCtx>(() => {
    const dark = mode === 'dark' || (mode === 'system' && system === 'dark');
    return {
      c: dark ? darkPalette : lightPalette,
      mode,
      setMode: (m) => {
        setModeState(m);
        void store.set(m);
      },
    };
  }, [mode, system]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}

/**
 * Builds a StyleSheet from the active palette, cached per palette so each
 * screen pays for it once per theme.
 */
type StylesInput = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends StylesInput>(factory: (c: Palette) => S & StylesInput) {
  const cache = new Map<Palette, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const { c } = useTheme();
    let s = cache.get(c);
    if (!s) {
      s = StyleSheet.create(factory(c)) as Readonly<S>;
      cache.set(c, s);
    }
    return s;
  };
}
