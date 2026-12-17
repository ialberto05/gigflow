import { randomUUID } from 'node:crypto';
import { and, eq, lt } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { requireUser } from '../app';
import { decoyHash, hashPassword, verifyPassword } from '../auth/password';
import {
  SESSION_COOKIE,
  deleteSession,
  issueSession,
  publicUserColumns
} from '../auth/sessions';
import { users } from '../db/schema';
import { seedDemoData } from '../demo/seed';

export const credentials = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email({ message: 'Enter a valid email address.' })),
  // Long passphrases welcome; bound the length to cap hashing work.
  password: z
    .string()
    .min(10, 'Use at least 10 characters.')
    .max(200, 'Use at most 200 characters.')
});

const profile = z
  .object({
    filingStatus: z.enum(['single', 'married_joint']),
    /** Local minimum wage for Prop 22, in cents per hour; null = state. */
    localMinWageCents: z
      .number()
      .int()
      .min(1690, 'Enter a wage at or above the California minimum ($16.90).')
      .max(10000)
      .nullable()
  })
  .partial()
  .refine((p) => Object.keys(p).length > 0, 'Nothing to update.');

const AUTH_RATE_LIMIT = { max: 10, timeWindow: '1 minute' };

export async function authRoutes(app: FastifyInstance) {
  const { db, config } = app;

  const startSession = (reply: FastifyReply, userId: string) =>
    issueSession(db, reply, userId, config.isProduction);

  app.post(
    '/api/auth/signup',
    { config: { rateLimit: AUTH_RATE_LIMIT } },
    async (request, reply) => {
      const { email, password } = credentials.parse(request.body);
      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email));
      if (existing) {
        return reply.status(409).send({
          error: 'email_taken',
          message: 'An account with this email already exists. Sign in instead.'
        });
      }
      const passwordHash = await hashPassword(password, config.hashCost);
      const [user] = await db
        .insert(users)
        .values({ email, passwordHash })
        .returning(publicUserColumns);
      if (!user) throw new Error('Failed to create user');
      await startSession(reply, user.id);
      return reply.status(201).send({ user });
    }
  );

  app.post(
    '/api/auth/login',
    { config: { rateLimit: AUTH_RATE_LIMIT } },
    async (request, reply) => {
      const { email, password } = credentials
        .extend({ password: z.string().max(200) })
        .parse(request.body);
      const wait = app.loginThrottle.retryAfter(email);
      if (wait > 0) {
        return reply.status(429).header('retry-after', String(wait)).send({
          error: 'too_many_attempts',
          message:
            'Too many failed sign-in attempts for this account. Try again in a few minutes.'
        });
      }
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email));
      // Always run one hash so response time doesn't reveal whether the email exists.
      const valid = await verifyPassword(
        password,
        user?.passwordHash ?? (await decoyHash(config.hashCost))
      );
      if (!user || !valid || user.isDemo) {
        app.loginThrottle.fail(email);
        return reply.status(401).send({
          error: 'invalid_credentials',
          message: 'Email or password is incorrect.'
        });
      }
      app.loginThrottle.succeed(email);
      await startSession(reply, user.id);
      return {
        user: {
          id: user.id,
          email: user.email,
          filingStatus: user.filingStatus,
          isDemo: user.isDemo,
          localMinWageCents: user.localMinWageCents
        }
      };
    }
  );

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await deleteSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  // Signed out is a normal state, not an error: { user: null } with 200,
  // so browsers don't log a failed request on every visit.
  app.get('/api/auth/me', async (request) => ({ user: request.user }));

  app.put('/api/profile', async (request) => {
    const user = requireUser(request.user);
    const changes = profile.parse(request.body);
    await db.update(users).set(changes).where(eq(users.id, user.id));
    return { user: { ...user, ...changes } };
  });

  /**
   * One-click demo: a throwaway account filled with realistic sample data,
   * so reviewers can try GigFlow without signing up. Demo accounts can't
   * log in with a password and are removed once 24 hours old.
   */
  app.post(
    '/api/auth/demo',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (_request, reply) => {
      if (!config.demoEnabled) {
        return reply
          .status(404)
          .send({ error: 'not_found', message: 'Demo is disabled.' });
      }
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      await db
        .delete(users)
        .where(and(eq(users.isDemo, true), lt(users.createdAt, dayAgo)));

      const [user] = await db
        .insert(users)
        .values({
          email: `demo-${randomUUID()}@demo.gigflow.invalid`,
          passwordHash: 'disabled',
          isDemo: true
        })
        .returning(publicUserColumns);
      if (!user) throw new Error('Failed to create demo user');
      await seedDemoData(db, user.id, config.timeZone);
      await startSession(reply, user.id);
      return reply.status(201).send({ user });
    }
  );
}
