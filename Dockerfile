# GigFlow: one container serving the API and the built web app.
# Build:  docker build -t gigflow .
# Run:    docker run -p 3000:3000 -e DATABASE_URL=postgres://... gigflow

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY e2e/package.json e2e/
RUN npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/api apps/api
COPY apps/web apps/web
RUN npm run build -w @gigflow/web && npm run build -w @gigflow/api

FROM node:22-slim AS runtime
ENV NODE_ENV=production PORT=3000 WEB_DIST=/app/apps/web/dist TRUST_PROXY=true
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY e2e/package.json e2e/
RUN npm ci --omit=dev --ignore-scripts --workspace @gigflow/api && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/drizzle apps/api/drizzle
COPY --from=build /app/apps/web/dist apps/web/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/api/dist/server.mjs"]
