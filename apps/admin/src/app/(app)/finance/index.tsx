import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Bike, Store, Wallet } from 'lucide-react-native';
import { formatKobo } from '@mealdirect/core';
import {
  Badge, Empty, ErrorView, Loading, Muted, Row, Screen, Segmented, Sheet, fonts, font, radius, space, useTheme,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import {
  computePools, fetchAllPayments, fetchAllRefunds, fetchAllSettlements, groupByBeneficiary, inRange, periodRange, sumPaidCollected,
  sumSucceededRefunds, type BeneficiaryEarning, type FinancePeriod, type PoolBreakdown,
} from '@/lib/finance';

const PERIODS: { value: FinancePeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'all', label: 'All time' },
];

/** The web's "Money" page: vendor, platform and rider funds kept separate. */
export default function Finance() {
  const api = useAdminApi();
  const { c } = useTheme();
  const { scopeCampusId } = useAdmin();
  const [period, setPeriod] = useState<FinancePeriod>('month');
  const [sheet, setSheet] = useState<null | 'vendor' | 'rider'>(null);
  const range = periodRange(period);
  const campusId = scopeCampusId ?? undefined;

  const q = useQuery({
    queryKey: ['finance-pools', campusId ?? 'all', period],
    queryFn: async () => {
      const [vendor, rider, payments, refunds, vendors, riders] = await Promise.all([
        fetchAllSettlements(api, { campusId, beneficiaryType: 'vendor' }),
        fetchAllSettlements(api, { campusId, beneficiaryType: 'rider' }),
        fetchAllPayments(api, { campusId }),
        fetchAllRefunds(api, { campusId, status: 'succeeded' }),
        api.getVendors({ campusId, limit: 100 }),
        api.getRiders({ campusId, limit: 100 }),
      ]);
      const vIn = vendor.filter((s) => inRange(s.settlementDate, range));
      const rIn = rider.filter((s) => inRange(s.settlementDate, range));
      const pools = computePools(vIn, rIn, sumPaidCollected(payments, range), sumSucceededRefunds(refunds, range));
      const names = new Map<string, string>();
      for (const v of vendors.data) names.set(v.id, v.displayName);
      for (const r of riders.data) names.set(r.id, r.displayName);
      return { pools, vendorEarnings: groupByBeneficiary(vIn, 'vendor'), riderEarnings: groupByBeneficiary(rIn, 'rider'), names };
    },
  });
  const d = q.data;
  const label = PERIODS.find((p) => p.value === period)!.label;

  return (
    <>
      <Stack.Screen options={{ title: 'Money' }} />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        <Muted style={{ marginBottom: space.md }}>Vendor, platform and rider funds for the period, kept separate.</Muted>
        <Segmented<FinancePeriod> value={period} onChange={setPeriod} options={PERIODS} />
        {q.isLoading ? (
          <>
            <Loading />
            <Muted style={{ textAlign: 'center' }}>Adding up every settlement, payment and refund…</Muted>
          </>
        ) : q.isError || !d ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <View style={{ gap: space.md }}>
            <Pool icon={<Store color={c.tones.info.fg} size={20} />} tint={c.tones.info.bg} title="Vendor money" amount={formatKobo(d.pools.vendor.totalKobo)} breakdown={d.pools.vendor} onPress={d.pools.vendor.count ? () => setSheet('vendor') : undefined} />
            {d.pools.platform.available ? (
              <Pool
                icon={<Wallet color={c.tones.warning.fg} size={20} />}
                tint={c.tones.warning.bg}
                title="Platform money"
                amount={formatKobo(d.pools.platform.grossKobo ?? 0)}
                badge={<Badge label="estimate" tone="warning" />}
              >
                <Line label="Collected (paid only)" value={formatKobo(d.pools.platform.collectedKobo)} />
                <Line label="− Refunds" value={formatKobo(d.pools.platform.refundsKobo)} />
                <Line label="− Vendor + rider" value={formatKobo((d.pools.platform.collectedKobo ?? 0) - d.pools.platform.refundsKobo - (d.pools.platform.grossKobo ?? 0))} />
                <Line label="− Est. Paystack fee" value={formatKobo(d.pools.platform.estFeeKobo ?? 0)} />
                <Line label="Net (est.)" value={formatKobo(d.pools.platform.netEstKobo ?? 0)} strong />
                {d.pools.platform.negative ? (
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: space.sm }}>
                    <AlertTriangle color={c.danger} size={14} />
                    <Text style={{ flex: 1, fontFamily: fonts.regular, fontSize: font.xs, color: c.danger }}>
                      Negative: payables exceed collected (likely settlements for orders paid in another period). Treat with caution.
                    </Text>
                  </View>
                ) : null}
                <Muted style={{ marginTop: space.sm, fontSize: font.xs }}>Real paid orders only, minus processed refunds. Fee and net are estimates, not a settled figure.</Muted>
              </Pool>
            ) : (
              <Pool icon={<Wallet color={c.tones.warning.fg} size={20} />} tint={c.tones.warning.bg} title="Platform money" amount="—">
                <Muted>Unavailable: no paid payments reported for this period.</Muted>
              </Pool>
            )}
            <Pool icon={<Bike color={c.primaryText} size={20} />} tint={c.primarySoft} title="Rider money" amount={formatKobo(d.pools.rider.totalKobo)} breakdown={d.pools.rider} onPress={d.pools.rider.count ? () => setSheet('rider') : undefined} />
          </View>
        )}
      </Screen>
      {d ? (
        <Sheet visible={!!sheet} onClose={() => setSheet(null)} title={`${sheet === 'vendor' ? 'Vendor' : 'Rider'} earnings · ${label}`}>
          <Earnings earnings={sheet === 'vendor' ? d.vendorEarnings : d.riderEarnings} names={d.names} />
        </Sheet>
      ) : null}
    </>
  );
}

