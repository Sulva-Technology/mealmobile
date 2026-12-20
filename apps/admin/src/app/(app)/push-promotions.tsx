import { useState } from 'react';
import { Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Bell, Send } from 'lucide-react-native';
import {
  Button, Card, Muted, Screen, Section, SelectField, TextField, Txt, fonts, font, radius, space, useAction, usePrompt, useTheme,
} from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';

export default function PushPromotions() {
  const api = useAdminApi();
  const prompt = usePrompt();
  const { c } = useTheme();
  const { session, campuses, campusName, isSuperAdmin } = useAdmin();
  const [audience, setAudience] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [attempt, setAttempt] = useState<{ fingerprint: string; key: string }>();
  const [queued, setQueued] = useState<number>();
  const campusId = isSuperAdmin ? audience : session?.campusId ?? '';
  const audienceName = campusId === 'all' ? 'All active campuses' : campusName(campusId);
  const canReview = Boolean(campusId && title.trim() && body.trim());

  const send = useAction(
    (input: { campusId: string | null; title: string; body: string; key: string }) => {
      const { key, ...message } = input;
      return api.queuePushPromotion(message, key);
    },
    {
      onSuccess: (r) => {
        setQueued(r.data.queuedCount);
        setTitle('');
        setBody('');
        setAttempt(undefined);
      },
    },
  );

  const submit = () => {
    const message = { campusId: campusId === 'all' ? null : campusId, title: title.trim(), body: body.trim() };
    const fingerprint = JSON.stringify(message);
    // Same message retried keeps its key, so a flaky network never double-sends.
    const key = attempt?.fingerprint === fingerprint ? attempt.key : randomUUID();
    setAttempt({ fingerprint, key });
    setQueued(undefined);
    send.run({ ...message, key });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Push promotions' }} />
      <Screen>
        <Muted style={{ marginBottom: space.md }}>Send offers and announcements to customers who opted in.</Muted>
        <Card>
          {isSuperAdmin ? (
            <View style={{ marginBottom: space.md, alignItems: 'flex-start' }}>
              <SelectField
                label="Audience"
                value={audience}
                options={[{ value: 'all', label: 'All active campuses' }, ...campuses.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))]}
                onChange={setAudience}
                allLabel="Choose audience"
              />
            </View>
          ) : (
            <TextField label="Audience" value={audienceName} editable={false} />
          )}
          <TextField label="Title" value={title} onChangeText={setTitle} maxLength={80} placeholder="e.g. Free delivery tonight" />
          <TextField label="Message" value={body} onChangeText={setBody} maxLength={240} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} />
          <Muted style={{ textAlign: 'right', marginTop: -6, marginBottom: space.md }}>{body.length}/240</Muted>
          <Button
            title="Review promotion"
            icon={<Send color={c.white} size={17} />}
            disabled={!canReview}
            loading={send.isPending}
            onPress={() =>
              prompt({
                title: 'Send push promotion?',
                message: `Audience · ${audienceName}\n\n${title.trim()}\n${body.trim()}`,
                noInput: true,
                confirmLabel: 'Queue promotion',
                onConfirm: submit,
              })
            }
          />
          {queued !== undefined ? (
            <Txt weight="semibold" style={{ marginTop: space.md }}>
              {queued === 0
                ? 'No customers in this audience had promotional push enabled and a registered device.'
                : `Queued for ${queued.toLocaleString()} ${queued === 1 ? 'customer' : 'customers'}.`}
            </Txt>
          ) : null}
        </Card>

        <Section title="Notification preview">
          <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: space.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Bell color={c.muted} size={14} />
              <Text style={{ fontFamily: fonts.medium, fontSize: font.xs, color: c.muted }}>Meal Direct</Text>
            </View>
            <Text style={{ fontFamily: fonts.semibold, fontSize: font.sm, color: c.ink }}>{title.trim() || 'Your title'}</Text>
            <Text style={{ fontFamily: fonts.regular, fontSize: font.sm, color: c.muted, marginTop: 2 }}>{body.trim() || 'Your message'}</Text>
          </View>
        </Section>
      </Screen>
    </>
  );
}
