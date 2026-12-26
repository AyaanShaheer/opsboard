<div align="center">

# OpsBoard

**Cloud & DevOps Sprint Command Center**

A production-grade, three-tier delivery workspace that unifies sprint planning, project health, a transactional audit trail and live pod/database telemetry in one fast, polished UI.

[![React](https://img.shields.io/badge/React-19.3-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.1-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-26-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-5.3-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](docker-compose.yml)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-manifests-326CE5?style=flat-square&logo=kubernetes&logoColor=white)](deploy/k8s)
[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MIT-b8f24a?style=flat-square)](LICENSE)

[Features](#features) · [Architecture](#architecture) · [Quick start](#quick-start-docker-compose) · [API](#api-reference) · [Kubernetes](#kubernetes-kind--eks) · [Resume bullets](#resume--portfolio-bullets)

</div>

> **Hands-on lab starter.** The application code on this branch is complete and runs locally (`backend/` + `frontend/`). The delivery artifacts — `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx/`, `docker-compose.yml`, root `.env.example`, `.github/workflows/ci.yml` and `deploy/k8s/` — are intentionally absent so they can be built from scratch. The sections below describe the target architecture and the contracts your implementation must satisfy; links to those files start working as you create them.

![OpsBoard overview dashboard](docs/screenshots/overview.png)

---

## Why OpsBoard

Most portfolio projects stop at CRUD. OpsBoard is built the way a real internal platform team would ship one:

- **A real domain model** — projects, members, tasks, comments, and an append-only activity log, with state transitions (`backlog → in_progress → review → done`, reopen), completion timestamps and rollback-safe drag-and-drop.
- **A real three-tier deployment** — React SPA served by unprivileged Nginx, an Express 5 API, and PostgreSQL 17, each tier containerized, health-checked and runnable with one `docker compose up`.
- **A real operational story** — liveness vs. readiness probes, pod/hostname identity, live DB latency, graceful shutdown, connection retries, advisory-locked migrations, non-root images and Kubernetes manifests with Ingress and autoscaling.
- **A real interface** — a dark, responsive command center with a Kanban board, sortable list, analytics, timeline, command palette, focus-trapped modals, optimistic updates, toasts and mobile navigation.

The demo workspace is seeded on first boot (4 projects, 30 tasks, 6 teammates, 6 comments, 62 audit events) so the app is immediately presentable — reset it any time.

## Screenshots

| Sprint Board — drag-and-drop Kanban | Task details — editing, comments, audit-backed |
| --- | --- |
| ![Sprint Board](docs/screenshots/board.png) | ![Task modal](docs/screenshots/task-modal.png) |
| **Insights — delivery analytics** | **Command palette — `Ctrl/⌘ + K`** |
| ![Insights](docs/screenshots/insights.png) | ![Command palette](docs/screenshots/command-palette.png) |
| **Projects — portfolio health** | **Activity — searchable audit trail** |
| ![Projects](docs/screenshots/projects.png) | ![Activity](docs/screenshots/activity.png) |

| Mobile overview | Mobile drawer | Mobile board |
| --- | --- | --- |
| <img src="docs/screenshots/mobile-overview.png" width="260" alt="Mobile overview" /> | <img src="docs/screenshots/mobile-drawer.png" width="260" alt="Mobile navigation drawer" /> | <img src="docs/screenshots/mobile-board.png" width="260" alt="Mobile Kanban board" /> |

## Features

### Delivery workspace

- **Overview** — greeting, four live KPI cards (open tasks, completion rate, in review, overdue), a 7-day created-vs-completed area chart, a task-mix donut, recent activity and a live cluster card.
- **Sprint Board** — four columns (Backlog, In Progress, In Review, Done) with drag-and-drop between columns. Moves are optimistic, persisted with `PATCH /api/tasks/:id`, rolled back if the API rejects them, and confirmed with a toast (`Task completed`, `Task reopened`). Filters for project, assignee and priority, free-text search, quick-add per column, and a **List** layout with sortable columns for dense scanning.
- **Task details** — one modal for create and edit: title, description, project, status, priority, assignee, due date, up to 8 normalised tags, inline field errors mapped from API validation, a comment thread with optimistic "Sending… / Up to date" sync state, and delete behind a confirmation dialog.
- **Projects** — create/edit/delete workspaces with auto-suggested unique keys, eight curated colour swatches with live preview, delivery progress, done/open/total counts, last activity and **View board** (jumps to the board pre-filtered to that project).
- **Insights** — completion rate, average cycle time, on-time delivery and overdue exposure, plus a throughput chart, priority mix, per-project delivery table and automatically generated signal callouts.
- **Activity** — append-only audit timeline grouped by day, with type tabs (Tasks / Projects / Comments), search across actors, tasks, projects and details, "Show more events" pagination and clickable rows that open the related task.
- **Command palette** — `Ctrl/⌘ + K` to search tasks, projects, members, quick actions and views, with highlighted matches and full keyboard navigation (`↑ ↓ Enter Tab Esc`).
- **Live cluster card** — pod hostname, release version, database ping, environment, uptime and connection state, polled every 15 seconds from `/api/meta` (separately from workspace data).

### Engineering & UX details

- **Hash routing** (`#/board`, `#/projects`, …) with browser back/forward support, and a boot loader with a retry screen when the API is unreachable.
- **Keyboard shortcuts** — `Ctrl/⌘ + K` palette, `n` new task (ignored while typing or when a modal is open), `Esc` closes the topmost layer (modal → palette → mobile drawer).
- **Accessibility** — semantic landmarks, labelled controls, focus-trapped dialogs with focus restore, visible focus rings, `aria-selected` tabs, live-region toasts and `prefers-reduced-motion` support.
- **Responsive from 390 px to ultrawide** — off-canvas drawer under 860 px, stacked cards on small screens, two-column project grid on desktop, and horizontal Kanban scrolling on phones with zero page overflow.
- **Consistent design system** — custom properties for colour, spacing and radii; Manrope for UI, JetBrains Mono for telemetry; hand-built SVG charts (no charting library); zero UI framework dependencies.

## Architecture

```text
                           ┌──────────────────────────────────────────────┐
                           │                 Browser (SPA)                │
                           │  React 19 · TypeScript 7 · Vite 8 · CSS      │
                           └──────────────────────┬───────────────────────┘
                                                  │ HTTPS · same origin
                                                  ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│  TIER 1 · PRESENTATION                       opsboard-web (Nginx, non-root, :8080)  │
│  • Serves the hashed Vite bundle with long-lived caching and gzip                   │
│  • Proxies /api/* → ${BACKEND_URL} (http://backend:4000 or the backend Service)     │
│  • GET /healthz for container / Kubernetes probes                                   │
└──────────────────────────────────────────────────┬──────────────────────────────────┘
                                                   │ /api/*
                                                   ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│  TIER 2 · APPLICATION                        opsboard-api (Express 5, Node 26, :4000)│
│  • REST API: projects, tasks, comments, members, activity, insights, meta           │
│  • Zod request validation · pino structured logs · helmet · compression             │
│  • Health: /api/health (liveness) · /api/ready (DB check) · /api/meta (pod + ping)  │
│  • Connection pool + startup retries + graceful SIGTERM drain                       │
└──────────────────────────────────────────────────┬──────────────────────────────────┘
                                                   │ pg wire protocol (pool, max 10)
                                                   ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│  TIER 3 · DATA                               PostgreSQL 17 (:5432, named volume)      │
│  • projects · members · tasks · task_comments · activity_logs · schema_migrations   │
│  • Constraints + indexes · cascading deletes · transactions for every mutation      │
│  • Idempotent migrations and seed under PostgreSQL advisory locks                   │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

**Request flow for a mutation (e.g. dragging a task to Done):**

1. The UI applies an optimistic status change and starts a `PATCH /api/tasks/:id` with `{ "status": "done" }`.
2. Nginx (or the Vite dev proxy) forwards `/api/*` to Express. Zod validates the body; unknown fields are rejected.
3. Inside one PostgreSQL transaction, the API locks the task row (`FOR UPDATE`), updates status and `completed_at`, and appends a `completed` event to `activity_logs`.
4. The API returns the enriched task. The UI confirms with a toast and silently refreshes the workspace; a failed request rolls the card back to its original column.

### Production practices baked in

| Concern | Implementation |
| --- | --- |
| API errors | Single error handler returns `{ error: { code, message, details?, requestId } }`; PostgreSQL errors (unique, FK, bad UUID, DB down) map to clean 4xx/5xx envelopes. |
| Request tracing | `x-request-id` accepted or generated per request, echoed in responses and logs; forwarded by Nginx from `$request_id`. |
| Validation | Zod schemas, strict objects, field-level `details`, length limits, calendar-date checks, tag de-duplication, UUID regex. |
| Data integrity | Every multi-statement mutation runs in a transaction; activity is written in the same transaction as the change. |
| Audit history | Deleting a task or project keeps the audit entry (FKs use `ON DELETE SET NULL` + denormalised snapshots). |
| Startup | Waits for PostgreSQL with configurable retries, applies migrations and seeds under advisory locks — safe with multiple replicas booting at once. |
| Shutdown | `SIGTERM`/`SIGINT` drain: stop accepting connections, close idle keep-alive sockets, end the pool, exit; hard timeout guard. |
| Logistics | `helmet`, `compression`, 64 kB JSON body limit, `x-powered-by` disabled, 500-row task cap, activity `limit` capped at 100. |
| Containers | Multi-stage builds, `node:26-alpine`, unprivileged Nginx on 8080, non-root users, built-in `HEALTHCHECK`s, `.dockerignore`s. |
| Config | 12-factor environment variables, `.env.example` at every level, optional `.env` loading via `process.loadEnvFile()`. |

## Tech stack

| Layer | Technology | Version | Why |
| --- | --- | --- | --- |
| UI | React | 19.3.1 | Concurrent rendering, modern hooks, minimal state library needs |
| UI | TypeScript | 7.1.2 | Strict typing across components, API client and domain models |
| UI | Vite | 8.4.6 | Instant HMR dev server, Rolldown-powered production builds |
| UI | lucide-react | 1.96.0 | Crisp, consistent icon set |
| UI | Manrope Variable + JetBrains Mono Variable | 6.x | Self-hosted fonts via Fontsource (no external font requests) |
| UI | Hand-written CSS | — | Design tokens, animations and responsive layout with no UI kit |
| API | Node.js | 26 | Native `fetch`, `node:test`, `process.loadEnvFile`, ESM |
| API | Express | 5.3.0 | Mature routing, async error propagation |
| API | PostgreSQL (`pg`) | 8.23.1 | Pooled SQL access, transactions, native array/JSON types |
| API | Zod | 4.6.7 | Schema validation with field-level error details |
| API | pino + pino-http | 10.4 / 11.0 | Fast structured JSON logs with request IDs |
| API | helmet / compression | 9.0 / 1.8.2 | Security headers and gzip responses |
| Data | PostgreSQL (Docker image) | `postgres:17-alpine` | Relational integrity, transactional audit trail, advisory locks |
| Runtime | Nginx unprivileged | 1.29-alpine | Static serving, gzip, `/api` reverse proxy, runs as uid 101 on 8080 |
| Delivery | Docker Compose · Kubernetes · GitHub Actions | — | One-command stack, probes/HPA/Ingress manifests, CI pipeline |

## Repository structure

```text
opsboard/
├── backend/                     # Tier 2 — Express 5 API
│   ├── src/
│   │   ├── app.js               # Express app factory (helmet, pino, routes, error handler)
│   │   ├── server.js            # Boot: retry DB → migrate → seed → listen → graceful shutdown
│   │   ├── config.js            # Typed environment configuration
│   │   ├── db/
│   │   │   ├── migrations/001_init.sql
│   │   │   ├── seed.sql         # 4 projects · 6 members · 30 tasks · 6 comments · 62 events
│   │   │   ├── migrate.js       # Advisory-locked, idempotent migrate / seed
│   │   │   └── cli.js           # npm run db:migrate | db:seed | db:reset
│   │   ├── routes/              # health, meta, projects, tasks, workspace
│   │   ├── middleware/error.js  # Consistent error envelope + PG error mapping
│   │   └── lib/                 # validation schemas, activity helper, errors
│   ├── test/api.test.js         # 15 integration tests (node:test + fetch)
│   ├── Dockerfile               # Multi-stage, non-root, HEALTHCHECK
│   └── .env.example
├── frontend/                    # Tier 1 — React 19 SPA
│   ├── src/
│   │   ├── App.tsx              # Routing, shortcuts, confirm/toast/palette orchestration
│   │   ├── components/          # Board, TaskModal, Projects, Insights, Activity, Palette, …
│   │   ├── hooks/useWorkspace.ts# Data fetching, optimistic moves, 15 s meta polling
│   │   ├── lib/                 # API client, formatters, design constants
│   │   └── styles.css           # Design tokens + all component styles
│   ├── nginx/default.conf.template  # Rendered at container start with ${BACKEND_URL}
│   ├── Dockerfile               # Vite build → nginx-unprivileged runtime on :8080
│   └── .env.example
├── deploy/k8s/                  # Namespace, Secret, Postgres, Backend, Frontend, Ingress, HPA, Kustomize
├── docs/screenshots/            # PNGs used in this README
├── .github/workflows/ci.yml     # Backend tests (PG 17 service) · frontend build · Docker builds
├── docker-compose.yml           # db + backend + frontend with health-gated startup
├── .env.example                 # Compose-level overrides
└── LICENSE                      # MIT
```

## Quick start (Docker Compose)

**Prerequisites:** Docker Engine 24+ with the Compose v2 plugin (Docker Desktop, or Docker on an EC2/Ubuntu host). No local Node.js or PostgreSQL installation is required.

```bash
git clone https://github.com/<your-username>/opsboard.git
cd opsboard

# Optional: customise ports, passwords, log level or seed behaviour
cp .env.example .env

# Build images and start the three tiers
docker compose up --build -d

# Watch startup (backend waits for Postgres, migrates, seeds and starts listening)
docker compose ps
docker compose logs -f backend
```

| Service | URL | Notes |
| --- | --- | --- |
| Web app | http://localhost:8080 | Nginx serves the SPA and proxies `/api/*` to the backend |
| API health | http://localhost:4000/api/health | Liveness — process is up |
| API readiness | http://localhost:4000/api/ready | Readiness — also pings PostgreSQL |
| Cluster metadata | http://localhost:4000/api/meta | Pod name, version, DB latency, uptime |
| PostgreSQL | internal only (`db:5432`) | Not published to the host; use `docker compose exec db psql -U opsboard -d opsboard` |

Useful commands:

```bash
docker compose logs -f                 # follow all logs
docker compose exec db psql -U opsboard -d opsboard -c '\dt'
docker compose restart backend         # restart one tier
docker compose down                    # stop everything, keep the database volume
docker compose down -v                 # stop and wipe data (next boot re-seeds a fresh demo)
```

> **First boot** may take ~20–40 seconds: Nginx waits for a healthy backend, which waits for a healthy PostgreSQL, runs the migration, seeds the demo workspace and binds port 4000.

To run the images elsewhere without Compose:

```bash
docker network create opsboard-net
docker run -d --name opsboard-db --network opsboard-net \
  -e POSTGRES_USER=opsboard -e POSTGRES_PASSWORD=opsboard_dev_password -e POSTGRES_DB=opsboard \
  postgres:17-alpine
docker build -t opsboard-api:local ./backend
docker run -d --name opsboard-api --network opsboard-net -p 4000:4000 \
  -e DATABASE_URL=postgres://opsboard:opsboard_dev_password@opsboard-db:5432/opsboard \
  opsboard-api:local
docker build -t opsboard-web:local ./frontend
docker run -d --name opsboard-web --network opsboard-net -p 8080:8080 \
  -e BACKEND_URL=http://opsboard-api:4000 opsboard-web:local
```

## Local development (no Docker)

**Prerequisites:** Node.js 26 (the backend declares `>=24`), npm, and a PostgreSQL 16 or 17 server.

```bash
# 1. Create the databases (once)
createdb opsboard
createdb opsboard_test        # only needed for the integration tests

# 2. Backend
cd backend
cp .env.example .env          # point DATABASE_URL at your PostgreSQL instance
npm ci
npm run dev                   # http://localhost:4000 — auto-migrates and seeds on boot

# 3. Frontend (new terminal)
cd frontend
npm ci
npm run dev                   # http://localhost:5173 — proxies /api to 127.0.0.1:4000
```

Other backend scripts:

```bash
npm start                     # production start (no watch)
npm run db:migrate            # apply pending SQL migrations
npm run db:seed               # seed only when the workspace is empty
npm run db:reset              # drop schema, re-migrate and re-seed pristine demo data
npm test                      # integration tests (needs TEST_DATABASE_URL)
```

Frontend scripts:

```bash
npm run dev                   # Vite dev server on :5173
npm run build                 # tsc -b && vite build → dist/
npm run typecheck             # TypeScript strict check only
npm run preview               # serve the production build on :4173
```

## Configuration

### Docker Compose (root `.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `opsboard` | Project name, network name and prefix for the data volume |
| `IMAGE_TAG` | `local` | Tag applied to locally built images |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `opsboard` / `opsboard_dev_password` / `opsboard` | Database credentials (used by both `db` and `backend`) |
| `API_PORT` | `4000` | Host port mapped to the backend container |
| `WEB_PORT` | `8080` | Host port mapped to the Nginx container |
| `LOG_LEVEL` | `info` | pino level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) |
| `DB_POOL_MAX` | `10` | PostgreSQL pool size per API replica |
| `DB_CONNECT_RETRIES` / `DB_CONNECT_DELAY_MS` | `30` / `2000` | Startup wait for PostgreSQL (30 × 2 s by default) |
| `AUTO_MIGRATE` / `AUTO_SEED` | `true` / `true` | Run migrations / seed demo data on boot (both idempotent) |
| `APP_REGION` | `local` | Free-form region label shown in `/api/meta` and the cluster card |
| `VITE_API_BASE_URL` | *(empty)* | Optional cross-origin API base baked into the SPA at build time; leave empty to use the `/api` proxy |

### Backend (`backend/.env`)

All of the above backend variables are supported, plus:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | Listen port |
| `DATABASE_URL` | `postgres://opsboard:opsboard_dev_password@localhost:5432/opsboard` | PostgreSQL connection string |
| `CORS_ORIGIN` | *(empty)* | Comma-separated allowed browser origins (or `*`) when the SPA calls the API cross-origin. Leave empty when using the Vite/Nginx proxy. |
| `TRUST_PROXY` | *(empty)* | Express `trust proxy` setting (`1`, `true`, a number/string) behind Ingress or a load balancer |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Graceful shutdown budget |
| `TEST_DATABASE_URL` | — | Disposable database for `npm test`; tests refuse to run without it |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Origin + path the browser uses to reach the API. Docker builds accept it as `--build-arg VITE_API_BASE_URL=…`; Nginx's own `BACKEND_URL` env (default `http://backend:4000`, no trailing slash) controls the runtime proxy target. |

## API reference

Base URL: `/api` (proxied to `http://backend:4000` in Compose and Kubernetes; `http://localhost:4000` directly in local development).

- **Content type:** `application/json` for all bodies.
- **Actor headers (optional):** `x-actor-name` and `x-actor-role` label the author of comments and activity entries. The UI sends nothing and defaults to `You` / `Workspace Admin`; scripts can simulate teammates, e.g. `-H 'x-actor-name: Maya Chen' -H 'x-actor-role: Platform Engineer'`.
- **Identifiers:** UUID strings. Dates use `YYYY-MM-DD`.

### Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness: `{ status, service, version, uptimeSeconds, timestamp }`. Never fails because of the database. |
| `GET` | `/ready` | Readiness: `{ status: "ready", checks: { database: "up" } }` or `503 { status: "not_ready", checks: { database: "down" } }`. |
| `GET` | `/meta` | Pod + environment telemetry: `service`, `version`, `environment`, `podName`, `hostname`, `nodeVersion`, `platform`, `region`, `startedAt`, `uptimeSeconds`, `dbOk`, `dbLatencyMs`, `timestamp`. |
| `GET` | `/projects` | List projects with `taskCount`, `doneCount`, `openCount`, `lastActivityAt` (active first, then oldest). |
| `GET` | `/projects/:id` | One project with the same counters. |
| `POST` | `/projects` | Create a project → `201`. Body: `name` (2–80), `key` (2–6 alphanumerics, uppercased, unique), optional `description` (≤500), `color` (`#rrggbb`), `status` (`active` \| `archived`). Duplicate key → `409`. |
| `PATCH` | `/projects/:id` | Partial update (at least one field). |
| `DELETE` | `/projects/:id` | Delete project and its tasks/comments (cascade). Audit history survives → `204`. |
| `GET` | `/tasks` | List tasks with project + assignee fields and `commentCount`. Query: `status`, `priority`, `projectId`, `assigneeId` (UUID or `unassigned`), `q` (text across title, description, project, tags, assignee). Max 500 rows. |
| `GET` | `/tasks/:id` | One task. |
| `POST` | `/tasks` | Create a task → `201`. Body: `title` (3–160), `projectId`, optional `description` (≤4000), `status` (default `backlog`), `priority` (default `medium`), `assigneeId` (nullable), `dueDate` (nullable), `tags` (≤8, unique case-insensitively). |
| `PATCH` | `/tasks/:id` | Partial update; any field above except unknown keys. Moving to `done` sets `completedAt` and logs `completed`; leaving `done` logs `reopened`; other status changes log `moved`; field changes log `updated`. |
| `DELETE` | `/tasks/:id` | Delete a task, keeping its audit entry → `204`. |
| `GET` | `/tasks/:id/comments` | Thread for a task, oldest first: `{ id, taskId, authorName, authorRole, body, createdAt }`. |
| `POST` | `/tasks/:id/comments` | Add a comment → `201`. Body: `{ "body": "…" }` (1–1000). |
| `GET` | `/members` | Workspace members: `{ id, name, role, color, createdAt }`. |
| `GET` | `/activity` | Newest-first audit events. Query: `limit` (default 40, max 100). Actions: `created`, `updated`, `moved`, `completed`, `reopened`, `deleted`, `commented`, `project_created`, `project_updated`, `project_deleted`. |
| `GET` | `/insights` | Aggregated analytics: `totals` (counts, `completionRate`, `onTimeRate`, `avgCycleDays`), `statusCounts`, `priorityCounts`, `projectProgress`, `workload` per member, and a 7-day `trend` of created vs. completed. |

### Examples

```bash
# Liveness, readiness and cluster metadata
curl -s http://localhost:4000/api/health
curl -s http://localhost:4000/api/ready
curl -s http://localhost:4000/api/meta | jq

# Filter tasks: urgent, open, for the Nova project
curl -s "http://localhost:4000/api/tasks?priority=urgent&status=in_progress" | jq '.tasks[] | {title, status, priority}'

# Create a project, then a task inside it
PROJECT_ID=$(curl -s -X POST http://localhost:4000/api/projects \
  -H 'content-type: application/json' \
  -d '{"name":"Platform Security","key":"SEC","color":"#2dd4bf","description":"Hardening workstream"}' \
  | jq -r '.project.id')

curl -s -X POST http://localhost:4000/api/tasks \
  -H 'content-type: application/json' \
  -H 'x-actor-name: Maya Chen' \
  -H 'x-actor-role: Platform Engineer' \
  -d "{\"title\":\"Enable IRSA for the checkout service\",\"projectId\":\"$PROJECT_ID\",\"priority\":\"high\",\"tags\":[\"aws\",\"security\"]}" | jq '.task | {id, title, priority, tags}'

# Move a task to Done with a teammate as the actor, then add a comment
TASK_ID=<task-uuid>
curl -s -X PATCH "http://localhost:4000/api/tasks/$TASK_ID" \
  -H 'content-type: application/json' -H 'x-actor-name: Maya Chen' \
  -d '{"status":"done"}' | jq '.task | {title, status, completedAt}'

curl -s -X POST "http://localhost:4000/api/tasks/$TASK_ID/comments" \
  -H 'content-type: application/json' -H 'x-actor-name: Maya Chen' \
  -d '{"body":"Verified in staging with 3 canary pods."}' | jq '.comment'
```

### Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "title", "message": "Title must be at least 3 characters" }],
    "requestId": "6f0c5a0e-9b1a-4f0e-9a5e-2f6f4b7c9d10"
  }
}
```

| Status | Code | When |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_INPUT`, `INVALID_REFERENCE` | Schema failures (with `details`), malformed JSON, bad UUID/format, missing FK target |
| `404` | `NOT_FOUND` | Unknown route or resource |
| `409` | `CONFLICT` | Duplicate project key (or other unique conflict) |
| `413` | `PAYLOAD_TOO_LARGE` | JSON body above 64 kB |
| `503` | `DATABASE_UNAVAILABLE` | PostgreSQL unreachable (readiness also returns 503) |
| `500` | `INTERNAL_ERROR` | Unexpected failure (logged with the request ID; no internals leaked) |

## Database schema

```text
projects 1 ──── * tasks 1 ──── * task_comments
    │                │
    │                └── * (optional) member as assignee
    │
    └─── * activity_logs (project snapshot kept if the project is deleted)
members 1 ──── * tasks
```

| Table | Key columns | Notes |
| --- | --- | --- |
| `projects` | `id` uuid PK, `name`, `key` unique, `description`, `color`, `status`, timestamps | `CHECK` constraints on name length, key format (`^[A-Z0-9]{2,6}$`), hex colour and status. |
| `members` | `id` uuid PK, `name` unique, `role`, `color`, `created_at` | Seeded teammates used as assignees and comment/activity authors. |
| `tasks` | `id` uuid PK, `project_id` FK cascade, `title`, `description`, `status`, `priority`, `assignee_id` FK set null, `due_date`, `tags[]`, `position`, `completed_at`, timestamps | Indexes on project, assignee, status, due date, `updated_at DESC`. |
| `task_comments` | `id` uuid PK, `task_id` FK cascade, `author_name`, `author_role`, `body`, `created_at` | Indexed by `(task_id, created_at)`. |
| `activity_logs` | `id` bigserial PK, `action`, `task_id` FK set null, `task_title`, `project_id` FK set null, `project_name`, `project_key`, `from_status`, `to_status`, `detail`, `actor`, `created_at` | Append-only audit trail; denormalised snapshots keep history readable after deletes. |
| `schema_migrations` | `name` PK, `applied_at` | Managed by the migration runner. |

Migrations live in `backend/src/db/migrations/` and are applied in filename order, each inside its own transaction. The seed is relative to `now()`, so due dates and charts always look current whenever you reset.

## Testing

### Backend integration tests — 15 passing

The suite in [`backend/test/api.test.js`](backend/test/api.test.js) boots the real Express app against a disposable PostgreSQL database (migrations + seed + HTTP via native `fetch`), resetting state between tests. It covers:

- Liveness, readiness and `/api/meta` payloads; consistent 404 envelope; malformed JSON → 400.
- Idempotent migrations and seeding; seeded dataset integrity and insight math (counts, completion/on-time rates, 7-day trend, workload).
- Task filtering across five dimensions; create defaults and tag normalisation; field-level validation errors.
- Status transitions through `done` and reopen, `completedAt` lifecycle and audit actions.
- Task deletion with preserved audit trail; comments add/list + 404 for missing tasks.
- Project create/update/delete incl. cascade, duplicate-key 409, malformed payloads, and audit entries.

```bash
cd backend
TEST_DATABASE_URL=postgres://opsboard:opsboard_dev_password@localhost:5432/opsboard_test npm test
```

Without `TEST_DATABASE_URL` the suite skips instead of touching your development database. In CI it runs against a `postgres:17-alpine` service container (see [`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

### Frontend checks

```bash
cd frontend
npm run typecheck             # tsc strict, zero errors
npm run build                 # production build → dist/
```

Current production bundle: **327.48 kB JS (97.89 kB gzip)** and **78.32 kB CSS (19.38 kB gzip)** plus self-hosted font subsets.

### End-to-end verification

During development the app was exercised in headless Chromium (Playwright) against the running three-tier stack:

- **12 interaction flows** — command palette search/navigation, activity filters/search/pagination/row-open, Kanban drag-and-drop persistence, commenting, priority/due-date edits, create-task validation, board search/delete confirmation, list sort + row click, `n` shortcut, project create with auto key/colour preview + delete, project → filtered board.
- **Responsive checks** at 390 × 844, 768 × 1024, 1280 × 800 and 1440 × 950 — no horizontal overflow and no console or page errors in any view.

## Kubernetes (Kind & EKS)

Ready-to-apply manifests live in [`deploy/k8s/`](deploy/k8s) and are wired together with Kustomize:

| Resource | Name | Highlights |
| --- | --- | --- |
| Namespace | `opsboard` | Isolates all workloads |
| Secret | `opsboard-db` | `POSTGRES_*` + `DATABASE_URL` (demo values — replace for real clusters) |
| PVC + Deployment + Service | `opsboard-db` | `postgres:17-alpine`, 1 GiB RWO volume, `Recreate` strategy, `pg_isready` probes, ClusterIP `:5432` |
| Deployment + Service | `opsboard-backend` | 2 replicas, rolling update (`maxUnavailable: 0`), `/api/health` startup+liveness, `/api/ready` readiness, non-root (uid 1000), all capabilities dropped, CPU/memory requests+limits |
| Deployment + Service | `opsboard-frontend` | 2 replicas, Nginx on 8080, `/healthz` probes, non-root (uid 101), `BACKEND_URL=http://opsboard-backend:4000` |
| Ingress | `opsboard` | Host `opsboard.local`: `/api` → backend `:4000`, `/` → frontend `:8080` |
| HPAs | `opsboard-backend`, `opsboard-frontend` | CPU target 70%: backend 2→6 replicas, frontend 2→4, 120 s scale-down stabilization |

All 12 rendered resources pass strict schema validation (`kubeconform -strict`) and `kustomize build`.

### Try it on a local cluster (Kind)

```bash
# 1. Build images locally and load them into Kind (no registry needed)
docker build -t opsboard-api:local ./backend
docker build -t opsboard-web:local ./frontend
kind create cluster --name opsboard
kind load docker-image opsboard-api:local opsboard-web:local --name opsboard

# 2. Deploy
kubectl apply -k deploy/k8s
kubectl -n opsboard rollout status deployment/opsboard-db
kubectl -n opsboard rollout status deployment/opsboard-backend
kubectl -n opsboard rollout status deployment/opsboard-frontend
kubectl -n opsboard get pods,svc,hpa

# 3. Reach the app without needing an Ingress controller
kubectl -n opsboard port-forward svc/opsboard-frontend 8080:8080
# open http://localhost:8080  (the pod name appears in the Live cluster card)

# API direct
kubectl -n opsboard port-forward svc/opsboard-backend 4000:4000
curl -s http://localhost:4000/api/ready
```

To use the Ingress instead, install an Ingress controller (for example `ingress-nginx` with host ports 80/443 mapped on Kind), point `opsboard.local` at its address, then browse to `http://opsboard.local`.

### Moving to EKS

1. Create an ECR repository per image and push the builds from your pipeline:
   `docker build -t <account>.dkr.ecr.<region>.amazonaws.com/opsboard-api:1.0.0 ./backend` (repeat for `opsboard-web`), then `docker push`.
2. Point the manifests at your registry without editing YAML:
   ```bash
   cd deploy/k8s
   kustomize edit set image \
     opsboard-api:local=<account>.dkr.ecr.<region>.amazonaws.com/opsboard-api:1.0.0 \
     opsboard-web:local=<account>.dkr.ecr.<region>.amazonaws.com/opsboard-web:1.0.0
   kubectl apply -k .
   ```
3. Install the AWS Load Balancer Controller and replace the nginx Ingress annotations with an ALB Ingress (`scheme: internet-facing`, `target-type: ip`, ACM certificate ARN, health-check paths `/healthz` and `/api/health`). Alternatively use `ingress-nginx` with a Network Load Balancer.
4. For production data, swap the in-cluster PostgreSQL Deployment for Amazon RDS and update `DATABASE_URL` in the Secret (ideally via External Secrets / IRSA rather than committed `stringData`).
5. Install `metrics-server` so the HPAs can scale; configure IRSA for image pulls if the repositories are private.
6. Watch the rollout: `kubectl -n opsboard rollout status deploy/opsboard-backend` and `kubectl -n opsboard get pods -w`.

> **Why the Live cluster card matters in the lecture:** `/api/meta` reports `process.env.HOSTNAME` (the pod name in Kubernetes), the application version and a real `SELECT 1` latency. Refresh the page while scaling replicas and the card shows whichever pod answered, proving requests are load-balanced across the Deployment's endpoints.

## CI/CD

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request:

1. **Backend** — Node 26, `npm ci`, then the 15 integration tests against a `postgres:17-alpine` service container.
2. **Frontend** — Node 26, `npm ci`, strict TypeScript check and production Vite build.
3. **Docker** — builds both images with Buildx layer caching (no push), so a broken Dockerfile fails the pipeline.

**Jenkins pipeline outline** (using the Dockerfiles and manifests in this repo):

| Stage | Command / action |
| --- | --- |
| Checkout | `checkout scm` |
| Backend tests | Run `npm ci && npm test` with a PostgreSQL 17 sidecar/ephemeral database (`TEST_DATABASE_URL`) |
| Frontend build | `npm ci && npm run build` |
| Image build | `docker build -t $ECR_REGISTRY/opsboard-api:$BUILD_NUMBER ./backend` and `…/opsboard-web… ./frontend` |
| Scan (optional) | `trivy image --exit-code 1 --severity HIGH,CRITICAL …` |
| Push | `aws ecr get-login-password | docker login …`, then `docker push` both images, tag `latest` on `main` |
| Deploy | `kustomize edit set image` with the new tag, then `kubectl apply -k deploy/k8s` (kubeconfig from Jenkins credentials) |
| Verify | `kubectl -n opsboard rollout status deploy/opsboard-backend` and `curl -fsS https://<host>/api/ready` |

## Demo workspace

Seeded automatically when the database is empty (disable with `AUTO_SEED=false`):

| Project | Key | Colour | Tasks | Done |
| --- | --- | --- | --- | --- |
| Atlas Commerce Platform | `ATLAS` | `#b8f24a` | 8 | 3 |
| Nova AI Assistant | `NOVA` | `#60a5fa` | 7 | 2 |
| Pulse Mobile App | `PULSE` | `#f472b6` | 7 | 2 |
| Orbit Cloud Migration | `ORBIT` | `#fbbf24` | 8 | 3 |

- **Teammates:** Maya Chen (Platform Engineer), Arjun Rao (Backend Engineer), Sara Khan (Frontend Engineer), Leo Martins (SRE / On-call), Nina Patel (Product Designer), Tom Becker (QA Engineer).
- **Distribution:** 8 backlog · 7 in progress · 5 in review · 10 done; 4 overdue, 1 due today; 33% completion, 90% on-time, 3.4-day average cycle time.
- **Audit trail:** 62 events wrapping task creation, moves, completions, comments, and project create/update/delete.
- **Reset anytime:** `docker compose down -v && docker compose up --build -d` or `npm run db:reset` in `backend/`.

## Resume & portfolio bullets

Use these on a CV, LinkedIn or the capstone slide deck (replace the repository link with yours):

- **Architected and shipped OpsBoard**, a three-tier Cloud & DevOps delivery platform (React 19 + TypeScript 7 + Vite 8, Express 5 on Node 26, PostgreSQL 17) containerized with multi-stage Dockerfiles and orchestrated with Docker Compose.
- **Built a real-time Kanban and analytics workspace** with drag-and-drop state transitions, optimistic updates with rollback, a `Ctrl/⌘ + K` command palette, seven-day throughput charts, project health cards, and a searchable 62-event audit timeline backed by transactional writes.
- **Engineered the API for production**: 18 REST endpoints, strict Zod validation, a consistent error envelope with request IDs, pino structured logging, helmet/compression, connection pooling with startup retries, advisory-locked idempotent migrations, and graceful `SIGTERM` shutdown.
- **Implemented Kubernetes readiness for EKS/Kind**: liveness and readiness probes (`/api/health`, `/api/ready`), pod identity and DB-latency telemetry (`/api/meta`), non-root containers with dropped capabilities, rolling updates, Ingress path routing, HPAs (2–6 replicas), and Kustomize overlays validated with `kubeconform -strict`.
- **Wrote 15 end-to-end integration tests** with Node's test runner against a real PostgreSQL database and a GitHub Actions pipeline (test matrix with a `postgres:17-alpine` service, strict TypeScript build, Docker image builds); verified 12 UI interaction flows and four viewports (390–1440 px) in headless Chromium with zero console errors.
- **Designed a responsive dark design system** with tokens, self-hosted Manrope/JetBrains Mono fonts, hand-built SVG charts, accessible focus-trapped dialogs and keyboard shortcuts, shipping a 98 kB gzipped JS bundle with no UI framework.

### What I would build next

- Authentication with per-workspace roles and assignee-scoped activity (the actor headers are already in place as a seam).
- Real-time updates via Server-Sent Events or WebSockets instead of silent refetch after mutations.
- Board ordering persistence within a column (the `position` column and ordered API already exist).
- Playwright E2E suite committed to the repository and run in CI against the Compose stack.
- OpenTelemetry traces + Prometheus metrics (`/metrics`) for the API tier, and Terraform modules for ECR/EKS/RDS.

## License

Released under the [MIT License](LICENSE). Built by [Ayaan Shaheer](https://github.com/).
