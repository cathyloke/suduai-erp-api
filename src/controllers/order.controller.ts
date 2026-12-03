import type { NextFunction, Request, Response } from "express";
import { OrderModel, type ListOrdersParams } from "../models/order.model.js";
import { AppError } from "../utils/AppError.js";
import {
  fromPrismaOrderStatus,
  type OrderStatusLabel,
} from "../utils/constants.js";
import { calculatePriority } from "../utils/priorityScore.js";
import {
  formatDateOnly,
  formatOrder,
  formatOrderList,
  sendSuccess,
} from "../views/response.view.js";

const toUtcDate = (isoDate: string): Date =>
  new Date(`${isoDate}T00:00:00.000Z`);

export const OrderController = {
  async listOrders(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const queryParams = req.query as unknown as ListOrdersParams;
      const result = await OrderModel.findAll(queryParams);

      return sendSuccess(res, {
        statusCode: 200,
        message: "Production orders retrieved successfully",
        data: formatOrderList(result.rows),
        meta: {
          pagination: result.pagination,
          summary: result.summary,
        },
      });
    } catch (err) {
      return next(err);
    }
  },

  async getOrderById(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const id = Number(req.params.id);
      const order = await OrderModel.findById(id);

      if (!order) {
        return next(
          new AppError(`Production order with ID ${id} not found`, 404),
        );
      }

      return sendSuccess(res, {
        statusCode: 200,
        message: "Production order retrieved successfully",
        data: formatOrder(order),
      });
    } catch (err) {
      return next(err);
    }
  },

  async createOrder(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const {
        productName,
        quantity,
        dueDate,
        status = "Pending",
        notes = null,
      } = req.body as {
        productName: string;
        quantity: number;
        dueDate: string;
        status?: OrderStatusLabel;
        notes?: string | null;
      };

      const priority = calculatePriority({ quantity, dueDate, status });

      const created = await OrderModel.create({
        productName: productName.trim(),
        quantity: Number(quantity),
        status,
        dueDate: toUtcDate(dueDate),
        priorityScore: priority.score,
        priorityLevel: priority.level,
        notes: notes ? notes.trim() : null,
        createdById: req.user?.id ?? null,
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: "Production order created successfully",
        data: formatOrder(created),
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateOrder(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const id = Number(req.params.id);
      const existing = await OrderModel.findById(id);

      if (!existing) {
        return next(
          new AppError(`Production order with ID ${id} not found`, 404),
        );
      }

      const body = req.body as {
        productName?: string;
        quantity?: number;
        status?: OrderStatusLabel;
        dueDate?: string;
        notes?: string | null;
      };

      const nextProductName =
        body.productName !== undefined
          ? body.productName.trim()
          : existing.productName;
      const nextQuantity =
        body.quantity !== undefined
          ? Number(body.quantity)
          : Number(existing.quantity);
      const nextStatus: OrderStatusLabel =
        body.status !== undefined
          ? body.status
          : fromPrismaOrderStatus(existing.status);
      const nextDueDateStr =
        body.dueDate !== undefined
          ? body.dueDate
          : formatDateOnly(existing.dueDate);
      const nextNotes =
        body.notes !== undefined
          ? body.notes
            ? body.notes.trim()
            : null
          : existing.notes;

      const priority = calculatePriority({
        quantity: nextQuantity,
        dueDate: nextDueDateStr,
        status: nextStatus,
      });

      const updated = await OrderModel.updateById(id, {
        productName: nextProductName,
        quantity: nextQuantity,
        status: nextStatus,
        dueDate: toUtcDate(nextDueDateStr),
        notes: nextNotes,
        priorityScore: priority.score,
        priorityLevel: priority.level,
      });

      if (!updated) {
        return next(
          new AppError(`Production order with ID ${id} not found`, 404),
        );
      }

      return sendSuccess(res, {
        statusCode: 200,
        message: "Production order updated successfully",
        data: formatOrder(updated),
      });
    } catch (err) {
      return next(err);
    }
  },

  async deleteOrder(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const id = Number(req.params.id);
      const deleted = await OrderModel.deleteById(id);

      if (!deleted) {
        return next(
          new AppError(`Production order with ID ${id} not found`, 404),
        );
      }

      return sendSuccess(res, {
        statusCode: 200,
        message: "Production order deleted successfully",
        data: { id: deleted.id, orderCode: deleted.orderCode },
      });
    } catch (err) {
      return next(err);
    }
  },
};
