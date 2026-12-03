import type { Request, Response } from "express";
import { checkDatabaseConnection } from "../config/prisma.js";
import { env } from "../config/env.js";
import { sendError, sendSuccess } from "../views/response.view.js";

export const HealthController = {
  async getHealth(_req: Request, res: Response): Promise<Response> {
    try {
      const serverTime = await checkDatabaseConnection();
      return sendSuccess(res, {
        statusCode: 200,
        message: "Service is healthy",
        data: {
          status: "ok",
          service: "suduai-erp-api",
          environment: env.nodeEnv,
          authEnabled: env.auth.enabled,
          uptimeSeconds: Math.round(process.uptime()),
          database: {
            connected: true,
            provider: "postgresql (prisma)",
            serverTime,
          },
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return sendError(res, {
        statusCode: 503,
        message: "Service degraded: unable to reach PostgreSQL database",
        details: [{ field: "database", message }],
      });
    }
  },
};
