# AKIBA frontend — production image (Next.js standalone output)
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S akiba && adduser -S akiba -G akiba
COPY --from=build --chown=akiba:akiba /app/.next/standalone ./
COPY --from=build --chown=akiba:akiba /app/.next/static ./.next/static
COPY --from=build --chown=akiba:akiba /app/public ./public
USER akiba
EXPOSE 3000
# AKIBA_API_URL must be provided at runtime (e.g. http://backend:8000 in docker compose)
CMD ["node", "server.js"]
