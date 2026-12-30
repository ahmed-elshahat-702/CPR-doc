import { Redirect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getCycleTimer, getElapsedSeconds, hasRosc } from '@/domain/selectors';
import { getAdrenalineReminder } from '@/domain/reminders';
import { useSessionStore } from '@/state/sessionStore';
import { useNow } from '@/state/useNow';
import { getEventLabel } from '@/ui/eventLabels';
import { formatDuration } from '@/ui/format';
import { buildAdrenalineLogLabel, buildAdrenalineView } from '@/ui/liveCopy';
import { strings } from '@/ui/strings.ar';
import { colors, fontNames, layout, radius } from '@/ui/theme';

export default function LiveScreen() {
  const activeSession = useSessionStore((state) => state.activeSession);
  const isSavingEvent = useSessionStore((state) => state.isSavingEvent);
  const actionError = useSessionStore((state) => state.actionError);
  const logAdrenaline = useSessionStore((state) => state.logAdrenaline);
  const now = useNow();

  if (!activeSession) {
    return <Redirect href="/" />;
  }

  const { session, state } = activeSession;
  const totalSeconds = getElapsedSeconds(state, now);
  const cycle = getCycleTimer(state, now);
  const rosc = hasRosc(state);
  const adrenalineView = buildAdrenalineView(getAdrenalineReminder(state, now));
  const lastEvent = state.events.length > 0 ? state.events[state.events.length - 1] : null;
  const lastEventAt = lastEvent ? lastEvent.at : session.startedAt;
  const logLabel = buildAdrenalineLogLabel();

  const toneTextStyle = adrenalineView.tone === 'due' ? styles.dueText : styles.lightText;
  const toneDetailStyle =
    adrenalineView.tone === 'due'
      ? styles.dueText
      : adrenalineView.tone === 'danger'
        ? styles.lightText
        : styles.mutedText;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{strings.live.totalLabel}</Text>
          <Text style={styles.totalTime}>{formatDuration(totalSeconds)}</Text>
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

        {actionError ? <Text style={styles.errorText}>{strings.live.saveError}</Text> : null}

        <View style={styles.spacer} />

        <View style={styles.lastEventRow}>
          <Text style={styles.lastEventLabel} numberOfLines={1}>
            {`${strings.live.lastEvent}: ${lastEvent ? getEventLabel(lastEvent) : ''}`}
          </Text>
          <Text style={styles.lastEventTime}>
            {formatDuration((lastEventAt - session.startedAt) / 1000)}
          </Text>
        </View>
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
});
