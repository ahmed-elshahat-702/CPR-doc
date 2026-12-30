import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type {
  AirwayType,
  AntiarrhythmicDrug,
  DoseNumber,
  Outcome,
  ReversibleCauseId,
  Rhythm,
} from '@/domain/events';
import { getLastUndoableEvent } from '@/domain/reducer';
import { getAdrenalineReminder, getAntiarrhythmicReminder } from '@/domain/reminders';
import {
  countShocks,
  getCheckedCauseIds,
  getCycleTimer,
  getElapsedSeconds,
  getSecondsSinceLastEpinephrine,
  hasRosc,
} from '@/domain/selectors';
import { useSessionStore } from '@/state/sessionStore';
import { useNow } from '@/state/useNow';
import { getEventLabel } from '@/ui/eventLabels';
import { formatDuration } from '@/ui/format';
import { buildAdrenalineLogLabel, buildAdrenalineView, toggleCauseId } from '@/ui/liveCopy';
import {
  AirwaySheet,
  AntiarrhythmicSheet,
  CausesScreen,
  EndSheet,
  RhythmSheet,
  ShockSheet,
} from '@/ui/liveSheets';
import { strings } from '@/ui/strings.ar';
import { colors, fontNames, layout, radius } from '@/ui/theme';

type SheetKind = 'rhythm' | 'shock' | 'antiarrhythmic' | 'airway' | 'causes' | 'end' | null;

