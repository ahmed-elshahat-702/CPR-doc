import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { protocol } from '../clinical/protocol';
import type { Outcome, Rhythm } from '../domain/events';
import { parseCustomEnergy, quickShockEnergies } from './liveCopy';
import { strings } from './strings.ar';
import { colors, fontNames, radius } from './theme';

type SheetButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'danger' | 'success' | 'cancel';
  disabled?: boolean;
  ltr?: boolean;
};

function SheetButton({
  label,
  onPress,
  variant = 'default',
  disabled = false,
  ltr = false,
}: SheetButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'danger' && styles.dangerButton,
        variant === 'success' && styles.successButton,
        variant === 'cancel' && styles.cancelButton,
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
  return (
    <View style={styles.overlay}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={strings.sheet.close}
        disabled={disabled}
        onPress={onCancel}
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
          onPress={onCancel}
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
