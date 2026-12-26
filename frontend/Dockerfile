# syntax=docker/dockerfile:1

# ---------- Stage 1: build the static SPA ----------
FROM node:26-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Optional: point the browser directly at an API on another origin (e.g. https://api.example.com/api).
# Leave empty when the bundled Nginx proxies /api to the backend (default).
ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# ---------- Stage 2: serve with unprivileged Nginx ----------
FROM nginxinc/nginx-unprivileged:1.29-alpine AS runtime

# Upstream for /api/ requests. Rendered into the Nginx config at container start.
# Must not end with a trailing slash.
ENV BACKEND_URL=http://backend:4000

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /usr/share/nginx/html /usr/share/nginx/html

# nginx-unprivileged listens on 8080 and runs as uid 101 (non-root).
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]

# Inherits the upstream entrypoint: envsubst templates -> exec nginx -g "daemon off;"
