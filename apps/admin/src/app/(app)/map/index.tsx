import type React from 'react';
import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { MapPin, Store, X } from 'lucide-react-native';
import type { MapPoint } from '@mealdirect/core/admin';
import {
  Button, ButtonRow, Card, Empty, Loading, Muted, Screen, Segmented, Stat, StatGrid, Txt,
  fonts, radius, space, useAction, usePrompt, useTheme, useToast,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { CampusPicker } from '@/components/CampusPicker';
import { mapHtml } from '@/components/map/mapHtml';
import {
  RIDER_REFRESH_MS, RIDER_STATE_COLOR, RIDER_STATE_LABEL, countByState, isPinned, lastSeenLabel,
  parseCoordinates, riderState, round6, sortPoints, sortRiders,
} from '@/lib/map';

type Tab = 'riders' | 'pins';
type WebViewHandle = { injectJavaScript: (js: string) => void };
// The class typings in react-native-webview 14 trip React 19's JSX checks; the runtime is fine.
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

export default function LiveMap() {
  const api = useAdminApi();
  const { scopeCampusId, campusName, can } = useAdmin();
  const { c } = useTheme();
  const toast = useToast();
  const prompt = usePrompt();
  const canPin = can('map.pin');
  const web = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [tab, setTab] = useState<Tab>('riders');
  const [selected, setSelected] = useState<string | null>(null);
  const [placing, setPlacing] = useState<MapPoint | null>(null);
  const [now, setNow] = useState(() => new Date());

  const ridersQ = useQuery({
    queryKey: ['map-riders', scopeCampusId],
    queryFn: () => api.getRiderPositions({ campusId: scopeCampusId ?? undefined }),
    refetchInterval: RIDER_REFRESH_MS,
    staleTime: 0,
  });
  const pointsQ = useQuery({
    queryKey: ['map-points', scopeCampusId],
    queryFn: () => api.getMapPoints(scopeCampusId as string),
    enabled: scopeCampusId !== null,
  });

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  const riders = useMemo(() => sortRiders(ridersQ.data?.data ?? []), [ridersQ.data]);
  const points = useMemo(() => sortPoints(pointsQ.data?.data ?? []), [pointsQ.data]);
  const counts = useMemo(() => countByState(riders), [riders]);
  const pinnedCount = points.filter(isPinned).length;

  const setPin = useAction(
    (a: { point: MapPoint; coords: { latitude: number; longitude: number } }) =>
      api.setMapPoint(a.point.kind, a.point.id, a.coords),
    { invalidate: [['map-points', scopeCampusId]], onSuccess: (r) => toast.success(`Pinned ${r.data.name}.`) },
  );
  const clearPin = useAction((p: MapPoint) => api.clearMapPoint(p.kind, p.id), {
    invalidate: [['map-points', scopeCampusId]],
    success: 'Pin removed.',
  });

  // Push the current state into the Leaflet page.
  const html = useMemo(() => mapHtml(c.scheme === 'dark'), [c.scheme]);
  const payload = useMemo(
    () =>
      JSON.stringify({
        placing: !!placing,
        selected,
        fitKey: scopeCampusId ?? 'all',
        points,
        riders: riders.map((r) => {
          const st = riderState(r);
          return {
            riderId: r.riderId,
            displayName: r.displayName,
            latitude: r.latitude,
            longitude: r.longitude,
            color: RIDER_STATE_COLOR[st],
            label: RIDER_STATE_LABEL[st],
            open: r.openAssignmentCount,
            seen: lastSeenLabel(r.recordedAt, now),
          };
        }),
      }),
    [placing, selected, scopeCampusId, points, riders, now],
  );
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    web.current?.injectJavaScript(`window.mdUpdate && window.mdUpdate(${payload}); true;`);
  }, [ready, payload]);

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { type: string; latitude?: number; longitude?: number; riderId?: string };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'ready') setReady(true);
    else if (msg.type === 'error') setMapError(true);
    else if (msg.type === 'rider' && msg.riderId) {
      setSelected(msg.riderId);
      setTab('riders');
    } else if (msg.type === 'tap' && placing && msg.latitude != null && msg.longitude != null) {
      const point = placing;
      const coords = { latitude: round6(msg.latitude), longitude: round6(msg.longitude) };
      setPlacing(null);
      prompt({
        title: `Pin ${point.name} here?`,
        message: `${coords.latitude}, ${coords.longitude}`,
        noInput: true,
        confirmLabel: 'Save pin',
        onConfirm: () => setPin.run({ point, coords }),
      });
    }
  };

  const paste = (point: MapPoint) =>
    prompt({
      title: `Coordinates for ${point.name}`,
      message: 'Long-press the spot in Google Maps, copy the numbers, paste here.',
      placeholder: '7.6235, 5.2214',
      required: true,
      onConfirm: (text) => {
        const coords = parseCoordinates(text);
        if (!coords) toast.error('Could not read those coordinates. Use "latitude, longitude".');
        else setPin.run({ point, coords });
      },
    });

  const updated = ridersQ.dataUpdatedAt
    ? `Updated ${lastSeenLabel(new Date(ridersQ.dataUpdatedAt).toISOString(), now)}`
    : 'Loading…';

  return (
    <Screen refreshing={ridersQ.isRefetching} onRefresh={() => { ridersQ.refetch(); pointsQ.refetch(); }}>
      <Stack.Screen options={{ title: 'Live Map' }} />
      <Muted>
        {scopeCampusId ? `Riders at ${campusName(scopeCampusId)}` : 'Riders across all campuses'} · refreshes every{' '}
        {RIDER_REFRESH_MS / 1000}s · {updated}
      </Muted>
      <View style={{ marginVertical: space.sm }}>
        <CampusPicker />
      </View>

      <StatGrid>
        {(['delivering', 'available', 'stale'] as const).map((st) => (
          <Stat key={st} label={RIDER_STATE_LABEL[st]} value={String(counts[st])} />
        ))}
      </StatGrid>

      {placing && (
        <View style={[styles.banner, { backgroundColor: c.tones.warning.bg, borderColor: c.warning }]}>
          <Txt style={{ flex: 1, color: c.tones.warning.fg }}>
            Tap the map where <Txt style={{ fontFamily: fonts.bold, color: c.tones.warning.fg }}>{placing.name}</Txt> is.
          </Txt>
          <Pressable onPress={() => setPlacing(null)} hitSlop={10} accessibilityLabel="Cancel placing">
            <X size={18} color={c.tones.warning.fg} />
          </Pressable>
        </View>
      )}

      <View style={[styles.map, { borderColor: c.border, backgroundColor: c.surfaceAlt }]}>
        {Platform.OS === 'web' ? (
          createElement('iframe', { srcDoc: html, title: 'Live map', style: { border: 0, width: '100%', height: '100%' } })
        ) : (
          <WebView
            ref={web}
            originWhitelist={['*']}
            source={{ html, baseUrl: 'https://admin.mealdirectly.com' }}
            onMessage={onMessage}
            onLoadStart={() => setReady(false)}
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            nestedScrollEnabled
            style={{ backgroundColor: 'transparent' }}
          />
        )}
      </View>
      {mapError && <Muted style={{ color: c.danger }}>Map tiles could not load. Lists below still work.</Muted>}

      <View style={{ marginTop: space.md }}>
        <Segmented<Tab>
          options={[
            { value: 'riders', label: `Riders (${riders.length})` },
            { value: 'pins', label: `Pins (${pinnedCount}/${points.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      <View style={{ marginTop: space.md, gap: space.sm }}>
        {tab === 'riders' ? (
          ridersQ.isLoading ? (
            <Loading />
          ) : ridersQ.error ? (
            <Muted style={{ color: c.danger }}>{(ridersQ.error as Error).message}</Muted>
          ) : riders.length === 0 ? (
            <Empty text="No riders are sharing their location right now." />
          ) : (
            riders.map((r) => {
              const st = riderState(r);
              const on = r.riderId === selected;
              return (
                <Pressable key={r.riderId} onPress={() => setSelected(on ? null : r.riderId)}>
                  <Card style={on ? { borderColor: c.primary, borderWidth: 1.5 } : undefined}>
                    <View style={styles.row}>
                      <View style={[styles.dot, { backgroundColor: RIDER_STATE_COLOR[st] }]} />
                      <Txt style={{ flex: 1, fontFamily: fonts.semibold }} numberOfLines={1}>{r.displayName}</Txt>
                      <Muted>{lastSeenLabel(r.recordedAt, now)}</Muted>
                    </View>
                    <Muted style={{ marginLeft: 20, marginTop: 2 }}>
                      {RIDER_STATE_LABEL[st]}
                      {r.openAssignmentCount > 0 ? ` · ${r.openAssignmentCount} open` : ''}
                      {r.fleetPartnerName ? ` · ${r.fleetPartnerName}` : ''}
                      {r.phone ? ` · ${r.phone}` : ''}
                    </Muted>
                  </Card>
                </Pressable>
              );
            })
          )
        ) : scopeCampusId === null ? (
          <Empty text="Choose a campus above to see and set its map pins." />
        ) : pointsQ.isLoading ? (
          <Loading />
        ) : points.length === 0 ? (
          <Empty text="This campus has no locations or vendors yet." />
        ) : (
          points.map((p) => {
            const pinned = isPinned(p);
            const Icon = p.kind === 'vendor' ? Store : MapPin;
            return (
              <Card key={`${p.kind}:${p.id}`} style={placing?.id === p.id ? { borderColor: c.warning, borderWidth: 1.5 } : undefined}>
                <View style={styles.row}>
                  <Icon size={16} color={p.kind === 'vendor' ? '#ea580c' : '#7c3aed'} />
                  <Txt style={{ flex: 1, fontFamily: fonts.semibold }} numberOfLines={1}>{p.name}</Txt>
                  <Txt style={{ color: pinned ? c.success : c.warning, fontFamily: fonts.medium }}>
                    {pinned ? 'Pinned' : 'No pin'}
                  </Txt>
                </View>
                {canPin && (
                  <View style={{ marginTop: space.sm }}>
                    <ButtonRow>
                      <Button small variant="secondary" title={pinned ? 'Move' : 'Place on map'} onPress={() => setPlacing(p)} />
                      <Button small variant="ghost" title="Paste" onPress={() => paste(p)} />
                      {pinned && (
                        <Button small variant="ghost" title="Remove" disabled={clearPin.isPending}
                          onPress={() => prompt({ title: `Remove pin for ${p.name}?`, message: 'Places without a pin get no delivery ETA.', noInput: true, danger: true, confirmLabel: 'Remove', onConfirm: () => clearPin.run(p) })} />
                      )}
                    </ButtonRow>
                  </View>
                )}
              </Card>
            );
          })
        )}
      </View>

      <Muted style={{ marginTop: space.lg }}>
        Riders appear only while on shift or delivering. Pins drive delivery ETAs: places without a pin get no ETA.
      </Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: { height: 380, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, marginTop: space.md },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1, marginTop: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 0 },
});
