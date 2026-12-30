import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { protocol } from '../clinical/protocol';
import { triggerTapHaptic } from '../services/feedback';
import type {
  AirwayType,
  AntiarrhythmicDrug,
  DoseNumber,
  Outcome,
  ReversibleCauseId,
  Rhythm,
} from '../domain/events';
import {
  buildAntiarrhythmicOptions,
  parseCustomEnergy,
  parseEtco2,
  quickShockEnergies,
} from './liveCopy';
import { strings } from './strings.ar';
import { colors, fontNames, radius } from './theme';

type SheetButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'danger' | 'success' | 'cancel';
  disabled?: boolean;
  selected?: boolean;
  ltr?: boolean;
};

function SheetButton({
  label,
  onPress,
  variant = 'default',
  disabled = false,
  selected = false,
  ltr = false,
}: SheetButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={() => {
        triggerTapHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        variant === 'danger' && styles.dangerButton,
        variant === 'success' && styles.successButton,
        variant === 'cancel' && styles.cancelButton,
        selected && styles.selectedButton,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, ltr && styles.ltrText]}>{label}</Text>
    </Pressable>
  );
}

type SheetFrameProps = {
  totalTime: string;
  adrenalineTime: string;
  error: string | null;
  disabled: boolean;
  onCancel: () => void;
  children: ReactNode;
};

function SheetFrame({
  totalTime,
  adrenalineTime,
  error,
  disabled,
  onCancel,
  children,
}: SheetFrameProps) {
  const handleCancelPress = () => {
    triggerTapHaptic();
    onCancel();
  };

  return (
    <View style={styles.overlay}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={strings.sheet.close}
        disabled={disabled}
        onPress={handleCancelPress}
      />
      <View style={styles.overlayContent} pointerEvents="box-none">
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{strings.sheet.total}</Text>
            <Text style={styles.summaryValue}>{totalTime}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{strings.sheet.adrenaline}</Text>
            <Text style={styles.summaryValue}>{adrenalineTime}</Text>
          </View>
        </View>
        <Pressable
          style={styles.spacer}
          accessibilityRole="button"
          accessibilityLabel={strings.sheet.close}
          disabled={disabled}
          onPress={handleCancelPress}
        />
        <View style={styles.sheet}>
          {children}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
      </View>
    </View>
  );
}

type RhythmSheetProps = {
  totalTime: string;
  adrenalineTime: string;
  disabled: boolean;
  error: string | null;
  alreadyRosc: boolean;
  onRhythm: (rhythm: Rhythm) => void;
  onRosc: () => void;
  onCancel: () => void;
};

export function RhythmSheet({
  totalTime,
  adrenalineTime,
  disabled,
  error,
  alreadyRosc,
  onRhythm,
  onRosc,
  onCancel,
}: RhythmSheetProps) {
  return (
    <SheetFrame
      totalTime={totalTime}
      adrenalineTime={adrenalineTime}
      error={error}
      disabled={disabled}
      onCancel={onCancel}
    >
      <Text style={styles.sheetTitle}>{strings.rhythmSheet.title}</Text>
      <Text style={styles.sheetSubtitle}>{strings.rhythmSheet.subtitle}</Text>
      <SheetButton
        label={strings.rhythmSheet.vfPvt}
        variant="danger"
        disabled={disabled}
        onPress={() => onRhythm('VF_PVT')}
      />
      <SheetButton
        label={strings.rhythmSheet.asystolePea}
        disabled={disabled}
        onPress={() => onRhythm('ASYSTOLE_PEA')}
      />
      <SheetButton
        label={alreadyRosc ? strings.rhythmSheet.roscLogged : strings.rhythmSheet.rosc}
        variant="success"
        disabled={disabled || alreadyRosc}
        onPress={onRosc}
      />
      <SheetButton
        label={strings.rhythmSheet.cancel}
        variant="cancel"
        disabled={disabled}
        onPress={onCancel}
      />
    </SheetFrame>
  );
}

type ShockSheetProps = {
  totalTime: string;
  adrenalineTime: string;
  disabled: boolean;
  error: string | null;
  shockNumber: number;
  onShock: (energyJ?: number) => void;
  onCancel: () => void;
};

