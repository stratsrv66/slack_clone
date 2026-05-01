[← Back to Root](../README.md)

# Slack Clone — Backend

Production-grade backend for a Slack-style messaging app, built with **NestJS + PostgreSQL (Prisma) + Redis + Socket.IO + BullMQ**.

It is modular, horizontally scalable, and ships with JWT auth, real-time messaging, full-text search, mentions, presence, threaded replies and Docker.

---

## 🧱 Stack

| Layer       | Tech                                                |
| ----------- | --------------------------------------------------- |
| Runtime     | Node.js 20, TypeScript                              |
| Framework   | NestJS 10                                           |
| Database    | PostgreSQL 16 + Prisma 5                            |
| Cache / Pub-Sub | Redis 7 (ioredis)                               |
| Queue       | BullMQ                                              |
| Real-time   | Socket.IO + `@socket.io/redis-adapter`              |
| Auth        | Passport-JWT (access + refresh rotation)            |
| Validation  | `class-validator`, `class-transformer`              |
| Logging     | Winston (`nest-winston`)                            |
| Tests       | Jest (unit) + Supertest (e2e)                       |

---

## 📁 Project Structure

```
backend/
├── prisma/
│   ├── schema.prisma           # Domain model + indexes + soft delete
│   └── seed.ts                 # Local dev seed
├── src/
│   ├── main.ts                 # App bootstrap
│   ├── app.module.ts           # Root module + global guards/interceptors
│   ├── config/                 # Typed config + Joi validation
│   ├── common/                 # Cross-cutting: guards, filters, decorators, DTOs, utils
│   └── modules/
│       ├── auth/               # Register/login, JWT, refresh rotation, RBAC
│       ├── users/              # Profile, presence
│       ├── workspaces/         # Workspaces + invitations + members
│       ├── channels/           # Public/private/direct channels
│       ├── messages/           # Send/edit/delete, threads, attachments, cursor pagination
│       ├── realtime/           # Socket.IO gateway + Redis adapter
│       ├── notifications/      # Mentions, unread counts, BullMQ worker
│       ├── search/             # PostgreSQL full-text search
│       ├── prisma/             # PrismaService
│       ├── redis/              # Redis providers + RedisService
│       └── queue/              # BullMQ root config
├── test/
│   ├── auth.e2e-spec.ts        # e2e smoke
│   └── jest-e2e.json
├── Dockerfile
├── docker-compose.yml          # api + postgres + redis
└── .env.example
```

---

## 🚀 Quick Start

```bash
# 1. Configure
cp .env.example .env

# 2. Boot dependencies (Postgres + Redis) and the API
docker compose up --build

# 3. (First run) generate Prisma client + migrate + seed
docker compose exec api npx prisma migrate deploy
docker compose exec api npm run db:seed

# 4. Browse
open http://localhost:3000/api/docs
```

