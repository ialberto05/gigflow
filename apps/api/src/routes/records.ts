import {
  EXPENSE_CATEGORIES,
  PLATFORMS,
  isIsoDate,
  type ExpenseCategory,
  type Platform
} from '@gigflow/core';
import { and, desc, eq, gte, lte, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { HttpError, requireUser } from '../app';
import { expenses, shifts, trips } from '../db/schema';

const isoDate = z
  .string()
  .refine(isIsoDate, 'Use a real date in YYYY-MM-DD format.');
const cents = (max: number) => z.number().int().min(0).max(max);
const platform = z.enum(Object.keys(PLATFORMS) as [Platform, ...Platform[]]);
const category = z.enum(
  Object.keys(EXPENSE_CATEGORIES) as [ExpenseCategory, ...ExpenseCategory[]]
);

export const shiftInput = z
  .object({
    date: isoDate,
    platform,
    minutes: z
      .number()
      .int()
      .min(1, 'Log at least one minute.')
      .max(24 * 60),
    payCents: cents(5_000_00),
    tipsCents: cents(5_000_00).default(0),
    milesTenths: z
      .number()
      .int()
      .min(0)
      .max(1_000 * 10)
      .default(0),
    engagedMinutes: z
      .number()
      .int()
      .min(0)
      .max(24 * 60)
      .nullish(),
    engagedMilesTenths: z
      .number()
      .int()
      .min(0)
      .max(1_000 * 10)
      .nullish()
  })
  .refine((s) => s.engagedMinutes == null || s.engagedMinutes <= s.minutes, {
    message: 'Engaged time can’t be longer than the time online.',
    path: ['engagedMinutes']
  });

export const expenseInput = z.object({
  date: isoDate,
  category,
  amountCents: cents(100_000_00).min(1, 'Amount must be more than zero.'),
  platform: platform.nullish(),
  note: z.string().trim().max(200).nullish()
});

export const tripInput = z.object({
  date: isoDate,
  milesTenths: z
    .number()
    .int()
    .min(1, 'Distance must be more than zero.')
    .max(1_000 * 10),
  purpose: z.string().trim().min(1, 'Describe the trip.').max(120)
});

const listQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional()
});
const idParam = z.object({ id: z.uuid() });

interface Resource {
  path: string;
  table: PgTable & {
    id: PgColumn;
    userId: PgColumn;
    date: PgColumn;
    createdAt: PgColumn;
  };
  input: z.ZodObject;
}

const MAX_ROWS = 2_000;

export async function recordRoutes(app: FastifyInstance) {
  const { db } = app;
  const resources: Resource[] = [
    { path: 'shifts', table: shifts, input: shiftInput },
    { path: 'expenses', table: expenses, input: expenseInput },
    { path: 'trips', table: trips, input: tripInput }
  ];

  for (const { path, table, input } of resources) {
    // Every query includes the owner check, so one user can never read or
    // change another user's records, even with a guessed id (ADR 0008).
    const owned = (userId: string, id: string): SQL =>
      and(eq(table.userId, userId), eq(table.id, id)) as SQL;

    app.get(`/api/${path}`, async (request) => {
      const user = requireUser(request.user);
      const { from, to } = listQuery.parse(request.query);
      const conditions = [eq(table.userId, user.id)];
      if (from) conditions.push(gte(table.date, from));
      if (to) conditions.push(lte(table.date, to));
      const rows = await db
        .select()
        .from(table)
        .where(and(...conditions))
        .orderBy(desc(table.date), desc(table.createdAt))
        .limit(MAX_ROWS);
      return { items: rows.map(toApi) };
    });

    app.post(`/api/${path}`, async (request, reply) => {
      const user = requireUser(request.user);
      const values = input.parse(request.body);
      const [row] = await db
        .insert(table)
        .values({ ...values, userId: user.id })
        .returning();
      return reply.status(201).send({ item: toApi(row) });
    });

    app.put(`/api/${path}/:id`, async (request) => {
      const user = requireUser(request.user);
      const { id } = idParam.parse(request.params);
      const values = input.parse(request.body);
      const [row] = await db
        .update(table)
        .set(values)
        .where(owned(user.id, id))
        .returning();
      if (!row) throw new HttpError(404, 'not_found', 'Record not found.');
      return { item: toApi(row) };
    });

    app.delete(`/api/${path}/:id`, async (request, reply) => {
      const user = requireUser(request.user);
      const { id } = idParam.parse(request.params);
      const [row] = await db
        .delete(table)
        .where(owned(user.id, id))
        .returning();
      if (!row) throw new HttpError(404, 'not_found', 'Record not found.');
      return reply.status(204).send();
    });
  }
}

/** Strip internal columns before sending a row to the client. */
function toApi(row: unknown) {
  const rest = { ...(row as Record<string, unknown>) };
  delete rest.userId;
  delete rest.createdAt;
  return rest;
}
