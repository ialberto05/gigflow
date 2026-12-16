import { formatMoney } from '@gigflow/core';

export const money = (cents: number) => formatMoney(cents, 'USD');

/** Whole dollars for chart labels and big figures: $1,284 / $12.9K. */
export function moneyCompact(cents: number): string {
  const dollars = cents / 100;
  if (Math.abs(dollars) < 10_000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(dollars);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(dollars);
}

export const perHour = (cents: number | null) =>
  cents === null ? '—' : `${money(cents)}/hr`;

export function hours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const percent = (share: number, digits = 0) =>
  `${(share * 100).toFixed(digits)}%`;

/** "Mar 2" or "Mar 2, 2026". */
export function shortDate(iso: string, withYear = false): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC'
  }).format(new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)));
}
