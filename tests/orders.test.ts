import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";
import {
  OrderStatus,
  Prisma,
  PriorityLevel,
  UserRole,
} from "../src/generated/prisma/client.js";

process.env.NODE_ENV = "test";
process.env.ENABLE_AUTH = "true";
process.env.JWT_SECRET = "test-jwt-secret";

const mockedOrderModel = {
  findAll:
    jest.fn<typeof import("../src/models/order.model.js").OrderModel.findAll>(),
  findById:
    jest.fn<
      typeof import("../src/models/order.model.js").OrderModel.findById
    >(),
  create:
    jest.fn<typeof import("../src/models/order.model.js").OrderModel.create>(),
  updateById:
    jest.fn<
      typeof import("../src/models/order.model.js").OrderModel.updateById
    >(),
  deleteById:
    jest.fn<
      typeof import("../src/models/order.model.js").OrderModel.deleteById
    >(),
};

jest.unstable_mockModule("../src/models/order.model.js", () => ({
  OrderModel: mockedOrderModel,
}));

const { default: app } = await import("../src/app.js");

const authToken = jwt.sign(
  {
    sub: "1",
    email: "manager@sudu.ai",
    role: UserRole.MANAGER,
    name: "Alex Chen",
  },
  "test-jwt-secret",
  { expiresIn: "1h" },
);

const operatorToken = jwt.sign(
  {
    sub: "2",
    email: "operator@sudu.ai",
    role: UserRole.OPERATOR,
    name: "Michael Wong",
  },
  "test-jwt-secret",
  { expiresIn: "1h" },
);

const sampleOrder = {
  id: 1,
  orderCode: "PO-2026-0001",
  productName: "CNC Machined Aluminum Housing",
  quantity: 1200,
  status: OrderStatus.PENDING,
  dueDate: new Date("2026-12-10T00:00:00.000Z"),
  priorityScore: new Prisma.Decimal("62.95"),
  priorityLevel: PriorityLevel.HIGH,
  notes: "Automotive assembly order",
  createdById: 1,
  createdBy: {
    id: 1,
    name: "Alex Chen",
    email: "manager@sudu.ai",
    role: UserRole.MANAGER,
  },
  createdAt: new Date("2026-12-02T00:00:00.000Z"),
  updatedAt: new Date("2026-12-02T00:00:00.000Z"),
};

describe("Production Orders API (/api/orders)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401 when auth is enabled", async () => {
    const res = await request(app).get("/api/orders");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("GET /api/orders returns formatted production orders with pagination and summary", async () => {
    mockedOrderModel.findAll.mockResolvedValue({
      rows: [sampleOrder],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      summary: { total: 1, pending: 1, inProgress: 0, completed: 0 },
    });

    const res = await request(app)
      .get("/api/orders?page=1&limit=20&status=Pending")
      .set("Authorization", `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      id: 1,
      orderCode: "PO-2026-0001",
      productName: "CNC Machined Aluminum Housing",
      quantity: 1200,
      status: "Pending",
      dueDate: "2026-12-10",
      priorityScore: 62.95,
      priorityLevel: "HIGH",
    });
    expect(res.body.meta.pagination.total).toBe(1);
    expect(res.body.meta.summary.pending).toBe(1);
  });

  it("POST /api/orders creates a production order with calculated priority", async () => {
    mockedOrderModel.create.mockResolvedValue(sampleOrder);

    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        productName: "CNC Machined Aluminum Housing",
        quantity: 1200,
        dueDate: "2026-12-10",
        notes: "Automotive assembly order",
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orderCode).toBe("PO-2026-0001");
    expect(mockedOrderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        productName: "CNC Machined Aluminum Housing",
        quantity: 1200,
        status: "Pending",
        createdById: 1,
      }),
    );
  });

  it("POST /api/orders returns 400 when quantity is not positive or dueDate is invalid", async () => {
    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        productName: "",
        quantity: -5,
        dueDate: "2026-02-30",
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "productName" }),
        expect.objectContaining({ field: "quantity" }),
        expect.objectContaining({ field: "dueDate" }),
      ]),
    );
    expect(mockedOrderModel.create).not.toHaveBeenCalled();
  });

  it("PATCH /api/orders/:id updates order status and returns the updated order", async () => {
    mockedOrderModel.findById.mockResolvedValue(sampleOrder);
    mockedOrderModel.updateById.mockResolvedValue({
      ...sampleOrder,
      status: OrderStatus.IN_PROGRESS,
    });

    const res = await request(app)
      .patch("/api/orders/1")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ status: "In Progress" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("In Progress");
    expect(mockedOrderModel.updateById).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ status: "In Progress" }),
    );
  });

  it("PATCH /api/orders/:id returns 404 when the order does not exist", async () => {
    mockedOrderModel.findById.mockResolvedValue(null);

    const res = await request(app)
      .patch("/api/orders/999")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ status: "Completed" });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it("GET /docs.json serves the OpenAPI specification and GET /docs/ serves Swagger UI", async () => {
    const jsonRes = await request(app).get("/docs.json");
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.openapi).toBe("3.0.3");
    expect(jsonRes.body.paths["/api/orders"]).toBeDefined();

    const uiRes = await request(app).get("/docs/");
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain("swagger-ui");
  });

  it("allows OPERATOR to view orders but blocks create, update, and delete with 403", async () => {
    mockedOrderModel.findAll.mockResolvedValue({
      rows: [sampleOrder],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      summary: { total: 1, pending: 1, inProgress: 0, completed: 0 },
    });

    const listRes = await request(app)
      .get("/api/orders")
      .set("Authorization", `Bearer ${operatorToken}`);
    expect(listRes.status).toBe(200);

    const createRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${operatorToken}`)
      .send({
        productName: "Test Item",
        quantity: 10,
        dueDate: "2026-12-15",
      });
    expect(createRes.status).toBe(403);
    expect(mockedOrderModel.create).not.toHaveBeenCalled();

    const patchRes = await request(app)
      .patch("/api/orders/1")
      .set("Authorization", `Bearer ${operatorToken}`)
      .send({ status: "In Progress" });
    expect(patchRes.status).toBe(403);
    expect(mockedOrderModel.updateById).not.toHaveBeenCalled();

    const deleteRes = await request(app)
      .delete("/api/orders/1")
      .set("Authorization", `Bearer ${operatorToken}`);
    expect(deleteRes.status).toBe(403);
    expect(mockedOrderModel.deleteById).not.toHaveBeenCalled();
  });
});
