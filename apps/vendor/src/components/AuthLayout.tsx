import { type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { font, fonts, makeStyles, radius, space } from '@mealdirect/ui';

export function AuthLayout({ title, subtitle, children, foot }: { title: string; subtitle: string; children: ReactNode; foot?: ReactNode }) {
  const s = useS();
  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.brand}>
            <Image source={require('../../assets/icon.png')} style={s.logo} />
            <Text style={s.title}>{title}</Text>
            <Text style={s.subtitle}>{subtitle}</Text>
          </View>
          <View style={s.card}>{children}</View>
          {foot ? <View style={{ marginTop: space.lg }}>{foot}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useS = makeStyles((c) => ({
  safe: { flex: 1, backgroundColor: c.primary },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  brand: { alignItems: 'center', marginBottom: space.xl },
  logo: { width: 84, height: 84, borderRadius: 20, marginBottom: space.md },
  title: { color: c.white, fontSize: font.xxl, fontFamily: fonts.display, textAlign: 'center' },
  subtitle: { color: '#CFE6DC', fontSize: font.md, marginTop: 4, textAlign: 'center' },
  card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.xl },
}));

export const authText = makeStyles((c) => ({
  error: { color: c.danger, fontSize: font.sm, marginBottom: space.md },
  info: { color: c.ink, fontSize: font.sm, marginBottom: space.md, lineHeight: 20 },
  link: { color: c.white, fontSize: font.sm, textAlign: 'center', fontFamily: fonts.semibold, padding: space.sm },
}));
