import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@mealdirect/core';
import { getMeSession, listCampuses, onboardRider, uploadSelfie } from '@mealdirect/core/rider';
import { Button, Loading, SelectField, TextField, radius, space, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from './AuthLayout';
import { pickImage } from '@/lib/image';

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

/** First-run rider setup: campus, name, phone and a live selfie vendors use to recognise you. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const t = authText();
  const { refreshNow, logout } = useAuth();
  const campuses = useQuery({ queryKey: ['public', 'campuses'], queryFn: async () => (await listCampuses()).data.filter((c) => c.active) });
  const me = useQuery({ queryKey: ['rider', 'me', 'onboarding'], queryFn: getMeSession });
  const [campusId, setCampusId] = useState('');
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shooting, setShooting] = useState(false);

  const name = displayName ?? me.data?.profile?.displayName ?? '';
  const tel = phone ?? me.data?.profile?.phoneNumber ?? '';
  const selfieUrl = selfie ?? me.data?.profile?.avatarUrl ?? null;

  const takeSelfie = async () => {
    setError(null);
    setShooting(true);
    try {
      const img = await pickImage({ camera: true, aspect: [1, 1], maxBytes: 5 * 1024 * 1024 });
      if (!img) return;
      const rec = await uploadSelfie(img.uri, img.contentType);
      setSelfie(rec.avatarUrl ?? img.uri);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Selfie upload failed. Try again.');
    } finally {
      setShooting(false);
    }
  };

  const finish = async () => {
    await refreshNow();
    onDone();
  };

  const submit = async () => {
    if (!campusId) return setError('Select your campus.');
    if (name.trim().length < 2) return setError('Enter your name (2+ characters).');
    if (!PHONE_RE.test(tel.trim())) return setError('Enter a valid phone number.');
    if (!selfieUrl) return setError('Take a live selfie so vendors can recognise you.');
    setBusy(true);
    setError(null);
    try {
      await onboardRider({ campusId, displayName: name.trim(), phone: tel.trim() });
      await finish();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        await finish();
        return;
      }
      setError(e instanceof ApiError ? e.message : 'Could not complete setup. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Finish setting up" subtitle="Meal Direct verifies new riders before jobs come in" foot={<Text style={t.link} onPress={() => void logout()}>Sign out</Text>}>
      {campuses.isLoading ? (
        <Loading />
      ) : (
        <SelectField
          label="Campus"
          value={campusId}
          options={(campuses.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          onChange={setCampusId}
          allLabel="Select campus"
        />
      )}
      <TextField label="Name riders and vendors see" value={name} onChangeText={setDisplayName} style={{ marginTop: space.md }} />
      <TextField label="Phone" value={tel} onChangeText={setPhone} keyboardType="phone-pad" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {selfieUrl ? <Image source={{ uri: selfieUrl }} style={{ width: 64, height: 64, borderRadius: radius.pill }} /> : null}
        <View style={{ flex: 1 }}>
          <Button title={selfieUrl ? 'Retake selfie' : 'Take live selfie'} variant="secondary" loading={shooting} onPress={() => void takeSelfie()} />
        </View>
      </View>
      {error ? <Text style={t.error}>{error}</Text> : null}
      <Button title="Finish setup" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
