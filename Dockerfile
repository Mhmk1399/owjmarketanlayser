FROM mcr.microsoft.com/playwright:v1.62.1-noble

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY dashboard ./dashboard
COPY public ./public
COPY schemas ./schemas
COPY scripts ./scripts
COPY src ./src
COPY kashano ./kashano
RUN node --check kashano/index.js && node -e "import('./kashano/engine.js')"

RUN npm run build && npm prune --omit=dev

RUN chown -R pwuser:pwuser /app

ENV NODE_ENV=production \
    ANALYTICS_HOST=0.0.0.0 \
    ANALYTICS_PORT=4567 \
    ANALYTICS_AUTO_CRAWL=false \
    ANALYTICS_HEADLESS=true

EXPOSE 4567

STOPSIGNAL SIGTERM

USER pwuser

CMD ["npm", "start"]
