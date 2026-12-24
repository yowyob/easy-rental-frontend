# Easy Rental — single Next.js app (standalone output)
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/easy-rental-web/package.json ./apps/easy-rental-web/
COPY packages/shared-ui/package.json ./packages/shared-ui/
COPY packages/shared-services/package.json ./packages/shared-services/
COPY packages/shared-maps/package.json ./packages/shared-maps/
# Les dépendances déclarées à la racine (date-fns…) servent aussi au front : on les installe.
RUN npm ci --workspace=@pwa-easy-rental/easy-rental-web --include-workspace-root

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Adresse du backend, figée dans les rewrites au build : le conteneur du serveur yowyob.
ARG API_URL=http://easy-rental-backend:8081
ENV API_URL=$API_URL
RUN npm run build --workspace=@pwa-easy-rental/easy-rental-web

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/apps/easy-rental-web/public ./apps/easy-rental-web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/easy-rental-web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/easy-rental-web/.next/static ./apps/easy-rental-web/.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "apps/easy-rental-web/server.js"]
