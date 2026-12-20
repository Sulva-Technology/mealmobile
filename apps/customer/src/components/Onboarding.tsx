import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@mealdirect/core';
import {
  PHONE_PATTERN,
  REFERRAL_CODE_PATTERN,
  completeOnboarding,
  normalizeReferralCode,
  redeemReferral,
  toInternationalPhone,
  updateMe,
  type ProfileRecord,
} from '@mealdirect/core/customer';
import { Button, Loading, SelectField, TextField, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from './AuthLayout';
import { cqk, useCampuses, useLocations } from '@/lib/customer';

/** First-run setup, like the web OnboardingView: name, phone, campus, drop-off spot, optional referral. */
export function Onboarding({ profile, onDone }: { profile: ProfileRecord; onDone: () => void }) {
  const t = authText();
  const qc = useQueryClient();
  const { logout } = useAuth();
  const campuses = useCampuses();
  const [name, setName] = useState(profile.displayName ?? '');
  const [phone, setPhone] = useState(profile.phoneNumber ?? '');
  const [campusId, setCampusId] = useState(profile.defaultCampusId ?? '');
  const [locationId, setLocationId] = useState(profile.defaultLocationId ?? '');
  const [referral, setReferral] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const locations = useLocations(campusId || undefined);

  // One campus: pick it for them.
  useEffect(() => {
    const list = campuses.data ?? [];
    if (!campusId && list.length === 1) setCampusId(list[0].id);
  }, [campuses.data, campusId]);

  if (campuses.isLoading) return <Loading />;

  const submit = async () => {
    const fullName = name.trim();
    const intl = toInternationalPhone(phone);
    const code = normalizeReferralCode(referral);
    if (fullName.length < 2) return setError('Enter your full name.');
    if (!PHONE_PATTERN.test(intl) || intl.replace(/\D/g, '').length < 10) return setError('Enter a valid phone number, e.g. 08012345678.');
    if (!campusId) return setError('Choose your campus.');
    if (!locationId) return setError('Choose where we should deliver to.');
    if (code && !REFERRAL_CODE_PATTERN.test(code)) return setError('A referral code has 8 letters and numbers. Leave it empty if you have none.');
    setBusy(true);
    setError(null);
    try {
      // Redeem first: the backend closes referrals once onboarding completes.
      if (code) {
        try {
          await redeemReferral(code);
        } catch (e) {
          throw new ApiError(`Referral code: ${e instanceof Error ? e.message : 'could not be applied'}. Clear it to continue without one.`, 'REFERRAL', 400);
        }
      }
      await completeOnboarding({ defaultCampusId: campusId, defaultLocationId: locationId, phoneNumber: intl });
      await updateMe({ displayName: fullName }).catch(() => {});
      await qc.invalidateQueries({ queryKey: cqk.me() });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish setup. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Almost there"
      subtitle="Tell us where to bring your meals"
      foot={<Text style={t.link} onPress={() => void logout()}>Sign out</Text>}
    >
      <TextField label="Full name" value={name} onChangeText={setName} autoComplete="name" placeholder="Ada Okafor" />
      <TextField label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="08012345678" />
      <SelectField
        label="Campus"
        value={campusId}
        options={(campuses.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
        onChange={(v) => {
          setCampusId(v);
          setLocationId('');
        }}
      />
      {campusId ? (
        <SelectField
          label="Default delivery spot"
          value={locationId}
          options={(locations.data ?? []).map((l) => ({ value: l.id, label: `${l.name} · ${l.zoneName}` }))}
          onChange={setLocationId}
        />
      ) : null}
      <TextField
        label="Referral code (optional)"
        value={referral}
        onChangeText={(v) => setReferral(v.toUpperCase())}
        autoCapitalize="characters"
        maxLength={8}
        placeholder="K7M2QX9A"
      />
      {error ? <Text style={t.error}>{error}</Text> : null}
      <Button title="Start ordering" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
