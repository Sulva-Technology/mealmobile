import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError, type AuthTokensResponse } from '@mealdirect/core';
import { AUTH_REDIRECT_URL, resendConfirmation, type RiderSignupPayload } from '@mealdirect/core/rider';
import { Button, Segmented, TextField, space, useAuth } from '@mealdirect/ui';
import { AuthLayout, authText } from '@/components/AuthLayout';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

export default function Signup() {
  const t = authText();
  const router = useRouter();
  const { http, adoptSession } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<'' | 'Male' | 'Female'>('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!firstName.trim() || !lastName.trim()) return setError('Enter your first and last name.');
    if (!PHONE_RE.test(phone.trim())) return setError('Enter a valid phone number.');
    if (!gender) return setError('Select your gender.');
    if (!EMAIL_RE.test(email.trim())) return setError('Enter a valid email.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError(null);
    try {
      const body: RiderSignupPayload & { redirectTo: string } = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        gender,
        email: email.trim(),
        password,
        redirectTo: AUTH_REDIRECT_URL,
      };
      const res = await http.publicPost<AuthTokensResponse>('/auth/rider/signup', body);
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
          We sent a confirmation link to {email.trim()}. Open it, then come back and sign in. You will pick your campus and take a
          selfie right after.
        </Text>
        <Button title="Go to sign in" onPress={() => router.replace('/login')} />
        <Button title="Resend link" variant="ghost" onPress={() => void resendConfirmation(email.trim()).catch(() => undefined)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Ride with Meal Direct"
      subtitle="Earn delivering food on your campus"
      foot={<Text style={t.link} onPress={() => router.back()}>Already have an account? Sign in</Text>}
    >
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
        </View>
      </View>
      <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+234 800 000 0000" autoComplete="tel" />
      <Segmented<'' | 'Male' | 'Female'>
        value={gender}
        onChange={setGender}
        options={[
          { value: 'Male', label: 'Male' },
          { value: 'Female', label: 'Female' },
        ]}
      />
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <TextField label="Password (8+ characters)" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry onSubmitEditing={submit} />
      {error ? <Text style={t.error}>{error}</Text> : null}
      <Button title="Create account" onPress={submit} loading={busy} />
    </AuthLayout>
  );
}
