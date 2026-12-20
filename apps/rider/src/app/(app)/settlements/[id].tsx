import { useLocalSearchParams } from 'expo-router';
import { formatDate, formatKobo, titleize } from '@mealdirect/core';
import { getSettlement } from '@mealdirect/core/rider';
import { Badge, Card, KV, ListCard, Row, Section } from '@mealdirect/ui';
import { DetailScreen } from '@/components/common';
import { rqk } from '@/lib/rider';

export default function SettlementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <DetailScreen title="Settlement" queryKey={rqk.settlement(id)} fetch={() => getSettlement(id)}>
      {(s) => (
        <>
          <Card>
            <Badge status={s.status} label={titleize(s.status)} />
            <KV label="Date" value={formatDate(s.settlementDate)} />
            <KV label="Type" value={s.kind === 'on_demand' ? 'Withdrawal' : 'Daily'} />
            <KV label="Delivery earnings" value={formatKobo(s.deliveryEarningsKobo)} />
            {s.adjustmentsKobo ? <KV label="Adjustments" value={formatKobo(s.adjustmentsKobo)} /> : null}
            <KV label="Payable" value={formatKobo(s.payableKobo)} />
            {s.paidAt ? <KV label="Paid" value={formatDate(s.paidAt)} /> : null}
            {s.externalReference ? <KV label="Reference" value={s.externalReference} mono /> : null}
          </Card>
          {s.lines?.length ? (
            <Section title={`Lines (${s.lines.length})`}>
              <ListCard>
                {s.lines.map((l) => (
                  <Row key={l.id} title={l.orderNumber ? `#${l.orderNumber}` : titleize(l.lineType)} subtitle={l.description} meta={formatDate(l.createdAt)} right={formatKobo(l.amountKobo)} />
                ))}
              </ListCard>
            </Section>
          ) : null}
        </>
      )}
    </DetailScreen>
  );
}
