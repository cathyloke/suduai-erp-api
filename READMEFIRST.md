# SuDu AI ERP — Production Order Dashboard

Full-stack **Production Order Dashboard** for SuDu AI's ERP platform, consisting of a Vue 3 frontend portal and a Node.js / Express 5 RESTful backend API.

## Repository Structure

- [`suduai-erp-api/`](./suduai-erp-api/README.md) — Backend RESTful API (**Node.js**, **Express 5**, **TypeScript**, **PostgreSQL**, **Prisma 7**, **Zod**, **JWT + RBAC**, **Swagger UI**, **Jest + Supertest**).
- [`suduai-erp-portal/`](./suduai-erp-portal/README.md) — Frontend SPA (**Vue 3**, **TypeScript**, **Pinia**, **Vue Router**, **Axios**, **Vite**).

## Quick Start

### 1. Start the Backend (`suduai-erp-api`)

```bash
cd suduai-erp-api
npm install
cp .env.example .env   # Configure DATABASE_URL and JWT_SECRET
npm run prisma:generate
npm run prisma:push
npm run db:seed
npm run dev            # Runs on http://localhost:4000 (Swagger UI at /docs)
```

### 2. Start the Frontend (`suduai-erp-portal`)

```bash
cd suduai-erp-portal
npm install
cp .env.example .env
npm run dev            # Runs Vite dev server (default http://localhost:5173)
```

### 3. Build & Tests

```bash
# Backend TypeScript build & unit/API tests
cd suduai-erp-api
npm run build
npm test

# Frontend typecheck & production build
cd ../suduai-erp-portal
npm run build
```

For full architecture details, scalability roadmap, stakeholder alignment, and AI usage documentation, see [`suduai-erp-api/README.md`](./suduai-erp-api/README.md) and [`suduai-erp-portal/README.md`](./suduai-erp-portal/README.md).
