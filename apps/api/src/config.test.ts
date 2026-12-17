import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OWASP_COST } from './auth/password';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('defaults to a local PGlite setup bound to localhost', () => {
    expect(loadConfig({})).toMatchObject({
      databaseUrl: undefined,
      host: '127.0.0.1',
      port: 3000,
      isProduction: false,
      demoEnabled: true,
      trustProxy: false,
      timeZone: 'America/Los_Angeles',
      hashCost: OWASP_COST
    });
  });

  it('resolves a relative web build folder to an absolute path', () => {
    expect(loadConfig({ WEB_DIST: 'apps/web/dist' }).webDist).toBe(
      resolve('apps/web/dist')
    );
  });

  it('requires a database in production and listens on all interfaces', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(
      'DATABASE_URL is required'
    );
    const config = loadConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://db/gigflow',
      PORT: '8080',
      TRUST_PROXY: 'true',
      DEMO_ENABLED: 'false'
    });
    expect(config).toMatchObject({
      host: '0.0.0.0',
      port: 8080,
      trustProxy: true,
      demoEnabled: false,
      isProduction: true
    });
  });
});

describe('LOG_LEVEL', () => {
  it('defaults to info in production and silent otherwise, and rejects typos', () => {
    expect(
      loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x' })
        .logLevel
    ).toBe('info');
    expect(loadConfig({}).logLevel).toBe('silent');
    expect(loadConfig({ LOG_LEVEL: 'debug' }).logLevel).toBe('debug');
    expect(() => loadConfig({ LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/);
  });
});
