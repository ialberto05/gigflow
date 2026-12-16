import { describe, expect, it } from 'vitest';
import type { Shift } from '../gig/records';
import { checkProp22, prop22FloorExact } from './prop22';

const shift = (
  date: string,
  platform: Shift['platform'],
  engagedMinutes: number | null,
  engagedMilesTenths: number,
  payCents: number,
  tipsCents = 0
): Shift => ({
  id: `${date}-${platform}-${payCents}`,
  date,
  platform,
  minutes: (engagedMinutes ?? 60) + 30,
  payCents,
  tipsCents,
  milesTenths: engagedMilesTenths + 50,
  engagedMinutes,
  engagedMilesTenths
});
const MARCH = { start: '2026-03-01', end: '2026-03-31' };

describe('checkProp22', () => {
  /*
   * DoorDash, week of Mar 2 2026: 210 engaged minutes, 35.5 engaged miles, $70 pay.
   *   time  3.5 h × $16.90 × 120% = $70.98
   *   miles 35.5 × $0.37          = $13.135
   *   floor $84.115 -> $84.12, shortfall $14.12. Tips ($50) don't count.
   * Uber Eats, same week: 60 min, 10 mi, $25 -> floor $20.28 + $3.70 = $23.98, met.
   */
  const shifts = [
    shift('2026-03-02', 'doordash', 120, 200, 4000, 3000),
    shift('2026-03-04', 'doordash', 90, 155, 3000, 2000),
    shift('2026-03-03', 'ubereats', 60, 100, 2500)
  ];

  it('compares pay without tips to the floor for each app and week', () => {
    const check = checkProp22(shifts, { range: MARCH });
    const doordash = check.periods.find((p) => p.platform === 'doordash');
    expect(doordash).toMatchObject({
      weekStart: '2026-03-02',
      shifts: 2,
      engagedMinutes: 210,
      engagedMilesTenths: 355,
      payCents: 7000,
      floorCents: 8412,
      shortfallCents: 1412,
      minimumWageCents: 1690
    });
    expect(check.periods.find((p) => p.platform === 'ubereats')).toMatchObject({
      floorCents: 2398,
      shortfallCents: 0
    });
    expect(check.shortfalls.map((p) => p.platform)).toEqual(['doordash']);
    expect(check.totalShortfallCents).toBe(1412);
  });

  it('uses a higher local minimum wage when given, never a lower one', () => {
    // 3.5 h × $17.87 × 120% = $75.054; + $13.135 = $88.189 -> $88.19
    expect(
      checkProp22(shifts, { range: MARCH, localMinimumWageCents: 1787 })
        .periods[0]
    ).toMatchObject({ floorCents: 8819, minimumWageCents: 1787 });
    expect(
      checkProp22(shifts, { range: MARCH, localMinimumWageCents: 1500 })
        .periods[0]
    ).toMatchObject({ floorCents: 8412 });
  });

  it("applies each shift's own year in a week that crosses New Year", () => {
    // 1 h in 2025 at $16.50 × 1.2 = $19.80, 1 h in 2026 at $16.90 × 1.2 = $20.28
    const check = checkProp22(
      [
        shift('2025-12-31', 'lyft', 60, 0, 0),
        shift('2026-01-02', 'lyft', 60, 0, 0)
      ],
      { range: { start: '2025-12-29', end: '2026-01-04' } }
    );
    expect(check.periods).toHaveLength(1);
    expect(check.periods[0]).toMatchObject({
      weekStart: '2025-12-29',
      floorCents: 4008
    });
  });

  it('counts shifts it cannot check instead of guessing', () => {
    const check = checkProp22(
      [
        shift('2026-03-02', 'doordash', null, 0, 100),
        shift('2024-03-04', 'doordash', 60, 0, 100)
      ],
      { range: { start: '2024-01-01', end: '2026-12-31' } }
    );
    expect(check.periods).toEqual([]);
    expect(check.uncheckedShifts).toBe(2);
  });

  it('rounds the floor once', () => {
    expect(prop22FloorExact(1, 1, 1690, 37)).toBeCloseTo(33.8 + 3.7, 10);
  });
});
