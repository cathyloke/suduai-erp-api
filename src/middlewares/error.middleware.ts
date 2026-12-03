import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { sendError } from "../views/response.view.js";

interface PrismaKnownError {
  code: string;
  meta?: {
    target?: string[];
  };
}

const isPrismaKnownError = (err: unknown): err is PrismaKnownError => {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code?: unknown }).code === "string" &&
    (err as { code: string }).code.startsWith("P")
  );
};

export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404));
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response => {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      details: err.details,
    });
  }

  if (err instanceof SyntaxError && "body" in err) {
    return sendError(res, {
      statusCode: 400,
      message: "Malformed JSON request body",
    });
  }

  if (isPrismaKnownError(err)) {
    if (err.code === "P2002") {
      return sendError(res, {
        statusCode: 409,
        message: "A record with the provided unique value already exists",
      });
    }
    if (err.code === "P2025") {
      return sendError(res, {
        statusCode: 404,
        message: "Requested record was not found",
      });
    }
    if (err.code === "P2003") {
      return sendError(res, {
        statusCode: 400,
        message: "Invalid reference to a related record",
      });
    }
  }

  if (env.nodeEnv !== "test") {
    console.error("[Unhandled Error]", err);
  }

  const message =
    env.nodeEnv === "development" && err instanceof Error
      ? err.message
      : "Internal server error";

  return sendError(res, {
    statusCode: 500,
    message,
  });
};
