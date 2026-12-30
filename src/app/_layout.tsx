import { useFonts } from 'expo-font';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { initializeNotifications } from '@/services/alerts';
import { useSessionStore } from '@/state/sessionStore';
import { fontAssets } from '@/ui/fonts';
import { colors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const status = useSessionStore((state) => state.status);
  const initialize = useSessionStore((state) => state.initialize);
  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    initialize();
    void initializeNotifications();
  }, [initialize]);

  useEffect(() => {
    if (fontsReady && (status === 'ready' || status === 'error')) {
      SplashScreen.hideAsync();
    }
  }, [fontsReady, status]);

  if (!fontsReady) {
    return null;
  }

  return (
    <LocaleProvider direction="rtl">
      <StatusBar style="light" />
      <View style={styles.root}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
      </View>
    </LocaleProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    direction: 'rtl',
  },
});
