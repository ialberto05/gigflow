import { addDays, todayIso, weekStart, type DateRange } from '@gigflow/core';
import { useSearchParams } from 'react-router';

export const RANGE_PRESETS = {
  week: 'This week',
  '4w': 'Last 4 weeks',
  month: 'This month',
  '90d': 'Last 90 days',
  ytd: 'Year to date'
} as const;

export type RangePreset = keyof typeof RANGE_PRESETS;

export function isRangePreset(value: string | null): value is RangePreset {
  return value !== null && Object.hasOwn(RANGE_PRESETS, value);
}

export function presetRange(
  preset: RangePreset,
  today = todayIso()
): DateRange {
  switch (preset) {
    case 'week':
      return { start: weekStart(today), end: today };
    case '4w':
      return { start: addDays(today, -27), end: today };
    case 'month':
      return { start: `${today.slice(0, 7)}-01`, end: today };
    case '90d':
      return { start: addDays(today, -89), end: today };
    case 'ytd':
      return { start: `${today.slice(0, 4)}-01-01`, end: today };
  }
}

/** The selected range lives in the URL (?range=4w), so views are shareable. */
export function useRange(fallback: RangePreset = 'ytd') {
  const [params, setParams] = useSearchParams();
  const value = params.get('range');
  const preset = isRangePreset(value) ? value : fallback;
  const setPreset = (next: RangePreset) =>
    setParams(
      (current) => {
        current.set('range', next);
        return current;
      },
      { replace: true }
    );
  return { preset, range: presetRange(preset), setPreset };
}
