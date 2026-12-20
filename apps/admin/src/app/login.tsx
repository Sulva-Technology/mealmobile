import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@mealdirect/core';
import { Button, TextField, font, radius, space, useAuth, fonts, makeStyles } from '@mealdirect/ui';

export default function Login() {
  const s = useSStyles();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Login failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.brand}>
            <Image source={require('../../assets/icon.png')} style={s.logo} />
            <Text style={s.title}>Meal Direct Admin</Text>
            <Text style={s.subtitle}>Operations console</Text>
          </View>
          <View style={s.card}>
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="you@mealdirectly.com"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              placeholder="••••••••"
              onSubmitEditing={submit}
              returnKeyType="go"
            />
            {error ? <Text style={s.error}>{error}</Text> : null}
            <Button title="Sign in" onPress={submit} loading={busy} />
          </View>
          <Text style={s.foot}>Admin accounts only. Your session is locked with your fingerprint or phone PIN.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useSStyles = makeStyles((c) => ({
  safe: { flex: 1, backgroundColor: c.primary },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  brand: { alignItems: 'center', marginBottom: space.xl },
  logo: { width: 84, height: 84, borderRadius: 20, marginBottom: space.md },
  title: { color: c.white, fontSize: font.xxl, fontFamily: fonts.display },
  subtitle: { color: '#CFE6DC', fontSize: font.md, marginTop: 4 },
  card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.xl },
  error: { color: c.danger, fontSize: font.sm, marginBottom: space.md },
  foot: { color: '#CFE6DC', fontSize: font.xs, textAlign: 'center', marginTop: space.xl, lineHeight: 18 },
}));