function Earnings({ earnings, names }: { earnings: BeneficiaryEarning[]; names: Map<string, string> }) {
  if (!earnings.length) return <Empty text="No earnings for this period." />;
  return (
    <View>
      {earnings.map((e) => (
        <Row key={e.id} title={names.get(e.id) ?? `Unknown (${e.id.slice(0, 8)})`} right={formatKobo(e.totalKobo)} />
      ))}
    </View>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: strong ? 1 : 0, borderTopColor: c.border, marginTop: strong ? 4 : 0 }}>
      <Text style={{ fontFamily: strong ? fonts.semibold : fonts.regular, fontSize: font.sm, color: strong ? c.ink : c.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: c.ink }}>{value}</Text>
    </View>
  );
}

function Pool({
  icon, tint, title, amount, breakdown, badge, children, onPress,
}: {
  icon: ReactNode;
  tint: string;
  title: string;
  amount: string;
  breakdown?: PoolBreakdown;
  badge?: ReactNode;
  children?: ReactNode;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={{ backgroundColor: c.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, padding: space.lg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
        {badge}
      </View>
      <Text style={{ fontFamily: fonts.medium, fontSize: font.sm, color: c.muted, marginTop: space.md }}>{title}</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: font.xxxl, color: c.ink, marginTop: 2 }}>{amount}</Text>
      {breakdown ? (
        <View style={{ marginTop: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: c.border }}>
          <Line label="Draft" value={formatKobo(breakdown.draftKobo)} />
          <Line label="Approved" value={formatKobo(breakdown.approvedKobo)} />
          <Line label="Paid" value={formatKobo(breakdown.paidKobo)} />
          <Line label="Settlements" value={String(breakdown.count)} />
        </View>
      ) : null}
      {children ? <View style={{ marginTop: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: c.border }}>{children}</View> : null}
      {onPress ? <Text style={{ fontFamily: fonts.semibold, fontSize: font.xs, color: c.primaryText, marginTop: space.sm }}>View earnings →</Text> : null}
    </Pressable>
  );
}
