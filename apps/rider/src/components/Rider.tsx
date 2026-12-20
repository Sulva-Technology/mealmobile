import { useState } from 'react';
import { Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Clock3, MapPin, ShieldAlert } from 'lucide-react-native';
import { ApiError, timeAgo } from '@mealdirect/core';
import { setRiderAvailability, type RiderStatus } from '@mealdirect/core/rider';
import { Button, Card, Muted, Toggle, fonts, space, useTheme, useToast } from '@mealdirect/ui';
import { rqk, useRider } from '@/lib/rider';
import { useLocationShare } from '@/lib/location';

export function AccessNotice({ status }: { status: RiderStatus }) {
  const { c } = useTheme();
  const pending = status === 'pending';
  const Icon = pending ? Clock3 : ShieldAlert;
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Icon color={pending ? c.warning : c.danger} size={26} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.semibold, color: c.ink, fontSize: 16 }}>
            {pending ? 'Account verification in progress' : 'Rider account unavailable'}
          </Text>
          <Muted>
            {pending
              ? 'The Meal Direct team is reviewing your account. Assignments will appear after it is verified.'
              : 'Your rider account cannot take assignments right now. Contact Meal Direct support for help.'}
          </Muted>
        </View>
      </View>
    </Card>
  );
}

/** Big online/offline switch plus live location status. */
export function OnlineCard() {
  const { c } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const { profile, isVerified } = useRider();
  const loc = useLocationShare();
  const [busy, setBusy] = useState(false);
  const online = profile?.available ?? false;

  const toggle = async () => {
    if (busy || !profile) return;
    setBusy(true);
    try {
      const updated = await setRiderAvailability(!online);
      qc.setQueryData(rqk.profile(), updated);
      toast.success(updated.available ? 'You are online and can receive jobs.' : 'You are offline.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not update availability.');
    } finally {
      setBusy(false);
    }
  };

  const locText = {
    off: 'Location sharing is off while you are offline.',
    starting: 'Starting GPS…',
    sharing: `Sharing your location${loc.lastSentAt ? ` · updated ${timeAgo(loc.lastSentAt.toISOString())}` : ''}`,
    paused: loc.message ?? 'Location sharing paused.',
    denied: loc.message ?? 'Location permission needed.',
    error: loc.message ?? 'Could not share your location.',
  }[loc.state];
  const locColor = loc.state === 'sharing' ? c.success : loc.state === 'denied' || loc.state === 'error' ? c.danger : c.muted;

  return (
    <Card style={{ borderColor: online ? c.primary : c.border, borderWidth: 1.5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 22, color: online ? c.primaryText : c.ink }}>{busy ? '…' : online ? 'Online' : 'Offline'}</Text>
          <Muted>{online ? 'Dispatch can send you jobs.' : 'Go online to receive jobs.'}</Muted>
        </View>
        <Toggle value={online} disabled={busy || !profile || !isVerified} onChange={() => void toggle()} />
      </View>
      {isVerified ? (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: space.md }}>
          <MapPin color={locColor} size={16} style={{ marginTop: 2 }} />
          <Text style={{ flex: 1, color: locColor, fontFamily: fonts.medium, fontSize: 13 }}>{locText}</Text>
        </View>
      ) : null}
      {loc.state === 'denied' || loc.state === 'error' ? (
        <View style={{ marginTop: space.sm }}>
          <Button small variant="secondary" title="Try again" onPress={loc.retry} />
        </View>
      ) : null}
    </Card>
  );
}
