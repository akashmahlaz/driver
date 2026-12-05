import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { authClient } from '@/lib/auth-client';
// Registers the background location task and the notification handler before anything else runs.
import '@/lib/location';
import '@/lib/notifications';
import { loadPrefs, usePrefs } from '@/lib/prefs';
import { usePalette } from '@/theme';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 250, fade: true });

/**
 * Where a driver lands:
 * first launch → onboarding → sign in (code) → permissions (once) → tabs.
 */
export default function RootLayout() {
  const scheme = useColorScheme();
  const c = usePalette();
  const { data: session, isPending } = authClient.useSession();
  const prefs = usePrefs();

  useEffect(() => {
    void loadPrefs();
  }, []);

  const ready = !isPending && prefs !== null;
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  const signedIn = !!session?.user;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.accent, background: c.bg, card: c.card, text: c.text, border: c.border } }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, headerTintColor: c.accent }}>
          <Stack.Protected guard={!signedIn && !prefs.onboarded}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn && prefs.onboarded}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && !prefs.primed}>
            <Stack.Screen name="permissions" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && prefs.primed}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="trip/[id]" options={{ headerShown: true, title: 'Trip', headerBackTitle: 'Trips', headerLargeTitle: false }} />
            <Stack.Screen name="upload" options={{ presentation: 'modal', headerShown: true, title: 'Upload document' }} />
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
