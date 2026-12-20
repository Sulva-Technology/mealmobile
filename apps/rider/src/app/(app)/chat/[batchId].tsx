import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { MapPin, Send } from 'lucide-react-native';
import { ApiError, formatTime } from '@mealdirect/core';
import { getBatchChatStatus, listBatchMessages, sendBatchLocation, sendBatchMessage, type ChatMessage } from '@mealdirect/core/rider';
import { ErrorView, Loading, Muted, fonts, radius, space, useTheme, useToast } from '@mealdirect/ui';
import { openMapsAt, rqk } from '@/lib/rider';

async function loadChat(batchId: string) {
  const status = await getBatchChatStatus(batchId);
  if (!status.open) return { status, messages: [] as ChatMessage[] };
  const { data } = await listBatchMessages(batchId, { limit: 50 });
  return { status, messages: [...data].reverse() };
}


export default function Chat() {
  const { batchId, title } = useLocalSearchParams<{ batchId: string; title?: string }>();
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const list = useRef<FlatList<ChatMessage>>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sharing, setSharing] = useState(false);
  const q = useQuery({ queryKey: rqk.chat(batchId), queryFn: () => loadChat(batchId), refetchInterval: 4000 });
  const messages = q.data?.messages ?? [];
  const canPost = q.data?.status.open && q.data?.status.canPost;

  useEffect(() => {
    if (messages.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  }, [messages.length]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await sendBatchMessage(batchId, body);
      setDraft('');
      void qc.invalidateQueries({ queryKey: rqk.chat(batchId) });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not send. Try again.');
    } finally {
      setSending(false);
    }
  };

  const shareLocation = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Allow location to share where you are.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await sendBatchLocation(batchId, pos.coords.latitude, pos.coords.longitude);
      void qc.invalidateQueries({ queryKey: rqk.chat(batchId) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not share location.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: title ? `Chat · ${title}` : 'Batch chat' }} />
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <ErrorView error={q.error} onRetry={() => void q.refetch()} />
        ) : !q.data?.status.open ? (
          <View style={{ padding: space.xl }}>
            <Muted style={{ textAlign: 'center' }}>Chat opens when you accept this batch and closes 24 hours later.</Muted>
          </View>
        ) : (
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: space.lg, gap: space.sm }}
            ListEmptyComponent={<Muted style={{ textAlign: 'center' }}>No messages yet. Say hi to the vendor and customers.</Muted>}
            renderItem={({ item: m }) => (
              <View style={{ alignItems: m.mine ? 'flex-end' : 'flex-start' }}>
                {!m.mine ? <Text style={{ fontFamily: fonts.semibold, color: c.muted, fontSize: 12, marginBottom: 2 }}>{m.senderLabel}</Text> : null}
                <Pressable
                  disabled={m.kind !== 'location' || m.latitude == null || m.longitude == null}
                  onPress={() => m.latitude != null && m.longitude != null && openMapsAt(m.latitude, m.longitude)}
                  style={{ maxWidth: '82%', padding: space.md, borderRadius: radius.md, backgroundColor: m.mine ? c.primary : c.surface, borderWidth: m.mine ? 0 : 1, borderColor: c.border }}
                >
                  {m.kind === 'location' ? (
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                      <MapPin color={m.mine ? c.white : c.primaryText} size={16} />
                      <Text style={{ color: m.mine ? c.white : c.primaryText, fontFamily: fonts.semibold }}>Location shared · open map</Text>
                    </View>
                  ) : (
                    <Text style={{ color: m.mine ? c.white : c.ink, fontFamily: fonts.regular, fontSize: 15 }}>{m.body}</Text>
                  )}
                  <Text style={{ color: m.mine ? 'rgba(255,255,255,0.75)' : c.muted, fontSize: 11, marginTop: 4, textAlign: 'right' }}>{formatTime(m.createdAt)}</Text>
                </Pressable>
              </View>
            )}
          />
        )}
        {canPost ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
            <Pressable onPress={() => void shareLocation()} hitSlop={6} style={{ padding: 8, opacity: sharing ? 0.5 : 1 }} accessibilityLabel="Share location">
              <MapPin color={c.primaryText} size={22} />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Message"
              placeholderTextColor={c.muted}
              style={{ flex: 1, minHeight: 42, maxHeight: 120, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: c.surfaceAlt, color: c.ink, fontFamily: fonts.regular }}
              multiline
            />
            <Pressable onPress={() => void send()} hitSlop={6} style={{ padding: 8, opacity: sending || !draft.trim() ? 0.5 : 1 }} accessibilityLabel="Send">
              <Send color={c.primaryText} size={22} />
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </>
  );
}
