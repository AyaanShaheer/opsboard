# ---- Stage 1: compile TypeScript & bundle with Vite ----
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Leave empty to use same-origin /api proxy via Nginx
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

# ---- Stage 2: unprivileged NGINX runtime ----
FROM nginx/nginx-unprivileged:alpine AS runtime

# Only substitute ${API_UPSTREAM} so NGINX vars ($host, $uri, etc.) stay intact
ENV API_UPSTREAM=http://backend:4000 \
    NGINX_ENVSUBST_FILTER=API_UPSTREAM

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
