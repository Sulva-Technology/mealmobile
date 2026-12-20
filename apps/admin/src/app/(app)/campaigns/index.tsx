import type React from 'react';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { WebView as RNWebView, type WebViewProps } from 'react-native-webview';
import { Button, ButtonRow, Muted, space, useTheme } from '@mealdirect/ui';

const STUDIO_URL = 'https://admin.mealdirectly.com/campaigns';
type Handle = { reload: () => void; goBack: () => void };
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<Handle> }>;

/**
 * The campaign poster studio is a heavy design tool (SVG posters, QR codes, PNG export).
 * It runs here in an in-app browser, signed in with the same admin account.
 */
export default function Campaigns() {
  const { c } = useTheme();
  const ref = useRef<Handle>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  if (Platform.OS === 'web') {
    return (
      <View style={{ flex: 1, padding: space.lg, gap: space.md, backgroundColor: c.canvas }}>
        <Stack.Screen options={{ title: 'Campaign studio' }} />
        <Muted>Campaign studio opens in the browser.</Muted>
        <Button title="Open studio" onPress={() => Linking.openURL(STUDIO_URL)} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Stack.Screen options={{ title: 'Campaign studio' }} />
      <View style={{ paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.xs }}>
        <Muted>Poster studio. Sign in with your admin account the first time. Drafts stay on this phone.</Muted>
        <ButtonRow>
          <Button small variant="ghost" title="Back" onPress={() => ref.current?.goBack()} />
          <Button small variant="ghost" title="Reload" onPress={() => { setFailed(false); ref.current?.reload(); }} />
          <Button small variant="ghost" title="Open in browser" onPress={() => Linking.openURL(STUDIO_URL)} />
        </ButtonRow>
      </View>
      {failed ? (
        <View style={{ padding: space.lg }}>
          <Muted style={{ color: c.danger }}>The studio could not load. Check your connection and tap Reload.</Muted>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <WebView
          ref={ref}
          source={{ uri: STUDIO_URL }}
          onLoadEnd={() => setLoading(false)}
          onError={() => setFailed(true)}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          allowFileAccess={false}
          setSupportMultipleWindows={false}
          style={{ flex: 1, backgroundColor: c.canvas }}
        />
        {loading ? (
          <View style={{ position: 'absolute', top: 40, left: 0, right: 0, alignItems: 'center' }}>
            <ActivityIndicator color={c.primary} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