export function ShockSheet({
  totalTime,
  adrenalineTime,
  disabled,
  error,
  shockNumber,
  onShock,
  onCancel,
}: ShockSheetProps) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState('');
  const customEnergy = parseCustomEnergy(customText);

  return (
    <SheetFrame
      totalTime={totalTime}
      adrenalineTime={adrenalineTime}
      error={error}
      disabled={disabled}
      onCancel={onCancel}
    >
      <Text style={styles.sheetTitle}>{strings.shockSheet.title(shockNumber)}</Text>
      <Text style={styles.sheetSubtitle}>{strings.shockSheet.subtitle}</Text>
      <View style={styles.energyGrid}>
        {quickShockEnergies.map((energy) => (
          <View key={energy} style={styles.energyCell}>
            <SheetButton
              label={`${energy} J`}
              ltr
              disabled={disabled}
              onPress={() => onShock(energy)}
            />
          </View>
        ))}
      </View>
      {protocol.defibrillation.biphasic.useMaximumIfUnknown ? (
        <Text style={styles.sheetHint}>{strings.shockSheet.unknownHint}</Text>
      ) : null}
      <SheetButton
        label={strings.shockSheet.customEnergy}
        disabled={disabled}
        onPress={() => setCustomOpen((open) => !open)}
      />
      {customOpen ? (
        <View style={styles.customEnergy}>
          <TextInput
            accessibilityLabel={strings.shockSheet.customPlaceholder}
            value={customText}
            onChangeText={(text) => setCustomText(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder={strings.shockSheet.customPlaceholder}
            placeholderTextColor={colors.muted}
            editable={!disabled}
            style={styles.input}
          />
          <SheetButton
            label={strings.shockSheet.customSubmit}
            disabled={disabled || customEnergy === null}
            onPress={() => {
              if (customEnergy !== null) {
                onShock(customEnergy);
              }
            }}
          />
        </View>
      ) : null}
      <SheetButton
        label={strings.shockSheet.noEnergy}
        variant="danger"
        disabled={disabled}
        onPress={() => onShock(undefined)}
      />
      <SheetButton
        label={strings.shockSheet.cancel}
        variant="cancel"
        disabled={disabled}
        onPress={onCancel}
      />
    </SheetFrame>
  );
}

type EndSheetProps = {
  totalTime: string;
  adrenalineTime: string;
  disabled: boolean;
  error: string | null;
  onEnd: (outcome: Outcome) => void;
  onCancel: () => void;
};

export function EndSheet({
  totalTime,
  adrenalineTime,
  disabled,
  error,
  onEnd,
  onCancel,
}: EndSheetProps) {
  return (
    <SheetFrame
      totalTime={totalTime}
      adrenalineTime={adrenalineTime}
      error={error}
      disabled={disabled}
      onCancel={onCancel}
    >
      <Text style={styles.sheetTitle}>{strings.endSheet.title}</Text>
      <Text style={styles.sheetSubtitle}>{strings.endSheet.subtitle}</Text>
      <SheetButton
        label={strings.endSheet.rosc}
        variant="success"
        disabled={disabled}
        onPress={() => onEnd('ROSC')}
      />
      <SheetButton
        label={strings.endSheet.stopped}
        variant="danger"
        disabled={disabled}
        onPress={() => onEnd('STOPPED')}
      />
      <SheetButton
        label={strings.endSheet.transferred}
        disabled={disabled}
        onPress={() => onEnd('TRANSFERRED')}
      />
      <SheetButton
        label={strings.endSheet.cancel}
        variant="cancel"
        disabled={disabled}
        onPress={onCancel}
      />
    </SheetFrame>
  );
}

type AntiarrhythmicSheetProps = {
  totalTime: string;
  adrenalineTime: string;
  disabled: boolean;
  error: string | null;
  considerAntiarrhythmic: boolean;
  onSelect: (drug: AntiarrhythmicDrug, doseNumber: DoseNumber) => void;
  onCancel: () => void;
};

export function AntiarrhythmicSheet({
  totalTime,
  adrenalineTime,
  disabled,
  error,
  considerAntiarrhythmic,
  onSelect,
  onCancel,
}: AntiarrhythmicSheetProps) {
  const options = buildAntiarrhythmicOptions();

  return (
    <SheetFrame
      totalTime={totalTime}
      adrenalineTime={adrenalineTime}
      error={error}
      disabled={disabled}
      onCancel={onCancel}
    >
      <Text style={styles.sheetTitle}>{strings.antiarrhythmicSheet.title}</Text>
      {considerAntiarrhythmic ? (
        <Text style={styles.reminderText}>{strings.antiarrhythmicSheet.reminder}</Text>
      ) : null}
      {options.map((option) => (
        <SheetButton
          key={`${option.drug}-${option.doseNumber}`}
          label={option.label}
          disabled={disabled}
          onPress={() => onSelect(option.drug, option.doseNumber)}
        />
      ))}
      <SheetButton
        label={strings.antiarrhythmicSheet.cancel}
        variant="cancel"
        disabled={disabled}
        onPress={onCancel}
      />
    </SheetFrame>
  );
}

type AirwaySheetProps = {
  totalTime: string;
  adrenalineTime: string;
  disabled: boolean;
  error: string | null;
  onSave: (airway: AirwayType, etco2MmHg?: number) => void;
  onCancel: () => void;
};

export function AirwaySheet({
  totalTime,
  adrenalineTime,
  disabled,
  error,
  onSave,
  onCancel,
}: AirwaySheetProps) {
  const [selectedAirway, setSelectedAirway] = useState<AirwayType | null>(null);
  const [etco2Text, setEtco2Text] = useState('');
  const trimmedEtco2 = etco2Text.trim();
  const etco2Value = trimmedEtco2 === '' ? undefined : parseEtco2(trimmedEtco2);
  const etco2Invalid = trimmedEtco2 !== '' && etco2Value === null;
  const canSave = selectedAirway !== null && !etco2Invalid && !disabled;

  const airwayButton = (airway: AirwayType, label: string) => {
    const selected = selectedAirway === airway;
    return (
      <View style={styles.airwayCell}>
        <SheetButton
          label={selected ? `✓ ${label}` : label}
          selected={selected}
          disabled={disabled}
          onPress={() => setSelectedAirway(airway)}
        />
      </View>
    );
  };

  return (
    <SheetFrame
      totalTime={totalTime}
      adrenalineTime={adrenalineTime}
      error={error}
      disabled={disabled}
      onCancel={onCancel}
    >
      <Text style={styles.sheetTitle}>{strings.airwaySheet.title}</Text>
      <Text style={styles.sheetSubtitle}>
        {strings.airwaySheet.subtitle(protocol.ventilation.advancedAirway.breathEverySeconds)}
      </Text>
      <View style={styles.airwayRow}>
        {airwayButton('ETT', strings.airwaySheet.ett)}
        {airwayButton('SUPRAGLOTTIC', strings.airwaySheet.supraglottic)}
      </View>
      <Text style={styles.inputLabel}>{strings.airwaySheet.etco2Label}</Text>
      <TextInput
        accessibilityLabel={strings.airwaySheet.etco2Label}
        value={etco2Text}
        onChangeText={(text) => setEtco2Text(text.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={strings.airwaySheet.etco2Placeholder}
        placeholderTextColor={colors.muted}
        editable={!disabled}
        style={styles.input}
      />
      <SheetButton
        label={strings.airwaySheet.save}
        variant="success"
        disabled={!canSave}
        onPress={() => {
          if (selectedAirway !== null && !etco2Invalid) {
            onSave(selectedAirway, etco2Value ?? undefined);
          }
        }}
      />
      <SheetButton
        label={strings.airwaySheet.cancel}
        variant="cancel"
        disabled={disabled}
        onPress={onCancel}
      />
    </SheetFrame>
  );
}

type CausesScreenProps = {
  checkedCauseIds: readonly ReversibleCauseId[];
  disabled: boolean;
  error: string | null;
  onToggle: (causeId: ReversibleCauseId) => void;
  onBack: () => void;
};

export function CausesScreen({
  checkedCauseIds,
  disabled,
  error,
  onToggle,
  onBack,
}: CausesScreenProps) {
  return (
    <View style={styles.causesScreen}>
      <Text style={styles.causesTitle}>{strings.causesSheet.title}</Text>
      <Text style={styles.causesSubtitle}>{strings.causesSheet.subtitle}</Text>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <ScrollView style={styles.causesList} contentContainerStyle={styles.causesListContent}>
        {protocol.reversibleCauses.map((cause) => {
          const checked = checkedCauseIds.includes(cause.id);
          return (
            <Pressable
              key={cause.id}
              accessibilityRole="checkbox"
              accessibilityLabel={cause.label}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => {
                triggerTapHaptic();
                onToggle(cause.id);
              }}
              style={({ pressed }) => [
                styles.causeRow,
                pressed && !disabled && styles.pressed,
                disabled && styles.disabled,
              ]}
            >
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
              </View>
              <Text style={styles.causeLabel}>{cause.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <SheetButton
        label={strings.causesSheet.back}
        disabled={disabled}
        onPress={onBack}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 26, 36, 0.82)',
    zIndex: 10,
    elevation: 10,
  },
  overlayContent: {
    flex: 1,
    direction: 'rtl',
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 8,
    marginHorizontal: 20,
    marginTop: 28,
    opacity: 0.92,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryLabel: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    textAlign: 'right',
  },
  summaryValue: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  },
  spacer: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 28,
    gap: 12,
    direction: 'rtl',
  },
  sheetTitle: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    textAlign: 'right',
  },
  sheetSubtitle: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  sheetHint: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'right',
  },
  energyGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  energyCell: {
    flex: 1,
  },
  airwayRow: {
    flexDirection: 'row',
    gap: 10,
  },
  airwayCell: {
    flex: 1,
  },
  inputLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    textAlign: 'right',
  },
  reminderText: {
    color: colors.due,
    fontFamily: fontNames.bold,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  causesScreen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    zIndex: 10,
    elevation: 10,
    direction: 'rtl',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    gap: 12,
  },
  causesTitle: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 28,
    textAlign: 'right',
  },
  causesSubtitle: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  causesList: {
    flex: 1,
  },
  causesListContent: {
    gap: 8,
    paddingBottom: 4,
  },
  causeRow: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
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
  causeLabel: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 16,
    flexShrink: 1,
    writingDirection: 'ltr',
  },
  customEnergy: {
    gap: 10,
  },
  input: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.button,
    paddingHorizontal: 16,
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 20,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  button: {
    minHeight: 60,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dangerButton: {
    backgroundColor: colors.danger,
  },
  successButton: {
    backgroundColor: colors.success,
  },
  selectedButton: {
    backgroundColor: colors.success,
  },
  cancelButton: {
    backgroundColor: colors.bg,
  },
  buttonText: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  ltrText: {
    writingDirection: 'ltr',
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
    lineHeight: 20,
    textAlign: 'right',
  },
});
