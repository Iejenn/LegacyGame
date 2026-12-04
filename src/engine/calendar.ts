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

/** First payday midnight (Saturday 00:00) at least `minDays` away.
 *  Weekly rent falls due right after wages land, never just before. */
export function paydayOnOrAfter(day: number, minDays = 0): number {
  let d = day + minDays;
  while (!isSaturday(d)) d++;
  return d;
}

// ---------- Dates ----------
// The story starts on Monday 1 March of year 1. Years are 365 days
// (no leap years — simpler, and nobody will notice).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const START_DAY_OF_YEAR = 59; // 1 March, counted from 1 Jan = 0

/** Day of the year (0 = 1 Jan) for a game day. */
export function dayOfYear(day: number): number {
  return (START_DAY_OF_YEAR + day - 1) % 365;
}

/** "3 Mar" for a day of the year. */
export function dateLabel(doy: number): string {
  let d = doy;
  for (let m = 0; m < 12; m++) {
    if (d < MONTH_DAYS[m]) return `${d + 1} ${MONTHS[m]}`;
    d -= MONTH_DAYS[m];
  }
  return '';
}

/** "Mon 3 Mar" for a game day. */
export function shortDate(day: number): string {
  return `${weekdayName(day)} ${dateLabel(dayOfYear(day))}`;
}
