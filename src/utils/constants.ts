import {
  OrderStatus,
  PriorityLevel,
  UserRole,
} from "../generated/prisma/client.js";

export const ORDER_STATUS_LABELS = [
  "Pending",
  "In Progress",
  "Completed",
] as const;
export type OrderStatusLabel = (typeof ORDER_STATUS_LABELS)[number];

export const PRIORITY_LEVELS = [
  PriorityLevel.LOW,
  PriorityLevel.MEDIUM,
  PriorityLevel.HIGH,
  PriorityLevel.CRITICAL,
] as const;

export const USER_ROLES = [UserRole.MANAGER, UserRole.OPERATOR] as const;

const labelToPrismaStatus: Record<OrderStatusLabel, OrderStatus> = {
  Pending: OrderStatus.PENDING,
  "In Progress": OrderStatus.IN_PROGRESS,
  Completed: OrderStatus.COMPLETED,
};

const prismaToLabelStatus: Record<OrderStatus, OrderStatusLabel> = {
  [OrderStatus.PENDING]: "Pending",
  [OrderStatus.IN_PROGRESS]: "In Progress",
  [OrderStatus.COMPLETED]: "Completed",
};

export const toPrismaOrderStatus = (label: OrderStatusLabel): OrderStatus => {
  return labelToPrismaStatus[label];
};

export const fromPrismaOrderStatus = (
  status: OrderStatus,
): OrderStatusLabel => {
  return prismaToLabelStatus[status];
};
