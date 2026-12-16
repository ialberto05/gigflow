import { describe, expect, it } from 'vitest';
import { presetRange } from './range';

describe('presetRange', () => {
  const today = '2026-03-05'; // a Thursday
  it.each([
    ['week', '2026-03-02'],
    ['4w', '2026-02-06'],
    ['month', '2026-03-01'],
    ['90d', '2025-12-06'],
    ['ytd', '2026-01-01']
  ] as const)('%s starts on %s and ends today', (preset, start) => {
    expect(presetRange(preset, today)).toEqual({ start, end: today });
  });
});
