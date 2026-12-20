import { useLocalSearchParams } from 'expo-router';
import { formatDate, formatKobo, titleize } from '@mealdirect/core';
import { qk, settlementsApi } from '@mealdirect/core/vendor';
import { Badge, Card, KV, ListCard, Muted, Row, Section } from '@mealdirect/ui';
import { DetailScreen } from '@/components/common';

export default function SettlementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <DetailScreen title="Settlement" queryKey={qk.settlement(id)} fetch={() => settlementsApi.get(id)}>
      {(s) => (
        <>
          <Card>
            <Badge status={s.status} label={titleize(s.status)} />
            <KV label="Date" value={formatDate(s.settlementDate)} />
            <KV label="Food sales" value={formatKobo(s.grossFoodAmountKobo)} />
            {(s.commissionKobo ?? s.serviceFeeKobo) ? <KV label="Commission" value={`− ${formatKobo(s.commissionKobo ?? s.serviceFeeKobo)}`} /> : null}
            {s.refundsKobo ? <KV label="Refunds" value={`− ${formatKobo(s.refundsKobo)}`} /> : null}
            {s.adjustmentsKobo ? <KV label="Adjustments" value={formatKobo(s.adjustmentsKobo)} /> : null}
            {s.deliveryEarningsKobo ? <KV label="Delivery earnings" value={formatKobo(s.deliveryEarningsKobo)} /> : null}
            <KV label="Payable to you" value={formatKobo(s.payableKobo)} />
            {s.paidAt ? <KV label="Paid" value={formatDate(s.paidAt)} /> : null}
            {s.nextExpectedPayoutDate && !s.paidAt ? <KV label="Expected" value={formatDate(s.nextExpectedPayoutDate)} /> : null}
            {s.externalReference ? <KV label="Reference" value={s.externalReference} mono /> : null}
          </Card>
          {s.adminNotes ? (
            <Section title="Note from Meal Direct">
              <Card>
                <Muted>{s.adminNotes}</Muted>
              </Card>
            </Section>
          ) : null}
          {s.orders?.length ? (
            <Section title={`Orders (${s.orders.length})`}>
              <ListCard>
                {s.orders.map((l) => (
                  <Row
                    key={l.id}
                    title={l.orderNumber ? `#${l.orderNumber}` : 'Order'}
                    subtitle={`Food ${formatKobo(l.itemTotalKobo)} · Commission ${formatKobo(l.commissionKobo)}${l.refundsKobo ? ` · Refund ${formatKobo(l.refundsKobo)}` : ''}`}
                    meta={formatDate(l.orderDate)}
                    right={formatKobo(l.netPayableKobo)}
                  />
                ))}
              </ListCard>
            </Section>
          ) : null}
        </>
      )}
    </DetailScreen>
  );
}
