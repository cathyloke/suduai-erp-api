import { Router } from "express";
import { OrderController } from "../controllers/order.controller.js";
import { UserRole } from "../generated/prisma/client.js";
import {
  authenticate,
  authorizeRoles,
} from "../middlewares/auth.middleware.js";
import { schemas, validate } from "../middlewares/validate.middleware.js";

const router = Router();
const canManageOrders = authorizeRoles(UserRole.MANAGER);

router.use(authenticate);

router.get(
  "/",
  validate(schemas.listOrdersQuery, "query"),
  OrderController.listOrders,
);
router.get(
  "/:id",
  validate(schemas.orderIdParam, "params"),
  OrderController.getOrderById,
);
router.post(
  "/",
  canManageOrders,
  validate(schemas.createOrder, "body"),
  OrderController.createOrder,
);
router.patch(
  "/:id",
  canManageOrders,
  validate(schemas.orderIdParam, "params"),
  validate(schemas.updateOrder, "body"),
  OrderController.updateOrder,
);
router.delete(
  "/:id",
  canManageOrders,
  validate(schemas.orderIdParam, "params"),
  OrderController.deleteOrder,
);

export default router;
