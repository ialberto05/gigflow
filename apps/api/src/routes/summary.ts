import {
  PAYCHECK_WINDOW_WEEKS,
  TAX_YEARS,
  checkProp22,
  steadyPaycheck,
  weekStart,
  addDays,
  expensesByCategory,
  incomeVolatility,
  isIsoDate,
  planTaxes,
  taxYear,
  summarizeProfit,
  todayIso,
  weekdayPerformance,
  weeklySeries,
  type GigRecords
} from '@gigflow/core';
import { and, eq, gte, lte } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { HttpError, requireUser } from '../app';
import type { Db } from '../db/client';
import { expenses, shifts, toExpense, trips } from '../db/schema';

const isoDate = z
  .string()
  .refine(isIsoDate, 'Use a real date in YYYY-MM-DD format.');
const query = z.object({
  from: isoDate,
  to: isoDate,
  asOf: isoDate.optional()
});

async function loadRecords(
  db: Db,
  userId: string,
  from: string,
  to: string
): Promise<GigRecords> {
  const inRange = <T extends typeof shifts | typeof expenses | typeof trips>(
    t: T
  ) => and(eq(t.userId, userId), gte(t.date, from), lte(t.date, to));
  const [s, e, t] = await Promise.all([
    db.select().from(shifts).where(inRange(shifts)),
    db.select().from(expenses).where(inRange(expenses)),
    db.select().from(trips).where(inRange(trips))
  ]);
  return {
    shifts: s,
    expenses: e.map(toExpense),
    trips: t
  };
}

/** Latest configured tax year that is not after `year`. */
function configYear(year: number): number | null {
  const years = Object.keys(TAX_YEARS)
    .map(Number)
    .filter((y) => y <= year);
  return years.length ? Math.max(...years) : null;
}

/**
 * Dashboard data for a date range: profit, hourly earnings, platform
 * breakdown, analytics, and the year-to-date tax plan as of today.
 * All calculations live in @gigflow/core; this route only loads data.
 */
export async function summaryRoutes(app: FastifyInstance) {
  app.get('/api/summary', async (request) => {
    const user = requireUser(request.user);
    const { from, to, asOf: asOfParam } = query.parse(request.query);
    if (from > to)
      throw new HttpError(
        400,
        'bad_range',
        '"from" must be on or before "to".'
      );
    const range = { start: from, end: to };
    const asOf = asOfParam ?? todayIso(app.config.timeZone);
    const year = Number(asOf.slice(0, 4));
    const yearStart = `${year}-01-01`;

    // The paycheck looks at the 12 full weeks before the current one.
    const thisWeek = weekStart(asOf);
    const paycheckRange = {
      start: addDays(thisWeek, -7 * PAYCHECK_WINDOW_WEEKS),
      end: addDays(thisWeek, -1)
    };
    const loadFrom = [from, yearStart, paycheckRange.start].sort()[0] ?? from;
    const loadTo = to > asOf ? to : asOf;
    const records = await loadRecords(app.db, user.id, loadFrom, loadTo);

    const rateYear = configYear(Number(to.slice(0, 4)));
    if (rateYear === null) {
      throw new HttpError(
        422,
        'unsupported_year',
        `No mileage rate is configured for ${to.slice(0, 4)}.`
      );
    }
    const mileageRateTenthCents = taxYear(rateYear).mileageRateTenthCents;
    const profit = summarizeProfit(records, { range, mileageRateTenthCents });
    const weekly = weeklySeries(records, range);
    // Weeks cut off by the range edges would look like bad weeks, so
    // income stability is measured on full Monday-Sunday weeks only.
    const fullWeeks = weekly.filter(
      (w) => w.weekStart >= from && addDays(w.weekStart, 6) <= to
    );

    let tax = null;
    if (TAX_YEARS[year]) {
      const ytd = summarizeProfit(records, {
        range: { start: yearStart, end: asOf },
        mileageRateTenthCents: TAX_YEARS[year].mileageRateTenthCents
      });
      tax = {
        year,
        asOf,
        ytdGrossCents: ytd.grossCents,
        ytdTaxableProfitCents: ytd.taxableProfitCents,
        plan: planTaxes({
          year,
          filingStatus: user.filingStatus,
          ytdProfitCents: ytd.taxableProfitCents,
          ytdGrossCents: ytd.grossCents,
          asOf
        })
      };
    }

    const paycheck = steadyPaycheck(
      weeklySeries(records, paycheckRange),
      tax?.plan.reserveRate ?? 0
    );

    return {
      range,
      asOf,
      mileageRate: { year: rateYear, tenthCentsPerMile: mileageRateTenthCents },
      profit,
      weekly,
      weekday: weekdayPerformance(records, range),
      volatility: incomeVolatility(fullWeeks),
      expensesByCategory: expensesByCategory(records, range),
      tax,
      paycheck,
      prop22: checkProp22(records.shifts, {
        range,
        localMinimumWageCents: user.localMinWageCents
      }),
      taxUnavailableReason: tax
        ? null
        : `${year} tax rates are not available yet.`
    };
  });
}
