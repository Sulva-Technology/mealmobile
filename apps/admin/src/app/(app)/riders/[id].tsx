import { Linking, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatDateTime, formatKobo, titleize } from '@mealdirect/core';
import type { Rider } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Row, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function RiderDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can, campusName } = useAdmin();
  const prompt = usePrompt();
  const invalidate = [['rider', id], ['riders']];
  const assignments = useQuery({ queryKey: ['rider', id, 'assignments'], queryFn: () => api.getRiderAssignments(id) });
  const settlements = useQuery({ queryKey: ['rider', id, 'settlements'], queryFn: () => api.getRiderSettlements(id) });

  const verify = useAction(() => api.verifyRider(id), { invalidate, success: 'Rider verified.' });
  const activate = useAction(() => api.activateRider(id), { invalidate, success: 'Rider activated.' });
  const suspend = useAction(() => api.suspendRider(id), { invalidate, success: 'Rider suspended.' });

  return (
    <Detail<Rider> title="Rider" queryKey={['rider', id]} fetch={() => api.getRider(id)}>
      {(r) => (
        <>
          <Card>
            <Text style={{ fontSize: 22, fontFamily: fonts.display, color: c.ink }}>{r.displayName}</Text>
            <Muted style={{ marginBottom: 8 }}>{r.campusId ? campusName(r.campusId) : 'Not onboarded'}</Muted>
            <ButtonRow>
              <Badge status={r.status} />
              <Badge status={r.available ? 'available' : 'neutral'} label={r.available ? 'On shift' : 'Off shift'} />
            </ButtonRow>
          </Card>
          <Section title="Details">
            <Card>
              <KV label="Phone" value={r.phone ?? '—'} />
              <KV label="Verified" value={formatDateTime(r.verifiedAt)} />
              <KV label="Joined" value={formatDateTime(r.createdAt)} />
            </Card>
            {r.phone ? (
              <ButtonRow>
                <Button title="Call rider" variant="secondary" onPress={() => void Linking.openURL(`tel:${r.phone}`)} />
              </ButtonRow>
            ) : null}
          </Section>
          {can('rider.manage') && r.onboarded !== false ? (
            <Section title="Actions">
              <ButtonRow>
                {r.status !== 'verified' ? <Button title="Verify" loading={verify.isPending} onPress={() => verify.run()} /> : null}
                {r.status === 'suspended' || !r.active ? <Button title="Activate" variant="secondary" loading={activate.isPending} onPress={() => activate.run()} /> : null}
                {r.status !== 'suspended' ? (
                  <Button
                    title="Suspend"
                    variant="danger"
                    loading={suspend.isPending}
                    onPress={() =>
                      prompt({
                        title: `Suspend ${r.displayName}?`,
                        message: 'They will stop receiving deliveries.',
                        noInput: true,
                        danger: true,
                        confirmLabel: 'Suspend',
                        onConfirm: () => suspend.run(),
                      })
                    }
                  />
                ) : null}
              </ButtonRow>
            </Section>
          ) : null}
          {assignments.data?.data.length ? (
            <Section title="Recent assignments">
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {assignments.data.data.slice(0, 15).map((a) => (
                  <Row
                    key={a.id}
                    title={`Batch ${a.batchNumber}`}
                    subtitle={`${a.vendorDisplayName} · ${a.orderCount} orders`}
                    meta={formatDate(a.serviceDate)}
                    status={a.status}
                    onPress={() => router.push(`/batches/${a.batchId}`)}
                  />
                ))}
              </Card>
            </Section>
          ) : null}
          {settlements.data?.data.length ? (
            <Section title="Settlements">
              <Card>
                {settlements.data.data.slice(0, 10).map((st) => (
                  <KV key={st.id} label={`${formatDate(st.settlementDate)} · ${titleize(st.status)}`} value={formatKobo(st.payableKobo)} />
                ))}
              </Card>
            </Section>
          ) : null}
        </>
      )}
    </Detail>
  );
}
