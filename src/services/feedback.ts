import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useSettingsStore } from '../state/settingsStore';

function vibrationEnabled(): boolean {
  return useSettingsStore.getState().vibration;
}

export function triggerTapHaptic(): void {
  if (!vibrationEnabled()) {
    return;
  }

  try {
    if (Platform.OS === 'android') {
      void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key).catch(
        () => {}
      );
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  } catch {
    // Haptics must never block logging or timers.
  }
}

export function triggerAlertHaptic(severity: 'warning' | 'error'): void {
  if (!vibrationEnabled()) {
    return;
  }

  try {
    const type =
      severity === 'error'
        ? Haptics.NotificationFeedbackType.Error
        : Haptics.NotificationFeedbackType.Warning;
    void Haptics.notificationAsync(type).catch(() => {});
  } catch {
    // Haptics must never block logging or timers.
  }
}
