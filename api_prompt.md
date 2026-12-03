# Prompt: Build `suduai-erp-api` — SuDu AI ERP Production Order Backend API

Build a production-grade RESTful backend API named `suduai-erp-api` for the **SuDu AI ERP — Production Order Dashboard** using **Node.js**, **Express 5**, **TypeScript (ESM / NodeNext)**, **PostgreSQL**, **Prisma 7**, **Zod**, **JWT**, **Swagger UI**, and **Jest**.

---

## 1. Tech Stack & Dependencies

- **Runtime & Language:** Node.js (v20+), TypeScript (`"type": "module"`, NodeNext ESM with `.js` import extensions in TS source)
- **Web Framework & Security:** `express` v5, `cors`, `helmet` (`contentSecurityPolicy: false` for Swagger UI), `morgan`, `express-rate-limit`
- **Database & ORM:** PostgreSQL + `prisma` / `@prisma/client` v7 with `@prisma/adapter-pg` and `pg`
- **Validation:** `zod`
- **Auth:** `jsonwebtoken`, `bcryptjs`
- **Docs:** `swagger-ui-express` (OpenAPI 3.0.3)
- **Testing:** `jest`, `@types/jest`, `supertest`, `tsx` (ESM-compatible Jest setup)

### Required `package.json` Scripts

- `dev`: `tsx watch src/server.ts`
- `build`: `tsc`
- `start`: `node dist/server.js`
- `test`: `node --experimental-vm-modules node_modules/jest/bin/jest.js`
- `prisma:generate`: `prisma generate --config prisma7.config.ts`
- `prisma:push`: `prisma db push --config prisma7.config.ts`
- `db:seed`: `tsx prisma/seed.ts`

---

## 2. Environment Configuration (`.env.example` & `src/config/env.ts`)

Support these environment variables with typed defaults:

- `PORT` (default: `4000`)
- `NODE_ENV` (default: `development`)
- `CORS_ORIGIN` (default: `http://localhost:5173`, supports comma-separated origins with `credentials: true`)
- `DATABASE_URL` (PostgreSQL connection string)
- `ENABLE_AUTH` (default: `true`; boolean toggle for JWT auth middleware)
- `JWT_SECRET` (default: `'dev-jwt-secret-change-in-production'`)
- `JWT_EXPIRES_IN` (default: `'7d'`)
- `RATE_LIMIT_WINDOW_MS` (default: `900000` — 15 minutes)
- `RATE_LIMIT_MAX` (default: `200`)

---

## 3. Database Schema (`prisma/schema.prisma` & `prisma7.config.ts`)

Generate Prisma Client to `../src/generated/prisma`.

### Enums

- `UserRole`: `MANAGER`, `OPERATOR`
- `OrderStatus`:
  - `PENDING` (`@map("Pending")`)
  - `IN_PROGRESS` (`@map("In Progress")`)
  - `COMPLETED` (`@map("Completed")`)
