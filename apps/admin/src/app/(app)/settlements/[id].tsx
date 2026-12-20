import { useState } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatDateTime, formatKobo, nairaToKobo } from '@mealdirect/core';
import type { Settlement } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, useAction, usePrompt, fonts, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function SettlementDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const { can, campusName } = useAdmin();
  const prompt = usePrompt();
  const [showAccount, setShowAccount] = useState(false);
  const invalidate = [['settlement', id], ['settlements'], ['dashboard']];
  const account = useQuery({ queryKey: ['payout-account', id], queryFn: () => api.getSettlementPayoutAccount(id), enabled: showAccount });

  const approve = useAction(() => api.approveSettlement(id), { invalidate, success: 'Settlement approved.' });
  const pay = useAction(() => api.paySettlement(id), {
    invalidate: [...invalidate, ['payouts']],
    success: 'Payout started. It settles once Paystack confirms.',
  });
  const markPaid = useAction((reference: string) => api.markSettlementPaid(id, reference), { invalidate, success: 'Marked paid.' });
  const adjust = useAction((a: { amountKobo: number; description: string }) => api.addSettlementAdjustment(id, a), {
    invalidate,
    success: 'Adjustment added.',
  });
  const reviewAccount = useAction(
    (a: { st: Settlement; status: 'approved' | 'rejected'; failureReason?: string }) =>
      a.st.vendorId
        ? api.reviewVendorPayoutAccount(a.st.vendorId, { status: a.status, failureReason: a.failureReason })
        : api.reviewRiderPayoutAccount(a.st.riderId!, { status: a.status, failureReason: a.failureReason }),
    { invalidate: [['payout-account', id]], success: 'Payout account reviewed.' },
  );
  const write = can('settlement.write');

  return (
    <Detail<Settlement> title="Settlement" queryKey={['settlement', id]} fetch={() => api.getSettlement(id)}>
      {(st) => {
        const bank = account.data?.data;
        return (
          <>
            <Card>
              <Text style={{ fontSize: 26, fontFamily: fonts.display, color: c.ink }}>{formatKobo(st.payableKobo)}</Text>
              <Muted style={{ marginBottom: 8 }}>
                {st.vendorId ? 'Vendor' : 'Rider'} · {formatDate(st.settlementDate)} · {campusName(st.campusId)}
              </Muted>
              <Badge status={st.status} />
            </Card>
            <Section title="Breakdown">
              <Card>
                <KV label="Gross food" value={formatKobo(st.grossFoodAmountKobo)} />
                <KV label="Delivery earnings" value={formatKobo(st.deliveryEarningsKobo)} />
                <KV label="Refunds" value={formatKobo(st.refundsKobo)} />
                <KV label="Adjustments" value={formatKobo(st.adjustmentsKobo)} />
                <KV label="Payable" value={formatKobo(st.payableKobo)} />
                <KV label="Paid at" value={formatDateTime(st.paidAt)} />
                <KV label="Reference" value={st.externalReference ?? '—'} mono />
              </Card>
              <ButtonRow>
                {st.vendorId ? <Button title="Open vendor" variant="secondary" onPress={() => router.push(`/vendors/${st.vendorId}`)} /> : null}
                {st.riderId ? <Button title="Open rider" variant="secondary" onPress={() => router.push(`/riders/${st.riderId}`)} /> : null}
                <Button title={showAccount ? 'Refresh bank account' : 'Show bank account'} variant="secondary" onPress={() => (showAccount ? account.refetch() : setShowAccount(true))} />
              </ButtonRow>
            </Section>

            {showAccount ? (
              <Section title="Payout account">
                <Card>
                  {account.isLoading ? (
                    <Muted>Loading…</Muted>
                  ) : account.isError ? (
                    <Muted style={{ color: c.danger }}>{(account.error as Error).message}</Muted>
                  ) : bank ? (
                    <>
                      <KV label="Bank" value={bank.bankName} />
                      <KV label="Account name" value={bank.accountName} />
                      <KV label="Account number" value={bank.accountNumber} mono />
                    </>
                  ) : null}
                </Card>
                {bank && can('payout.review') ? (
                  <ButtonRow>
                    <Button title="Approve account" variant="secondary" loading={reviewAccount.isPending} onPress={() => reviewAccount.run({ st, status: 'approved' })} />
                    <Button
                      title="Reject account"
                      variant="danger"
                      loading={reviewAccount.isPending}
                      onPress={() =>
                        prompt({
                          title: 'Reject payout account?',
                          message: 'Automated payouts stop until the account is fixed and re-approved.',
                          placeholder: 'Reason (optional)',
                          danger: true,
                          confirmLabel: 'Reject',
                          onConfirm: (reason) => reviewAccount.run({ st, status: 'rejected', failureReason: reason || undefined }),
                        })
                      }
                    />
                  </ButtonRow>
                ) : null}
              </Section>
            ) : null}

            {write ? (
              <Section title="Actions">
                <ButtonRow>
                  {st.status === 'draft' ? (
                    <Button
                      title="Approve"
                      loading={approve.isPending}
                      onPress={() => prompt({ title: `Approve ${formatKobo(st.payableKobo)}?`, noInput: true, confirmLabel: 'Approve', onConfirm: () => approve.run() })}
                    />
                  ) : null}
                  {st.status === 'approved' && can('payout.transfer') ? (
                    <Button
                      title="Pay now (Paystack)"
                      loading={pay.isPending}
                      onPress={() =>
                        prompt({
                          title: `Send ${formatKobo(st.payableKobo)} now?`,
                          message: 'A real bank transfer starts through Paystack.',
                          noInput: true,
                          danger: true,
                          confirmLabel: 'Send payout',
                          onConfirm: () => pay.run(),
                        })
                      }
                    />
                  ) : null}
                  {st.status === 'approved' ? (
                    <Button
                      title="Mark paid (manual)"
                      variant="secondary"
                      loading={markPaid.isPending}
                      onPress={() => prompt({ title: 'Bank transfer reference', placeholder: 'Reference from your bank', required: true, onConfirm: markPaid.run })}
                    />
                  ) : null}
                  {st.status !== 'paid' && st.status !== 'cancelled' ? (
                    <Button
                      title="Add adjustment"
                      variant="secondary"
                      loading={adjust.isPending}
                      onPress={() =>
                        prompt({
                          title: 'Adjustment amount (₦)',
                          message: 'Use a minus sign to reduce the payable, e.g. -500.',
                          keyboardType: 'numeric',
                          required: true,
                          confirmLabel: 'Next',
                          onConfirm: (amount) => {
                            const amountKobo = nairaToKobo(amount);
                            if (!amountKobo) return;
                            prompt({
                              title: `Adjust by ${formatKobo(amountKobo)}`,
                              placeholder: 'Description',
                              required: true,
                              confirmLabel: 'Add adjustment',
                              onConfirm: (description) => adjust.run({ amountKobo, description }),
                            });
                          },
                        })
                      }
                    />
                  ) : null}
                </ButtonRow>
              </Section>
            ) : null}
          </>
        );
      }}
    </Detail>
  );
}
