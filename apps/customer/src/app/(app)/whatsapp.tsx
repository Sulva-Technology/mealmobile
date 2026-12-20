import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react-native';
import { formatDateTime } from '@mealdirect/core';
import { getWhatsAppLink, linkWhatsApp, unlinkWhatsApp } from '@mealdirect/core/customer';
import { Badge, Button, Card, ErrorView, KV, Loading, Muted, Screen, TextField, Txt, space, useAction, usePrompt, useTheme } from '@mealdirect/ui';
import { Title } from '@/components/common';
import { cqk } from '@/lib/customer';

export default function WhatsApp() {
  const { c } = useTheme();
  const prompt = usePrompt();
  const [code, setCode] = useState('');
  const q = useQuery({ queryKey: cqk.whatsapp(), queryFn: getWhatsAppLink });
  const link = useAction(() => linkWhatsApp(code), { invalidate: [cqk.whatsapp()], success: 'WhatsApp linked.', onSuccess: () => setCode('') });
  const unlink = useAction(() => unlinkWhatsApp(), { invalidate: [cqk.whatsapp()], success: 'WhatsApp unlinked.' });
  const clean = code.replace(/[^A-Za-z0-9]/g, '');
  return (
    <>
      <Title title="Order on WhatsApp" />
      <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
        {q.isLoading ? <Loading /> : q.isError ? <ErrorView error={q.error} onRetry={() => void q.refetch()} /> : (
          <View style={{ gap: space.lg }}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <MessageCircle color={c.primaryText} size={22} />
                <Txt weight="bold" style={{ flex: 1 }}>WhatsApp ordering</Txt>
                <Badge label={q.data?.linked ? 'Linked' : 'Not linked'} tone={q.data?.linked ? 'success' : 'neutral'} />
              </View>
              {q.data?.linked ? (
                <>
                  <KV label="Number" value={q.data.maskedNumber ?? '—'} />
                  {q.data.linkedAt ? <KV label="Linked" value={formatDateTime(q.data.linkedAt)} /> : null}
                  <Button
                    title="Unlink"
                    variant="secondary"
                    style={{ marginTop: space.md }}
                    loading={unlink.isPending}
                    onPress={() => prompt({ title: 'Unlink WhatsApp?', noInput: true, danger: true, confirmLabel: 'Unlink', onConfirm: () => unlink.run() })}
                  />
                </>
              ) : (
                <Muted>Message the Meal Direct WhatsApp number. It replies with a one-time code. Enter it here to link your number to this account.</Muted>
              )}
            </Card>
            {!q.data?.linked ? (
              <Card>
                <TextField label="Code from WhatsApp" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" placeholder="ABCD-2345" maxLength={16} />
                <Button title="Link WhatsApp" disabled={clean.length < 8} loading={link.isPending} onPress={() => link.run()} />
              </Card>
            ) : null}
          </View>
        )}
      </Screen>
    </>
  );
}