- `PriorityLevel`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`

### Models

1. `User` (`@@map("users")`):
   - `id`: `Int @id @default(autoincrement())`
   - `name`: `String @db.VarChar(120)`
   - `email`: `String @unique @db.VarChar(255)`
   - `passwordHash`: `String @map("password_hash") @db.VarChar(255)`
   - `role`: `UserRole @default(MANAGER)`
   - `ProductionOrders`: `ProductionOrder[]`
   - `createdAt`, `updatedAt`: `DateTime @db.Timestamptz(6)`

2. `ProductionOrder` (`@@map("production_orders")`):
   - `id`: `Int @id @default(autoincrement())`
   - `orderCode`: `String @unique @map("order_code") @db.VarChar(32)` (auto-generated `PO-YYYY-NNNN`)
   - `productName`: `String @map("product_name") @db.VarChar(255)`
   - `quantity`: `Int`
   - `status`: `OrderStatus @default(PENDING)`
   - `dueDate`: `DateTime @map("due_date") @db.Date`
   - `priorityScore`: `Decimal @default(0.00) @map("priority_score") @db.Decimal(5, 2)`
   - `priorityLevel`: `PriorityLevel @default(MEDIUM) @map("priority_level")`
   - `notes`: `String? @db.Text`
   - `createdById`: `Int? @map("created_by")` (optional FK to `User.id`, `onDelete: SetNull`)
   - `createdAt`, `updatedAt`: `DateTime @db.Timestamptz(6)`
   - **Indexes:** `[status]`, `[dueDate(sort: Asc)]`, `[priorityScore(sort: Desc)]`, `[createdAt(sort: Desc)]`, `[status, dueDate(sort: Asc)]`

### Seed (`prisma/seed.ts`)

Idempotent `upsert` seed creating:

- 2 sample users (`bcrypt` hashed passwords):
  - `manager@sudu.ai` / `Manager123!`, role `MANAGER`.
  - `operator@sudu.ai` / `Operator123!`, role `OPERATOR`.
- 30 sample production orders (`PO-2026-0001` through `PO-2026-0030`) with `calculatePriority(...)` computed scores and `createdById: manager.id`.

---

## 4. Architecture & Folder Structure

Follow a clean layered MVC structure:

```text
src/
├── app.ts                       # Express app, helmet, cors, json, morgan, swagger, /api routes, error handlers
├── server.ts                    # Entry point listening on env.port
├── config/
│   ├── env.ts
│   ├── prisma.ts                # PrismaClient with PrismaPg adapter
│   └── swagger.ts               # OpenAPI 3.0.3 spec
├── controllers/
│   ├── auth.controller.ts       # register, login, me
│   ├── health.controller.ts     # DB connectivity health check
│   └── order.controller.ts      # listOrders, getOrderById, createOrder, updateOrder, deleteOrder
├── middlewares/
│   ├── auth.middleware.ts       # Bearer JWT verification + authorizeRoles RBAC (bypassed when ENABLE_AUTH=false)
│   ├── error.middleware.ts      # notFoundHandler + centralized errorHandler (AppError, JSON SyntaxError, Prisma P2002/P2025/P2003)
│   ├── rateLimit.middleware.ts  # express-rate-limit on /api
│   └── validate.middleware.ts   # Zod validation for body, query, params
├── models/
│   ├── order.model.ts           # Prisma queries, pagination, groupBy summary, PO-YYYY-NNNN generator with P2002 retry
│   └── user.model.ts            # User lookup & creation
├── routes/
│   ├── index.ts                 # Mounts /health, /auth, /orders
│   ├── auth.routes.ts
│   ├── health.routes.ts
│   └── order.routes.ts          # Protected by authenticate middleware
├── types/
│   └── express.d.ts             # Augments Express Request with req.user
├── utils/
│   ├── AppError.ts              # Operational error with statusCode & details[]
│   ├── constants.ts             # ORDER_STATUS_LABELS ('Pending' | 'In Progress' | 'Completed'), Prisma status mappers
│   └── priorityScore.ts         # Deterministic AI-inspired priority scoring (0-100)
└── views/
    └── response.view.ts         # sendSuccess, sendError, formatOrder, formatOrderList, formatUser, formatDateOnly
