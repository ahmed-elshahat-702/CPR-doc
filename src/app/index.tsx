import { Redirect, useRouter } from "expo-router";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { protocol } from "@/clinical/protocol";
import type { LoadedSession } from "@/data/sessionRepository";
import { triggerTapHaptic } from "@/services/feedback";
import { useSessionStore } from "@/state/sessionStore";
import { useSettingsStore } from "@/state/settingsStore";
import { getEventLabel } from "@/ui/eventLabels";
import { formatClockTime, formatDuration } from "@/ui/format";
import { strings } from "@/ui/strings.ar";
import { colors, fontNames, layout, radius } from "@/ui/theme";

export default function IndexScreen() {
  const status = useSessionStore((state) => state.status);
  const activeSession = useSessionStore((state) => state.activeSession);
  const initialize = useSessionStore((state) => state.initialize);
  const disclaimerAccepted = useSettingsStore(
    (state) => state.disclaimerAccepted,
  );

  if (status === "idle" || status === "loading") {
    return <LoadingView />;
  }

  if (status === "error") {
    return <LoadErrorView onRetry={initialize} />;
  }

  if (!disclaimerAccepted) {
    return <Redirect href="/disclaimer" />;
  }

  if (activeSession) {
    return <ResumeView session={activeSession} />;
  }

  return <StartView />;
}

function StartView() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isStarting = useSessionStore((state) => state.isStarting);
  const startError = useSessionStore((state) => state.startError);
  const startNewSession = useSessionStore((state) => state.startNewSession);
  const metronomeRate = useSettingsStore((state) => state.metronomeRate);

  const diameter = Math.max(180, Math.min(270, width - 80, height * 0.36));
  const innerDiameter = diameter - 24;

  const handleStart = async () => {
    triggerTapHaptic();
    const started = await startNewSession();
    if (started) {
      router.replace("/live");
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{strings.start.title}</Text>
          <Text style={styles.hint}>{strings.start.hint}</Text>
        </View>

        <View style={styles.center}>
          <View
            style={[
              styles.startRing,
              { width: diameter, height: diameter, borderRadius: diameter / 2 },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.start.startButton}
              accessibilityState={{ disabled: isStarting, busy: isStarting }}
              disabled={isStarting}
              onPress={handleStart}
              style={({ pressed }) => [
                styles.startButton,
                {
                  width: innerDiameter,
                  height: innerDiameter,
                  borderRadius: innerDiameter / 2,
                },
                pressed && !isStarting && styles.pressed,
                isStarting && styles.disabled,
              ]}
            >
              <Text
                style={[
                  styles.startButtonText,
                  diameter < 230 && styles.startButtonTextSmall,
                ]}
              >
                {isStarting
                  ? strings.start.starting
                  : strings.start.startButton}
              </Text>
            </Pressable>
          </View>
        </View>

        {startError ? (
          <Text style={styles.errorText}>{strings.start.startError}</Text>
        ) : null}

        <View style={styles.infoCard}>
          <InfoRow
            label={strings.start.patientLabel}
            value={strings.start.patientValue}
          />
          <InfoRow
            label={strings.start.protocolLabel}
            value={protocol.version}
            ltr
          />
          <InfoRow
            label={strings.start.metronomeLabel}
            value={`${metronomeRate} / min`}
            ltr
          />
        </View>

        <View style={styles.linkRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.start.historyLink}
            onPress={() => {
              triggerTapHaptic();
              router.push("/history");
            }}
            style={({ pressed }) => [
              styles.linkButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.linkButtonText}>
              {strings.start.historyLink}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.start.settingsLink}
            onPress={() => {
              triggerTapHaptic();
              router.push("/settings");
            }}
            style={({ pressed }) => [
              styles.linkButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.linkButtonText}>
              {strings.start.settingsLink}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function ResumeView({ session }: { session: LoadedSession }) {
  const router = useRouter();
  const events = session.state.events;
  const lastEvent = events.length > 0 ? events[events.length - 1] : null;
  const lastEventAt = lastEvent ? lastEvent.at : session.session.startedAt;
  const lastEventLabel = lastEvent
    ? `${strings.resume.lastEvent}: ${getEventLabel(lastEvent)}`
    : strings.resume.lastEvent;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.resumeContent}>
        <View style={styles.header}>
          <Text style={styles.title}>{strings.resume.title}</Text>
          <Text style={styles.hint}>{strings.resume.hint}</Text>
        </View>

        <View style={styles.infoCard}>
          <InfoRow
            label={strings.resume.startedAt}
            value={formatClockTime(session.session.startedAt)}
            ltr
          />
          <InfoRow
            label={lastEventLabel}
            value={formatDuration(
              (lastEventAt - session.session.startedAt) / 1000,
            )}
            ltr
          />
        </View>

        <View style={styles.resumeFooter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.resume.continueButton}
            onPress={() => {
              triggerTapHaptic();
              router.replace("/live");
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {strings.resume.continueButton}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function LoadingView() {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.centerFill}>
        <Text style={styles.hint}>{strings.start.loading}</Text>
      </View>
    </SafeAreaView>
  );
}

function LoadErrorView({ onRetry }: { onRetry: () => void }) {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.errorContent}>
        <Text style={styles.title}>{strings.start.loadErrorTitle}</Text>
        <Text style={styles.hint}>{strings.start.loadErrorHint}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.start.retry}
          onPress={() => {
            triggerTapHaptic();
            onRetry();
          }}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>{strings.start.retry}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function InfoRow({
  label,
  value,
  ltr = false,
}: {
  label: string;
  value: string;
  ltr?: boolean;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, ltr && styles.ltrValue]}>{value}</Text>
    </View>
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
  resumeContent: {
    flex: 1,
    direction: "rtl",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
  },
  header: {
    gap: 8,
  },
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 30,
  },
  hint: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centerFill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: layout.screenPadding,
  },
  startRing: {
    backgroundColor: "rgba(198, 47, 59, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  startButton: {
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  startButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 40,
    textAlign: "center",
  },
  startButtonTextSmall: {
    fontSize: 32,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.65,
  },
  errorText: {
    color: colors.due,
    fontFamily: fontNames.regular,
    fontSize: 14,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  infoLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    flexShrink: 1,
  },
  infoValue: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
  },
  ltrValue: {
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  linkRow: {
    flexDirection: "row",
    gap: 10,
  },
  linkButton: {
    flex: 1,
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  linkButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  resumeFooter: {
    marginTop: "auto",
    gap: 10,
  },
  primaryButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  errorContent: {
    flex: 1,
    direction: "rtl",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
    justifyContent: "center",
  },
  retryButton: {
    minHeight: layout.minTouch,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
});
