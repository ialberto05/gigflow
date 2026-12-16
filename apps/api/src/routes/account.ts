import {
  expensesToCsv,
  shiftsToCsv,
  todayIso,
  tripsToCsv
} from '@gigflow/core';
import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { HttpError, requireUser } from '../app';
import { hashPassword, verifyPassword } from '../auth/password';
import {
  SESSION_COOKIE,
  deleteUserSessions,
  issueSession
} from '../auth/sessions';
import { expenses, shifts, toExpense, trips, users } from '../db/schema';
import { credentials } from './auth';

const passwordChange = z.object({
  currentPassword: z.string().max(200),
  newPassword: credentials.shape.password
});
const confirmation = z.object({ password: z.string().max(200).optional() });
const exportParams = z.object({
  kind: z.enum(['shifts', 'expenses', 'trips'])
});

const SENSITIVE_RATE_LIMIT = { max: 10, timeWindow: '1 minute' };

/** Account management: password, sessions, deletion and data export. */
export async function accountRoutes(app: FastifyInstance) {
  const { db, config } = app;

  /** Re-check the password before a sensitive change (step-up). */
  async function confirmPassword(
    userId: string,
    email: string,
    password: string | undefined
  ) {
    const wait = app.loginThrottle.retryAfter(email);
    if (wait > 0) {
      throw new HttpError(
        429,
        'too_many_attempts',
        'Too many wrong passwords. Try again in a few minutes.'
      );
    }
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId));
    if (
      !row ||
      !password ||
      !(await verifyPassword(password, row.passwordHash))
    ) {
      app.loginThrottle.fail(email);
      throw new HttpError(
        403,
        'wrong_password',
        'Your current password is incorrect.'
      );
    }
  }

  app.post(
    '/api/account/password',
    { config: { rateLimit: SENSITIVE_RATE_LIMIT } },
    async (request, reply) => {
      const user = requireUser(request.user);
      if (user.isDemo)
        throw new HttpError(
          403,
          'demo_account',
          'Demo accounts have no password.'
        );
      const { currentPassword, newPassword } = passwordChange.parse(
        request.body
      );
      await confirmPassword(user.id, user.email, currentPassword);
      const passwordHash = await hashPassword(newPassword, config.hashCost);
      await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
      // A changed password should lock out anyone who had the old one:
      // end every session, then start a fresh one for this browser.
      await deleteUserSessions(db, user.id);
      await issueSession(db, reply, user.id, config.isProduction);
      return { user };
    }
  );

  app.post('/api/auth/logout-all', async (request, reply) => {
    const user = requireUser(request.user);
    await deleteUserSessions(db, user.id);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.delete(
    '/api/account',
    { config: { rateLimit: SENSITIVE_RATE_LIMIT } },
    async (request, reply) => {
      const user = requireUser(request.user);
      const { password } = confirmation.parse(request.body ?? {});
      if (!user.isDemo) await confirmPassword(user.id, user.email, password);
      // Sessions, shifts, expenses and trips are removed by ON DELETE CASCADE.
      await db.delete(users).where(eq(users.id, user.id));
      reply.clearCookie(SESSION_COOKIE, { path: '/' });
      return reply.status(204).send();
    }
  );

  app.get('/api/export/:kind', async (request, reply) => {
    const user = requireUser(request.user);
    const { kind } = exportParams.parse(request.params);
    let csv: string;
    if (kind === 'shifts') {
      csv = shiftsToCsv(
        await db
          .select()
          .from(shifts)
          .where(eq(shifts.userId, user.id))
          .orderBy(asc(shifts.date))
      );
    } else if (kind === 'expenses') {
      const rows = await db
        .select()
        .from(expenses)
        .where(eq(expenses.userId, user.id))
        .orderBy(asc(expenses.date));
      csv = expensesToCsv(rows.map(toExpense));
    } else {
      csv = tripsToCsv(
        await db
          .select()
          .from(trips)
          .where(eq(trips.userId, user.id))
          .orderBy(asc(trips.date))
      );
    }
    return reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header(
        'content-disposition',
        `attachment; filename="gigflow-${kind}-${todayIso(config.timeZone)}.csv"`
      )
      .header('cache-control', 'no-store')
      .send(csv);
  });
}
