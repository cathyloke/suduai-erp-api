import type { NextFunction, Request, Response } from "express";
import { z, type ZodType } from "zod";
import { UserRole } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";
import {
  ORDER_STATUS_LABELS,
  PRIORITY_LEVELS,
  USER_ROLES,
} from "../utils/constants.js";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const isValidIsoCalendarDate = (value: string): boolean => {
  if (!isoDateRegex.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const isoDateSchema = z
  .string({ message: "Due date must be a string in YYYY-MM-DD format" })
  .trim()
  .refine(isValidIsoCalendarDate, {
    message: "Due date must be a valid calendar date in YYYY-MM-DD format",
  });

const roleSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine(
    (value): value is UserRole =>
      (USER_ROLES as readonly string[]).includes(value),
    {
      message: `Role must be one of: ${USER_ROLES.join(", ")}`,
    },
  );

export const schemas = {
  register: z.object({
    name: z
      .string({ message: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(120, "Name must be at most 120 characters"),
    email: z
      .string({ message: "Email is required" })
      .trim()
      .email("Please provide a valid email address")
      .max(255, "Email must be at most 255 characters"),
    password: z
      .string({ message: "Password is required" })
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    role: roleSchema.optional().default(UserRole.MANAGER),
  }),

  login: z.object({
    email: z
      .string({ message: "Email is required" })
      .trim()
      .email("Please provide a valid email address"),
    password: z
      .string({ message: "Password is required" })
      .min(1, "Password is required"),
  }),

  orderIdParam: z.object({
    id: z.coerce
      .number({ message: "Order ID must be a valid integer" })
      .int("Order ID must be an integer")
      .positive("Order ID must be a positive integer"),
  }),

  listOrdersQuery: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(ORDER_STATUS_LABELS).optional(),
    priorityLevel: z.enum(PRIORITY_LEVELS).optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z
      .enum([
        "createdAt",
        "dueDate",
        "priorityScore",
        "quantity",
        "productName",
      ])
      .default("priorityScore"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),

  createOrder: z.object({
    productName: z
      .string({ message: "Product name is required" })
      .trim()
      .min(1, "Product name cannot be empty")
      .max(255, "Product name must be at most 255 characters"),
    quantity: z
      .number({ message: "Quantity must be a positive integer" })
      .int("Quantity must be an integer")
      .positive("Quantity must be greater than 0")
      .max(1_000_000_000, "Quantity exceeds maximum allowed value"),
    dueDate: isoDateSchema,
    status: z.enum(ORDER_STATUS_LABELS).optional().default("Pending"),
    notes: z
      .string()
      .trim()
      .max(2000, "Notes must be at most 2000 characters")
      .nullable()
      .optional(),
  }),

  updateOrder: z
    .object({
      productName: z
        .string()
        .trim()
        .min(1, "Product name cannot be empty")
        .max(255, "Product name must be at most 255 characters")
        .optional(),
      quantity: z
        .number({ message: "Quantity must be a positive integer" })
        .int("Quantity must be an integer")
        .positive("Quantity must be greater than 0")
        .max(1_000_000_000, "Quantity exceeds maximum allowed value")
        .optional(),
      status: z.enum(ORDER_STATUS_LABELS).optional(),
      dueDate: isoDateSchema.optional(),
      notes: z
        .string()
        .trim()
        .max(2000, "Notes must be at most 2000 characters")
        .nullable()
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update an order",
    }),
};

type ValidationTarget = "body" | "query" | "params";

export const validate = (
  schema: ZodType,
  target: ValidationTarget = "body",
) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[target]);

    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : target,
        message: issue.message,
      }));

      return next(new AppError("Validation failed", 400, details));
    }

    if (target === "body") {
      req.body = parsed.data;
    } else {
      Object.defineProperty(req, target, {
        value: parsed.data,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }

    return next();
  };
};
