# DATABASE_PROVIDER picks the database the Prisma client is generated for:
# "sqlite" (default) or "postgresql" (set by docker-compose.postgres.yml).
ARG DATABASE_PROVIDER=sqlite

FROM node:22-alpine AS deps
ARG DATABASE_PROVIDER
ENV DATABASE_PROVIDER=$DATABASE_PROVIDER
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY scripts ./scripts
RUN npm ci

FROM node:22-alpine AS build
ARG DATABASE_PROVIDER
ENV DATABASE_PROVIDER=$DATABASE_PROVIDER
WORKDIR /app
RUN apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
ARG DATABASE_PROVIDER
WORKDIR /app
RUN apk add --no-cache openssl
# DATABASE_PROVIDER stays set so a DATABASE_URL for the other database fails fast with a clear message.
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 DATABASE_PROVIDER=$DATABASE_PROVIDER
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/node_modules/prisma ./node_modules/prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
EXPOSE 3000
# Apply the schema, then start the server.
CMD ["sh", "-c", "node scripts/prisma.mjs db push --skip-generate && node server.js"]
