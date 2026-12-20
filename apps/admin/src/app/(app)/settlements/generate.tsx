import { useState } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatKobo, todayISO } from '@mealdirect/core';
import type { BeneficiaryType, OrderListItem, SettlementPreview } from '@mealdirect/core/admin';
import {
  Badge, Button, ButtonRow, Card, DateStepper, KV, Muted, Row, Screen, Section, Segmented, SelectField, Txt, useAction, usePrompt, useTheme,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';

const SETTLEABLE = ['delivered', 'confirmed', 'administratively_completed', 'refunded'];
const AWAITING = ['paid', 'accepted', 'preparing', 'ready', 'out_for_delivery'];

/** Preview and generate a vendor/rider settlement, with the web's readiness check. */
export default function GenerateSettlement() {
  const api = useAdminApi();
  const router = useRouter();
  const prompt = usePrompt();
  const { c } = useTheme();
  const { scopeCampusId } = useAdmin();
  const [type, setType] = useState<BeneficiaryType>('vendor');
  const [id, setId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [preview, setPreview] = useState<SettlementPreview | null>(null);

  const people = useQuery({
    queryKey: ['settlement-picker', type, scopeCampusId],
    queryFn: async (): Promise<{ data: { id: string; displayName: string }[] }> =>
      type === 'vendor'
        ? api.getVendors({ campusId: scopeCampusId ?? undefined, status: 'approved', limit: 100 })
        : api.getRiders({ campusId: scopeCampusId ?? undefined, status: 'verified', limit: 100 }),
  });

  const readiness = useQuery({
    queryKey: ['settlement-readiness', id, date],
    enabled: type === 'vendor' && !!id && !!date,
    queryFn: async () => {
      const out: OrderListItem[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 20; i++) {
        const env = await api.getOrders({ vendorId: id, date, limit: 100, cursor });
        out.push(...env.data);
        if (!env.pagination?.hasMore || !env.pagination.nextCursor) break;
        cursor = env.pagination.nextCursor;
      }
      return out;
    },
  });
  const awaiting = (readiness.data ?? []).filter((o) => AWAITING.includes(o.orderStatus));
  const settleable = (readiness.data ?? []).filter((o) => SETTLEABLE.includes(o.orderStatus));
  const awaitingKobo = awaiting.reduce((n, o) => n + o.totalKobo, 0);

  const body = { beneficiaryType: type, beneficiaryId: id, settlementDate: date };
  const doPreview = useAction(() => api.previewSettlement(body), { onSuccess: (r: { data: SettlementPreview }) => setPreview(r.data) });
  const generate = useAction(() => api.generateSettlement(body), {
    invalidate: [['settlements']],
    success: 'Settlement generated.',
    onSuccess: (r: { data?: { settlementId?: string } }) => {
      const sid = r?.data?.settlementId;
      router.back();
      if (sid) router.push(`/settlements/${sid}`);
    },
  });
  const complete = useAction(
    (orderId: string) => api.transitionOrder(orderId, 'administratively_completed', 'Closed out during settlement review.'),
    { invalidate: [['settlement-readiness', id, date], ['orders']], success: 'Order marked administratively completed.', onSuccess: () => setPreview(null) },
  );

  const reset = () => setPreview(null);

  return (
    <>
      <Stack.Screen options={{ title: 'Generate settlement' }} />
      <Screen>
        <Section title="Beneficiary">
          <Segmented<BeneficiaryType>
            value={type}
            onChange={(v) => {
              setType(v);
              setId('');
              reset();
            }}
            options={[
              { value: 'vendor', label: 'Vendor' },
              { value: 'rider', label: 'Rider' },
            ]}
          />
          <SelectField
            label={type === 'vendor' ? 'Vendor' : 'Rider'}
            value={id}
            options={(people.data?.data ?? []).map((p) => ({ value: p.id, label: p.displayName }))}
            onChange={(v) => {
              setId(v);
              reset();
            }}
            allLabel={people.isLoading ? 'Loading…' : `Choose a ${type}`}
          />
        </Section>
        <Section title="Settlement date">
          <DateStepper
            value={date}
            onChange={(v) => {
              setDate(v || todayISO());
              reset();
            }}
          />
        </Section>

        {type === 'vendor' && id && readiness.data ? (
          <Section title="Readiness">
            <Card>
              <KV label="Orders counted" value={String(settleable.length)} />
              <KV label="Not yet delivered" value={<Badge tone={awaiting.length ? 'warning' : 'success'} label={String(awaiting.length)} />} />
              {awaiting.length ? (
                <>
                  <Txt weight="semibold" style={{ marginTop: 10, color: c.tones.warning.fg }}>
                    {formatKobo(awaitingKobo)} will be excluded
                  </Txt>
                  <Muted>Only delivered, confirmed, administratively completed and refunded orders count. Close out the day first or this payable comes out short.</Muted>
                </>
              ) : (
                <Muted style={{ marginTop: 8 }}>All orders for this vendor and date are ready. You can generate now.</Muted>
              )}
            </Card>
            {awaiting.map((o) => (
              <Row
                key={o.id}
                title={`#${o.orderNumber}`}
                subtitle={formatKobo(o.totalKobo)}
                status={o.orderStatus}
                onPress={() =>
                  prompt({
                    title: 'Mark administratively completed?',
                    message: `Only do this if #${o.orderNumber} (${formatKobo(o.totalKobo)}) was actually fulfilled. It makes the money settleable to the vendor.`,
                    noInput: true,
                    confirmLabel: 'Mark completed',
                    onConfirm: () => complete.run(o.id),
                  })
                }
              />
            ))}
          </Section>
        ) : null}

        {preview ? (
          <Section title="Estimate">
            <Card>
              {preview.deliveryEarningsKobo !== undefined ? <KV label="Delivery earnings" value={formatKobo(preview.deliveryEarningsKobo)} /> : null}
              {preview.grossFoodAmountKobo !== undefined ? <KV label="Gross food" value={formatKobo(preview.grossFoodAmountKobo)} /> : null}
              {preview.refundsKobo !== undefined ? <KV label="Refunds" value={formatKobo(preview.refundsKobo)} /> : null}
              <KV label="Estimated payable" value={formatKobo(preview.estimatedPayableKobo)} />
            </Card>
          </Section>
        ) : null}

        <View>
          <ButtonRow>
            <Button title="Preview" variant="secondary" disabled={!id} loading={doPreview.isPending} onPress={() => doPreview.run()} style={{ flex: 1 }} />
            <Button title="Generate" disabled={!id} loading={generate.isPending} onPress={() => generate.run()} style={{ flex: 1 }} />
          </ButtonRow>
        </View>
      </Screen>
    </>
  );
}
