import type { NextFunction, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { UserRole, type User } from "../generated/prisma/client.js";
import { env } from "../config/env.js";
import { UserModel } from "../models/user.model.js";
import { AppError } from "../utils/AppError.js";
import { formatUser, sendSuccess } from "../views/response.view.js";
33;

const signToken = (
  user: Pick<User, "id" | "email" | "role" | "name">,
): string => {
  const options: SignOptions = {
    expiresIn: env.auth.jwtExpiresIn as SignOptions["expiresIn"],
  };

  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      role: user.role,
      name: user.name,
    },
    env.auth.jwtSecret,
    options,
  );
};

export const AuthController = {
  async register(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const {
        name,
        email,
        password,
        role = UserRole.MANAGER,
      } = req.body as {
        name: string;
        email: string;
        password: string;
        role?: UserRole;
      };

      const existing = await UserModel.findByEmail(email);
      if (existing) {
        return next(
          new AppError("An account with this email already exists", 409),
        );
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await UserModel.create({
        name: name.trim(),
        email: email.trim(),
        passwordHash,
        role,
      });

      const token = signToken(user);

      return sendSuccess(res, {
        statusCode: 201,
        message: "User registered successfully",
        data: {
          user: formatUser(user),
          token,
        },
      });
    } catch (err) {
      return next(err);
    }
  },

  async login(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      const { email, password } = req.body as {
        email: string;
        password: string;
      };
      const user = await UserModel.findByEmail(email);

      if (!user) {
        return next(new AppError("Invalid email or password", 401));
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return next(new AppError("Invalid email or password", 401));
      }

      const token = signToken(user);

      return sendSuccess(res, {
        statusCode: 200,
        message: "Login successful",
        data: {
          user: formatUser(user),
          token,
        },
      });
    } catch (err) {
      return next(err);
    }
  },

  async me(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<Response | void> {
    try {
      if (!req.user?.id) {
        return sendSuccess(res, {
          statusCode: 200,
          message:
            "Authentication is currently disabled in server configuration",
          data: {
            authEnabled: env.auth.enabled,
            user: null,
          },
        });
      }

      const user = await UserModel.findById(req.user.id);
      if (!user) {
        return next(new AppError("Authenticated user no longer exists", 401));
      }

      return sendSuccess(res, {
        statusCode: 200,
        message: "Profile retrieved successfully",
        data: {
          authEnabled: env.auth.enabled,
          user: formatUser(user),
        },
      });
    } catch (err) {
      return next(err);
    }
  },
};
