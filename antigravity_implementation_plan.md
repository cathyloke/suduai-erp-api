# Implementation Plan — SuDu AI ERP Production Order API (`suduai-erp-api`)

## 1. Objective & Architectural Principles

Build a production-ready RESTful API for the **SuDu AI ERP — Production Order Dashboard** using **Node.js**, **Express 5**, **TypeScript (ESM / NodeNext)**, **PostgreSQL**, **Prisma 7**, **Zod**, **JWT**, **OpenAPI/Swagger**, and **Jest + Supertest**.

Core architectural principles:

- **Layered MVC Separation:** Strictly separate HTTP transport (`routes`), cross-cutting security/validation (`middlewares`), request orchestration (`controllers`), persistence (`models`), domain logic (`utils`), and response serialization (`views`).
- **Schema-First Persistence:** Align all TypeScript types, Zod schemas, and OpenAPI definitions directly with `prisma/schema.prisma`.
- **Stateless Security & RBAC:** Enforce JWT Bearer authentication (`ENABLE_AUTH` toggleable for local/demo use) and role-based access control (`MANAGER` write access, `OPERATOR` read-only access).

---

## 2. Database Schema & Prisma 7 Wiring

### Prisma Schema (`prisma/schema.prisma`)

- **Generator:** `prisma-client` outputting to `../src/generated/prisma`, configured via `prisma7.config.ts` and `@prisma/adapter-pg` (`PrismaPg` in `src/config/prisma.ts`).
- **Enums:**
  - `UserRole`: `MANAGER`, `OPERATOR`
  - `OrderStatus`: `PENDING` (`@map("Pending")`), `IN_PROGRESS` (`@map("In Progress")`), `COMPLETED` (`@map("Completed")`)
  - `PriorityLevel`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- **Models:**
  - `User` (`users`): `id`, `name`, `email` (unique), `passwordHash`, `role` (default `MANAGER`), `ProductionOrders[]`, timestamps.
  - `ProductionOrder` (`production_orders`): `id`, `orderCode` (unique `PO-YYYY-NNNN`), `productName`, `quantity`, `status` (default `PENDING`), `dueDate` (`@db.Date`), `priorityScore` (`Decimal(5,2)`), `priorityLevel` (default `MEDIUM`), `notes` (nullable), `createdById` (nullable FK to `User.id`, `onDelete: SetNull`), timestamps.
  - **Indexes:** `[status]`, `[dueDate(sort: Asc)]`, `[priorityScore(sort: Desc)]`, `[createdAt(sort: Desc)]`, `[status, dueDate(sort: Asc)]`.

---

## 3. Folder & Module Breakdown

```text
suduai-erp-api/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts                  # Idempotent upsert seed (2 users + 30 orders)
├── prisma7.config.ts
├── .env.example
├── src/
│   ├── app.ts                   # Express app, helmet, cors, rateLimit, swagger, /api, error handlers
│   ├── server.ts                # HTTP server entry point
│   ├── config/
│   │   ├── env.ts               # Typed environment config & defaults
│   │   ├── prisma.ts            # PrismaClient + PrismaPg pool
│   │   └── swagger.ts           # OpenAPI 3.0.3 specification
│   ├── types/
│   │   └── express.d.ts         # Express Request augmentation (req.user)
│   ├── utils/
│   │   ├── AppError.ts          # Operational error class (statusCode, details)
│   │   ├── constants.ts         # Status labels, Prisma enum mappers, USER_ROLES
│   │   └── priorityScore.ts     # Deterministic 0-100 AI priority scoring
│   ├── middlewares/
│   │   ├── auth.middleware.ts   # authenticate (JWT) & authorizeRoles (RBAC)
│   │   ├── validate.middleware.ts # Zod validation for body, query, params
│   │   ├── rateLimit.middleware.ts # express-rate-limit on /api
│   │   └── error.middleware.ts  # notFoundHandler & centralized errorHandler
│   ├── models/
│   │   ├── user.model.ts        # findByEmail, findById, create
│   │   └── order.model.ts       # findAll (pagination + groupBy summary), findById, create (P2002 retry), updateById, deleteById
│   ├── controllers/
│   │   ├── health.controller.ts # API + PostgreSQL health check
│   │   ├── auth.controller.ts   # register, login, me
│   │   └── order.controller.ts  # listOrders, getOrderById, createOrder, updateOrder, deleteOrder
│   ├── routes/
│   │   ├── index.ts             # /health, /auth, /orders
│   │   ├── health.routes.ts
│   │   ├── auth.routes.ts
│   │   └── order.routes.ts
│   └── views/
│       └── response.view.ts     # sendSuccess, sendError, formatOrder, formatOrderList, formatUser, formatDateOnly
└── tests/
    ├── priorityScore.test.ts    # Pure unit tests for calculatePriority
    └── orders.test.ts           # Supertest API, auth, RBAC, validation & Swagger tests
```

