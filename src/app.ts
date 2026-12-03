import express, { type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { openApiSpec } from "./config/swagger.js";
import apiRoutes from "./routes/index.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middlewares/error.middleware.js";
import { apiRateLimiter } from "./middlewares/rateLimit.middleware.js";
import { sendSuccess } from "./views/response.view.js";

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(
  cors({
    origin: env.corsOrigin.split(",").map((origin) => origin.trim()),
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

if (env.nodeEnv !== "test") {
  app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
}

app.get("/", (_req: Request, res: Response) =>
  sendSuccess(res, {
    statusCode: 200,
    message: "SuDu AI ERP Production Order API is running",
    data: {
      service: "suduai-erp-api",
      version: "1.0.0",
      stack: "TypeScript + Express + PostgreSQL (Prisma)",
      endpoints: {
        docs: "/docs",
        openApiJson: "/docs.json",
        health: "/api/health",
        auth: "/api/auth",
        orders: "/api/orders",
      },
    },
  }),
);

app.get("/docs.json", (_req: Request, res: Response) => res.json(openApiSpec));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

app.use("/api", apiRateLimiter, apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
