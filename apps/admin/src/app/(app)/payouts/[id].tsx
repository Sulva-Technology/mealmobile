import { Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatDateTime, formatKobo } from '@mealdirect/core';
import type { PayoutTransferListItem } from '@mealdirect/core/admin';
import { Badge, Button, ButtonRow, Card, KV, Muted, Section, fonts, useTheme, useToast } from '@mealdirect/ui';
import { useAdminApi } from '@/lib/admin';
import { Detail } from '@/components/Detail';

export default function PayoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = useAdminApi();
  const router = useRouter();
  const toast = useToast();
  const { c } = useTheme();
  return (
    <Detail<PayoutTransferListItem> title="Payout transfer" queryKey={['payout-transfer', id]} fetch={() => api.getPayoutTransfer(id)}>
      {(t) => (
        <>
          <Card>
            <Text style={{ fontSize: 26, fontFamily: fonts.display, color: c.ink }}>{formatKobo(t.amountKobo)}</Text>
            <Muted style={{ marginBottom: 8 }}>{t.providerTransferCode ?? 'No Paystack transfer code yet'}</Muted>
            <ButtonRow>
              <Badge status={t.status} />
              {t.needsAdmin ? <Badge label="Needs admin" tone="warning" /> : null}
            </ButtonRow>
          </Card>
          {t.needsAdmin ? (
            <Card style={{ backgroundColor: c.tones.warning.bg }}>
              <Text style={{ color: c.tones.warning.fg, fontFamily: fonts.bold }}>Needs admin attention</Text>
              <Muted>
                This transfer used up its automatic retries or was reversed. Check the beneficiary&apos;s payout account on
                their vendor or rider page, then re-trigger the settlement payout.
              </Muted>
            </Card>
          ) : null}
          <Section title="Details">
            <Card>
              <KV label="Reference" value={t.reference} mono />
              <KV label="Attempt" value={t.attempt} />
              <KV label="Created" value={formatDateTime(t.createdAt)} />
              <KV label="Settlement" value={t.settlementId.slice(0, 8)} mono />
            </Card>
            <ButtonRow>
              <Button title="Open settlement" variant="secondary" onPress={() => router.push(`/settlements/${t.settlementId}`)} />
              <Button
                title="Copy reference"
                variant="ghost"
                onPress={() => Clipboard.setStringAsync(t.reference).then(() => toast.success('Reference copied.'))}
              />
            </ButtonRow>
          </Section>
        </>
      )}
    </Detail>
  );
}
