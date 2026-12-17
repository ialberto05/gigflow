# Deploying GigFlow

GigFlow ships as **one container**: the Fastify API serves the built web app from the same origin. It needs one **PostgreSQL** database. Migrations run automatically at startup.

Everything below can run on free tiers. Nothing here requires a paid plan.

## Option A: Render (blueprint in this repository)

[`render.yaml`](../render.yaml) creates a free Docker web service and a free PostgreSQL 17 database, and connects them.

1. Sign in to [Render](https://render.com) with GitHub.
2. **New → Blueprint**, and choose this repository. Render reads `render.yaml`.
3. Approve the plan. The first build takes a few minutes. When `/api/health` answers, the service is live at `https://gigflow-XXXX.onrender.com`.

Render's free tier, as documented on [render.com/docs/free](https://render.com/docs/free) (checked December 2026). Check the page again before relying on it:

| Limit                                   | What it means for GigFlow                                                                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spins down after 15 minutes idle        | The first visit after a quiet period takes about a minute. Fine for a portfolio demo; mention it to reviewers.                                                   |
| 750 instance hours a month              | Enough for one always-on service.                                                                                                                                |
| **Free Postgres expires after 30 days** | After a 14-day grace period the database and its data are deleted. There are no backups. Use it for a demo, not for real data, or use Option B for the database. |
| One free database per workspace         | Enough for GigFlow.                                                                                                                                              |

## Option B: any container host + any PostgreSQL

Build and run the image anywhere that runs Docker:

```bash
docker build -t gigflow .
docker run -p 3000:3000 -e DATABASE_URL='postgres://USER:PASSWORD@HOST:5432/gigflow' gigflow
```

For a database that doesn't expire, use any managed PostgreSQL 15+ that gives you a connection string. Several providers have free tiers; check their current terms. On Render, delete the `databases:` block in `render.yaml` and set `DATABASE_URL` in the dashboard as a secret.

CI builds this image and runs it against PostgreSQL 17 on every pull request, so the image is known to start, migrate and serve the app.

## Environment variables

| Variable        | Required         | Default (production)  | Notes                                                                                                                                |
| --------------- | ---------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`  | **yes**          | none                  | PostgreSQL connection string. **Secret**: set it in the host's dashboard, never in git. Startup fails without it in production.      |
| `NODE_ENV`      | set by the image | `production`          | Turns on secure cookies, JSON logs and binding to `0.0.0.0`.                                                                         |
| `PORT`          | no               | `3000`                | Most hosts set this for you.                                                                                                         |
| `TRUST_PROXY`   | set by the image | `true`                | Uses the client IP from the host's proxy, so rate limits apply per visitor. Set to `false` only if nothing sits in front of the app. |
| `DEMO_ENABLED`  | no               | `true`                | One-click demo accounts, deleted after 24 hours. Set `false` for a private deployment.                                               |
| `LOG_LEVEL`     | no               | `info`                | `silent`, `error`, `warn`, `info` or `debug`. Cookies and passwords are always redacted.                                             |
| `APP_TIME_ZONE` | no               | `America/Los_Angeles` | Decides what "today" means for tax dates.                                                                                            |

There are **no other secrets**. Sessions are random tokens stored hashed in the database, so there is no signing key to manage or rotate.

## Security checklist (already in place)

- HTTPS: provided by the host. Cookies are `Secure`, `HttpOnly` and `SameSite=Lax` in production, and HSTS is sent.
- Content Security Policy with `default-src 'self'`; no third-party scripts.
- Passwords hashed with scrypt (OWASP parameters). Rate limits per IP, and a lockout per account after 10 failed sign-ins.
- Requests that change data from another origin are rejected.
- The container runs as the unprivileged `node` user and has a health check.
- `npm audit` (production dependencies), CodeQL and Dependabot run on every pull request.

## After deploying

1. Open `/api/health`: it should return `{"ok":true}`.
2. Choose **Try the demo** on the sign-in page.
3. Create a real account and log a shift.
4. Optional: add a custom domain in the host's dashboard. HTTPS certificates are managed for you.

## Not included yet

- **Password reset by email** needs an email provider (an account and an API key). Until then, a user who forgets their password has to create a new account.
- **Database backups** depend on the database provider. Render's free Postgres has none.
