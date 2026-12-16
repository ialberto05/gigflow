import { resolve } from 'node:path';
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
  /** JSON log level; 'silent' turns logging off. */
  logLevel: LogLevel;
}

export const LOG_LEVELS = ['silent', 'error', 'warn', 'info', 'debug'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

function logLevel(value: string | undefined, isProduction: boolean): LogLevel {
  if (value === undefined) return isProduction ? 'info' : 'silent';
  const level = LOG_LEVELS.find((l) => l === value);
  if (!level)
    throw new Error(`LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`);
  return level;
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
    // Static file serving needs an absolute path; accept relative ones.
    webDist: env.WEB_DIST ? resolve(env.WEB_DIST) : undefined,
    hashCost: OWASP_COST,
    demoEnabled: env.DEMO_ENABLED !== 'false',
    trustProxy: env.TRUST_PROXY === 'true',
    timeZone: env.APP_TIME_ZONE ?? 'America/Los_Angeles',
    logLevel: logLevel(env.LOG_LEVEL, isProduction)
  };
}
