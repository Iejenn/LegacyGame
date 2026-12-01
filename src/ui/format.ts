// Shared text formatting for the UI.

import { weekdayName } from '../engine/calendar';

export function formatTime(day: number, hour: number): string {
  return `${weekdayName(day)} · Day ${day}, ${String(hour).padStart(2, '0')}:00`;
}
