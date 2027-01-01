import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { protocol } from '../clinical/protocol';
import type { SessionState } from '../domain/reducer';
import { strings } from '../ui/strings.ar';
import { buildNotificationPlan, type PlannedNotificationKind } from './alertLogic';

export type NotificationSettings = {
  alertSound: boolean;
  vibration: boolean;
};

const CHANNEL_SOUND_VIBRATE = 'cpr-alerts-sound-vibrate';
const CHANNEL_SOUND = 'cpr-alerts-sound';
const CHANNEL_VIBRATE = 'cpr-alerts-vibrate';
const CHANNEL_SILENT = 'cpr-alerts-silent';

let initPromise: Promise<void> | null = null;
let permissionRequested = false;
let queue: Promise<void> = Promise.resolve();

function channelIdFor(settings: NotificationSettings): string {
  if (settings.alertSound && settings.vibration) {
    return CHANNEL_SOUND_VIBRATE;
  }
  if (settings.alertSound) {
    return CHANNEL_SOUND;
  }
  if (settings.vibration) {
    return CHANNEL_VIBRATE;
  }
  return CHANNEL_SILENT;
}

async function setupAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  // expo-notifications 58 treats every string passed as `sound` as a custom raw
  // resource name on Android. Passing 'default' makes the native module log a
  // "Custom sound 'default' not found" error, so leave `sound` out for channels
  // that use the system default sound, and pass null only to silence a channel.
  const channels: {
    id: string;
    name: string;
    sound?: null;
    vibrate: boolean;
    importance: AndroidImportance;
  }[] = [
    {
      id: CHANNEL_SOUND_VIBRATE,
      name: strings.notifications.channels.soundVibrate,
      vibrate: true,
      importance: AndroidImportance.MAX,
    },
    {
      id: CHANNEL_SOUND,
      name: strings.notifications.channels.sound,
      vibrate: false,
      importance: AndroidImportance.HIGH,
    },
    {
      id: CHANNEL_VIBRATE,
      name: strings.notifications.channels.vibrate,
      sound: null,
      vibrate: true,
      importance: AndroidImportance.HIGH,
    },
    {
      id: CHANNEL_SILENT,
      name: strings.notifications.channels.silent,
      sound: null,
      vibrate: false,
      importance: AndroidImportance.DEFAULT,
    },
  ];

  await Promise.all(
    channels.map((channel) =>
      Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        importance: channel.importance,
        ...(channel.sound === null ? { sound: null } : {}),
        enableVibrate: channel.vibrate,
        vibrationPattern: channel.vibrate ? [0, 250, 250, 250] : null,
        showBadge: false,
      }).catch(() => null)
    )
  );
}

export function initializeNotifications(): Promise<void> {
  if (initPromise) {
    return initPromise;
  }

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: false,
        shouldShowList: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Foreground in-app alerts still work if the handler cannot be set.
  }

  initPromise = setupAndroidChannels().catch(() => {});
  return initPromise;
}

async function ensureNotificationPermission(): Promise<boolean> {
  await initializeNotifications();

  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    if (permissionRequested || !current.canAskAgain) {
      return false;
    }
    permissionRequested = true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task, task).catch(() => {});
  return queue;
}

function contentFor(
  kind: PlannedNotificationKind,
  settings: NotificationSettings
): { title: string; body: string; sound: 'default' | false } {
  const { min, max } = protocol.epinephrine.intervalMinutes;
  const sound: 'default' | false = settings.alertSound ? 'default' : false;

  switch (kind) {
    case 'cycle_due':
      return {
        title: strings.live.cycleDueLabel,
        body: strings.notifications.cycleDueBody,
        sound,
      };
    case 'adrenaline_window':
      return {
        title: `Adrenaline: ${strings.adrenaline.windowTitle}`,
        body: strings.notifications.adrenalineWindowBody(min, max),
        sound,
      };
    case 'adrenaline_overdue':
      return {
        title: strings.adrenaline.overdueTitle,
        body: strings.notifications.adrenalineOverdueBody(min, max),
        sound,
      };
  }
}

export function syncSessionNotifications(
  state: SessionState,
  now: number,
  settings: NotificationSettings
): Promise<void> {
  return enqueue(async () => {
    const granted = await ensureNotificationPermission();

    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // Nothing to cancel if notifications are unavailable.
    }

    if (!granted) {
      return;
    }

    const plan = buildNotificationPlan(state, now);
    const channelId = channelIdFor(settings);

    for (const planned of plan) {
      const content = contentFor(planned.kind, settings);
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: `cpr-${planned.id}`,
          content: {
            title: content.title,
            body: content.body,
            sound: content.sound,
            data: { alertKind: planned.kind },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(planned.at),
            channelId,
          },
        });
      } catch {
        // A missed notification must not break live timers or in-app alerts.
      }
    }
  });
}

export function cancelSessionNotifications(): Promise<void> {
  return enqueue(async () => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // Nothing to cancel if notifications are unavailable.
    }
  });
}
