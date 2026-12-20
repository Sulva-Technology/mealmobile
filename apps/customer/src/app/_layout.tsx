import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@mealdirect/core';
import { AuthProvider, PromptProvider, ThemeProvider, ToastProvider, useAuth, useTheme } from '@mealdirect/ui';
import { bindCustomerHttp } from '@mealdirect/core/customer';
import { API_URL, kv } from '@/lib/customer';
import { CART_KEY } from '@/lib/cart';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, err) => {
        if (err instanceof ApiError && [400, 401, 403, 404, 422].includes(err.status)) return false;
        return count < 2;
      },
    },
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });
  // Fonts are bundled in the APK, so this resolves almost instantly. A font
  // error falls back to system fonts instead of blocking the app.
  if (!fontsLoaded && !fontError) return null;
  return (
    <ThemeProvider>
      <Themed />
    </ThemeProvider>
  );
}

function Themed() {
  const { c } = useTheme();
  const base = c.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.primaryText, background: c.canvas, card: c.surface, text: c.ink, border: c.border, notification: c.danger },
  };
  return (
    <NavThemeProvider value={navTheme}>
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider role="customer" baseUrl={API_URL} onSignedOut={() => { queryClient.clear(); void kv.del(CART_KEY); }}>
          <ToastProvider>
            <PromptProvider>
              <StatusBar style={c.scheme === 'dark' ? 'light' : 'dark'} />
              <Bind />
              <Gate />
            </PromptProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
    </NavThemeProvider>
  );
}

/** Points the customer API module at the HTTP client (public catalog calls use it too). */
function Bind() {
  const { http } = useAuth();
  bindCustomerHttp(http);
  return null;
}

function Gate() {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="forgot" />
        </Stack.Protected>
    </Stack>
  );
}
