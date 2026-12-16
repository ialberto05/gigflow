import { OWASP_COST, type HashCost } from './auth/password';

export interface AppConfig {
  /** postgres://… for PostgreSQL; a folder path or undefined for PGlite. */
  databaseUrl: string | undefined;
  host: string;
  port: number;
  isProduction: boolean;
  /** Folder with the built web app to serve, if any. */
  webDist: string | undefined;
  hashCost: HashCost;
  demoEnabled: boolean;
  /** Trust X-Forwarded-* headers (behind a hosting provider's proxy). */
  trustProxy: boolean;
  /** Time zone used for "today" (California MVP). */
  timeZone: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const isProduction = env.NODE_ENV === 'production';
  if (isProduction && !env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required in production');
  }
  return {
    databaseUrl: env.DATABASE_URL ?? env.PGLITE_DIR,
    host: env.HOST ?? (isProduction ? '0.0.0.0' : '127.0.0.1'),
    port: Number(env.PORT ?? 3000),
    isProduction,
    webDist: env.WEB_DIST,
    hashCost: OWASP_COST,
    demoEnabled: env.DEMO_ENABLED !== 'false',
    trustProxy: env.TRUST_PROXY === 'true',
    timeZone: env.APP_TIME_ZONE ?? 'America/Los_Angeles'
  };
}
