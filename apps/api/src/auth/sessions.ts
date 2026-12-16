import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import type { Db } from '../db/client';
import { sessions, users } from '../db/schema';

export const SESSION_COOKIE = 'gigflow_session';
export const SESSION_DAYS = 30;

/** Only the SHA-256 of a token is stored, so a database leak can't be replayed. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db
    .insert(sessions)
    .values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

/** The user fields the API exposes; selected the same way everywhere. */
export const publicUserColumns = {
  id: users.id,
  email: users.email,
  filingStatus: users.filingStatus,
  isDemo: users.isDemo,
  localMinWageCents: users.localMinWageCents
};

export interface SessionUser {
  id: string;
  email: string;
  filingStatus: 'single' | 'married_joint';
  isDemo: boolean;
  localMinWageCents: number | null;
}

export async function userForToken(
  db: Db,
  token: string
): Promise<SessionUser | null> {
  const [row] = await db
    .select(publicUserColumns)
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date())
      )
    )
    .limit(1);
  return row ?? null;
}

export async function deleteSession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function deleteUserSessions(db: Db, userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function deleteExpiredSessions(db: Db) {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

/** Create a session and set its cookie on the response. */
export async function issueSession(
  db: Db,
  reply: FastifyReply,
  userId: string,
  secure: boolean
) {
  const { token, expiresAt } = await createSession(db, userId);
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt
  });
}
