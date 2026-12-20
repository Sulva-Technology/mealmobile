import { Share, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Gift } from 'lucide-react-native';
import { getMyReferral } from '@mealdirect/core/customer';
import { Button, Card, ErrorView, Heading, Loading, Muted, Screen, Txt, space, useTheme, useToast } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { cqk } from '@/lib/customer';

export default function Referrals() {
  const { c } = useTheme();
  const toast = useToast();
  const q = useQuery({ queryKey: cqk.referral(), queryFn: getMyReferral });
  const code = q.data?.code;
  const link = code ? `https://user.mealdirectly.com/?ref=${code}` : '';
  return (
    <>
      <Title title="Invite friends" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        {q.isLoading ? <Loading /> : q.isError ? <ErrorView error={q.error} onRetry={() => void q.refetch()} /> : !code ? (
          <Muted>Your referral code is not ready yet. Pull down to refresh.</Muted>
        ) : (
          <View style={{ gap: space.lg }}>
            <Card style={{ alignItems: 'center', gap: space.sm }}>
              <Gift color={c.primaryText} size={36} />
              <Txt muted>Your code</Txt>
              <Heading size="xxxl" style={{ letterSpacing: 4 }}>{code}</Heading>
              <Txt muted size="sm">{q.data?.referredCount ?? 0} friend{q.data?.referredCount === 1 ? '' : 's'} joined with it</Txt>
            </Card>
            <Muted>Friends enter your code when they set up their account. It only works before their first setup is finished.</Muted>
            <Button title="Share invite" onPress={() => void Share.share({ message: `Order hot campus meals on Meal Direct. Use my code ${code} when you sign up: ${link}` })} />
            <Button title="Copy code" variant="secondary" onPress={() => void Clipboard.setStringAsync(code).then(() => toast.success('Copied'))} />
          </View>
        )}
      </Screen>
    </>
  );
}
