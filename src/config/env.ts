import dotenv from "dotenv";
dotenv.config();

const parseBoolean = (
  value: string | undefined,
  defaultValue = false,
): boolean => {
  if (value === undefined || value === "") return defaultValue;
  return value.toLowerCase() === "true";
};

const parsePositiveNumber = (
  value: string | undefined,
  defaultValue: number,
): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultValue;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parsePositiveNumber(process.env.PORT, 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  db: {
    url: process.env.DATABASE_URL ?? "",
  },
  auth: {
    enabled: parseBoolean(process.env.ENABLE_AUTH, true),
    jwtSecret: process.env.JWT_SECRET ?? "dev-jwt-secret-change-in-production",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  },
  rateLimit: {
    windowMs: parsePositiveNumber(
      process.env.RATE_LIMIT_WINDOW_MS,
      15 * 60 * 1000,
    ),
    max: parsePositiveNumber(process.env.RATE_LIMIT_MAX, 200),
  },
};
