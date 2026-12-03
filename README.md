# SuDu AI ERP — Production Order API (`suduai-erp-api`)

Backend RESTful API for the **SuDu AI Production Order Dashboard**. Built with **Node.js**, **Express 5**, **TypeScript**, and **PostgreSQL (Prisma 7)**, featuring JWT authentication, strict Zod input validation, AI-inspired priority scoring, interactive OpenAPI/Swagger documentation, and automated unit tests.

---

## Table of Contents

1. [Setup Instructions](#setup-instructions)
2. [API Endpoints & Interactive Docs](#api-endpoints--interactive-docs)
3. [Technical Choices](#technical-choices)
4. [High-Level Architecture](#high-level-architecture)
5. [Testing Strategy](#testing-strategy)
6. [Scalability & Microservices Roadmap](#scalability--microservices-roadmap)
7. [Assumptions](#assumptions)
8. [Stakeholder Value Alignment](#stakeholder-value-alignment)
9. [AI Usage Log](#ai-usage-log)

---

## Setup Instructions

### Prerequisites

- **Node.js** v20+ (tested on Node v24)
- **PostgreSQL** 15+ (local instance or hosted, e.g., Neon)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and set your PostgreSQL connection string and JWT secret:

```bash
cp .env.example .env
```

Key environment variables:

| Variable               | Default                 | Description                                               |
| ---------------------- | ----------------------- | --------------------------------------------------------- |
| `PORT`                 | `4000`                  | HTTP server port                                          |
| `NODE_ENV`             | `development`           | Runtime environment (`development`, `production`, `test`) |
| `CORS_ORIGIN`          | `http://localhost:5173` | Comma-separated allowed frontend origins                  |
| `DATABASE_URL`         | _(required)_            | PostgreSQL connection URI                                 |
| `ENABLE_AUTH`          | `true`                  | Toggle JWT authentication middleware (`true` / `false`)   |
| `JWT_SECRET`           | dev fallback            | Signing secret for JWT tokens (must be set in production) |
| `JWT_EXPIRES_IN`       | `7d`                    | Token expiration duration                                 |
| `RATE_LIMIT_WINDOW_MS` | `900000`                | Rate limit window in ms (15 min)                          |
| `RATE_LIMIT_MAX`       | `200`                   | Max requests per IP per window                            |

### 3. Generate Prisma Client, Push Schema & Seed Data

```bash
npm run prisma:generate
npm run prisma:push
npm run db:seed
```

The seed script is idempotent and creates 2 sample accounts and 30 initial production orders (`PO-2026-0001` through `PO-2026-0030`):

- **Manager:** `manager@sudu.ai` / `Manager123!` (`MANAGER`)
- **Operator:** `operator@sudu.ai` / `Operator123!` (`OPERATOR`)

### 4. Run the Application

```bash
# Development (hot reload)
npm run dev

# Production build & start
npm run build
npm start
```

### 5. Run Unit Tests

```bash
npm test
```

---

## API Endpoints & Interactive Docs

Interactive Swagger UI is served at:

- **Swagger UI:** `http://localhost:4000/docs`
- **OpenAPI 3.0 JSON:** `http://localhost:4000/docs.json`

| Method   | Endpoint             | Auth                   | Description                                                                                        |
| -------- | -------------------- | ---------------------- | -------------------------------------------------------------------------------------------------- |
| `GET`    | `/`                  | Public                 | Service metadata & endpoint index                                                                  |
| `GET`    | `/docs`              | Public                 | Interactive Swagger UI                                                                             |
| `GET`    | `/api/health`        | Public                 | API & PostgreSQL connectivity health check                                                         |
| `POST`   | `/api/auth/register` | Public                 | Register a new user and return JWT                                                                 |
| `POST`   | `/api/auth/login`    | Public                 | Authenticate user and return JWT                                                                   |
| `GET`    | `/api/auth/me`       | Bearer JWT             | Retrieve current authenticated user profile                                                        |
| `GET`    | `/api/orders`        | Bearer JWT             | List orders (supports `page`, `limit`, `status`, `priorityLevel`, `search`, `sortBy`, `sortOrder`) |
| `GET`    | `/api/orders/:id`    | Bearer JWT             | Get a single production order by ID                                                                |
| `POST`   | `/api/orders`        | Bearer JWT (`MANAGER`) | Create a production order (auto-computes `orderCode`, `priorityScore`, `priorityLevel`)            |
| `PATCH`  | `/api/orders/:id`    | Bearer JWT (`MANAGER`) | Update order status or fields (recalculates priority automatically)                                |
| `DELETE` | `/api/orders/:id`    | Bearer JWT (`MANAGER`) | Delete a production order                                                                          |

---

## Technical Choices

- **Node.js + Express 5 + TypeScript (ESM / NodeNext):** Express provides a minimal, battle-tested HTTP layer aligned with the SuDu AI stack, while strict TypeScript catches contract mismatches across routes, controllers, and database models at compile time.
- **PostgreSQL + Prisma 7 (`@prisma/adapter-pg`):** Chosen over SQLite to reflect a production-ready ERP workload with ACID transactions, native enums (`OrderStatus`, `PriorityLevel`, `UserRole`), `DECIMAL(5,2)` precision for priority scores, and composite indexing. Prisma 7 with the `pg` driver adapter provides full type safety and connection pooling.
- **Zod:** Declarative, TypeScript-native schema validation for `body`, `query`, and `params`, including strict calendar-date validation (`YYYY-MM-DD`, rejecting invalid dates like `2026-02-30`).
- **JWT (`jsonwebtoken`) + `bcryptjs`:** Stateless authentication suitable for horizontal scaling across multiple API instances, with an `ENABLE_AUTH` toggle for flexible local/demo testing.
- **Security & Reliability Middleware (`helmet`, `cors`, `express-rate-limit`, `morgan`):** Sensible production defaults for HTTP headers, cross-origin access, abuse protection, and structured request logging.
- **Swagger UI (`swagger-ui-express`):** Exposes a live OpenAPI 3.0 contract at `/docs` so frontend engineers and stakeholders can inspect and test endpoints without external tools.
- **Jest + Supertest:** Fast native ESM + TypeScript test execution using Node's built-in `stripTypeScriptTypes` transformer (`jest.config.mjs`, `jest.ts-transformer.mjs`) and full HTTP middleware/route testing.

---

## High-Level Architecture

The service follows a clean layered MVC architecture separating HTTP transport, validation/security, domain logic, data access, and response serialization:

```mermaid
flowchart LR
    Client["Vue.js Dashboard / API Client"] -->|HTTP + Bearer JWT| App["Express App (helmet, cors, rateLimit)"]
    App --> Docs["/docs (Swagger UI)"]
    App --> Routes["Routes (/api/health, /api/auth, /api/orders)"]
    Routes --> MW["Middlewares (authenticate, Zod validate)"]
    MW --> Ctrl["Controllers (Auth, Order, Health)"]
    Ctrl --> Logic["Domain Utils (calculatePriority, constants)"]
    Ctrl --> Models["Models (OrderModel, UserModel)"]
    Models --> Prisma["Prisma 7 Client + pg Pool"]
    Prisma --> DB[("PostgreSQL")]
    Ctrl --> View["Response View (formatOrder, sendSuccess)"]
    App --> Err["Centralized Error Handler (AppError / Prisma codes)"]
```

### AI-Driven Priority Scoring

Each production order receives a deterministic `priorityScore` (`0–100`) and `priorityLevel` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) computed in `src/utils/priorityScore.ts`:

- **Urgency component (0–65 pts):** Higher score as `dueDate` approaches or becomes overdue.
- **Volume component (0–35 pts):** Logarithmic scaling based on `quantity` so large manufacturing runs surface without drowning out imminent deadlines.
- **Completed orders:** Automatically reset to `0` (`LOW`) so active shop-floor work always stays at the top of priority queues.

---

## Testing Strategy

### Current Coverage (`npm test`)

The backend test suite uses **Jest** and **Supertest** (`12` automated tests across 2 suites):

1. **Pure Domain Unit Tests (`tests/priorityScore.test.ts`):**
   - Verifies closer due dates produce higher priority scores.
   - Verifies larger batch quantities increase priority scores.
   - Verifies overdue high-volume orders classify as `CRITICAL`.
   - Verifies `Completed` orders always score `0` (`LOW`).
2. **API & Middleware Tests (`tests/orders.test.ts`):**
   - Verifies JWT auth enforcement (`401` when unauthenticated).
   - Verifies `GET /api/orders` formatting, pagination metadata, and status summary counts.
   - Verifies `POST /api/orders` creation and automatic priority computation (`201`).
   - Verifies `POST /api/orders` input validation rejects non-positive quantities, empty names, and invalid calendar dates (`400` with field-level details).
   - Verifies `PATCH /api/orders/:id` status transitions (`200`) and missing-record handling (`404`).
   - Verifies `/docs.json` and `/docs/` serve the OpenAPI 3.0 spec and Swagger UI.
   - Verifies RBAC enforcement (`OPERATOR` can `GET /api/orders` but receives `403` on `POST`, `PATCH`, and `DELETE`).

## Scalability & Microservices Roadmap

### Built-In Scalability (Handling Thousands to Millions of Orders)

- **Server-Side Pagination & Filtering:** `GET /api/orders` enforces bounded `limit` (default `20`, max `100`), search, status/priority filters, and sortable columns so payloads stay small regardless of table size.
- **Database Indexing:** `production_orders` includes targeted indexes on `status`, `due_date ASC`, `priority_score DESC`, `created_at DESC`, and composite `(status, due_date ASC)` to keep dashboard queries and summaries fast.
- **Stateless Auth & Connection Pooling:** JWT authentication stores no server-side session state, allowing horizontal scaling behind a load balancer, while `@prisma/adapter-pg` pools PostgreSQL connections.
- **Collision-Safe Order Codes:** `PO-YYYY-NNNN` generation retries automatically on unique constraint (`P2002`) collisions under concurrent creation.

### Extending to Microservices & Distributed Systems

As SuDu AI's ERP/MES platform grows, this module can cleanly evolve into a distributed architecture:

1. **Domain Service Decomposition:**
   - **Order Management Service:** Owns `production_orders` and emits domain events (`order.created`, `order.status_changed`, `order.completed`) to a message broker (Redis Streams / MQTT).
   - **Auth & Identity Service:** Centralizes SSO/JWT issuance, RBAC (`MANAGER`, `OPERATOR`), and audit trails behind an API Gateway (Kong / AWS API Gateway).
   - **AI Scheduling & Priority Service:** Consumes order events asynchronously to compute ML-backed priority scores using live machine capacity, inventory levels, and supplier lead times, writing updated scores back via event or gRPC.
2. **Caching & Read Scaling:**
   - Cache dashboard summary counts and hot filtered lists in **Redis** (short TTL + event-driven invalidation on order mutations).
   - Route heavy reporting/search queries to **PostgreSQL read replicas**.

---

## Assumptions

- **Date Format:** `dueDate` is treated as a calendar date in `YYYY-MM-DD` (UTC) without time-of-day components.
- **Quantity Constraints:** `quantity` must be a positive integer (`>= 1`, up to `1,000,000,000`).
- **Order Status Lifecycle:** Supported statuses are `Pending`, `In Progress`, and `Completed`, mapped to PostgreSQL enum values.
- **Authentication Toggle:** JWT auth is enabled by default (`ENABLE_AUTH=true`) for security, but can be disabled via `.env` (`ENABLE_AUTH=false`) if testing endpoints without tokens.
- **User Roles & RBAC:** Supported roles are `MANAGER` (default on registration) and `OPERATOR`. `GET /api/orders` and `GET /api/orders/:id` are accessible to both roles, while `POST`, `PATCH`, and `DELETE` are restricted to `MANAGER` via `authorizeRoles` (`OPERATOR` is read-only and receives `403`).

---

## Stakeholder Value Alignment

The Production Order API directly advances SuDu AI's mission of automating 80% of routine manufacturing operations by replacing manual spreadsheets, email handoffs, and subjective shift triage with a centralized, self-prioritizing workflow. By automatically generating standardized order codes, validating production inputs at the point of entry, and dynamically ranking every order by deadline urgency and batch volume, manufacturing managers spend less time chasing status updates or deciding what to run next and more time resolving true floor exceptions—laying a clean, scalable data foundation for deeper AI-driven scheduling and autonomous ERP execution.

---

## AI Usage Log

AI (Antigravity IDE assistant) was used as a structured engineering accelerator under my direct architectural control. Rather than generating code blindly, I drove the workflow through three deliberate phases—specification & planning, scoped implementation, and comprehensive verification—reviewing and refining every output against production requirements.

### 1. Codebase Analysis & Implementation Planning

- **Exact Prompt:**
  > "Read through `api_prompt.md`, inspect the existing `suduai-erp-api` repository structure, and analyze `prisma/schema.prisma`. Before writing any code, create a concrete implementation plan covering the layered MVC architecture, Prisma 7 `@prisma/adapter-pg` wiring, Zod validation, JWT authentication, RBAC (`MANAGER` vs `OPERATOR`), priority scoring, and unit testing strategy."
- **Relevant Output:**
  - Produced a step-by-step architecture blueprint mapping `prisma/schema.prisma` models (`User`, `ProductionOrder`) and enums (`UserRole`, `OrderStatus`, `PriorityLevel`) to `src/models/`, `src/controllers/`, `src/routes/`, `src/middlewares/`, `src/utils/`, and `src/views/`.
  - Specified the exact Zod schemas, Express 5 middleware pipeline, `calculatePriority` scoring weights (`0–65` urgency + `0–35` volume), `PO-YYYY-NNNN` collision-retry strategy, and Jest + Supertest test plan.
  - Reference: [antigravity_implementation_plan.md](./antigravity_implementation_plan.md)
- **How It Was Incorporated / Modified:**
  - Reviewed the proposed MVC boundaries and priority-scoring weights, confirmed alignment with `PreTask.md` requirements, and used the approved blueprint to structure all `src/` modules.

### 2. Guided Implementation (Code, Tests & Documentation)

- **Exact Prompt:**
  > "Proceed with implementing the approved plan in `suduai-erp-api`: complete all models, controllers, routes, middlewares, response views, priority scoring, OpenAPI/Swagger `/docs`, idempotent `prisma/seed.ts`, Jest + Supertest unit tests, etc."
- **Relevant Output:**
  - **Core API:** Implemented `OrderModel` / `UserModel` (`groupBy` status summaries, pagination, `P2002` order-code retry), `OrderController` / `AuthController`, `calculatePriority`, Zod validation schemas (`validate.middleware.ts`), JWT authentication + `authorizeRoles` RBAC (`auth.middleware.ts`), and centralized Prisma/AppError handling (`error.middleware.ts`).
  - **Docs & Seeding:** Added OpenAPI 3.0.3 Swagger UI (`/docs` and `/docs.json` in `src/config/swagger.ts`), idempotent `prisma/seed.ts` (2 role accounts + 30 orders), `.env.example`, and structured `README.md`.
  - **Testing:** Built Jest + Supertest unit suites (`tests/priorityScore.test.ts` and `tests/orders.test.ts`) covering priority math, JWT auth (`401`), RBAC (`403` for `OPERATOR` mutations), Zod validation (`400`), CRUD flows, and Swagger endpoints.
- **How It Was Incorporated / Modified:**
  - Customized the generated boilerplate to enforce `MANAGER`-only mutations via `authorizeRoles`, added `P2002` order-code collision retries, and refined Swagger schemas and seed data for local verification.

### 3. Comprehensive Review & Verification

- **Exact Prompt:**
  > "Perform a comprehensive review of the `suduai-erp-api` implementation against `prisma/schema.prisma`, API contracts, edge cases, and `README.md`. Verify Express 5 compatibility, ensure `UserRole` (`MANAGER`, `OPERATOR`) and RBAC rules are consistent everywhere, run the TypeScript build and Jest test suite, and fix any discrepancies."
- **Relevant Output:**
  - Flagged and patched Express 5's read-only `req.query`/`req.params` getters, aligned `UserRole` (`MANAGER`, `OPERATOR`) and RBAC rules across `src/utils/constants.ts`, `src/routes/order.routes.ts`, `src/config/swagger.ts`, and `README.md`, and added `jest.config.mjs` + `jest.ts-transformer.mjs` (`stripTypeScriptTypes`) for native ESM testing.
  - Returned full verification output: `npm run prisma:generate`, `npm run build` (`tsc`), and `npm test` (**2/2 suites, 12/12 tests passing**).
- **How It Was Incorporated / Modified:**
  - Verified the Express 5 `Object.defineProperty` patch and ESM Jest transformer locally, then updated `README.md` and `PreTask.md` documentation sections to match the final verified implementation.
