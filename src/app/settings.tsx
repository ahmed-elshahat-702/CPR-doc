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

import { protocol } from "@/clinical/protocol";
import type { CompressionMode } from "@/domain/selectors";
import { triggerTapHaptic } from "@/services/feedback";
import { useSettingsStore } from "@/state/settingsStore";
import { getCompressionModeLabel } from "@/ui/liveCopy";
import { strings } from "@/ui/strings.ar";
import { colors, fontNames, layout, radius } from "@/ui/theme";

export default function SettingsScreen() {
  const router = useRouter();
  const isLoaded = useSettingsStore((state) => state.isLoaded);
  const metronomeRate = useSettingsStore((state) => state.metronomeRate);
  const metronomeSound = useSettingsStore((state) => state.metronomeSound);
  const alertSound = useSettingsStore((state) => state.alertSound);
  const vibration = useSettingsStore((state) => state.vibration);
  const compressionMode = useSettingsStore((state) => state.compressionMode);
  const isSaving = useSettingsStore((state) => state.isSaving);
  const error = useSettingsStore((state) => state.error);
  const setMetronomeRate = useSettingsStore((state) => state.setMetronomeRate);
  const setMetronomeSound = useSettingsStore(
    (state) => state.setMetronomeSound,
  );
  const setAlertSound = useSettingsStore((state) => state.setAlertSound);
  const setVibration = useSettingsStore((state) => state.setVibration);
  const setCompressionMode = useSettingsStore(
    (state) => state.setCompressionMode,
  );
  const clearError = useSettingsStore((state) => state.clearError);

  const [modeSheetOpen, setModeSheetOpen] = useState(false);

  useEffect(() => {
    clearError();
    return clearError;
  }, [clearError]);

  useEffect(() => {
    if (!modeSheetOpen) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!isSaving) {
          clearError();
          setModeSheetOpen(false);
        }
        return true;
      },
    );

    return () => {
      subscription.remove();
    };
  }, [modeSheetOpen, isSaving, clearError]);

  const handleBack = () => {
    triggerTapHaptic();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  if (!isLoaded) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.centerFill}>
          <Text style={styles.loadingText}>{strings.settings.loading}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.settings.back}
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.backButtonText}>{strings.settings.back}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const { min, max } = protocol.compressions.ratePerMinute;
  const canDecrease = !isSaving && metronomeRate > min;
  const canIncrease = !isSaving && metronomeRate < max;
  const compressionModeLabel = getCompressionModeLabel(compressionMode);

  const changeRate = (delta: number) => {
    if (isSaving) {
      return;
    }
    triggerTapHaptic();
    void setMetronomeRate(metronomeRate + delta);
  };

  const openModeSheet = () => {
    if (isSaving) {
      return;
    }
    triggerTapHaptic();
    clearError();
    setModeSheetOpen(true);
  };

  const cancelModeSheet = () => {
    if (isSaving) {
      return;
    }
    triggerTapHaptic();
    clearError();
    setModeSheetOpen(false);
  };

  const chooseMode = async (mode: CompressionMode) => {
    if (isSaving) {
      return;
    }
    triggerTapHaptic();
    if (mode === compressionMode) {
      setModeSheetOpen(false);
      return;
    }
    const saved = await setCompressionMode(mode);
    if (saved) {
      setModeSheetOpen(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        <Text style={styles.title}>{strings.settings.title}</Text>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.card}>
            <View style={styles.rateRow}>
              <Text style={styles.rowLabel}>
                {strings.settings.metronomeRate}
              </Text>
              <View style={styles.rateControls}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={strings.settings.rateDecrease}
                  accessibilityState={{ disabled: !canDecrease }}
                  disabled={!canDecrease}
                  onPress={() => changeRate(-1)}
                  style={({ pressed }) => [
                    styles.stepButton,
                    pressed && canDecrease && styles.pressed,
                    !canDecrease && styles.disabled,
                  ]}
                >
                  <Text style={styles.stepButtonText}>−</Text>
                </Pressable>
                <Text
                  accessible
                  accessibilityLabel={strings.settings.rateValueA11y(
                    metronomeRate,
                  )}
                  style={styles.rateValue}
                >
                  {metronomeRate}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={strings.settings.rateIncrease}
                  accessibilityState={{ disabled: !canIncrease }}
                  disabled={!canIncrease}
                  onPress={() => changeRate(1)}
                  style={({ pressed }) => [
                    styles.stepButton,
                    pressed && canIncrease && styles.pressed,
                    !canIncrease && styles.disabled,
                  ]}
                >
                  <Text style={styles.stepButtonText}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <SettingToggleRow
            label={strings.settings.alertSound}
            value={alertSound}
            disabled={isSaving}
            onPress={() => {
              if (isSaving) {
                return;
              }
              triggerTapHaptic();
              void setAlertSound(!alertSound);
            }}
          />

          <SettingToggleRow
            label={strings.settings.vibration}
            value={vibration}
            disabled={isSaving}
            onPress={() => {
              if (isSaving) {
                return;
              }
              triggerTapHaptic();
              void setVibration(!vibration);
            }}
          />

          <SettingToggleRow
            label={strings.settings.metronomeSound}
            value={metronomeSound}
            disabled={isSaving}
            onPress={() => {
              if (isSaving) {
                return;
              }
              triggerTapHaptic();
              void setMetronomeSound(!metronomeSound);
            }}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${strings.settings.compressions} ${compressionModeLabel}`}
            accessibilityState={{ disabled: isSaving }}
            disabled={isSaving}
            onPress={openModeSheet}
            style={({ pressed }) => [
              styles.card,
              styles.tappableRow,
              pressed && !isSaving && styles.pressed,
              isSaving && styles.disabled,
            ]}
          >
            <Text style={styles.rowLabel}>{strings.settings.compressions}</Text>
            <Text style={styles.rowValueLtr}>{compressionModeLabel}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.settings.privacyLink}
            onPress={() => {
              triggerTapHaptic();
              router.push("/privacy");
            }}
            style={({ pressed }) => [
              styles.card,
              styles.tappableRow,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.rowLabel}>{strings.settings.privacyLink}</Text>
            <Text style={styles.rowChevron}>‹</Text>
          </Pressable>

          <View style={[styles.card, styles.tappableRow]}>
            <Text style={styles.rowLabel}>{strings.settings.protocol}</Text>
            <Text style={styles.rowValueLtr}>{protocol.version}</Text>
          </View>
        </ScrollView>

        {error && !modeSheetOpen ? (
          <Text style={styles.errorText}>{strings.settings.saveError}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.settings.back}
          onPress={handleBack}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.backButtonText}>{strings.settings.back}</Text>
        </Pressable>
      </View>

      {modeSheetOpen ? (
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.compressionCancel}
            disabled={isSaving}
            onPress={cancelModeSheet}
          />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              {strings.settings.compressionSheetTitle}
            </Text>
            <Text style={styles.sheetSubtitle}>
              {strings.settings.compressionSheetSubtitle}
            </Text>
            <ModeOptionButton
              label={strings.settings.compression30_2}
              selected={compressionMode === "RATIO_30_2"}
              disabled={isSaving}
              onPress={() => {
                void chooseMode("RATIO_30_2");
              }}
            />
            <ModeOptionButton
              label={strings.settings.compressionContinuous}
              selected={compressionMode === "CONTINUOUS"}
              disabled={isSaving}
              onPress={() => {
                void chooseMode("CONTINUOUS");
              }}
            />
            <Text style={styles.sheetHint}>
              {strings.settings.compressionContinuousNote}
            </Text>
            {error ? (
              <Text style={styles.errorText}>{strings.settings.saveError}</Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.settings.compressionCancel}
              disabled={isSaving}
              onPress={cancelModeSheet}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && !isSaving && styles.pressed,
                isSaving && styles.disabled,
              ]}
            >
              <Text style={styles.cancelButtonText}>
                {strings.settings.compressionCancel}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function SettingToggleRow({
  label,
  value,
  disabled,
  onPress,
}: {
  label: string;
  value: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        styles.tappableRow,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={[styles.checkbox, value && styles.checkboxChecked]}>
        {value ? <Text style={styles.checkboxMark}>✓</Text> : null}
      </View>
    </Pressable>
  );
}

function ModeOptionButton({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionButton,
        selected && styles.selectedOptionButton,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.optionButtonText}>
        {selected ? `✓ ${label}` : label}
      </Text>
    </Pressable>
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
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    lineHeight: 38,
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
    minHeight: 60,
  },
  tappableRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    flexShrink: 1,
  },
  rowValueLtr: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  rowChevron: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 24,
    lineHeight: 28,
  },
  rateControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepButton: {
    minWidth: 56,
    minHeight: 56,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  stepButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 24,
    lineHeight: 30,
    textAlign: "center",
  },
  rateValue: {
    minWidth: 44,
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 20,
    textAlign: "center",
    writingDirection: "ltr",
    fontVariant: ["tabular-nums"],
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkboxMark: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 16,
    lineHeight: 20,
  },
  backButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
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
  cancelButtonText: {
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
    gap: 14,
  },
  loadingText: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    textAlign: "center",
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
  sheetHint: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  optionButton: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  selectedOptionButton: {
    backgroundColor: colors.success,
  },
  optionButtonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: "center",
    writingDirection: "ltr",
  },
});
