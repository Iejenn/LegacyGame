// Shared text formatting for the UI.

import { shortDate } from '../engine/calendar';

export function formatTime(day: number, hour: number): string {
  return `${shortDate(day)}, ${String(hour).padStart(2, '0')}:00`;
}
