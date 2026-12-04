import { env } from "./env.js";

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "SuDu AI ERP — Production Order API",
    version: "1.0.0",
    description:
      "RESTful API for managing manufacturing production orders, AI-driven priority scoring, and JWT authentication.",
  },
  servers: [
    {
      url: `http://localhost:${env.port}`,
      description: "Local development server",
    },
  ],
  tags: [
    { name: "Health", description: "Service and database health check" },
    { name: "Auth", description: "JWT user registration, login, and profile" },
    {
      name: "Orders",
      description: "Production order CRUD and priority scoring",
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      User: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Alex Chen" },
          email: {
            type: "string",
            format: "email",
            example: "manager@sudu.ai",
          },
          role: {
            type: "string",
            enum: ["MANAGER", "OPERATOR"],
            example: "MANAGER",
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProductionOrder: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          orderCode: { type: "string", example: "PO-2026-0001" },
          productName: {
            type: "string",
            example: "CNC Machined Aluminum Housing",
          },
          quantity: { type: "integer", example: 1200 },
          status: {
            type: "string",
            enum: ["Pending", "In Progress", "Completed"],
            example: "Pending",
          },
          dueDate: { type: "string", format: "date", example: "2026-12-10" },
          priorityScore: { type: "number", format: "float", example: 62.94 },
          priorityLevel: {
            type: "string",
            enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
            example: "HIGH",
          },
          priorityBreakdown: {
            type: "object",
            properties: {
              urgencyScore: { type: "number", format: "float", example: 36 },
              volumeScore: { type: "number", format: "float", example: 26.94 },
              daysUntilDue: { type: "integer", example: 6 },
              reason: {
                type: "string",
                example:
                  "Urgency 36/65 (due in 6d) + Volume 26.9/35 (1,200 units)",
              },
            },
          },
          notes: {
            type: "string",
            nullable: true,
            example: "Automotive assembly order",
          },
          createdById: { type: "integer", nullable: true, example: 1 },
          createdBy: {
            type: "object",
            nullable: true,
            properties: {
              id: { type: "integer", example: 1 },
              name: { type: "string", example: "Alex Chen" },
              email: {
                type: "string",
                format: "email",
                example: "manager@sudu.ai",
              },
              role: { type: "string", enum: ["MANAGER", "OPERATOR"] },
            },
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      RegisterInput: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: {
            type: "string",
            minLength: 2,
            maxLength: 120,
            example: "Alex Chen",
          },
          email: {
            type: "string",
            format: "email",
            example: "manager@sudu.ai",
          },
          password: {
            type: "string",
            minLength: 8,
            maxLength: 128,
            example: "Manager123!",
          },
          role: {
            type: "string",
            enum: ["MANAGER", "OPERATOR"],
            default: "MANAGER",
          },
        },
      },
      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: {
            type: "string",
            format: "email",
            example: "manager@sudu.ai",
          },
          password: { type: "string", example: "Manager123!" },
        },
      },
      CreateOrderInput: {
        type: "object",
        required: ["productName", "quantity", "dueDate"],
        properties: {
          productName: {
            type: "string",
            minLength: 1,
            maxLength: 255,
            example: "CNC Machined Aluminum Housing",
          },
          quantity: { type: "integer", minimum: 1, example: 1200 },
          dueDate: { type: "string", format: "date", example: "2026-12-10" },
          status: {
            type: "string",
            enum: ["Pending", "In Progress", "Completed"],
            default: "Pending",
          },
          notes: {
            type: "string",
            maxLength: 2000,
            nullable: true,
            example: "Automotive assembly order",
          },
        },
      },
      UpdateOrderInput: {
        type: "object",
        minProperties: 1,
        properties: {
          productName: { type: "string", minLength: 1, maxLength: 255 },
          quantity: { type: "integer", minimum: 1 },
          status: {
            type: "string",
            enum: ["Pending", "In Progress", "Completed"],
          },
          dueDate: { type: "string", format: "date", example: "2026-12-15" },
          notes: { type: "string", maxLength: 2000, nullable: true },
        },
      },
      PaginationMeta: {
        type: "object",
        properties: {
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 20 },
          total: { type: "integer", example: 3 },
          totalPages: { type: "integer", example: 1 },
        },
      },
      OrderSummaryMeta: {
        type: "object",
        properties: {
          total: { type: "integer", example: 3 },
          pending: { type: "integer", example: 1 },
          inProgress: { type: "integer", example: 1 },
          completed: { type: "integer", example: 1 },
        },
      },
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Validation failed" },
          details: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: { type: "string", example: "quantity" },
                message: {
                  type: "string",
                  example: "Quantity must be greater than 0",
                },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check API and PostgreSQL database health",
        responses: {
          "200": { description: "Service is healthy" },
          "503": {
            description: "Service degraded: database unreachable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message:
                    "Service degraded: unable to reach PostgreSQL database",
                  details: [
                    { field: "database", message: "Connection refused" },
                  ],
                },
              },
            },
          },
        },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a new user account",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RegisterInput" },
            },
          },
        },
        responses: {
          "201": { description: "User registered and JWT token issued" },
          "400": {
            description: "Validation error",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Validation failed",
                  details: [
                    {
                      field: "password",
                      message: "Password must be at least 8 characters",
                    },
                  ],
                },
              },
            },
          },
          "409": {
            description: "Email already exists",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "An account with this email already exists",
                },
              },
            },
          },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Authenticate and receive a JWT token",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginInput" },
            },
          },
        },
        responses: {
          "200": { description: "Login successful" },
          "401": {
            description: "Invalid credentials",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Invalid email or password",
                },
              },
            },
          },
        },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get currently authenticated user profile",
        security: [{ BearerAuth: [] }],
        responses: {
          "200": { description: "Profile retrieved successfully" },
          "401": {
            description: "Missing or invalid token",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Authentication required. Missing Bearer token.",
                },
              },
            },
          },
        },
      },
    },
    "/api/orders": {
      get: {
        tags: ["Orders"],
        summary:
          "List production orders with pagination, filtering, and sorting",
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["Pending", "In Progress", "Completed"],
            },
          },
          {
            name: "priorityLevel",
            in: "query",
            schema: {
              type: "string",
              enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
            },
          },
          {
            name: "search",
            in: "query",
            description: "Case-insensitive search by productName or orderCode",
            schema: { type: "string", maxLength: 100 },
          },
          {
            name: "sortBy",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "createdAt",
                "dueDate",
                "priorityScore",
                "quantity",
                "productName",
              ],
              default: "priorityScore",
            },
          },
          {
            name: "sortOrder",
            in: "query",
            schema: { type: "string", enum: ["asc", "desc"], default: "desc" },
          },
        ],
        responses: {
          "200": {
            description: "Production orders retrieved successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string" },
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/ProductionOrder" },
                    },
                    meta: {
                      type: "object",
                      properties: {
                        pagination: {
                          $ref: "#/components/schemas/PaginationMeta",
                        },
                        summary: {
                          $ref: "#/components/schemas/OrderSummaryMeta",
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Authentication required. Missing Bearer token.",
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Orders"],
        summary: "Create a new production order",
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateOrderInput" },
            },
          },
        },
        responses: {
          "201": {
            description: "Production order created successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string" },
                    data: { $ref: "#/components/schemas/ProductionOrder" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Validation failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Authentication required. Missing Bearer token.",
                },
              },
            },
          },
        },
      },
    },
    "/api/orders/{id}": {
      get: {
        tags: ["Orders"],
        summary: "Get a single production order by ID",
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          "200": {
            description: "Production order retrieved successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string" },
                    data: { $ref: "#/components/schemas/ProductionOrder" },
                  },
                },
              },
            },
          },
          "404": {
            description: "Order not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Production order with ID 999 not found",
                },
              },
            },
          },
        },
      },
      patch: {
        tags: ["Orders"],
        summary:
          "Update an existing production order (status, quantity, dueDate, etc.)",
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateOrderInput" },
            },
          },
        },
        responses: {
          "200": {
            description: "Production order updated successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string" },
                    data: { $ref: "#/components/schemas/ProductionOrder" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Validation failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "404": {
            description: "Order not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Production order with ID 999 not found",
                },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Orders"],
        summary: "Delete a production order by ID",
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          "200": { description: "Production order deleted successfully" },
          "404": {
            description: "Order not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                example: {
                  success: false,
                  message: "Production order with ID 999 not found",
                },
              },
            },
          },
        },
      },
    },
  },
} as const;
