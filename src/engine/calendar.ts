// Day 1 is a Monday. Jobs need a working week and a payday.

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** 0 = Monday … 6 = Sunday */
export function weekday(day: number): number {
  return (day - 1) % 7;
}

export function weekdayName(day: number): string {
  return WEEKDAYS[weekday(day)];
}

export function isWorkday(day: number): boolean {
  return weekday(day) < 5;
}

export function isFriday(day: number): boolean {
  return weekday(day) === 4;
}

export function isSaturday(day: number): boolean {
  return weekday(day) === 5;
}
