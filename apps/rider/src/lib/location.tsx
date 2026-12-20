import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import { ApiError } from '@mealdirect/core';
import { putRiderLocation, stopRiderLocation } from '@mealdirect/core/rider';

/**
 * Live GPS for dispatch and the admin live map. While the rider is online and
 * the app is open, the phone's position goes to PUT /rider/location about
 * every 15 seconds. The backend answers 409 when the rider is off shift with
 * no open delivery: sending pauses and retries later. Going offline sends
 * DELETE /rider/location so the map drops the pin.
 */

export type ShareState = 'off' | 'starting' | 'sharing' | 'paused' | 'denied' | 'error';
type Ctx = { state: ShareState; lastSentAt: Date | null; message: string | null; retry: () => void };

const LocationCtx = createContext<Ctx>({ state: 'off', lastSentAt: null, message: null, retry: () => {} });
export const useLocationShare = () => useContext(LocationCtx);

const SEND_EVERY_MS = 15_000;
const PAUSE_ON_409_MS = 120_000;

export function LocationShareProvider({ active, children }: { active: boolean; children: ReactNode }) {
  const [state, setState] = useState<ShareState>('off');
  const [lastSentAt, setLastSentAt] = useState<Date | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const lastSend = useRef(0);
  const pausedUntil = useRef(0);
  const wasActive = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  const retry = useCallback(() => {
    pausedUntil.current = 0;
    setNonce((n) => n + 1);
  }, []);

  // Rider went offline: clear the pin once.
  useEffect(() => {
    if (active) {
      wasActive.current = true;
      return;
    }
    setState('off');
    setMessage(null);
    if (wasActive.current) {
      wasActive.current = false;
      void stopRiderLocation().catch(() => undefined);
    }
  }, [active]);

  useEffect(() => {
    if (!active || !foreground || Platform.OS === 'web') return;
    let cancelled = false;
    let sub: Location.LocationSubscription | null = null;
    // Some phones stop firing watch updates while the rider stands still.
    // A heartbeat keeps the pin fresh so dispatch does not think they vanished.
    const heartbeat = setInterval(() => {
      if (Date.now() - lastSend.current < SEND_EVERY_MS + 10_000) return;
      void Location.getLastKnownPositionAsync({ maxAge: 60_000 })
        .then((loc) => loc ?? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))
        .then((loc) => { if (loc && !cancelled) return send(loc); })
        .catch(() => undefined);
    }, SEND_EVERY_MS);

    const send = async (loc: Location.LocationObject) => {
      const now = Date.now();
      if (now < pausedUntil.current || now - lastSend.current < SEND_EVERY_MS - 1000) return;
      lastSend.current = now;
      const { latitude, longitude, accuracy, heading, speed } = loc.coords;
      try {
        await putRiderLocation({
          latitude,
          longitude,
          accuracyMeters: accuracy != null ? Math.max(0, Math.round(accuracy)) : undefined,
          headingDegrees: heading != null && heading >= 0 ? Math.round(heading) % 360 : undefined,
          speedMps: speed != null && speed >= 0 ? speed : undefined,
          recordedAt: new Date(loc.timestamp || now).toISOString(),
        });
        if (cancelled) return;
        setLastSentAt(new Date());
        setState('sharing');
        setMessage(null);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 409) {
          pausedUntil.current = Date.now() + PAUSE_ON_409_MS;
          setState('paused');
          setMessage('Location sharing starts when you are on shift or have an open delivery.');
        } else if (e instanceof ApiError && e.status === 403) {
          pausedUntil.current = Date.now() + 10 * PAUSE_ON_409_MS;
          setState('paused');
          setMessage('Location sharing opens once your rider account is verified and active.');
        } else {
          setState('error');
          setMessage(e instanceof Error ? e.message : 'Could not send your location.');
        }
      }
    };

    (async () => {
      setState('starting');
      const perm = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (!perm.granted) {
        setState('denied');
        setMessage('Allow location so dispatch can see where you are. Android settings › Apps › MD Rider › Permissions.');
        return;
      }
      const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
      if (!servicesOn) {
        setState('denied');
        setMessage('Turn on your phone location (GPS) to share your position.');
        return;
      }
      const first = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
      if (first && !cancelled) {
        lastSend.current = 0;
        await send(first);
      }
      if (cancelled) return;
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: SEND_EVERY_MS, distanceInterval: 0 },
        (loc) => void send(loc),
      );
      if (cancelled) sub.remove();
    })().catch((e) => {
      if (!cancelled) {
        setState('error');
        setMessage(e instanceof Error ? e.message : 'Location failed to start.');
      }
    });

    return () => {
      cancelled = true;
      clearInterval(heartbeat);
      sub?.remove();
    };
  }, [active, foreground, nonce]);

  return <LocationCtx.Provider value={{ state, lastSentAt, message, retry }}>{children}</LocationCtx.Provider>;
}
