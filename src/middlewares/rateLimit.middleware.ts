import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { sendError } from "../views/response.view.js";

export const apiRateLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.max,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => env.nodeEnv === "test",
  handler: (_req, res) => {
    sendError(res, {
      statusCode: 429,
      message: "Too many requests, please try again later.",
    });
  },
});
