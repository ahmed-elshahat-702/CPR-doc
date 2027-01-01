import { useCanGoBack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { loadSessionById, type LoadedSession } from "@/data/sessionRepository";
import { triggerTapHaptic } from "@/services/feedback";
import { exportReportToPdf } from "@/services/reportPdf";
import { useSessionStore } from "@/state/sessionStore";
import { buildReportViewModel } from "@/ui/reportCopy";
import { strings } from "@/ui/strings.ar";
import { colors, fontNames, layout, radius } from "@/ui/theme";

type LoadResult = {
  sessionId: string;
  loaded: LoadedSession | null;
  failed: boolean;
};

export default function ReportScreen() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionId = Array.isArray(params.sessionId)
    ? params.sessionId[0]
    : params.sessionId;

  const status = useSessionStore((state) => state.status);
  const db = useSessionStore((state) => state.db);
  const initialize = useSessionStore((state) => state.initialize);
  const clearLastEndedSessionId = useSessionStore(
    (state) => state.clearLastEndedSessionId,
  );

  const [result, setResult] = useState<LoadResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);

  useEffect(() => {
    clearLastEndedSessionId();
  }, [clearLastEndedSessionId]);

  useEffect(() => {
    if (status !== "ready" || !db || !sessionId) {
      return undefined;
    }

    let cancelled = false;
    loadSessionById(db, sessionId)
      .then((loaded) => {
        if (!cancelled) {
          setResult({ sessionId, loaded, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ sessionId, loaded: null, failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, status, sessionId, reloadKey]);

  const currentResult = result?.sessionId === sessionId ? result : null;
  const appLoading = status === "idle" || status === "loading";
  const loadFailed = status === "error" || Boolean(currentResult?.failed);
  const loading =
    appLoading || (!loadFailed && Boolean(sessionId) && currentResult === null);
  const loaded = currentResult?.loaded ?? null;
  const report = loaded
    ? buildReportViewModel(loaded.session, loaded.state)
    : null;

  const handleRetryLoad = () => {
    triggerTapHaptic();
    setResult(null);
    if (status === "error") {
      void initialize();
    } else {
      setReloadKey((key) => key + 1);
    }
  };

  const handleBack = () => {
    triggerTapHaptic();
    if (canGoBack) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleExport = async () => {
    if (!report || exporting) {
      return;
    }
    triggerTapHaptic();
    setExportFailed(false);
    setExporting(true);
    try {
      await exportReportToPdf(report);
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };

  const handleNewSession = () => {
    triggerTapHaptic();
    router.dismissTo("/");
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.centerFill}>
          <Text style={styles.subtitle}>{strings.report.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadFailed) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.messageContent}>
          <Text style={styles.title}>{strings.report.loadError}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.report.retry}
            onPress={handleRetryLoad}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.report.retry}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.report.back}
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.backButtonText}>{strings.report.back}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!report) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.messageContent}>
          <Text style={styles.title}>{strings.report.notFoundTitle}</Text>
          <Text style={styles.subtitle}>{strings.report.notFoundHint}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.report.back}
            onPress={handleBack}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.report.back}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <Text style={styles.title}>{strings.report.title}</Text>
            <Text style={styles.subtitle}>{report.startedAtText}</Text>
          </View>
          {canGoBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.report.back}
              onPress={handleBack}
              style={({ pressed }) => [
                styles.headerBackButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.headerBackText}>{strings.report.back}</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.card}>
            <SummaryRow
              label={strings.report.duration}
              value={report.durationText}
              ltr
            />
            <SummaryRow
              label={strings.report.outcome}
              value={report.outcomeText}
            />
          </View>

          <Text style={styles.sectionTitle}>
            {strings.report.timelineTitle}
          </Text>
          <View style={styles.card}>
            {report.timeline.length === 0 ? (
              <Text style={styles.emptyText}>
                {strings.report.timelineEmpty}
              </Text>
            ) : (
              report.timeline.map((item) => (
                <View key={item.id} style={styles.timelineRow}>
                  <Text style={styles.timelineLabel}>{item.label}</Text>
                  <Text style={styles.timelineTime}>{item.timeText}</Text>
                </View>
              ))
            )}
          </View>

          <Text style={styles.sectionTitle}>{strings.report.countsTitle}</Text>
          <View style={styles.card}>
            {report.counts.map((row) => (
              <SummaryRow
                key={row.label}
                label={row.label}
                value={row.value}
                ltr
              />
            ))}
          </View>

          {report.clockBackwards ? (
            <View style={styles.clockWarning} accessibilityRole="alert">
              <Text style={styles.clockWarningText}>
                {strings.report.clockBackwards}
              </Text>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>{strings.report.infoTitle}</Text>
          <View style={styles.card}>
            {report.meta.map((row) => (
              <SummaryRow
                key={row.label}
                label={row.label}
                value={row.value}
                ltr
              />
            ))}
          </View>
        </ScrollView>

        {exportFailed ? (
          <Text style={styles.errorText}>{strings.report.exportError}</Text>
        ) : null}

        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.report.exportPdf}
            accessibilityState={{ disabled: exporting, busy: exporting }}
            disabled={exporting}
            onPress={() => {
              void handleExport();
            }}
            style={({ pressed }) => [
              styles.exportButton,
              pressed && !exporting && styles.pressed,
              exporting && styles.disabled,
            ]}
          >
            <Text style={styles.exportButtonText}>
              {exporting
                ? strings.report.exportingPdf
                : strings.report.exportPdf}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.report.newSession}
            onPress={handleNewSession}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.report.newSession}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function SummaryRow({
  label,
  value,
  ltr = false,
}: {
  label: string;
  value: string;
  ltr?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, ltr && styles.ltrValue]}>{value}</Text>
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
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  header: {
    flex: 1,
    gap: 6,
  },
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    lineHeight: 38,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  headerBackButton: {
    minHeight: 56,
    minWidth: 76,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerBackText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 16,
    textAlign: "center",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: 10,
    paddingBottom: 6,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 10,
  },
  sectionTitle: {
    color: colors.muted,
    fontFamily: fontNames.bold,
    fontSize: 16,

    marginTop: 4,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    flexShrink: 1,
  },
  summaryValue: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 16,
    textAlign: "left",
  },
  ltrValue: {
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  timelineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  timelineLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    flexShrink: 1,
  },
  timelineTime: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
  },
  clockWarning: {
    backgroundColor: colors.due,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  clockWarningText: {
    color: colors.dueText,
    fontFamily: fontNames.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    color: colors.due,
    fontFamily: fontNames.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    gap: 10,
  },
  exportButton: {
    minHeight: 64,
    borderRadius: radius.button,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  exportButtonText: {
    color: colors.bg,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  secondaryButton: {
    minHeight: 64,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  backButton: {
    minHeight: 56,
    borderRadius: radius.button,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
  centerFill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: layout.screenPadding,
  },
  messageContent: {
    flex: 1,
    direction: "rtl",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
    justifyContent: "center",
  },
});
