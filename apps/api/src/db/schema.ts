import type { Expense, ExpenseCategory, Platform } from '@gigflow/core';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core';

/**
 * Database schema. Money is integer cents and distance is integer tenths of
 * a mile, matching @gigflow/core (ADR 0006). Dates are SQL `date` values,
 * read as ISO strings. Every gig record belongs to one user, and every query
 * filters by user_id (ADR 0008).
 */

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const owner = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    filingStatus: text('filing_status', { enum: ['single', 'married_joint'] })
      .notNull()
      .default('single'),
    isDemo: boolean('is_demo').notNull().default(false),
    /** A city minimum wage above California's, for the Prop 22 check. */
    localMinWageCents: integer('local_min_wage_cents'),
    createdAt: createdAt()
  },
  (t) => [
    uniqueIndex('users_email_unique').on(t.email),
    check(
      'users_local_min_wage_range',
      sql`${t.localMinWageCents} is null or (${t.localMinWageCents} > 0 and ${t.localMinWageCents} <= 10000)`
    )
  ]
);

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the session token; the token itself is never stored. */
    tokenHash: text('token_hash').primaryKey(),
    userId: owner(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt()
  },
  (t) => [index('sessions_user_idx').on(t.userId)]
);

export const shifts = pgTable(
  'shifts',
  {
    id: id(),
    userId: owner(),
    date: date('date', { mode: 'string' }).notNull(),
    platform: text('platform').$type<Platform>().notNull(),
    minutes: integer('minutes').notNull(),
    payCents: integer('pay_cents').notNull(),
    tipsCents: integer('tips_cents').notNull().default(0),
    milesTenths: integer('miles_tenths').notNull().default(0),
    /** From the app's statement (accepted -> completed); for Prop 22. */
    engagedMinutes: integer('engaged_minutes'),
    engagedMilesTenths: integer('engaged_miles_tenths'),
    createdAt: createdAt()
  },
  (t) => [
    check(
      'shifts_engaged_within_shift',
      sql`${t.engagedMinutes} is null or (${t.engagedMinutes} >= 0 and ${t.engagedMinutes} <= ${t.minutes})`
    ),
    check(
      'shifts_engaged_miles_nonnegative',
      sql`${t.engagedMilesTenths} is null or ${t.engagedMilesTenths} >= 0`
    ),
    index('shifts_user_date_idx').on(t.userId, t.date),
    check('shifts_minutes_positive', sql`${t.minutes} > 0`),
    check(
      'shifts_amounts_nonnegative',
      sql`${t.payCents} >= 0 and ${t.tipsCents} >= 0 and ${t.milesTenths} >= 0`
    )
  ]
);

export const expenses = pgTable(
  'expenses',
  {
    id: id(),
    userId: owner(),
    date: date('date', { mode: 'string' }).notNull(),
    category: text('category').$type<ExpenseCategory>().notNull(),
    amountCents: integer('amount_cents').notNull(),
    platform: text('platform').$type<Platform>(),
    note: text('note'),
    createdAt: createdAt()
  },
  (t) => [
    index('expenses_user_date_idx').on(t.userId, t.date),
    check('expenses_amount_positive', sql`${t.amountCents} > 0`)
  ]
);

export const trips = pgTable(
  'trips',
  {
    id: id(),
    userId: owner(),
    date: date('date', { mode: 'string' }).notNull(),
    milesTenths: integer('miles_tenths').notNull(),
    purpose: text('purpose').notNull(),
    createdAt: createdAt()
  },
  (t) => [
    index('trips_user_date_idx').on(t.userId, t.date),
    check('trips_miles_positive', sql`${t.milesTenths} > 0`)
  ]
);

/** A database expense row as the core Expense type (null -> undefined). */
export function toExpense(row: typeof expenses.$inferSelect): Expense {
  return {
    ...row,
    platform: row.platform ?? undefined,
    note: row.note ?? undefined
  };
}

export const schema = { users, sessions, shifts, expenses, trips };
