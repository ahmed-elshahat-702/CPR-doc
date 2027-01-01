import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    BackHandler,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
    deleteSession,
    listEndedSessions,
    type SessionRecord,
} from "@/data/sessionRepository";
import { triggerTapHaptic } from "@/services/feedback";
import { useSessionStore } from "@/state/sessionStore";
import { formatDuration, formatShortDate } from "@/ui/format";
import { getOutcomeLabel } from "@/ui/reportCopy";
import { strings } from "@/ui/strings.ar";
import { colors, fontNames, layout, radius } from "@/ui/theme";

type HistoryResult = {
  sessions: SessionRecord[];
  failed: boolean;
};

function sessionDurationSeconds(session: SessionRecord): number {
  if (session.endedAt === null) {
    return 0;
  }
  return Math.max(0, Math.floor((session.endedAt - session.startedAt) / 1000));
}

export default function HistoryScreen() {
  const router = useRouter();
  const status = useSessionStore((state) => state.status);
  const db = useSessionStore((state) => state.db);
  const initialize = useSessionStore((state) => state.initialize);
  const startNewSession = useSessionStore((state) => state.startNewSession);
  const isStarting = useSessionStore((state) => state.isStarting);
  const startError = useSessionStore((state) => state.startError);

  const [result, setResult] = useState<HistoryResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<SessionRecord | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  useEffect(() => {
    if (status !== "ready" || !db) {
      return undefined;
    }

    let cancelled = false;
    listEndedSessions(db)
      .then((rows) => {
        if (!cancelled) {
          setResult({ sessions: rows, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ sessions: [], failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, status, reloadKey]);

  useEffect(() => {
    if (!pendingDelete) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!isDeleting) {
          setDeleteFailed(false);
          setPendingDelete(null);
        }
        return true;
      },
    );

    return () => {
      subscription.remove();
    };
  }, [pendingDelete, isDeleting]);

  const appLoading = status === "idle" || status === "loading";
  const loadFailed = status === "error" || Boolean(result?.failed);
  const loading = appLoading || (!loadFailed && result === null);
  const endedSessions = result?.sessions ?? [];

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
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleOpenReport = (session: SessionRecord) => {
    triggerTapHaptic();
    router.push({ pathname: "/report", params: { sessionId: session.id } });
  };

  const handleStartCpr = async () => {
    if (isStarting) {
      return;
    }
    triggerTapHaptic();
    const started = await startNewSession();
    if (started) {
      router.replace("/live");
    }
  };

  const handleAskDelete = (session: SessionRecord) => {
    triggerTapHaptic();
    setDeleteFailed(false);
    setPendingDelete(session);
  };

  const handleCancelDelete = () => {
    if (isDeleting) {
      return;
    }
    triggerTapHaptic();
    setDeleteFailed(false);
    setPendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    if (!db || !pendingDelete || isDeleting) {
      return;
    }
    triggerTapHaptic();
    setIsDeleting(true);
    setDeleteFailed(false);
    try {
      const deleted = await deleteSession(db, pendingDelete.id);
      if (!deleted) {
        throw new Error("Session was not deleted.");
      }
      setResult((current) =>
        current
          ? {
              ...current,
              sessions: current.sessions.filter(
                (session) => session.id !== pendingDelete.id,
              ),
            }
          : current,
      );
      setPendingDelete(null);
    } catch {
      setDeleteFailed(true);
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.centerFill}>
          <Text style={styles.subtitle}>{strings.history.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadFailed) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.messageContent}>
          <Text style={styles.title}>{strings.history.loadError}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.history.retry}
            onPress={handleRetryLoad}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.history.retry}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.history.back}
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.history.back}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{strings.history.title}</Text>
          <Text style={styles.subtitle}>{strings.history.subtitle}</Text>
        </View>

        {endedSessions.length === 0 ? (
          <>
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{strings.history.empty}</Text>
            </View>
            <View style={styles.spacer} />
            {startError ? (
              <Text style={styles.errorText}>{strings.start.startError}</Text>
            ) : null}
          </>
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
          >
            {endedSessions.map((session) => {
              const dateText = formatShortDate(session.startedAt);
              const durationText = formatDuration(
                sessionDurationSeconds(session),
              );
              const outcomeText = getOutcomeLabel(session.outcome);

              return (
                <View key={session.id} style={styles.card}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={strings.history.openA11y(
                      dateText,
                      outcomeText,
                    )}
                    onPress={() => handleOpenReport(session)}
                    style={({ pressed }) => [
                      styles.cardTop,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.dateText}>{dateText}</Text>
                    <Text style={styles.durationText}>{durationText}</Text>
                  </Pressable>
                  <View style={styles.cardBottom}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={strings.history.openA11y(
                        dateText,
                        outcomeText,
                      )}
                      onPress={() => handleOpenReport(session)}
                      style={({ pressed }) => [
                        styles.outcomeArea,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.outcomeText}>{outcomeText}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={strings.history.deleteA11y(dateText)}
                      onPress={() => handleAskDelete(session)}
                      style={({ pressed }) => [
                        styles.deleteButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.deleteButtonText}>
                        {strings.history.delete}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.footer}>
          {endedSessions.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.history.startCpr}
              accessibilityState={{ disabled: isStarting, busy: isStarting }}
              disabled={isStarting}
              onPress={() => {
                void handleStartCpr();
              }}
              style={({ pressed }) => [
                styles.dangerButton,
                pressed && !isStarting && styles.pressed,
                isStarting && styles.disabled,
              ]}
            >
              <Text style={styles.primaryButtonText}>
                {isStarting
                  ? strings.history.starting
                  : strings.history.startCpr}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.history.back}
            onPress={handleBack}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.history.back}
            </Text>
          </Pressable>
        </View>
      </View>

      {pendingDelete ? (
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel={strings.history.deleteCancel}
            disabled={isDeleting}
            onPress={handleCancelDelete}
          />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{strings.history.deleteTitle}</Text>
            <Text style={styles.sheetSubtitle}>
              {strings.history.deleteBody}
            </Text>
            <Text style={styles.sheetSession}>
              {`${formatShortDate(pendingDelete.startedAt)} · ${formatDuration(
                sessionDurationSeconds(pendingDelete),
              )} · ${getOutcomeLabel(pendingDelete.outcome)}`}
            </Text>
            {deleteFailed ? (
              <Text style={styles.errorText}>
                {strings.history.deleteError}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.history.deleteConfirm}
              accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
              disabled={isDeleting}
              onPress={() => {
                void handleConfirmDelete();
              }}
              style={({ pressed }) => [
                styles.dangerButton,
                pressed && !isDeleting && styles.pressed,
                isDeleting && styles.disabled,
              ]}
            >
              <Text style={styles.primaryButtonText}>
                {isDeleting
                  ? strings.history.deleting
                  : strings.history.deleteConfirm}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.history.deleteCancel}
              disabled={isDeleting}
              onPress={handleCancelDelete}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && !isDeleting && styles.pressed,
                isDeleting && styles.disabled,
              ]}
            >
              <Text style={styles.secondaryButtonText}>
                {strings.history.deleteCancel}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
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
  header: {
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
  list: {
    flex: 1,
  },
  listContent: {
    gap: 12,
    paddingBottom: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 4,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 56,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 56,
  },
  dateText: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 18,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  durationText: {
    color: colors.text,
    fontFamily: fontNames.semiBold,
    fontSize: 18,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  outcomeArea: {
    flex: 1,
    minHeight: 56,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  outcomeText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
  },
  deleteButton: {
    minHeight: 56,
    minWidth: 84,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  deleteButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
  },
  emptyText: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  spacer: {
    flex: 1,
  },
  footer: {
    gap: 10,
  },
  dangerButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.danger,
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
  secondaryButton: {
    minHeight: 60,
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
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cancelButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
  errorText: {
    color: colors.due,
    fontFamily: fontNames.regular,
    fontSize: 14,
    lineHeight: 20,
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
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(14, 26, 36, 0.82)",
    zIndex: 10,
    elevation: 10,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 28,
    gap: 12,
    direction: "rtl",
  },
  sheetTitle: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    lineHeight: 38,
  },
  sheetSubtitle: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  sheetSession: {
    color: colors.text,
    fontFamily: fontNames.semiBold,
    fontSize: 16,
  },
});
