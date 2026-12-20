import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { requestPasswordReset } from '@mealdirect/core/customer';
import { Button, TextField } from '@mealdirect/ui';
import { AuthLayout, authText } from '@/components/AuthLayout';

export default function Forgot() {
  const t = authText();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email.');
    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email.trim());
      setDone(true);
    } catch {
      setError('Could not send the reset email. Try again shortly.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Reset password" subtitle="We will email you a reset link" foot={<Text style={t.link} onPress={() => router.back()}>Back to sign in</Text>}>
      {done ? (
        <Text style={t.info}>If an account exists for {email.trim()}, a reset link is on its way. Open it, set a new password, then sign in here.</Text>
      ) : (
        <>
          <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" onSubmitEditing={submit} />
          {error ? <Text style={t.error}>{error}</Text> : null}
          <Button title="Send reset link" onPress={submit} loading={busy} />
        </>
      )}
    </AuthLayout>
  );
}
