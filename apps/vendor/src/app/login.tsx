import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@mealdirect/core';
import { authApi } from '@mealdirect/core/vendor';
import { Button, TextField, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from '@/components/AuthLayout';

export default function Login() {
  const t = authText();
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notConfirmed, setNotConfirmed] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError(null);
    setInfo(null);
    setNotConfirmed(false);
    try {
      await login(email, password);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Login failed. Try again.';
      setError(msg);
      setNotConfirmed(/confirm|verif/i.test(msg));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Meal Direct Vendor"
      subtitle="Run your kitchen from your phone"
      foot={
        <>
          <Text style={t.link} onPress={() => router.push('/signup')}>New vendor? Create an account</Text>
          <Text style={t.link} onPress={() => router.push('/forgot')}>Forgot password?</Text>
        </>
      }
    >
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@kitchen.com" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="••••••••" onSubmitEditing={submit} returnKeyType="go" />
      {error ? <Text style={t.error}>{error}</Text> : null}
      {info ? <Text style={t.info}>{info}</Text> : null}
      <Button title="Sign in" onPress={submit} loading={busy} />
      {notConfirmed ? (
        <Button
          title="Resend confirmation email"
          variant="ghost"
          onPress={() =>
            void authApi
              .resendConfirmation(email.trim())
              .then(() => setInfo('If your email still needs confirming, a new link is on its way. Check spam too.'))
              .catch(() => setInfo('Could not resend right now. Try again shortly.'))
          }
        />
      ) : null}
    </AuthLayout>
  );
}
