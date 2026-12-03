import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "./env.js";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const createPrismaClient = (): PrismaClient => {
  const adapter = new PrismaPg({
    connectionString: env.db.url,
  });

  return new PrismaClient({
    adapter,
    log: env.nodeEnv === "development" ? ["warn", "error"] : ["error"],
  });
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (env.nodeEnv !== "production") {
  globalForPrisma.prisma = prisma;
}

export const checkDatabaseConnection = async (): Promise<Date> => {
  const result = await prisma.$queryRaw<
    Array<{ server_time: Date }>
  >`SELECT NOW() AS server_time`;
  return result[0]?.server_time ?? new Date();
};

export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
};
