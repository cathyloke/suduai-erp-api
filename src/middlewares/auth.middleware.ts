import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { UserRole } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";

interface TokenPayload extends JwtPayload {
  sub?: string;
  email?: string;
  role?: UserRole;
  name?: string;
}

export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!env.auth.enabled) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(
      new AppError(
        "Authentication required. Provide a valid Bearer token.",
        401,
      ),
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError("Authentication token is missing.", 401));
  }

  try {
    const decoded = jwt.verify(token, env.auth.jwtSecret) as TokenPayload;
    const userId = Number(decoded.sub);

    if (
      !decoded.sub ||
      Number.isNaN(userId) ||
      !decoded.email ||
      !decoded.role ||
      !decoded.name
    ) {
      return next(new AppError("Invalid authentication token payload.", 401));
    }

    req.user = {
      id: userId,
      email: decoded.email,
      role: decoded.role,
      name: decoded.name,
    };

    return next();
  } catch {
    return next(new AppError("Invalid or expired authentication token.", 401));
  }
};

export const authorizeRoles = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!env.auth.enabled) {
      return next();
    }

    if (!req.user) {
      return next(
        new AppError(
          "Authentication required. Provide a valid Bearer token.",
          401,
        ),
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError("You do not have permission to perform this action.", 403),
      );
    }

    return next();
  };
};
