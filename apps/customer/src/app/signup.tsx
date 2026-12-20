import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@mealdirect/core';
import { customerSignup, resendConfirmation } from '@mealdirect/core/customer';
import { Button, TextField, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from '@/components/AuthLayout';

export default function Signup() {
  const t = authText();
  const router = useRouter();
  const { adoptSession, login } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2) return setError('Enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError(null);
    try {
      const res = await customerSignup({ email: email.trim(), password, fullName: name.trim() });
      if (await adoptSession(res, email.trim())) return;
      // No session in the reply: try signing in, which works when confirmation is off.
      try {
        await login(email.trim(), password);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || /confirm|verif/i.test(e.message))) setSent(true);
        else throw e;
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not create your account. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" subtitle="One more step" foot={<Text style={t.link} onPress={() => router.replace('/login')}>Back to sign in</Text>}>
        <Text style={t.info}>
          We sent a confirmation link to {email.trim()}. Open it, then come back and sign in. You will pick your campus and delivery spot next.
        </Text>
        {info ? <Text style={t.info}>{info}</Text> : null}
        <Button
          title="Resend email"
          variant="secondary"
          onPress={() =>
            void resendConfirmation(email.trim())
              .then(() => setInfo('Sent again. Check spam too.'))
              .catch(() => setInfo('Could not resend right now. Try again shortly.'))
          }
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create account" subtitle="Order from campus kitchens in minutes" foot={<Text style={t.link} onPress={() => router.back()}>Have an account? Sign in</Text>}>
      <TextField label="Full name" value={name} onChangeText={setName} autoComplete="name" placeholder="Ada Okafor" />
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="At least 6 characters" />
      <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry onSubmitEditing={submit} />
      {error ? <Text style={t.error}>{error}</Text> : null}
      <Button title="Create account" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
