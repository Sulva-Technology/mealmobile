import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { formatTime } from '@mealdirect/core';
import { getAssignmentRoute } from '@mealdirect/core/rider';
import { Badge, Button, Card, Muted, Section, fonts, space, useTheme } from '@mealdirect/ui';
import { DetailScreen } from '@/components/common';
import { openMaps, openMapsAt, rqk } from '@/lib/rider';

const km = (m: number | null) => (m == null ? '—' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

export default function RouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  return (
    <DetailScreen title="Route" queryKey={rqk.route(id)} fetch={() => getAssignmentRoute(id)}>
      {(r) => (
        <>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ fontFamily: fonts.display, fontSize: 22, color: c.ink }}>{km(r.totalDistanceMeters)}</Text>
                <Muted>Total distance</Muted>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 22, color: c.ink }}>{r.finalEtaAt ? formatTime(r.finalEtaAt) : '—'}</Text>
                <Muted>Last drop-off ETA</Muted>
              </View>
            </View>
            <Muted style={{ marginTop: space.sm }}>
              {r.origin ? 'Estimated from your last shared location' : 'Go online so your location is shared, then ETAs get sharper.'} · straight-line estimate at {r.averageSpeedKmh} km/h.
            </Muted>
          </Card>
          <Section title={`Stops (${r.stops.length})`}>
            <View style={{ gap: space.sm }}>
              {r.stops.map((s) => (
                <Card key={`${s.sequence}-${s.name}`}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: s.type === 'pickup' ? c.accent : c.primary, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: c.white, fontFamily: fonts.bold }}>{s.sequence}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: fonts.semibold, color: c.ink }}>{s.name}</Text>
                      <Muted>
                        {km(s.legDistanceMeters)}
                        {s.etaAt ? ` · ETA ${formatTime(s.etaAt)}` : ''}
                        {s.orderNumbers.length ? ` · ${s.orderNumbers.map((n) => `#${n}`).join(', ')}` : ''}
                      </Muted>
                    </View>
                    <Badge label={s.type === 'pickup' ? 'Pickup' : 'Drop-off'} tone={s.type === 'pickup' ? 'warning' : 'info'} />
                  </View>
                  <View style={{ marginTop: space.sm }}>
                    <Button
                      small
                      variant="secondary"
                      title="Directions"
                      onPress={() => (s.latitude != null && s.longitude != null ? openMapsAt(s.latitude, s.longitude) : openMaps(s.name))}
                    />
                  </View>
                </Card>
              ))}
            </View>
          </Section>
        </>
      )}
    </DetailScreen>
  );
}
