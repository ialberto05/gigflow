import { buildApp } from './app';
import { deleteExpiredSessions } from './auth/sessions';
import { loadConfig } from './config';
import { createDatabase } from './db/client';

const config = loadConfig();
const database = createDatabase(config.databaseUrl);
await database.migrate();
await deleteExpiredSessions(database.db);

const app = await buildApp(database.db, config);
await app.listen({ host: config.host, port: config.port });
if (!config.isProduction) {
  console.log(`GigFlow API on http://${config.host}:${config.port}`);
}

// Expired sessions are already rejected; this keeps the table small.
const cleanup = setInterval(
  () => {
    deleteExpiredSessions(database.db).catch((error: unknown) => {
      app.log.error(error, 'session cleanup failed');
    });
  },
  60 * 60 * 1000
);
cleanup.unref();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    clearInterval(cleanup);
    void app.close().then(() => database.close());
  });
}
