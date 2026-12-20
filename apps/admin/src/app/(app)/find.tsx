import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, X } from 'lucide-react-native';
import { Empty, ListCard, fonts, font, radius, space, useTheme } from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';
import { APP_PAGES, searchPages } from '@/lib/routes';
import { PageLink } from '@/components/PageLinks';

/** "Find a page": the web QuickNav, as a full-screen search sheet. */
export default function FindPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { hasAnyRole } = useAdmin();
  const [q, setQ] = useState('');
  const pages = useMemo(() => APP_PAGES.filter((p) => hasAnyRole(p.roles)), [hasAnyRole]);
  const results = searchPages(pages, q);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingBottom: space.sm }}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
          }}
        >
          <Search color={c.muted} size={18} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="Find a page…"
            placeholderTextColor={c.muted}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="go"
            onSubmitEditing={() => {
              if (results[0]) {
                router.back();
                router.push(results[0].route);
              }
            }}
            style={{ flex: 1, paddingVertical: 12, fontSize: font.md, fontFamily: fonts.regular, color: c.ink }}
          />
        </View>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="Close" style={{ padding: 8 }}>
          <X color={c.ink} size={22} />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingTop: space.sm }}>
        {!q ? <Text style={{ fontFamily: fonts.semibold, fontSize: font.xs, color: c.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: space.sm }}>All pages</Text> : null}
        {results.length ? (
          <ListCard>
            {results.map((p, i) => (
              <PageLink key={String(p.route)} page={p} first={i === 0} onNavigate={() => router.back()} />
            ))}
          </ListCard>
        ) : (
          <Empty text={`No page matches “${q}”.`} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
