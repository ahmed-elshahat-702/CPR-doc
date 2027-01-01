import { useCanGoBack, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { triggerTapHaptic } from '@/services/feedback';
import { strings } from '@/ui/strings.ar';
import { colors, fontNames, layout, radius } from '@/ui/theme';

export default function PrivacyScreen() {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  const handleBack = () => {
    triggerTapHaptic();
    if (canGoBack) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <Text style={styles.title}>{strings.privacy.title}</Text>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.introText}>{strings.privacy.intro}</Text>
            <Text style={styles.updatedText}>{strings.privacy.updated}</Text>
          </View>

          {strings.privacy.sections.map((section) => (
            <View key={section.title} style={styles.card}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          ))}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.privacy.back}
          onPress={handleBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Text style={styles.backButtonText}>{strings.privacy.back}</Text>
        </Pressable>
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
  },
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    lineHeight: 38,
    textAlign: 'right',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 8,
  },
  introText: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  updatedText: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'right',
  },
  sectionBody: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'right',
  },
  backButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});
