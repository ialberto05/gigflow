import { existsSync } from 'node:fs';
import { join } from 'node:path';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import {
  SESSION_COOKIE,
  userForToken,
  type SessionUser
} from './auth/sessions';
import type { AppConfig } from './config';
import { LoginThrottle } from './auth/throttle';
import type { Db } from './db/client';
import { accountRoutes } from './routes/account';
import { importRoutes } from './routes/import';
import { authRoutes } from './routes/auth';
import { recordRoutes } from './routes/records';
import { summaryRoutes } from './routes/summary';

declare module 'fastify' {
  interface FastifyRequest {
    user: SessionUser | null;
  }
  interface FastifyInstance {
    db: Db;
    config: AppConfig;
    loginThrottle: LoginThrottle;
  }
}

export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}

/** Returns the signed-in user or responds 401. */
export function requireUser(user: SessionUser | null): SessionUser {
  if (!user)
    throw new HttpError(401, 'unauthenticated', 'Sign in to continue.');
  return user;
}

/**
 * Structured JSON logs (pino). Credentials never reach the log: Fastify's
 * default serializers omit headers, and the redaction below keeps it that
 * way if a serializer is ever widened.
 */
export const LOG_REDACT = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  'req.body.password',
  'req.body.currentPassword',
  'req.body.newPassword'
];

export async function buildApp(
  db: Db,
  config: AppConfig,
  { logStream }: { logStream?: NodeJS.WritableStream } = {}
): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      config.logLevel === 'silent'
        ? false
        : {
            level: config.logLevel,
            redact: { paths: LOG_REDACT, censor: '[redacted]' },
            ...(logStream ? { stream: logStream } : {})
          },
    trustProxy: config.trustProxy,
    bodyLimit: 64 * 1024
  });
  app.decorate('db', db);
  app.decorate('config', config);
  app.decorate('loginThrottle', new LoginThrottle());
  app.decorateRequest('user', null);

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        // helmet adds this by default. Over plain HTTP (local use) Safari
        // then rewrites our own script and CSS URLs to https:// and the
        // page stays blank; over HTTPS every asset is already same-origin
        // HTTPS, so the directive adds nothing.
        upgradeInsecureRequests: null
      }
    },
    // HSTS is only meaningful on HTTPS; it is added per request below.
    strictTransportSecurity: false
  });
  app.addHook('onSend', async (request, reply) => {
    if (request.protocol === 'https') {
      reply.header(
        'strict-transport-security',
        'max-age=31536000; includeSubDomains'
      );
    }
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });

  // CSRF defence in depth: SameSite=Lax cookies already stop cross-site POSTs
  // from carrying the session; additionally reject state-changing requests
  // whose Origin is a different site.
  app.addHook('onRequest', async (request) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
    const origin = request.headers.origin;
    if (!origin) return;
    let host: string | null = null;
    try {
      host = new URL(origin).host;
    } catch {
      // "null" or malformed origins are treated as cross-site
    }
    if (host !== request.headers.host) {
      throw new HttpError(403, 'bad_origin', 'Cross-site request rejected.');
    }
  });

  app.addHook('preHandler', async (request) => {
    const token = request.cookies[SESSION_COOKIE];
    request.user = token ? await userForToken(db, token) : null;
  });

  // Lets a user quote an ID that matches the server log line.
  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'validation_error',
        message: 'Some fields are invalid.',
        issues: error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message
        }))
      });
    }
    if (error instanceof HttpError) {
      return reply
        .status(error.statusCode)
        .send({ error: error.code, message: error.message });
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status && status < 500) {
      const message = error instanceof Error ? error.message : 'Bad request.';
      return reply.status(status).send({ error: 'bad_request', message });
    }
    request.log.error(error);
    return reply
      .status(500)
      .send({ error: 'internal', message: 'Something went wrong.' });
  });

  app.get('/api/health', async () => ({ ok: true }));
  await app.register(authRoutes);
  await app.register(accountRoutes);
  await app.register(importRoutes);
  await app.register(recordRoutes);
  await app.register(summaryRoutes);

  // Serve the web app (single-service deployment: same origin, no CORS).
  const webDist = config.webDist;
  if (webDist && existsSync(join(webDist, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: webDist,
      wildcard: false,
      // Serves the .br/.gz files written at build time when accepted.
      preCompressed: true,
      cacheControl: false,
      setHeaders: (res, path) => {
        // Vite puts a content hash in asset names, so they never change.
        res.header(
          'cache-control',
          /[\\/]assets[\\/]/.test(path)
            ? 'public, max-age=31536000, immutable'
            : 'no-cache'
        );
      }
    });
    app.setNotFoundHandler((request, reply) => {
      const path = request.url.split('?')[0] ?? '';
      // API routes, other methods and missing files (anything with an
      // extension) get a real 404 instead of the app's HTML.
      if (
        path.startsWith('/api/') ||
        request.method !== 'GET' ||
        /\.[a-z0-9]+$/i.test(path)
      ) {
        return reply
          .status(404)
          .send({ error: 'not_found', message: 'Not found.' });
      }
      reply.header('cache-control', 'no-cache');
      return reply.sendFile('index.html'); // client-side routing
    });
  } else {
    app.setNotFoundHandler((_request, reply) =>
      reply.status(404).send({ error: 'not_found', message: 'Not found.' })
    );
  }

  return app;
}
