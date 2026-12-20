import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { ApiError } from '@mealdirect/core';
import { confirmDeliveryByCode, reportOrderIssue, type IssueCategory, type RiderOrderDetail } from '@mealdirect/core/rider';
import { Button, Muted, SelectField, Sheet, TextField, fonts, radius, space, useTheme, useToast } from '@mealdirect/ui';
import { ISSUE_CATEGORIES } from '@/lib/rider';

/** 4-digit code the customer reads out. Submits by itself on the 4th digit. */
export function ConfirmCodeSheet({ onClose, onConfirmed }: { onClose: () => void; onConfirmed: (o: RiderOrderDetail) => void }) {
  const { c } = useTheme();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const [done, setDone] = useState<RiderOrderDetail | null>(null);

  const submit = async (value: string) => {
    if (busy || locked) return;
    if (!/^\d{4}$/.test(value)) return setError('Enter the 4-digit code.');
    setBusy(true);
    setError(null);
    try {
      const o = await confirmDeliveryByCode(value);
      setDone(o);
      onConfirmed(o);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setError('Wrong code, try again.');
        setCode('');
      } else if (e instanceof ApiError && e.status === 409) {
        setError(e.message || 'That code matched more than one order. Contact support to complete this delivery.');
      } else if (e instanceof ApiError && e.status === 429) {
        setLocked(e.message || 'Too many wrong codes. Try again later.');
      } else if (e instanceof ApiError && e.status === 400) {
        setError('Enter a valid 4-digit code.');
        setCode('');
      } else {
        setError(e instanceof ApiError ? e.message : 'Could not confirm delivery. Try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible onClose={onClose} title="Confirm delivery" footer={<Button title={done ? 'Done' : 'Close'} variant="secondary" onPress={onClose} style={{ flex: 1 }} />}>
      {done ? (
        <Text style={{ fontFamily: fonts.semibold, color: c.success, fontSize: 16, textAlign: 'center', paddingVertical: space.lg }}>
          Order #{done.orderNumber} delivered. Well done.
        </Text>
      ) : (
        <>
          <Muted>Ask the customer for the 4-digit code in their Meal Direct app.</Muted>
          <TextInput
            value={code}
            autoFocus
            editable={!busy && !locked}
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(raw) => {
              const next = raw.replace(/\D/g, '').slice(0, 4);
              setCode(next);
              setError(null);
              if (next.length === 4) void submit(next);
            }}
            placeholder="••••"
            placeholderTextColor={c.muted}
            style={{
              marginVertical: space.lg,
              fontFamily: fonts.display,
              fontSize: 40,
              letterSpacing: 18,
              textAlign: 'center',
              color: c.ink,
              borderWidth: 1.5,
              borderColor: error ? c.danger : c.border,
              borderRadius: radius.md,
              paddingVertical: space.md,
              backgroundColor: c.surface,
            }}
          />
          {busy ? <Muted style={{ textAlign: 'center' }}>Checking…</Muted> : null}
          {error ? <Text style={{ color: c.danger, fontFamily: fonts.medium, textAlign: 'center' }}>{error}</Text> : null}
          {locked ? <Text style={{ color: c.danger, fontFamily: fonts.semibold, textAlign: 'center' }}>{locked}</Text> : null}
        </>
      )}
    </Sheet>
  );
}

/** Was the food ready at pickup? "No" withholds the vendor's on-time bonus. */
export function FoodReadySheet({ order, onAnswer, onClose }: { order: RiderOrderDetail; onAnswer: (ready: boolean) => void; onClose: () => void }) {
  return (
    <Sheet
      visible
      onClose={onClose}
      title={`Start delivery #${order.orderNumber}`}
      footer={
        <>
          <Button title="No, I waited" variant="secondary" onPress={() => onAnswer(false)} style={{ flex: 1 }} />
          <Button title="Yes, it was ready" onPress={() => onAnswer(true)} style={{ flex: 1 }} />
        </>
      }
    >
      <Muted>Was the food ready when you got to the vendor? Be honest: it decides the vendor's on-time bonus.</Muted>
    </Sheet>
  );
}

export function IssueSheet({ order, onClose, onDone }: { order: RiderOrderDetail; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [category, setCategory] = useState<IssueCategory>('customer_unavailable');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (description.trim().length < 5) return toast.error('Describe what happened (5+ characters).');
    setBusy(true);
    try {
      await reportOrderIssue(order.id, {
        category,
        description: description.trim(),
        currentDeliveryStatus: order.orderStatus,
        timestamp: new Date().toISOString(),
      });
      toast.success('Issue reported. Support will follow up.');
      onDone();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not report the issue.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title={`Report issue · #${order.orderNumber}`}
      footer={
        <>
          <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title="Submit report" variant="danger" loading={busy} onPress={() => void submit()} style={{ flex: 1 }} />
        </>
      }
    >
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row' }}>
          <SelectField label="Issue" value={category} options={ISSUE_CATEGORIES} onChange={(v) => setCategory(v as IssueCategory)} />
        </View>
        <TextField label="What happened?" value={description} onChangeText={setDescription} multiline numberOfLines={4} style={{ minHeight: 100, textAlignVertical: 'top' }} />
      </View>
    </Sheet>
  );
}
