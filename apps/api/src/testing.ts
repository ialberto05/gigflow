import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from './app';
import type { AppConfig } from './config';
import { createDatabase, type Database } from './db/client';

/** Fast hashing for tests only; production uses OWASP_COST. */
export const TEST_CONFIG: AppConfig = {
  databaseUrl: undefined,
  host: '127.0.0.1',
  port: 0,
  isProduction: false,
  webDist: undefined,
  hashCost: { N: 2 ** 10, r: 8, p: 1 },
  demoEnabled: true,
  trustProxy: false,
  timeZone: 'America/Los_Angeles',
  logLevel: 'silent'
};

export interface TestContext {
  app: FastifyInstance;
  database: Database;
  close(): Promise<void>;
}

/** A fresh app backed by an in-memory PostgreSQL (PGlite) with migrations applied. */
export async function createTestApp(
  overrides: Partial<AppConfig> = {},
  options: Parameters<typeof buildApp>[2] = {}
): Promise<TestContext> {
  const database = createDatabase();
  await database.migrate();
  const app = await buildApp(
    database.db,
    { ...TEST_CONFIG, ...overrides },
    options
  );
  return {
    app,
    database,
    close: async () => {
      await app.close();
      await database.close();
    }
  };
}

export function sessionCookie(response: LightMyRequestResponse): string {
  const cookie = response.cookies.find((c) => c.name === 'gigflow_session');
  if (!cookie) throw new Error('No session cookie in response');
  return `${cookie.name}=${cookie.value}`;
}

/** Sign up a user and return a function that makes authenticated requests. */
export async function signUp(
  app: FastifyInstance,
  email = 'maria@example.com'
) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/signup',
    payload: { email, password: 'correct horse battery' }
  });
  if (response.statusCode !== 201)
    throw new Error(`signup failed: ${response.body}`);
  const cookie = sessionCookie(response);
  return (
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: object
  ) => app.inject({ method, url, payload, headers: { cookie } });
}
