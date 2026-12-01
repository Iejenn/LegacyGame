// Shared text formatting for the UI.

export function formatTime(day: number, hour: number): string {
  return `Day ${day}, ${String(hour).padStart(2, '0')}:00`;
}
