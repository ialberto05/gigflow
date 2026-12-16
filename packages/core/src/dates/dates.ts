/**
 * Calendar dates as ISO strings ("2026-04-15").
 *
 * A transaction happens on a calendar day, not at an instant. Storing a
 * timestamp and converting with the machine's UTC offset (what the legacy
 * app did) shifts dates across midnight when the offset changes, e.g. on
 * daylight-saving days. ISO date strings avoid time zones entirely, sort
 * correctly as plain strings, and map 1:1 to PostgreSQL's `date` type.
 */
export type IsoDate = string;

/** "YYYY-MM", used as a monthly bucket key. */
export type IsoMonth = string;

export interface DateRange {
  /** Inclusive. */
  start: IsoDate;
  /** Inclusive. */
  end: IsoDate;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this month. UTC avoids DST.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function assertIsoDate(value: string): IsoDate {
  if (!isIsoDate(value)) throw new Error(`Invalid date "${value}"`);
  return value;
}

export function toIsoDate(year: number, month: number, day: number): IsoDate {
  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return assertIsoDate(iso);
}

export function parseIsoDate(value: IsoDate): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = assertIsoDate(value).split('-').map(Number) as [
    number,
    number,
    number
  ];
  return { year, month, day };
}

export function monthOf(date: IsoDate): IsoMonth {
  return assertIsoDate(date).slice(0, 7);
}

/**
 * Today's calendar date in a given IANA time zone. Defaults to Pacific
 * time because the MVP targets California; the API will pass each user's
 * own time zone.
 */
export function todayIso(
  timeZone = 'America/Los_Angeles',
  now: Date = new Date()
): IsoDate {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
}

export function isWithin(date: IsoDate, { start, end }: DateRange): boolean {
  return date >= start && date <= end;
}

export function monthRange(year: number, month: number): DateRange {
  return {
    start: toIsoDate(year, month, 1),
    end: toIsoDate(year, month, daysInMonth(year, month))
  };
}

export function yearRange(year: number): DateRange {
  return { start: toIsoDate(year, 1, 1), end: toIsoDate(year, 12, 31) };
}

/** Add whole months, clamping the day (Jan 31 + 1 month -> Feb 28/29). */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseIsoDate(date);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return toIsoDate(y, m, Math.min(day, daysInMonth(y, m)));
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const { year, month, day } = parseIsoDate(date);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export type Granularity = 'day' | 'month';

/** Every day or month key covered by the range, in order. */
export function bucketsInRange(
  range: DateRange,
  granularity: Granularity
): string[] {
  const keys: string[] = [];
  if (granularity === 'day') {
    for (let d = range.start; d <= range.end; d = addDays(d, 1)) keys.push(d);
  } else {
    const last = monthOf(range.end);
    for (
      let m = monthOf(range.start);
      m <= last;
      m = monthOf(addMonths(`${m}-01`, 1))
    ) {
      keys.push(m);
    }
  }
  return keys;
}

export function bucketOf(date: IsoDate, granularity: Granularity): string {
  return granularity === 'day' ? date : monthOf(date);
}

/** Last calendar day covered by a bucket key from bucketsInRange. */
export function bucketEnd(key: string, granularity: Granularity): IsoDate {
  if (granularity === 'day') return key;
  const { year, month } = parseIsoDate(`${key}-01`);
  return toIsoDate(year, month, daysInMonth(year, month));
}
