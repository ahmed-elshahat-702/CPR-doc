import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useKeepAwake } from "expo-keep-awake";
import { Redirect } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    AppState,
    BackHandler,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
    type LayoutChangeEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { LoadedSession } from "@/data/sessionRepository";
import { hasClockMovedBackwards } from "@/domain/clock";
import type {
    AirwayType,
    AntiarrhythmicDrug,
    DoseNumber,
    Outcome,
    ReversibleCauseId,
    Rhythm,
} from "@/domain/events";
import { getLastUndoableEvent } from "@/domain/reducer";
import {
    getAdrenalineReminder,
    getAntiarrhythmicReminder,
} from "@/domain/reminders";
import {
    countShocks,
    getCheckedCauseIds,
    getCompressionMode,
    getCycleTimer,
    getElapsedSeconds,
    getSecondsSinceLastEpinephrine,
    hasRosc,
} from "@/domain/selectors";
import { getDueAlertCues } from "@/services/alertLogic";
import {
    cancelSessionNotifications,
    syncSessionNotifications,
} from "@/services/alerts";
import { triggerAlertHaptic, triggerTapHaptic } from "@/services/feedback";
import { useMetronome } from "@/services/metronome";
import { useSessionStore } from "@/state/sessionStore";
import { useSettingsStore } from "@/state/settingsStore";
import { useNow } from "@/state/useNow";
import { getEventLabel } from "@/ui/eventLabels";
import { formatDuration } from "@/ui/format";
import {
    buildAdrenalineLogLabel,
    buildAdrenalineView,
    getCompressionModeLabel,
    toggleCauseId,
} from "@/ui/liveCopy";
import {
    AirwaySheet,
    AntiarrhythmicSheet,
    CausesScreen,
    EndSheet,
    RhythmSheet,
    ShockSheet,
} from "@/ui/liveSheets";
import { strings } from "@/ui/strings.ar";
import { colors, fontNames, layout, radius } from "@/ui/theme";

const ALERT_SOUND = require("../../assets/sounds/alert.wav") as number;
const METRONOME_SOUND = require("../../assets/sounds/metronome.wav") as number;

type SheetKind =
  | "rhythm"
  | "shock"
  | "antiarrhythmic"
  | "airway"
  | "causes"
  | "end"
  | null;

export default function LiveRoute() {
  const activeSession = useSessionStore((state) => state.activeSession);
  const lastEndedSessionId = useSessionStore(
    (state) => state.lastEndedSessionId,
  );

  if (!activeSession) {
    if (lastEndedSessionId) {
      return (
        <Redirect
          href={{
            pathname: "/report",
            params: { sessionId: lastEndedSessionId },
          }}
        />
      );
    }
    return <Redirect href="/" />;
  }

  return <LiveSessionView activeSession={activeSession} />;
}

