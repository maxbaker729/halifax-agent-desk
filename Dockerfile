# The Halifax Agent Desk: one Node process, the read-only Halifax database baked in,
# the decision log on a mounted volume (/data).
FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY src ./src
COPY public ./public
COPY data/halifax.db ./data/halifax.db

ENV DB_PATH=/app/data/halifax.db \
    LOG_PATH=/data/decisions.jsonl \
    PORT=8787
EXPOSE 8787

CMD ["node", "--import", "tsx", "src/server.ts"]
