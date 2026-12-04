import type { Response } from "express";
import type { ProductionOrder, User } from "../generated/prisma/client.js";
import type { ErrorDetail } from "../utils/AppError.js";
import {
  fromPrismaOrderStatus,
  type OrderStatusLabel,
} from "../utils/constants.js";
import {
  getPriorityBreakdown,
  type PriorityBreakdown,
} from "../utils/priorityScore.js";

interface SuccessPayload<T, M = Record<string, unknown>> {
  statusCode?: number;
  message: string;
  data: T;
  meta?: M;
}

interface ErrorPayload {
  statusCode?: number;
  message: string;
  details?: ErrorDetail[];
}

export type OrderWithCreator = ProductionOrder & {
  createdBy?: Pick<User, "id" | "name" | "email" | "role"> | null;
};

export interface FormattedUser {
  id: number;
  name: string;
  email: string;
  role: User["role"];
  createdAt: Date;
  updatedAt: Date;
}

export interface FormattedOrder {
  id: number;
  orderCode: string;
  productName: string;
  quantity: number;
  status: OrderStatusLabel;
  dueDate: string;
  priorityScore: number;
  priorityLevel: ProductionOrder["priorityLevel"];
  priorityBreakdown: PriorityBreakdown;
  notes: string | null;
  createdById: number | null;
  createdBy?: Pick<User, "id" | "name" | "email" | "role"> | null;
  createdAt: Date;
  updatedAt: Date;
}

export const sendSuccess = <T, M = Record<string, unknown>>(
  res: Response,
  { statusCode = 200, message, data, meta }: SuccessPayload<T, M>,
): Response => {
  const body: { success: true; message: string; data: T; meta?: M } = {
    success: true,
    message,
    data,
  };

  if (meta !== undefined) {
    body.meta = meta;
  }

  return res.status(statusCode).json(body);
};

export const sendError = (
  res: Response,
  { statusCode = 500, message, details }: ErrorPayload,
): Response => {
  const body: { success: false; message: string; details?: ErrorDetail[] } = {
    success: false,
    message,
  };

  if (details && details.length > 0) {
    body.details = details;
  }

  return res.status(statusCode).json(body);
};

export const formatDateOnly = (date: Date | string): string => {
  if (typeof date === "string") {
    return date.slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
};

export const formatUser = (user: User): FormattedUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const formatOrder = (order: OrderWithCreator): FormattedOrder => {
  const status = fromPrismaOrderStatus(order.status);
  const dueDate = formatDateOnly(order.dueDate);

  return {
    id: order.id,
    orderCode: order.orderCode,
    productName: order.productName,
    quantity: order.quantity,
    status,
    dueDate,
    priorityScore: Number(order.priorityScore),
    priorityLevel: order.priorityLevel,
    priorityBreakdown: getPriorityBreakdown({
      quantity: order.quantity,
      dueDate,
      status,
    }),
    notes: order.notes,
    createdById: order.createdById,
    ...(order.createdBy !== undefined ? { createdBy: order.createdBy } : {}),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
};

export const formatOrderList = (
  orders: OrderWithCreator[],
): FormattedOrder[] => {
  return orders.map(formatOrder);
};
