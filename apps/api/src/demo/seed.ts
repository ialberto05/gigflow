import { addDays, todayIso, type Platform } from '@gigflow/core';
import type { Db } from '../db/client';
import { expenses, shifts, trips } from '../db/schema';

/**
 * Sample data for the one-click demo: a fictional Los Angeles delivery
 * driver working DoorDash, Uber Eats and Instacart from January 1 to today.
 * A seeded pseudo-random generator keeps it realistic but reproducible.
 */

/** mulberry32: tiny deterministic PRNG, good enough for sample data. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PlatformProfile {
  platform: Platform;
  /** Gross per hour before tips, in dollars (low, high). */
  pay: [number, number];
  /** Tips as a share of pay (low, high). */
  tips: [number, number];
  milesPerHour: [number, number];
}

const DOORDASH: PlatformProfile = {
  platform: 'doordash',
  pay: [12, 17],
  tips: [0.45, 0.8],
  milesPerHour: [11, 15]
};

const PROFILES: PlatformProfile[] = [
  DOORDASH,
  {
    platform: 'ubereats',
    pay: [13, 18],
    tips: [0.35, 0.65],
    milesPerHour: [12, 16]
  },
  {
    platform: 'instacart',
    pay: [11, 15],
    tips: [0.6, 1.0],
    milesPerHour: [7, 10]
  }
];

export function generateDemoRecords(asOf: string, seed = 2026) {
  const rand = random(seed);
  // Separate stream for engaged time, so adding it left the rest unchanged.
  const engagedRand = random(seed + 1);
  const share = ([lo, hi]: [number, number]) => lo + (hi - lo) * engagedRand();
  const between = ([lo, hi]: [number, number]) => lo + (hi - lo) * rand();
  const start =
    `${asOf.slice(0, 4)}-01-01` < addDays(asOf, -84)
      ? `${asOf.slice(0, 4)}-01-01`
      : addDays(asOf, -84);

  const shiftRows: Omit<typeof shifts.$inferInsert, 'userId'>[] = [];
  const expenseRows: Omit<typeof expenses.$inferInsert, 'userId'>[] = [];
  const tripRows: Omit<typeof trips.$inferInsert, 'userId'>[] = [];

  let dayIndex = 0;
  for (let date = start; date <= asOf; date = addDays(date, 1), dayIndex++) {
    const weekday = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = Mon
    const weekend = weekday >= 4; // Fri-Sun are busier
    if (rand() < (weekend ? 0.92 : 0.62)) {
      const sessions = weekend && rand() < 0.5 ? 2 : 1;
      for (let s = 0; s < sessions; s++) {
        const profile =
          PROFILES[Math.floor(rand() * PROFILES.length)] ?? DOORDASH;
        const hours = between(weekend ? [3, 6] : [2, 4.5]);
        const pay = hours * between(profile.pay) * (weekend ? 1.1 : 1);
        const minutes = Math.round(hours * 60);
        const milesTenths = Math.round(
          hours * between(profile.milesPerHour) * 10
        );
        shiftRows.push({
          date,
          platform: profile.platform,
          minutes,
          payCents: Math.round(pay * 100),
          tipsCents: Math.round(pay * between(profile.tips) * 100),
          milesTenths,
          // Time and miles on active orders, as the apps report them.
          engagedMinutes: Math.round(minutes * share([0.35, 0.55])),
          engagedMilesTenths: Math.round(milesTenths * share([0.7, 0.85]))
        });
      }
    }
    if (dayIndex % 3 === 0) {
      expenseRows.push({
        date,
        category: 'gas',
        amountCents: Math.round(between([42, 64]) * 100)
      });
    }
    if (date.endsWith('-05')) {
      expenseRows.push({
        date,
        category: 'phone',
        amountCents: 6500,
        note: 'Unlimited data plan'
      });
      expenseRows.push({
        date,
        category: 'insurance',
        amountCents: 18400,
        note: 'Rideshare/delivery endorsement'
      });
    }
    if (dayIndex % 45 === 20) {
      expenseRows.push({
        date,
        category: 'maintenance',
        amountCents: Math.round(between([70, 140]) * 100),
        note: 'Oil change and tire rotation'
      });
    }
    if (dayIndex % 14 === 9) {
      expenseRows.push({ date, category: 'car_wash', amountCents: 1500 });
    }
    if (rand() < 0.06) {
      expenseRows.push({
        date,
        category: 'parking_tolls',
        amountCents: Math.round(between([4, 12]) * 100),
        platform: 'ubereats',
        note: 'Restaurant pickup parking'
      });
    }
    if (dayIndex === 12) {
      expenseRows.push({
        date,
        category: 'supplies',
        amountCents: 3899,
        platform: 'instacart',
        note: 'Insulated grocery bags'
      });
    }
    if (dayIndex % 30 === 15) {
      tripRows.push({
        date,
        milesTenths: Math.round(between([3, 9]) * 10),
        purpose: 'Bought supplies / vehicle service'
      });
    }
  }
  return { shiftRows, expenseRows, tripRows };
}

export async function seedDemoData(db: Db, userId: string, timeZone: string) {
  const { shiftRows, expenseRows, tripRows } = generateDemoRecords(
    todayIso(timeZone)
  );
  const own = <T extends object>(rows: T[]) =>
    rows.map((row) => ({ ...row, userId }));
  await db.transaction(async (tx) => {
    if (shiftRows.length) await tx.insert(shifts).values(own(shiftRows));
    if (expenseRows.length) await tx.insert(expenses).values(own(expenseRows));
    if (tripRows.length) await tx.insert(trips).values(own(tripRows));
  });
}
