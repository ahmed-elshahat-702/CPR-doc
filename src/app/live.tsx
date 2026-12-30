import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSessionStore } from '@/state/sessionStore';
import { strings } from '@/ui/strings.ar';
import { colors, fontNames, layout } from '@/ui/theme';

export default function LiveScreen() {
  const activeSession = useSessionStore((state) => state.activeSession);

  if (!activeSession) {
    return <Redirect href="/" />;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <Text style={styles.title}>{strings.live.title}</Text>
        <Text style={styles.hint}>{strings.live.placeholder}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
    direction: 'rtl',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 30,
    textAlign: 'center',
  },
  hint: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
});