```

---

## 5. API Contract & Response Format

### Standard Response Envelope

- **Success:**
  ```json
  {
    "success": true,
    "message": "...",
    "data": {},
    "meta": {}
  }
  ```
- **Error:**
  ```json
  {
    "success": false,
    "message": "...",
    "details": [{ "field": "quantity", "message": "..." }]
  }
  ```

### Endpoints

- `GET /` — Public service metadata & endpoint index
- `GET /docs` & `GET /docs.json` — Swagger UI & OpenAPI 3.0.3 JSON
- `GET /api/health` — API + PostgreSQL health check
- `POST /api/auth/register` — `{ name, email, password, role? }` → `201` `{ user, token }`
- `POST /api/auth/login` — `{ email, password }` → `200` `{ user, token }`
- `GET /api/auth/me` — Bearer JWT (or open if `ENABLE_AUTH=false`) → `200` `{ authEnabled, user }`
- `GET /api/orders` — Protected. Query params: `page` (default `1`), `limit` (1–100, default `20`), `status` (`Pending` | `In Progress` | `Completed`), `priorityLevel` (`LOW` | `MEDIUM` | `HIGH` | `CRITICAL`), `search` (case-insensitive match on `productName` or `orderCode`), `sortBy` (`createdAt` | `dueDate` | `priorityScore` | `quantity` | `productName`), `sortOrder` (`asc` | `desc`).
  - Returns `data: FormattedOrder[]` and `meta: { pagination: { page, limit, total, totalPages }, summary: { total, pending, inProgress, completed } }`.
  - Note: `summary` counts come from `prisma.productionOrder.groupBy({ by: ['status'], _count: { _all: true } })` across all orders.
- `GET /api/orders/:id` — Protected. Positive integer `:id`. Returns `200` or `404`.
- `POST /api/orders` — Protected (`MANAGER` only via `authorizeRoles`). Body: `{ productName, quantity, dueDate (YYYY-MM-DD), status? (default 'Pending'), notes? }`. Auto-generates `orderCode` (`PO-YYYY-NNNN` with retry on `P2002`) and computes `priorityScore` + `priorityLevel`. Returns `201` (or `403` for `OPERATOR`).
- `PATCH /api/orders/:id` — Protected (`MANAGER` only via `authorizeRoles`). Body: any subset (at least 1 field) of `{ productName, quantity, status, dueDate, notes }`. Recalculates `priorityScore` and `priorityLevel`. Returns `200`, `403` (for `OPERATOR`), or `404`.
- `DELETE /api/orders/:id` — Protected (`MANAGER` only via `authorizeRoles`). Returns `200` `{ id, orderCode }`, `403` (for `OPERATOR`), or `404`.

---

## 6. Domain Logic & Validation Rules

### Priority Scoring (`src/utils/priorityScore.ts`)

- If `status` is `'Completed'` or `OrderStatus.COMPLETED`: return `{ score: 0, level: PriorityLevel.LOW }`.
- Otherwise, compute `daysUntilDue` in UTC calendar days:
  - **Urgency (0–65 pts):** `<=0d: 65`, `<=2d: 58`, `<=5d: 48`, `<=10d: 36`, `<=20d: 24`, `<=30d: 14`, `>30d: 8`.
  - **Volume (0–35 pts):** `Math.min(35, Math.max(0, (Math.log10(Math.max(1, quantity)) / 4) * 35))`.
  - **Total Score:** `Number(Math.min(100, Math.max(0, urgencyScore + volumeScore)).toFixed(2))`.
  - **Priority Level:** `>=80: CRITICAL`, `>=60: HIGH`, `>=35: MEDIUM`, `<35: LOW`.

### Zod Validation (`src/middlewares/validate.middleware.ts`)

- `productName`: trimmed non-empty string, 1–255 chars.
- `quantity`: integer `> 0` and `<= 1_000_000_000`.
- `dueDate`: strict `YYYY-MM-DD` calendar date validation (reject invalid dates like `2026-02-30`).
- `notes`: optional nullable trimmed string, max 2000 chars.

---

## 7. Automated Tests & Verification

Write Jest + Supertest unit and API tests in `tests/`:

1. `tests/priorityScore.test.ts`: Test urgency ordering, volume ordering, overdue `CRITICAL` classification, and `Completed` reset to `0` / `LOW`.
2. `tests/orders.test.ts`: Test `401` auth enforcement, `GET /api/orders` pagination + summary, `POST /api/orders` creation (`201`) and validation errors (`400` with `details`), `PATCH /api/orders/:id` (`200` and `404`), `/docs.json` + `/docs/`, and `OPERATOR` RBAC enforcement (`200` on `GET`, `403` on `POST`/`PATCH`/`DELETE`).

Run `npm run build` and `npm test` and confirm all checks pass.
