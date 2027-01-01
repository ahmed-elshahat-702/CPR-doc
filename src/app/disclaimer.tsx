import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { triggerTapHaptic } from "@/services/feedback";
import { useSettingsStore } from "@/state/settingsStore";
import { strings } from "@/ui/strings.ar";
import { colors, fontNames, layout, radius } from "@/ui/theme";

export default function DisclaimerScreen() {
  const router = useRouter();
  const acceptDisclaimer = useSettingsStore((state) => state.acceptDisclaimer);
  const [isAccepting, setIsAccepting] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleAccept = async () => {
    if (isAccepting) {
      return;
    }
    triggerTapHaptic();
    setFailed(false);
    setIsAccepting(true);
    try {
      const saved = await acceptDisclaimer();
      if (saved) {
        router.replace("/");
      } else {
        setFailed(true);
      }
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>{strings.disclaimer.title}</Text>

          {strings.disclaimer.cards.map((card) => (
            <View key={card} style={styles.card}>
              <Text style={styles.cardText}>{card}</Text>
            </View>
          ))}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.disclaimer.privacyLink}
            onPress={() => {
              triggerTapHaptic();
              router.push("/privacy");
            }}
            style={({ pressed }) => [
              styles.privacyLink,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.privacyLinkText}>
              {strings.disclaimer.privacyLink}
            </Text>
          </Pressable>
        </ScrollView>

        {failed ? (
          <Text style={styles.errorText}>{strings.disclaimer.saveError}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.disclaimer.accept}
          accessibilityState={{ disabled: isAccepting, busy: isAccepting }}
          disabled={isAccepting}
          onPress={() => {
            void handleAccept();
          }}
          style={({ pressed }) => [
            styles.acceptButton,
            pressed && !isAccepting && styles.pressed,
            isAccepting && styles.disabled,
          ]}
        >
          <Text style={styles.acceptButtonText}>
            {isAccepting
              ? strings.disclaimer.accepting
              : strings.disclaimer.accept}
          </Text>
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
    direction: "rtl",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 4,
  },
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    lineHeight: 38,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
  },
  cardText: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  privacyLink: {
    minHeight: layout.minTouch,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  privacyLinkText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  errorText: {
    color: colors.due,
    fontFamily: fontNames.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  acceptButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  acceptButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.65,
  },
});
