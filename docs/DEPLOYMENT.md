# Running GigFlow in production mode (self-hosting notes)

GigFlow is a portfolio project and is **not hosted publicly** ([ADR 0017](adr/0017-github-only-portfolio.md)). This page records how the app _would_ run in production, which CI verifies on every pull request. It isn't an invitation to deploy.

GigFlow runs as **one container**: the Fastify API serves the built web app from the same origin. It needs one **PostgreSQL** database. Migrations run automatically at startup.

## Production mode on your own machine

You don't need Docker:

```bash
npm ci
npm run build && npm start      # http://127.0.0.1:3000, embedded PostgreSQL
```

With Docker and a local PostgreSQL:

```bash
docker build -t gigflow .
docker run -p 3000:3000 \
  -e DATABASE_URL='postgres://USER:PASSWORD@host.docker.internal:5432/gigflow' \
  gigflow
```

CI builds this image and runs it against PostgreSQL 17 on every pull request, checking migrations, the health endpoint, the app shell and the demo data.

## Environment variables

| Variable        | Required         | Default (production)  | Notes                                                                                                                                                                      |
| --------------- | ---------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`  | **yes**          | none                  | PostgreSQL connection string. **Secret**: never commit it. TLS follows the URL's `sslmode`; `channel_binding=require` is honoured. Startup fails without it in production. |
| `NODE_ENV`      | set by the image | `production`          | Turns on secure cookies, JSON logs and binding to `0.0.0.0`.                                                                                                               |
| `PORT`          | no               | `3000`                |                                                                                                                                                                            |
| `TRUST_PROXY`   | set by the image | `true`                | Uses the client IP forwarded by a reverse proxy, so rate limits apply per visitor. Set to `false` if nothing sits in front of the app.                                     |
| `DEMO_ENABLED`  | no               | `true`                | One-click demo accounts, deleted after 24 hours.                                                                                                                           |
| `LOG_LEVEL`     | no               | `info`                | `silent`, `error`, `warn`, `info` or `debug`. Cookies and passwords are always redacted.                                                                                   |
| `APP_TIME_ZONE` | no               | `America/Los_Angeles` | Decides what "today" means for tax dates.                                                                                                                                  |

There are no other secrets. Sessions are random tokens stored hashed in the database, so there is no signing key to manage.

## Security built in

- Cookies are `Secure`, `HttpOnly` and `SameSite=Lax` in production. HSTS is sent on HTTPS requests only (detected through the proxy when `TRUST_PROXY` is on), so plain-HTTP local use is never forced to HTTPS. HTTPS itself would come from the reverse proxy.
- Content Security Policy with `default-src 'self'`; no third-party scripts.
- Passwords hashed with scrypt (OWASP parameters). Rate limits per IP, and a lockout per account after 10 failed sign-ins.
- Requests that change data from another origin are rejected.
- The container runs as the unprivileged `node` user and has a health check.
- `npm audit` (production dependencies), CodeQL and Dependabot run in CI.

## What a real launch would still need

- **Password reset by email**, which needs an email provider.
- **A PostgreSQL with backups.** Some free database tiers expire or have no backups.
- **Hosting with HTTPS**, chosen by the owner. GigFlow deliberately has none.
