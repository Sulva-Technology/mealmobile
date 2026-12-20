import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatKobo } from '@mealdirect/core';
import { qk, settlementsApi, withdrawalsApi } from '@mealdirect/core/vendor';
import { Empty, ErrorView, ListCard, Loading, Muted, Row, Screen, Section, WithdrawalCard, space } from '@mealdirect/ui';
import { Title } from '@/components/common';

export default function Settlements() {
  const router = useRouter();
  const q = useQuery({ queryKey: qk.settlements(), queryFn: settlementsApi.list });
  const rows = [...(q.data ?? [])].sort((a, b) => b.settlementDate.localeCompare(a.settlementDate));
  return (
    <>
      <Title title="Payouts" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <WithdrawalCard
          queryKey={qk.withdrawalBalance()}
          fetchBalance={withdrawalsApi.balance}
          request={withdrawalsApi.request}
          invalidate={[qk.settlements()]}
          settingsHint="Add one in More › Store settings."
        />
        <Section title="Settlements">
          <Muted style={{ marginBottom: space.sm }}>What Meal Direct owes you for delivered orders, after commission and refunds.</Muted>
          {q.isLoading ? (
            <Loading />
          ) : q.isError ? (
            <ErrorView error={q.error} onRetry={() => void q.refetch()} />
          ) : rows.length === 0 ? (
            <Empty text="No settlements yet. They appear after your first delivered orders." />
          ) : (
            <ListCard>
              {rows.map((s) => (
                <Row
                  key={s.id}
                  title={formatDate(s.settlementDate)}
                  subtitle={`${s.lineCount} order${s.lineCount === 1 ? '' : 's'} · Food ${formatKobo(s.grossFoodAmountKobo)}`}
                  meta={s.paidAt ? `Paid ${formatDate(s.paidAt)}` : s.nextExpectedPayoutDate ? `Expected ${formatDate(s.nextExpectedPayoutDate)}` : undefined}
                  right={formatKobo(s.payableKobo)}
                  status={s.status}
                  onPress={() => router.push(`/settlements/${s.id}`)}
                />
              ))}
            </ListCard>
          )}
        </Section>
      </Screen>
    </>
  );
}