For local dev without Docker:

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run start:dev
```

---

## 🔐 Auth flow

1. `POST /api/v1/auth/register` → returns `{ accessToken, refreshToken }`
2. Send `Authorization: Bearer <accessToken>` on every authenticated request.
3. When a 401 is returned, call `POST /api/v1/auth/refresh` with the refresh token to rotate.
4. The presented refresh token is hashed (SHA-256) before storage; rotation revokes the old token and persists a `replacedBy` link, so token reuse is detectable.

Global rate limits are applied via `@nestjs/throttler`. Auth endpoints have tighter per-IP limits.

---

## 🌐 REST API (overview)

All routes are prefixed `/api/v1`. Successful responses are wrapped:

```json
{ "success": true, "data": <payload>, "timestamp": "2026-04-28T..." }
```

| Method | Path                                                              | Notes                          |
| ------ | ----------------------------------------------------------------- | ------------------------------ |
| POST   | `/auth/register`                                                  | public                         |
| POST   | `/auth/login`                                                     | public                         |
| POST   | `/auth/refresh`                                                   | public                         |
| POST   | `/auth/logout`                                                    | public                         |
| GET    | `/users/me`                                                       |                                |
| PATCH  | `/users/me`                                                       | profile update                 |
| GET    | `/workspaces`                                                     | my workspaces                  |
| POST   | `/workspaces`                                                     | create                         |
| GET    | `/workspaces/:workspaceId/members`                                |                                |
| POST   | `/workspaces/:workspaceId/invitations`                            | OWNER/ADMIN                    |
| POST   | `/workspaces/invitations/accept`                                  | redeem                         |
| GET    | `/workspaces/:workspaceId/channels`                               |                                |
| POST   | `/workspaces/:workspaceId/channels`                               | create                         |
| POST   | `/workspaces/:workspaceId/channels/:channelId/join`               |                                |
| GET    | `/channels/:channelId/messages?cursor=&limit=`                    | cursor-paginated feed          |
| POST   | `/channels/:channelId/messages`                                   | also broadcast over WS         |
| GET    | `/messages/:messageId/thread`                                     | replies                        |
| PATCH  | `/messages/:messageId`                                            | edit (author)                  |
| DELETE | `/messages/:messageId`                                            | soft delete (author)           |
| GET    | `/notifications`                                                  |                                |
| GET    | `/notifications/unread-counts`                                    | per-channel counts (Redis)     |
| GET    | `/search/messages?query=&workspaceId=&limit=`                     | PostgreSQL FTS                 |

OpenAPI is served at `/api/docs`.

---

## 📡 WebSocket Gateway (`/ws`)

Authenticate by passing the access token in the handshake:

```ts
const socket = io('http://localhost:3000/ws', {
  auth: { token: accessToken },
});
```

| Direction        | Event             | Payload                                      |
| ---------------- | ----------------- | -------------------------------------------- |
| server → client  | `message.receive` | `Message`                                    |
| server → client  | `message.updated` | `Message`                                    |
| server → client  | `message.deleted` | `{ messageId }`                              |
| server → client  | `user.online`     | `{ userId }`                                 |
| server → client  | `user.offline`    | `{ userId }`                                 |
| server → client  | `typing.start`    | `{ channelId, userId, username }`            |
| server → client  | `typing.stop`     | `{ channelId, userId }`                      |
| server → client  | `notification`    | `Notification`                               |
| client → server  | `channel.join`    | `{ channelId }`                              |
| client → server  | `channel.leave`   | `{ channelId }`                              |
| client → server  | `typing.start.in` | `{ channelId }`                              |
| client → server  | `typing.stop.in`  | `{ channelId }`                              |

The gateway uses a Socket.IO Redis adapter, so events are fan-out to **all** API instances. Each socket auto-joins the user's channels on connect, plus a personal `user:<id>` room for direct notifications.

---

## 🗄️ Database — Prisma

The schema (`prisma/schema.prisma`) uses:

- **UUIDs** on all primary keys
- **Soft delete** via `deletedAt` on `User`, `Workspace`, `Channel`, `Message`
- **Composite index** `(channelId, createdAt DESC, id DESC)` on `Message` for stable cursor pagination
- **Full-text index** on `Message.content`
- **Unique** constraints for `Workspace.slug`, `(workspaceId, channelName)`, `(channelId, userId)`, `(userId, workspaceId)`
- **Refresh token** rows store `tokenHash` only (never the raw token)

---

## ⚡ Performance & scaling

### Cursor pagination

Channel feeds use opaque base64 cursors that encode `(createdAt, id)`. The query is strictly less-than on this composite, which is index-aligned and stable under concurrent inserts.

### Redis caching

- `user:<id>` — short-TTL profile cache (60s), invalidated on update
- `unread:<userId>:<channelId>` — atomic `INCR` per inbound message; reset on `markChannelRead`

### Pub/Sub for WebSockets

`@socket.io/redis-adapter` synchronizes rooms across instances. You can run `N` API replicas behind a sticky load balancer; clients on different replicas still receive each other's events.

### BullMQ background jobs

- `notifications` queue handles mention fan-out and (future) push delivery
- Default retry policy: 3 attempts, exponential backoff
- The processor runs in the same image — split it out as a worker dyno in production for true isolation

### Event-driven design

Domain events (`message.created`, `message.updated`, `message.deleted`, `notification.created`) are emitted via `@nestjs/event-emitter`. The Realtime gateway and Notifications service are independent listeners — you can plug audit logs or analytics in the same way without touching the producers.

---

## 🔐 Security

- Helmet, CORS, compression
- Global `ValidationPipe` (whitelist + forbidNonWhitelisted)
- Passwords hashed with bcrypt (12 rounds)
- Refresh tokens stored as SHA-256 hashes with rotation + reuse detection
- Per-route rate limiting via `@nestjs/throttler`
- RBAC via `@Roles()` + `WorkspaceContextGuard` (role lookup is route-scoped)
- Prisma parameter binding everywhere; the only raw SQL is the FTS query, which uses tagged-template binding

---

## 🧪 Testing

```bash
npm test          # unit tests
npm run test:e2e  # smoke e2e (requires running Postgres + Redis)
```

Sample unit tests live next to their services (`*.spec.ts`); the e2e harness boots the full app and exercises `/auth/register`.

---

## 🏗️ Multi-instance deployment

```
                 ┌────────────┐
                 │  Load Bal  │  (sticky on Socket.IO upgrade)
                 └─────┬──────┘
              ┌────────┼────────┐
              ▼        ▼        ▼
          ┌───────┐┌───────┐┌───────┐
          │ API 1 ││ API 2 ││ API N │
          └───┬───┘└───┬───┘└───┬───┘
              │        │        │
              ├──── Redis ──────┤   (cache + WS pub/sub + BullMQ)
              ├──── Postgres ───┤   (single source of truth)
              └──── Worker(s) ──┘   (BullMQ processors, optional split)
```

- API instances are stateless — all shared state lives in Redis or Postgres.
- Socket.IO is horizontally scaled via the Redis adapter; emits are propagated to every instance.
- BullMQ workers can run inside the API container or as a separate deployment for isolation.
- Hot paths (channel feed cursor, unread counts, profile reads) are cached in Redis.

---

## 📝 License

MIT
