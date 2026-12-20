import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError, type AuthTokensResponse } from '@mealdirect/core';
import { AUTH_REDIRECT_URL, authApi } from '@mealdirect/core/vendor';
import { Button, TextField, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from '@/components/AuthLayout';

export default function Signup() {
  const t = authText();
  const router = useRouter();
  const { http, adoptSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError(null);
    try {
      const res = await http.publicPost<AuthTokensResponse>('/auth/vendor/signup', {
        email: email.trim(),
        password,
        redirectTo: AUTH_REDIRECT_URL,
      });
      const signedIn = await adoptSession(res, email);
      if (!signedIn) setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not create your account. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" subtitle="One step left">
        <Text style={t.info}>
          We sent a confirmation link to {email.trim()}. Open it, then come back here and sign in. You will set up your store
          right after.
        </Text>
        <Button title="Go to sign in" onPress={() => router.replace('/login')} />
        <Button
          title="Resend link"
          variant="ghost"
          onPress={() => void authApi.resendConfirmation(email.trim()).catch(() => undefined)}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Become a vendor"
      subtitle="Sell to students on your campus"
      foot={<Text style={t.link} onPress={() => router.back()}>Already have an account? Sign in</Text>}
    >
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry onSubmitEditing={submit} />
      {error ? <Text style={t.error}>{error}</Text> : null}
      <Button title="Create account" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
