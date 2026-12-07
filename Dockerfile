# Wispwoods image: Node 22 on Alpine Linux, about 60 MB, no build tools at runtime.
FROM node:22-alpine

WORKDIR /app

# Install only the runtime packages listed in package-lock.json.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY public ./public
COPY scripts ./scripts
RUN node scripts/vendor.js

# /data holds the database, profiles, saves, scores and installed games. Mount it as a volume.
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8080

# Runs as the image's unprivileged "node" user (uid 1000) unless compose sets "user:".
USER node
HEALTHCHECK --interval=60s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
