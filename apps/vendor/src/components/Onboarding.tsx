import { useState } from 'react';
import { Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@mealdirect/core';
import { campusesApi, onboardingApi } from '@mealdirect/core/vendor';
import { Button, Loading, SelectField, TextField, space, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from './AuthLayout';

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

/** First-run store setup: campus, legal and display name. Mirrors web /onboarding. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const t = authText();
  const { refreshNow, logout } = useAuth();
  const campuses = useQuery({ queryKey: ['public', 'campuses'], queryFn: campusesApi.list });
  const [campusId, setCampusId] = useState('');
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    // The new vendor_id claim only appears in a fresh access token.
    await refreshNow();
    onDone();
  };

  const submit = async () => {
    if (!campusId) return setError('Select your campus.');
    if (legalName.trim().length < 2 || legalName.trim().length > 160) return setError('Legal name must be 2 to 160 characters.');
    if (displayName.trim().length < 2 || displayName.trim().length > 160) return setError('Display name must be 2 to 160 characters.');
    if (phone.trim() && !PHONE_RE.test(phone.trim())) return setError('Enter a valid phone number.');
    setBusy(true);
    setError(null);
    try {
      await onboardingApi.submit({ campusId, legalName: legalName.trim(), displayName: displayName.trim(), phone: phone.trim() || undefined });
      await finish();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        await finish();
        return;
      }
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Set up your store"
      subtitle="Meal Direct reviews new stores before they go live"
      foot={<Text style={t.link} onPress={() => void logout()}>Sign out</Text>}
    >
      {campuses.isLoading ? (
        <Loading />
      ) : (
        <SelectField
          label="Campus"
          value={campusId}
          options={(campuses.data ?? []).filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))}
          onChange={setCampusId}
          allLabel="Select campus"
        />
      )}
      <TextField label="Legal / business name" value={legalName} onChangeText={setLegalName} placeholder="Ada Foods Ltd" style={{ marginTop: space.md }} />
      <TextField label="Display name (shown to customers)" value={displayName} onChangeText={setDisplayName} placeholder="Ada's Kitchen" />
      <TextField label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+234 800 000 0000" />
      {error ? <Text style={t.error}>{error}</Text> : null}
      <Button title="Create my store" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