function LiveSessionView({ activeSession }: { activeSession: LoadedSession }) {
  const { session, state } = activeSession;
  const isSavingEvent = useSessionStore((state) => state.isSavingEvent);
  const actionError = useSessionStore((state) => state.actionError);
  const logAdrenaline = useSessionStore((state) => state.logAdrenaline);
  const logRhythm = useSessionStore((state) => state.logRhythm);
  const logShock = useSessionStore((state) => state.logShock);
  const logRosc = useSessionStore((state) => state.logRosc);
  const logAntiarrhythmic = useSessionStore((state) => state.logAntiarrhythmic);
  const logAirway = useSessionStore((state) => state.logAirway);
  const logCauseCheck = useSessionStore((state) => state.logCauseCheck);
  const undoLastEvent = useSessionStore((state) => state.undoLastEvent);
  const endSession = useSessionStore((state) => state.endSession);
  const flagClockBackwards = useSessionStore(
    (state) => state.flagClockBackwards,
  );
  const clearActionError = useSessionStore((state) => state.clearActionError);

  const metronomeRate = useSettingsStore((state) => state.metronomeRate);
  const metronomeSound = useSettingsStore((state) => state.metronomeSound);
  const alertSound = useSettingsStore((state) => state.alertSound);
  const vibration = useSettingsStore((state) => state.vibration);
  const preferredCompressionMode = useSettingsStore(
    (state) => state.compressionMode,
  );
  const isSavingSetting = useSettingsStore((state) => state.isSaving);
  const settingsError = useSettingsStore((state) => state.error);
  const setMetronomeSound = useSettingsStore(
    (state) => state.setMetronomeSound,
  );
  const clearSettingsError = useSettingsStore((state) => state.clearError);

  const [sheet, setSheet] = useState<SheetKind>(null);
  const [clockWarning, setClockWarning] = useState(
    session.clockBackwardsAt !== null,
  );
  const [availableHeight, setAvailableHeight] = useState<number | null>(null);
  const now = useNow();
  const alertPlayer = useAudioPlayer(ALERT_SOUND);
  const metronomePlayer = useAudioPlayer(METRONOME_SOUND);
  const firedCueKeys = useRef<Set<string>>(new Set());
  const highestNowRef = useRef(now);
  const clockFlagRequestedRef = useRef(false);

  useKeepAwake("cpr-live-session", { suppressDeactivateWarnings: true });

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (sheet === null) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!isSavingEvent) {
          clearActionError();
          setSheet(null);
        }
        return true;
      },
    );

    return () => {
      subscription.remove();
    };
  }, [sheet, isSavingEvent, clearActionError]);

  const clockBackwardsFlagged =
    session.clockBackwardsAt !== null ||
    clockWarning ||
    hasClockMovedBackwards(state, now);
  const totalSeconds = getElapsedSeconds(state, now);
  const totalTime = formatDuration(totalSeconds);
  const cycle = getCycleTimer(state, now);
  const rosc = hasRosc(state);
  const shockCount = countShocks(state);
  const considerAntiarrhythmic =
    getAntiarrhythmicReminder(state).status === "consider";
  const checkedCauseIds = getCheckedCauseIds(state);
  const compressionModeLabel = getCompressionModeLabel(
    getCompressionMode(state, preferredCompressionMode),
  );
  const adrenalineView = buildAdrenalineView(getAdrenalineReminder(state, now));
  const adrenalineElapsed = getSecondsSinceLastEpinephrine(state, now);
  const sheetAdrenalineTime =
    adrenalineElapsed === null ? "--:--" : formatDuration(adrenalineElapsed);
  const lastEvent =
    state.events.length > 0 ? state.events[state.events.length - 1] : null;
  const lastEventAt = lastEvent ? lastEvent.at : session.startedAt;
  const canUndo = getLastUndoableEvent(state) !== null;
  const logLabel = buildAdrenalineLogLabel();

  // Shorter phones (and larger safe areas) need tighter spacing so the bottom
  // actions stay above the system navigation bar. Touch targets stay >= 56.
  const isCompact = availableHeight !== null && availableHeight < 820;
  const handleLayout = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    setAvailableHeight((current) =>
      current !== null && Math.abs(current - nextHeight) < 1
        ? current
        : nextHeight,
    );
  };

  const toneTextStyle =
    adrenalineView.tone === "due" ? styles.dueText : styles.lightText;
  const toneDetailStyle =
    adrenalineView.tone === "due"
      ? styles.dueText
      : adrenalineView.tone === "danger"
        ? styles.lightText
        : styles.mutedText;

  const sheetError = actionError ? strings.live.saveError : null;

  useMetronome({
    enabled: !rosc && metronomeSound,
    ratePerMinute: metronomeRate,
    onTick: () => {
      void metronomePlayer
        .seekTo(0)
        .then(() => {
          metronomePlayer.play();
        })
        .catch(() => {});
    },
  });

  useEffect(() => {
    if (session.clockBackwardsAt !== null || clockFlagRequestedRef.current) {
      highestNowRef.current = Math.max(highestNowRef.current, now);
      return;
    }
    if (hasClockMovedBackwards(state, now, highestNowRef.current)) {
      clockFlagRequestedRef.current = true;
      setClockWarning(true);
      void flagClockBackwards(now);
      return;
    }
    if (now > highestNowRef.current) {
      highestNowRef.current = now;
    }
  }, [session.clockBackwardsAt, state, now, flagClockBackwards]);

  useEffect(() => {
    firedCueKeys.current = new Set();
  }, [session.id]);

  useEffect(() => {
    const fresh = getDueAlertCues(state, now).filter(
      (cue) => !firedCueKeys.current.has(cue.key),
    );
    if (fresh.length === 0) {
      return;
    }
    for (const cue of fresh) {
      firedCueKeys.current.add(cue.key);
    }
    const severity = fresh.some((cue) => cue.severity === "error")
      ? "error"
      : "warning";
    triggerAlertHaptic(severity);
    if (alertSound) {
      void alertPlayer
        .seekTo(0)
        .then(() => {
          alertPlayer.play();
        })
        .catch(() => {});
    }
  }, [state, now, alertSound, alertPlayer]);

  useEffect(() => {
    void syncSessionNotifications(state, Date.now(), { alertSound, vibration });
  }, [state, alertSound, vibration]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void syncSessionNotifications(state, Date.now(), {
          alertSound,
          vibration,
        });
      }
    });
    return () => {
      subscription.remove();
    };
  }, [state, alertSound, vibration]);

  useEffect(
    () => () => {
      void cancelSessionNotifications();
    },
    [session.id],
  );

  const openSheet = (next: Exclude<SheetKind, null>) => {
    triggerTapHaptic();
    clearActionError();
    setSheet(next);
  };

  const closeSheet = () => {
    if (!isSavingEvent) {
      clearActionError();
      setSheet(null);
    }
  };

  const runSheetAction = async (action: () => Promise<boolean>) => {
    const saved = await action();
    if (saved) {
      setSheet(null);
    }
  };

  const handleRhythm = (rhythm: Rhythm) => {
    void runSheetAction(() => logRhythm(rhythm));
  };

  const handleRosc = () => {
    void runSheetAction(() => logRosc());
  };

  const handleShock = (energyJ?: number) => {
    void runSheetAction(() => logShock(energyJ));
  };

  const handleAntiarrhythmic = (
    drug: AntiarrhythmicDrug,
    doseNumber: DoseNumber,
  ) => {
    void runSheetAction(() => logAntiarrhythmic(drug, doseNumber));
  };

  const handleAirway = (airway: AirwayType, etco2MmHg?: number) => {
    void runSheetAction(() => logAirway(airway, etco2MmHg));
  };

  const handleCauseToggle = (causeId: ReversibleCauseId) => {
    if (isSavingEvent) {
      return;
    }
    void logCauseCheck(toggleCauseId(checkedCauseIds, causeId));
  };

  const handleEnd = (outcome: Outcome) => {
    // Saving END clears the active session; LiveRoute then redirects to the report.
    void endSession(outcome);
  };

  const handleGridRosc = () => {
    triggerTapHaptic();
    clearActionError();
    void logRosc();
  };

  const handleUndo = () => {
    triggerTapHaptic();
    clearActionError();
    void undoLastEvent();
  };

  const handleToggleMetronome = () => {
    triggerTapHaptic();
    clearSettingsError();
    void setMetronomeSound(!metronomeSound);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View
        style={[styles.content, isCompact && styles.contentCompact]}
        onLayout={handleLayout}
      >
        <View style={styles.totalRow}>
          <View style={styles.totalColumn}>
            <View style={styles.totalInfo}>
              <Text style={styles.totalLabel}>{strings.live.totalLabel}</Text>
              <Text style={styles.totalTime}>{totalTime}</Text>
            </View>
            <View
              accessible
              accessibilityLabel={`${strings.settings.compressions}: ${compressionModeLabel}`}
              style={styles.compressionRow}
            >
              <Text style={styles.compressionLabel}>
                {strings.settings.compressions}
              </Text>
              <Text style={styles.compressionValue}>
                {compressionModeLabel}
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={strings.live.actions.metronomeA11y}
            accessibilityState={{
              checked: metronomeSound,
              disabled: isSavingSetting,
            }}
            disabled={isSavingSetting}
            onPress={handleToggleMetronome}
            style={({ pressed }) => [
              styles.metronomeToggle,
              !metronomeSound && styles.metronomeToggleMuted,
              pressed && !isSavingSetting && styles.pressed,
              isSavingSetting && styles.disabled,
            ]}
          >
            <Text style={styles.metronomeToggleTitle}>
              {strings.live.actions.metronome}
            </Text>
            <Text style={styles.metronomeToggleState}>
              {metronomeSound
                ? strings.live.actions.metronomeOn
                : strings.live.actions.metronomeMuted}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={[
            styles.bodyContent,
            isCompact && styles.bodyContentCompact,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {clockBackwardsFlagged ? (
            <View style={styles.clockWarning} accessibilityRole="alert">
              <Text style={styles.clockWarningText}>
                {strings.live.clockBackwards}
              </Text>
            </View>
          ) : null}

          {cycle ? (
            <View
              style={[
                styles.cycleCard,
                isCompact && styles.cycleCardCompact,
                cycle.isDue && styles.dueCard,
              ]}
            >
              <Text
                style={[
                  styles.cycleLabel,
                  isCompact && styles.cycleLabelCompact,
                  cycle.isDue && styles.dueText,
                ]}
              >
                {cycle.isDue
                  ? strings.live.cycleDueLabel
                  : strings.live.cycleRemainingLabel}
              </Text>
              <Text
                style={[
                  styles.cycleTime,
                  isCompact && styles.cycleTimeCompact,
                  cycle.isDue && styles.dueText,
                ]}
              >
                {formatDuration(cycle.remainingSeconds)}
              </Text>
            </View>
          ) : (
            <View
              style={[styles.cycleCard, isCompact && styles.cycleCardCompact]}
            >
              <Text
                style={[
                  styles.cycleLabel,
                  isCompact && styles.cycleLabelCompact,
                ]}
              >
                {rosc
                  ? strings.live.roscDetail
                  : strings.live.cycleRemainingLabel}
              </Text>
              <Text
                style={[
                  styles.cycleStopped,
                  isCompact && styles.cycleStoppedCompact,
                ]}
              >
                {rosc ? strings.events.rosc : "--:--"}
              </Text>
            </View>
          )}

          <View
            style={[
              styles.adrenalineCard,
              isCompact && styles.adrenalineCardCompact,
              adrenalineView.tone === "due" && styles.dueCard,
              adrenalineView.tone === "danger" && styles.dangerCard,
            ]}
          >
            <View style={styles.adrenalineHeader}>
              <Text
                style={[
                  styles.adrenalineTitle,
                  isCompact && styles.adrenalineTitleCompact,
                  toneTextStyle,
                ]}
              >
                {adrenalineView.title}
              </Text>
              <Text
                style={[
                  styles.adrenalineTime,
                  isCompact && styles.adrenalineTimeCompact,
                  toneTextStyle,
                ]}
              >
                {adrenalineView.timer}
              </Text>
            </View>
            <Text
              style={[
                styles.adrenalineDetail,
                isCompact && styles.adrenalineDetailCompact,
                toneDetailStyle,
              ]}
            >
              {adrenalineView.detail}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={logLabel}
              accessibilityState={{
                disabled: isSavingEvent,
                busy: isSavingEvent,
              }}
              disabled={isSavingEvent}
              onPress={() => {
                triggerTapHaptic();
                void logAdrenaline();
              }}
              style={({ pressed }) => [
                styles.adrenalineButton,
                isCompact && styles.adrenalineButtonCompact,
                adrenalineView.tone !== "neutral" && styles.darkButton,
                pressed && !isSavingEvent && styles.pressed,
                isSavingEvent && styles.disabled,
              ]}
            >
              <Text style={styles.adrenalineButtonText}>{logLabel}</Text>
            </Pressable>
          </View>

          <View
            style={[styles.actionGrid, isCompact && styles.actionGridCompact]}
          >
            <View
              style={[styles.actionRow, isCompact && styles.actionRowCompact]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  shockCount > 0
                    ? `${strings.live.actions.shock} ${shockCount}`
                    : strings.live.actions.shock
                }
                accessibilityState={{ disabled: isSavingEvent }}
                disabled={isSavingEvent}
                onPress={() => openSheet("shock")}
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.shockButton,
                  pressed && !isSavingEvent && styles.pressed,
                  isSavingEvent && styles.disabled,
                ]}
              >
                <Text style={styles.actionText}>
                  {strings.live.actions.shock}
                </Text>
                {shockCount > 0 ? (
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{shockCount}</Text>
                  </View>
                ) : null}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.live.actions.rhythm}
                accessibilityState={{ disabled: isSavingEvent }}
                disabled={isSavingEvent}
                onPress={() => openSheet("rhythm")}
                style={({ pressed }) => [
                  styles.actionButton,
                  pressed && !isSavingEvent && styles.pressed,
                  isSavingEvent && styles.disabled,
                ]}
              >
                <Text style={styles.actionText}>
                  {strings.live.actions.rhythm}
                </Text>
              </Pressable>
            </View>
            <View
              style={[styles.actionRow, isCompact && styles.actionRowCompact]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  considerAntiarrhythmic
                    ? `${strings.live.actions.amiodarone} - ${strings.live.actions.antiarrhythmicReminder}`
                    : strings.live.actions.amiodarone
                }
                accessibilityState={{ disabled: isSavingEvent }}
                disabled={isSavingEvent}
                onPress={() => openSheet("antiarrhythmic")}
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.amiodaroneButton,
                  considerAntiarrhythmic && styles.considerButton,
                  pressed && !isSavingEvent && styles.pressed,
                  isSavingEvent && styles.disabled,
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    considerAntiarrhythmic && styles.dueText,
                  ]}
                >
                  {strings.live.actions.amiodarone}
                </Text>
                {considerAntiarrhythmic ? (
                  <Text style={[styles.actionReminderText, styles.dueText]}>
                    {strings.live.actions.antiarrhythmicHint}
                  </Text>
                ) : null}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.live.actions.airway}
                accessibilityState={{ disabled: isSavingEvent }}
                disabled={isSavingEvent}
                onPress={() => openSheet("airway")}
                style={({ pressed }) => [
                  styles.actionButton,
                  pressed && !isSavingEvent && styles.pressed,
                  isSavingEvent && styles.disabled,
                ]}
              >
                <Text style={styles.actionText}>
                  {strings.live.actions.airway}
                </Text>
              </Pressable>
            </View>
            <View
              style={[styles.actionRow, isCompact && styles.actionRowCompact]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.live.actions.causes}
                accessibilityState={{ disabled: isSavingEvent }}
                disabled={isSavingEvent}
                onPress={() => openSheet("causes")}
                style={({ pressed }) => [
                  styles.actionButton,
                  pressed && !isSavingEvent && styles.pressed,
                  isSavingEvent && styles.disabled,
                ]}
              >
                <Text style={styles.actionText}>
                  {strings.live.actions.causes}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  rosc
                    ? strings.live.actions.roscLogged
                    : strings.live.actions.rosc
                }
                accessibilityState={{ disabled: isSavingEvent || rosc }}
                disabled={isSavingEvent || rosc}
                onPress={handleGridRosc}
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.roscButton,
                  pressed && !isSavingEvent && !rosc && styles.pressed,
                  (isSavingEvent || rosc) && styles.disabled,
                ]}
              >
                <Text style={styles.actionText}>
                  {rosc
                    ? strings.live.actions.roscLogged
                    : strings.live.actions.rosc}
                </Text>
              </Pressable>
            </View>
          </View>

          {actionError && sheet === null ? (
            <Text style={styles.errorText}>{strings.live.saveError}</Text>
          ) : null}
          {settingsError && sheet === null ? (
            <Text style={styles.errorText}>{strings.settings.saveError}</Text>
          ) : null}
        </ScrollView>

        <View style={styles.lastEventRow}>
          <Text style={styles.lastEventLabel} numberOfLines={1}>
            {`${strings.live.lastEvent}: ${lastEvent ? getEventLabel(lastEvent) : ""}`}
          </Text>
          <Text style={styles.lastEventTime}>
            {formatDuration((lastEventAt - session.startedAt) / 1000)}
          </Text>
        </View>

        <View style={styles.bottomActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.live.actions.undo}
            accessibilityState={{ disabled: !canUndo || isSavingEvent }}
            disabled={!canUndo || isSavingEvent}
            onPress={handleUndo}
            style={({ pressed }) => [
              styles.footerButton,
              pressed && canUndo && !isSavingEvent && styles.pressed,
              (!canUndo || isSavingEvent) && styles.disabled,
            ]}
          >
            <Text style={styles.footerButtonText}>
              {strings.live.actions.undo}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.live.actions.end}
            accessibilityState={{ disabled: isSavingEvent }}
            disabled={isSavingEvent}
            onPress={() => openSheet("end")}
            style={({ pressed }) => [
              styles.footerButton,
              pressed && !isSavingEvent && styles.pressed,
              isSavingEvent && styles.disabled,
            ]}
          >
            <Text style={styles.footerButtonText}>
              {strings.live.actions.end}
            </Text>
          </Pressable>
        </View>
      </View>

      {sheet === "rhythm" ? (
        <RhythmSheet
          totalTime={totalTime}
          adrenalineTime={sheetAdrenalineTime}
          disabled={isSavingEvent}
          error={sheetError}
          alreadyRosc={rosc}
          onRhythm={handleRhythm}
          onRosc={handleRosc}
          onCancel={closeSheet}
        />
      ) : null}

      {sheet === "shock" ? (
        <ShockSheet
          totalTime={totalTime}
          adrenalineTime={sheetAdrenalineTime}
          disabled={isSavingEvent}
          error={sheetError}
          shockNumber={shockCount + 1}
          onShock={handleShock}
          onCancel={closeSheet}
        />
      ) : null}

      {sheet === "antiarrhythmic" ? (
        <AntiarrhythmicSheet
          totalTime={totalTime}
          adrenalineTime={sheetAdrenalineTime}
          disabled={isSavingEvent}
          error={sheetError}
          considerAntiarrhythmic={considerAntiarrhythmic}
          onSelect={handleAntiarrhythmic}
          onCancel={closeSheet}
        />
      ) : null}

      {sheet === "airway" ? (
        <AirwaySheet
          totalTime={totalTime}
          adrenalineTime={sheetAdrenalineTime}
          disabled={isSavingEvent}
          error={sheetError}
          onSave={handleAirway}
          onCancel={closeSheet}
        />
      ) : null}

      {sheet === "causes" ? (
        <CausesScreen
          checkedCauseIds={checkedCauseIds}
          disabled={isSavingEvent}
          error={sheetError}
          onToggle={handleCauseToggle}
          onBack={closeSheet}
        />
      ) : null}

      {sheet === "end" ? (
        <EndSheet
          totalTime={totalTime}
          adrenalineTime={sheetAdrenalineTime}
          disabled={isSavingEvent}
          error={sheetError}
          onEnd={handleEnd}
          onCancel={closeSheet}
        />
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
  contentCompact: {
    paddingVertical: 16,
    gap: 10,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    gap: 14,
    paddingBottom: 4,
  },
  bodyContentCompact: {
    gap: 10,
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  totalColumn: {
    flexShrink: 1,
    gap: 2,
  },
  totalInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  compressionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  compressionLabel: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  compressionValue: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 13,
    lineHeight: 18,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  totalLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
  },
  totalTime: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 24,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  metronomeToggle: {
    minHeight: 56,
    minWidth: 98,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  metronomeToggleMuted: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.muted,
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
    textAlign: "center",
  },
  metronomeToggleTitle: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 15,
    textAlign: "center",
  },
  metronomeToggleState: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 13,
    textAlign: "center",
  },
  cycleCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    alignItems: "center",
    gap: 4,
  },
  cycleCardCompact: {
    padding: 10,
    gap: 0,
  },
  cycleLabelCompact: {
    fontSize: 15,
    lineHeight: 21,
  },
  cycleTimeCompact: {
    fontSize: 60,
    lineHeight: 70,
  },
  cycleStoppedCompact: {
    fontSize: 40,
    lineHeight: 48,
  },
  cycleLabel: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  cycleTime: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 80,
    lineHeight: 96,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  cycleStopped: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 48,
    lineHeight: 60,
    writingDirection: "ltr",
  },
  dueCard: {
    backgroundColor: colors.due,
  },
  dangerCard: {
    backgroundColor: colors.danger,
  },
  dueText: {
    color: colors.dueText,
  },
  lightText: {
    color: colors.text,
  },
  mutedText: {
    color: colors.muted,
  },
  adrenalineCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 8,
  },
  adrenalineCardCompact: {
    padding: 12,
    gap: 4,
  },
  adrenalineTitleCompact: {
    fontSize: 18,
  },
  adrenalineTimeCompact: {
    fontSize: 24,
  },
  adrenalineDetailCompact: {
    fontSize: 14,
    lineHeight: 20,
  },
  adrenalineButtonCompact: {
    minHeight: 56,
    paddingVertical: 8,
  },
  adrenalineHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  adrenalineTitle: {
    fontFamily: fontNames.bold,
    fontSize: 20,
    flexShrink: 1,
  },
  adrenalineTime: {
    fontFamily: fontNames.bold,
    fontSize: 28,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  adrenalineDetail: {
    fontFamily: fontNames.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  adrenalineButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  darkButton: {
    backgroundColor: colors.dueText,
  },
  adrenalineButtonText: {
    color: "#FFFFFF",
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  actionGrid: {
    gap: 10,
  },
  actionGridCompact: {
    gap: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  actionRowCompact: {
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  shockButton: {
    backgroundColor: colors.danger,
  },
  roscButton: {
    backgroundColor: colors.success,
  },
  amiodaroneButton: {
    flexDirection: "column",
    gap: 2,
  },
  considerButton: {
    backgroundColor: colors.due,
  },
  actionText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
  actionReminderText: {
    fontFamily: fontNames.bold,
    fontSize: 12,
    textAlign: "center",
  },
  countBadge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 7,
    backgroundColor: "rgba(0, 0, 0, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  countBadgeText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 14,
    fontVariant: ["tabular-nums"],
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
  },
  spacer: {
    flex: 1,
  },
  lastEventRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  lastEventLabel: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    flexShrink: 1,
  },
  lastEventTime: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  bottomActions: {
    flexDirection: "row",
    gap: 10,
  },
  footerButton: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  footerButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
  },
});
