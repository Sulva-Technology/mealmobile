import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, Platform, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button } from './components';
import { colors, fonts, font, space } from './theme';

/**
 * Locks the app behind fingerprint / face / device PIN.
 * - Locks on launch and whenever the app has been in the background longer
 *   than `graceMs`.
 * - Falls back to the device PIN/pattern when biometrics fail or are absent.
 * - If the phone has no screen lock at all, the app explains that one is
 *   required instead of silently letting anyone in.
 */
export function BiometricGate({
  enabled,
  children,
  graceMs = 30_000,
  appName,
  logo,
}: {
  /** Only gate when signed in; the login screen stays reachable. */
  enabled: boolean;
  children: ReactNode;
  graceMs?: number;
  appName: string;
  logo?: ImageSourcePropType;
}) {
  const [locked, setLocked] = useState(enabled);
  const [noLock, setNoLock] = useState(false);
  const [busy, setBusy] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        setNoLock(true);
        return;
      }
      setNoLock(false);
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: `Unlock ${appName}`,
        promptSubtitle: 'Confirm it is you',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
        requireConfirmation: false,
      });
      if (result.success) setLocked(false);
    } finally {
      setBusy(false);
    }
  }, [appName, busy]);

  // Lock whenever the session starts.
  useEffect(() => {
    setLocked(enabled);
  }, [enabled]);

  useEffect(() => {
    if (enabled && locked && Platform.OS !== 'web') void unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, locked]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (!enabled) return;
      if (state === 'background') backgroundedAt.current = Date.now();
      if (state === 'active' && backgroundedAt.current) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (away > graceMs) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [enabled, graceMs]);

  // Web previews have no biometrics; the gate exists for the phone apps.
  if (!enabled || !locked || Platform.OS === 'web') return <>{children}</>;

  return (
    <View style={s.wrap}>
      {logo ? <Image source={logo} style={s.logo} resizeMode="contain" /> : null}
      <Text style={s.title}>{appName} is locked</Text>
      <Text style={s.body}>
        {noLock
          ? 'Set a screen lock (fingerprint, face, PIN or pattern) in your phone settings, then tap Unlock.'
          : 'Use your fingerprint, face or phone PIN to continue.'}
      </Text>
      <Button title="Unlock" variant="secondary" onPress={unlock} loading={busy} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  logo: { width: 96, height: 96, marginBottom: space.xl, borderRadius: 20 },
  title: { color: colors.white, fontSize: font.xl, fontFamily: fonts.display, marginBottom: space.sm },
  body: { color: '#D7EBE3', fontSize: font.md, fontFamily: fonts.regular, textAlign: 'center', marginBottom: space.xl, lineHeight: 22 },
});