---

## 4. Core Domain & API Design

### A. AI Priority Scoring (`src/utils/priorityScore.ts`)

- **Completed Orders:** Always reset to `{ score: 0, level: PriorityLevel.LOW }`.
- **Active Orders (`Pending` / `In Progress`):**
  - **Urgency (0–65 pts):** Based on UTC calendar days until `dueDate` (`<=0d: 65`, `<=2d: 58`, `<=5d: 48`, `<=10d: 36`, `<=20d: 24`, `<=30d: 14`, `>30d: 8`).
  - **Volume (0–35 pts):** Logarithmic scaling `(Math.log10(Math.max(1, quantity)) / 4) * 35` clamped to `[0, 35]`.
  - **Classification:** `>=80: CRITICAL`, `>=60: HIGH`, `>=35: MEDIUM`, `<35: LOW`.

### B. Validation & Express 5 Compatibility (`src/middlewares/validate.middleware.ts`)

- `productName`: trimmed string, `1–255` chars.
- `quantity`: positive integer (`1..1,000,000,000`).
- `dueDate`: strict `YYYY-MM-DD` UTC calendar-date validation (rejects invalid dates like `2026-02-30`).
- `notes`: optional nullable trimmed string, max `2000` chars.
- `updateOrder`: requires at least one field.

### C. Collision-Safe Order Code Generation (`src/models/order.model.ts`)

- Generate `PO-YYYY-NNNN` by querying the latest order code for the current UTC year and incrementing the suffix.
- Wrap `prisma.productionOrder.create` in a retry loop (up to 3 attempts) catching Prisma unique-constraint errors (`P2002`).

### D. Authentication & RBAC (`src/middlewares/auth.middleware.ts` & `src/routes/order.routes.ts`)

- `authenticate`: Verifies `Authorization: Bearer <token>` and populates `req.user` (`id`, `email`, `role`, `name`); bypassed when `ENABLE_AUTH=false`.
- `authorizeRoles(UserRole.MANAGER)`: Applied to `POST /api/orders`, `PATCH /api/orders/:id`, and `DELETE /api/orders/:id`. `OPERATOR` retains read-only access to `GET /api/orders` and `GET /api/orders/:id`, receiving `403` on mutations.

### E. Standardized Response Envelope (`src/views/response.view.ts`)

- **Success:** `{ success: true, message, data, meta? }`
- **Error:** `{ success: false, message, details?: [{ field, message }] }`
- Centralized `errorHandler` maps `AppError`, malformed JSON `SyntaxError`, and Prisma codes (`P2002` → `409`, `P2025` → `404`, `P2003` → `400`).

---

## 5. Seeding, Documentation & Testing Plan

1. **Idempotent Seeding (`prisma/seed.ts`):**
   - Upsert `manager@sudu.ai` (`Manager123!`, `MANAGER`) and `operator@sudu.ai` (`Operator123!`, `OPERATOR`).
   - Upsert 30 production orders (`PO-2026-0001`–`PO-2026-0030`) with computed priority scores.
2. **Interactive API Docs (`src/config/swagger.ts`):**
   - Serve OpenAPI 3.0.3 JSON at `/docs.json` and Swagger UI at `/docs` (`helmet({ contentSecurityPolicy: false })`).
3. **Automated Unit Tests (Jest + Supertest):**
   - `tests/priorityScore.test.ts`: Verify urgency, volume, overdue `CRITICAL`, and `Completed` reset behavior.
   - `tests/orders.test.ts`: Verify `401` auth enforcement, `GET /api/orders` pagination + summary, `POST /api/orders` (`201` & `400`), `PATCH /api/orders/:id` (`200` & `404`), `OPERATOR` `403` RBAC enforcement, and `/docs` + `/docs.json` using Supertest.
4. **Verification Gate:**
   - Run `npm run prisma:generate`, `npm run build` (`tsc`), and `npm test` and confirm all checks pass.
