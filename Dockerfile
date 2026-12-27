# --- build stage -------------------------------------------------------------
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json* bun.lock* ./
RUN npm install --no-audit --no-fund

COPY . .

ENV NITRO_PRESET=node_server

RUN npm run build && npm cache clean --force

# --- runtime stage (only Nitro output, no node_modules) ------------------------
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

RUN addgroup -S ap3x \
    && adduser -S ap3x -G ap3x \
    && chown -R ap3x:ap3x /app

COPY --from=build --chown=ap3x:ap3x /app/.output ./.output

USER ap3x

EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
