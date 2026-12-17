import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import pg from 'pg';
import { schema } from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface Database {
  db: Db;
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/** SQL migrations live next to the source (dev) or the bundle (production). */
function migrationsFolder(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(here, '../drizzle'), join(here, '../../drizzle')];
  const found = candidates.find((dir) => existsSync(join(dir, 'meta')));
  if (!found) throw new Error('Database migrations folder not found');
  return found;
}

/**
 * Pool options for a PostgreSQL URL. TLS is configured by the URL's
 * `sslmode` (pg then verifies the server certificate), and SCRAM channel
 * binding is enabled when the URL asks for it with `channel_binding=require`.
 */
export function pgPoolOptions(url: string): pg.PoolConfig {
  return {
    connectionString: url,
    enableChannelBinding: /[?&]channel_binding=require\b/.test(url)
  };
}

/**
 * PostgreSQL when DATABASE_URL is set (production); otherwise PGlite, a
 * full Postgres compiled to WebAssembly, in memory or in a local folder.
 * Tests and local development get real Postgres without Docker (ADR 0008).
 */
export function createDatabase(url?: string): Database {
  if (url?.startsWith('postgres')) {
    const pool = new pg.Pool(pgPoolOptions(url));
    const db = drizzlePg(pool, { schema });
    return {
      db,
      migrate: () => migratePg(db, { migrationsFolder: migrationsFolder() }),
      close: () => pool.end()
    };
  }
  const client = new PGlite(url);
  const db = drizzlePglite(client, { schema });
  return {
    db,
    migrate: () => migratePglite(db, { migrationsFolder: migrationsFolder() }),
    close: () => client.close()
  };
}
