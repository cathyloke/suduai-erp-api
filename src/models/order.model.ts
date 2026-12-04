import {
  OrderStatus,
  Prisma,
  type PriorityLevel,
  type ProductionOrder,
} from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import {
  toPrismaOrderStatus,
  type OrderStatusLabel,
} from "../utils/constants.js";
import type { OrderWithCreator } from "../views/response.view.js";

export interface ListOrdersParams {
  page?: number;
  limit?: number;
  status?: OrderStatusLabel;
  priorityLevel?: PriorityLevel;
  search?: string;
  sortBy?:
    "createdAt" | "dueDate" | "priorityScore" | "quantity" | "productName";
  sortOrder?: "asc" | "desc";
}

export interface CreateOrderInput {
  productName: string;
  quantity: number;
  status: OrderStatusLabel;
  dueDate: Date;
  priorityScore: number;
  priorityLevel: PriorityLevel;
  notes: string | null;
  createdById: number | null;
}

export interface UpdateOrderInput {
  productName: string;
  quantity: number;
  status: OrderStatusLabel;
  dueDate: Date;
  notes: string | null;
  priorityScore: number;
  priorityLevel: PriorityLevel;
}

export interface OrderPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrderSummaryMeta {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
}

export interface ListOrdersResult {
  rows: OrderWithCreator[];
  pagination: OrderPaginationMeta;
  summary: OrderSummaryMeta;
}

const creatorSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

const isPrismaErrorCode = (err: unknown, code: string): boolean => {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === code
  );
};

const generateNextOrderCode = async (): Promise<string> => {
  const year = new Date().getUTCFullYear();
  const prefix = `PO-${year}-`;

  const latest = await prisma.productionOrder.findFirst({
    where: {
      orderCode: { startsWith: prefix },
    },
    orderBy: { orderCode: "desc" },
    select: { orderCode: true },
  });

  let nextNumber = 1;
  if (latest?.orderCode) {
    const suffix = latest.orderCode.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      nextNumber = parsed + 1;
    }
  }

  return `${prefix}${String(nextNumber).padStart(4, "0")}`;
};

export const OrderModel = {
  async findAll(params: ListOrdersParams = {}): Promise<ListOrdersResult> {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const skip = (page - 1) * limit;
    const sortBy = params.sortBy ?? "priorityScore";
    const sortOrder = params.sortOrder ?? "desc";

    const where: Prisma.ProductionOrderWhereInput = {};

    if (params.status) {
      where.status = toPrismaOrderStatus(params.status);
    }

    if (params.priorityLevel) {
      where.priorityLevel = params.priorityLevel;
    }

    if (params.search?.trim()) {
      const term = params.search.trim();
      where.OR = [
        { productName: { contains: term, mode: "insensitive" } },
        { orderCode: { contains: term, mode: "insensitive" } },
      ];
    }

    const orderBy: Prisma.ProductionOrderOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [rows, total, groupedCounts] = await Promise.all([
      prisma.productionOrder.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: { createdBy: { select: creatorSelect } },
      }),
      prisma.productionOrder.count({ where }),
      prisma.productionOrder.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const summary: OrderSummaryMeta = {
      total: 0,
      pending: 0,
      inProgress: 0,
      completed: 0,
    };

    for (const group of groupedCounts) {
      const count = group._count._all;
      summary.total += count;
      if (group.status === OrderStatus.PENDING) summary.pending = count;
      if (group.status === OrderStatus.IN_PROGRESS) summary.inProgress = count;
      if (group.status === OrderStatus.COMPLETED) summary.completed = count;
    }

    return {
      rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary,
    };
  },

  async findById(id: number): Promise<OrderWithCreator | null> {
    return prisma.productionOrder.findUnique({
      where: { id },
      include: { createdBy: { select: creatorSelect } },
    });
  },

  async create(data: CreateOrderInput): Promise<OrderWithCreator> {
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const orderCode = await generateNextOrderCode();
      try {
        return await prisma.productionOrder.create({
          data: {
            orderCode,
            productName: data.productName,
            quantity: data.quantity,
            status: toPrismaOrderStatus(data.status),
            dueDate: data.dueDate,
            priorityScore: new Prisma.Decimal(data.priorityScore.toFixed(2)),
            priorityLevel: data.priorityLevel,
            notes: data.notes,
            createdById: data.createdById,
          },
          include: { createdBy: { select: creatorSelect } },
        });
      } catch (err) {
        if (isPrismaErrorCode(err, "P2002") && attempt < maxAttempts) {
          continue;
        }
        throw err;
      }
    }

    throw new Error("Failed to generate a unique production order code");
  },

  async updateById(
    id: number,
    data: UpdateOrderInput,
  ): Promise<OrderWithCreator | null> {
    try {
      return await prisma.productionOrder.update({
        where: { id },
        data: {
          productName: data.productName,
          quantity: data.quantity,
          status: toPrismaOrderStatus(data.status),
          dueDate: data.dueDate,
          notes: data.notes,
          priorityScore: new Prisma.Decimal(data.priorityScore.toFixed(2)),
          priorityLevel: data.priorityLevel,
        },
        include: { createdBy: { select: creatorSelect } },
      });
    } catch (err) {
      if (isPrismaErrorCode(err, "P2025")) {
        return null;
      }
      throw err;
    }
  },

  async deleteById(id: number): Promise<ProductionOrder | null> {
    try {
      return await prisma.productionOrder.delete({
        where: { id },
      });
    } catch (err) {
      if (isPrismaErrorCode(err, "P2025")) {
        return null;
      }
      throw err;
    }
  },
};
