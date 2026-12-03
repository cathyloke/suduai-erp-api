-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('MANAGER', 'OPERATOR');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('Pending', 'In Progress', 'Completed');

-- CreateEnum
CREATE TYPE "PriorityLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MANAGER',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_orders" (
    "id" SERIAL NOT NULL,
    "order_code" VARCHAR(32) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'Pending',
    "due_date" DATE NOT NULL,
    "priority_score" DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    "priority_level" "PriorityLevel" NOT NULL DEFAULT 'MEDIUM',
    "notes" TEXT,
    "created_by" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "production_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "production_orders_order_code_key" ON "production_orders"("order_code");

-- CreateIndex
CREATE INDEX "idx_production_orders_status" ON "production_orders"("status");

-- CreateIndex
CREATE INDEX "idx_production_orders_due_date" ON "production_orders"("due_date" ASC);

-- CreateIndex
CREATE INDEX "idx_production_orders_priority_score" ON "production_orders"("priority_score" DESC);

-- CreateIndex
CREATE INDEX "idx_production_orders_created_at" ON "production_orders"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_production_orders_status_due_date" ON "production_orders"("status", "due_date" ASC);

-- AddForeignKey
ALTER TABLE "production_orders" ADD CONSTRAINT "production_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
