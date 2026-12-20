import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView as RNWebView, type WebViewProps } from 'react-native-webview';
import { Lock, X } from 'lucide-react-native';
import { Txt, space, useTheme } from '@mealdirect/ui';

// The class typings in react-native-webview 14 trip React 19's JSX checks; the runtime is fine.
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps>;

export type PaystackExit = 'returned' | 'closed' | 'external';

/**
 * Paystack hosted checkout inside the app. When Paystack sends the customer back to
 * the Meal Direct callback (user.mealdirectly.com/#/payment/status/... or #/wallet),
 * the sheet closes and the caller checks the payment with the backend. Card 3-D Secure
 * pages from banks load inside the sheet; bank-app links open the bank app.
 */
export function PaystackSheet({
  url,
  onExit,
}: {
  url: string | null;
  onExit: (how: PaystackExit) => void;
}) {
  const { c } = useTheme();
  const [loading, setLoading] = useState(true);
  const exited = useRef(false);
  const exit = (how: PaystackExit) => {
    if (exited.current) return;
    exited.current = true;
    onExit(how);
  };

  // Web previews have no WebView: open Paystack in a new tab and let the caller poll.
  useEffect(() => {
    if (url && Platform.OS === 'web') {
      void Linking.openURL(url);
      onExit('external');
    }
    if (url) {
      setLoading(true);
      exited.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  if (!url || Platform.OS === 'web') return null;

  const isReturn = (u: string) =>
    (/mealdirectly\.com/i.test(u) && !/api\.mealdirectly\.com/i.test(u)) ||
    /\/payment\/status\//i.test(u) ||
    /paystack\.(co|com)\/close/i.test(u);

  const intercept = (u: string): boolean => {
    if (isReturn(u)) {
      exit('returned');
      return false;
    }
    if (!/^https?:/i.test(u) && !/^about:/i.test(u)) {
      // bank app / USSD intents
      void Linking.openURL(u).catch(() => {});
      return false;
    }
    return true;
  };

  return (
    <Modal visible animationType="slide" onRequestClose={() => exit('closed')}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.surface }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: c.border }}>
          <Lock color={c.success} size={16} />
          <Txt weight="semibold" style={{ flex: 1, marginLeft: 6 }}>Secure payment by Paystack</Txt>
          <Pressable accessibilityLabel="Close payment" hitSlop={10} onPress={() => exit('closed')}>
            <X color={c.ink} size={22} />
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>
          <WebView
            source={{ uri: url }}
            onShouldStartLoadWithRequest={(req) => intercept(req.url)}
            onNavigationStateChange={(nav) => {
              if (isReturn(nav.url)) exit('returned');
            }}
            onLoadEnd={() => setLoading(false)}
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            startInLoadingState={false}
          />
          {loading ? (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
              <ActivityIndicator color={c.primaryText} size="large" />
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
