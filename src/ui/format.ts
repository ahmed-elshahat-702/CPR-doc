function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local clock time in 24-hour format, for example 14:05. */
export function formatClockTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** Local day and month, for example 30/12. */
export function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

/** Local date and time, for example 30/12/2026 14:05. */
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${formatClockTime(timestamp)}`;
}

/** Elapsed seconds as MM:SS, or HH:MM:SS from one hour onward. */
export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}