export default function LiveScreen() {
  const activeSession = useSessionStore((state) => state.activeSession);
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
  const clearActionError = useSessionStore((state) => state.clearActionError);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const now = useNow();

  useEffect(() => {
    if (sheet === null) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isSavingEvent) {
        clearActionError();
        setSheet(null);
      }
      return true;
    });

    return () => {
      subscription.remove();
    };
  }, [sheet, isSavingEvent, clearActionError]);

  if (!activeSession) {
    return <Redirect href="/" />;
  }

  const { session, state } = activeSession;
  const totalSeconds = getElapsedSeconds(state, now);
  const totalTime = formatDuration(totalSeconds);
  const cycle = getCycleTimer(state, now);
  const rosc = hasRosc(state);
  const shockCount = countShocks(state);
  const considerAntiarrhythmic = getAntiarrhythmicReminder(state).status === 'consider';
  const checkedCauseIds = getCheckedCauseIds(state);
  const adrenalineView = buildAdrenalineView(getAdrenalineReminder(state, now));
  const adrenalineElapsed = getSecondsSinceLastEpinephrine(state, now);
  const sheetAdrenalineTime =
    adrenalineElapsed === null ? '--:--' : formatDuration(adrenalineElapsed);
  const lastEvent = state.events.length > 0 ? state.events[state.events.length - 1] : null;
  const lastEventAt = lastEvent ? lastEvent.at : session.startedAt;
  const canUndo = getLastUndoableEvent(state) !== null;
  const logLabel = buildAdrenalineLogLabel();

  const toneTextStyle = adrenalineView.tone === 'due' ? styles.dueText : styles.lightText;
  const toneDetailStyle =
    adrenalineView.tone === 'due'
      ? styles.dueText
      : adrenalineView.tone === 'danger'
        ? styles.lightText
        : styles.mutedText;

  const sheetError = actionError ? strings.live.saveError : null;

  const openSheet = (next: Exclude<SheetKind, null>) => {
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

  const handleAntiarrhythmic = (drug: AntiarrhythmicDrug, doseNumber: DoseNumber) => {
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
    void runSheetAction(() => endSession(outcome));
  };

  const handleGridRosc = () => {
    clearActionError();
    void logRosc();
  };

  const handleUndo = () => {
    clearActionError();
    void undoLastEvent();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{strings.live.totalLabel}</Text>
          <Text style={styles.totalTime}>{totalTime}</Text>
        </View>

        {cycle ? (
          <View style={[styles.cycleCard, cycle.isDue && styles.dueCard]}>
            <Text style={[styles.cycleLabel, cycle.isDue && styles.dueText]}>
              {cycle.isDue ? strings.live.cycleDueLabel : strings.live.cycleRemainingLabel}
            </Text>
            <Text style={[styles.cycleTime, cycle.isDue && styles.dueText]}>
              {formatDuration(cycle.remainingSeconds)}
            </Text>
          </View>
        ) : (
          <View style={styles.cycleCard}>
            <Text style={styles.cycleLabel}>
              {rosc ? strings.live.roscDetail : strings.live.cycleRemainingLabel}
            </Text>
            <Text style={styles.cycleStopped}>{rosc ? strings.events.rosc : '--:--'}</Text>
          </View>
        )}

        <View
          style={[
            styles.adrenalineCard,
            adrenalineView.tone === 'due' && styles.dueCard,
            adrenalineView.tone === 'danger' && styles.dangerCard,
          ]}
        >
          <View style={styles.adrenalineHeader}>
            <Text style={[styles.adrenalineTitle, toneTextStyle]}>{adrenalineView.title}</Text>
            <Text style={[styles.adrenalineTime, toneTextStyle]}>{adrenalineView.timer}</Text>
          </View>
          <Text style={[styles.adrenalineDetail, toneDetailStyle]}>
            {adrenalineView.detail}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={logLabel}
            accessibilityState={{ disabled: isSavingEvent, busy: isSavingEvent }}
            disabled={isSavingEvent}
            onPress={() => {
              void logAdrenaline();
            }}
            style={({ pressed }) => [
              styles.adrenalineButton,
              adrenalineView.tone !== 'neutral' && styles.darkButton,
              pressed && !isSavingEvent && styles.pressed,
              isSavingEvent && styles.disabled,
            ]}
          >
            <Text style={styles.adrenalineButtonText}>{logLabel}</Text>
          </Pressable>
        </View>

        <View style={styles.actionGrid}>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                shockCount > 0
                  ? `${strings.live.actions.shock} ${shockCount}`
                  : strings.live.actions.shock
              }
              accessibilityState={{ disabled: isSavingEvent }}
              disabled={isSavingEvent}
              onPress={() => openSheet('shock')}
              style={({ pressed }) => [
                styles.actionButton,
                styles.shockButton,
                pressed && !isSavingEvent && styles.pressed,
                isSavingEvent && styles.disabled,
              ]}
            >
              <Text style={styles.actionText}>{strings.live.actions.shock}</Text>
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
              onPress={() => openSheet('rhythm')}
              style={({ pressed }) => [
                styles.actionButton,
                pressed && !isSavingEvent && styles.pressed,
                isSavingEvent && styles.disabled,
              ]}
            >
              <Text style={styles.actionText}>{strings.live.actions.rhythm}</Text>
            </Pressable>
          </View>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                considerAntiarrhythmic
                  ? `${strings.live.actions.amiodarone} - ${strings.live.actions.antiarrhythmicReminder}`
                  : strings.live.actions.amiodarone
              }
              accessibilityState={{ disabled: isSavingEvent }}
              disabled={isSavingEvent}
              onPress={() => openSheet('antiarrhythmic')}
              style={({ pressed }) => [
                styles.actionButton,
                styles.amiodaroneButton,
                considerAntiarrhythmic && styles.considerButton,
                pressed && !isSavingEvent && styles.pressed,
                isSavingEvent && styles.disabled,
              ]}
            >
              <Text style={[styles.actionText, considerAntiarrhythmic && styles.dueText]}>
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
              onPress={() => openSheet('airway')}
              style={({ pressed }) => [
                styles.actionButton,
                pressed && !isSavingEvent && styles.pressed,
                isSavingEvent && styles.disabled,
              ]}
            >
              <Text style={styles.actionText}>{strings.live.actions.airway}</Text>
            </Pressable>
          </View>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.live.actions.causes}
              accessibilityState={{ disabled: isSavingEvent }}
              disabled={isSavingEvent}
              onPress={() => openSheet('causes')}
              style={({ pressed }) => [
                styles.actionButton,
                pressed && !isSavingEvent && styles.pressed,
                isSavingEvent && styles.disabled,
              ]}
            >
              <Text style={styles.actionText}>{strings.live.actions.causes}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                rosc ? strings.live.actions.roscLogged : strings.live.actions.rosc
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
                {rosc ? strings.live.actions.roscLogged : strings.live.actions.rosc}
              </Text>
            </Pressable>
          </View>
        </View>

        {actionError && sheet === null ? (
          <Text style={styles.errorText}>{strings.live.saveError}</Text>
        ) : null}

        <View style={styles.spacer} />

        <View style={styles.lastEventRow}>
          <Text style={styles.lastEventLabel} numberOfLines={1}>
            {`${strings.live.lastEvent}: ${lastEvent ? getEventLabel(lastEvent) : ''}`}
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
            <Text style={styles.footerButtonText}>{strings.live.actions.undo}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.live.actions.end}
            accessibilityState={{ disabled: isSavingEvent }}
            disabled={isSavingEvent}
            onPress={() => openSheet('end')}
            style={({ pressed }) => [
              styles.footerButton,
              pressed && !isSavingEvent && styles.pressed,
              isSavingEvent && styles.disabled,
            ]}
          >
            <Text style={styles.footerButtonText}>{strings.live.actions.end}</Text>
          </Pressable>
        </View>
      </View>

      {sheet === 'rhythm' ? (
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

      {sheet === 'shock' ? (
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

      {sheet === 'antiarrhythmic' ? (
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

      {sheet === 'airway' ? (
        <AirwaySheet
          totalTime={totalTime}
          adrenalineTime={sheetAdrenalineTime}
          disabled={isSavingEvent}
          error={sheetError}
          onSave={handleAirway}
          onCancel={closeSheet}
        />
      ) : null}

      {sheet === 'causes' ? (
        <CausesScreen
          checkedCauseIds={checkedCauseIds}
          disabled={isSavingEvent}
          error={sheetError}
          onToggle={handleCauseToggle}
          onBack={closeSheet}
        />
      ) : null}

      {sheet === 'end' ? (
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
    direction: 'rtl',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  totalLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    textAlign: 'right',
  },
  totalTime: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 24,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  },
  cycleCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  cycleLabel: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  cycleTime: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 80,
    lineHeight: 96,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  },
  cycleStopped: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 48,
    lineHeight: 60,
    writingDirection: 'ltr',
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
  adrenalineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  adrenalineTitle: {
    fontFamily: fontNames.bold,
    fontSize: 20,
    flexShrink: 1,
    textAlign: 'right',
  },
  adrenalineTime: {
    fontFamily: fontNames.bold,
    fontSize: 28,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  },
  adrenalineDetail: {
    fontFamily: fontNames.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'right',
  },
  adrenalineButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  darkButton: {
    backgroundColor: colors.dueText,
  },
  adrenalineButtonText: {
    color: '#FFFFFF',
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  actionGrid: {
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    flexDirection: 'column',
    gap: 2,
  },
  considerButton: {
    backgroundColor: colors.due,
  },
  actionText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  actionReminderText: {
    fontFamily: fontNames.bold,
    fontSize: 12,
    textAlign: 'center',
  },
  countBadge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 7,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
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
    textAlign: 'right',
  },
  spacer: {
    flex: 1,
  },
  lastEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  lastEventLabel: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    flexShrink: 1,
    textAlign: 'right',
  },
  lastEventTime: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 10,
  },
  footerButton: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  footerButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: 'center',
  },
});
