FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm test && npm run validate -- spec/reference/karaolis.json spec/reference/lezes.json && npm run web:build
RUN mkdir -p /app/queue /app/web/.next/cache && chown node:node /app/queue /app/web/.next/cache
ENV NODE_ENV=production
ENV MONUMENT_QUEUE_DIR=/app/queue
USER node
EXPOSE 3007
# The database is brought up to the committed migrations before the app starts.
CMD ["sh","-c","npm run db:migrate && exec npm run web:start -- --hostname 0.0.0.0"]
