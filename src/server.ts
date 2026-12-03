import type { Server } from "http";
import app from "./app.js";
import { env } from "./config/env.js";
import {
  checkDatabaseConnection,
  disconnectDatabase,
} from "./config/prisma.js";

let server: Server | undefined;

const startServer = async (): Promise<void> => {
  try {
    const serverTime = await checkDatabaseConnection();
    console.log(
      `[PostgreSQL / Prisma] Connected successfully (server time: ${serverTime.toISOString()})`,
    );
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(
      `[PostgreSQL / Prisma] Warning: initial database check failed (${reason}). ` +
        "Ensure PostgreSQL is running, update DATABASE_URL in .env, and run `npm run prisma:push && npm run db:seed`.",
    );
  }

  server = app.listen(env.port, () => {
    console.log(
      `[SuDu AI ERP API] Server running on http://localhost:${env.port} (${env.nodeEnv})`,
    );
    console.log(
      `[SuDu AI ERP API] JWT Auth: ${env.auth.enabled ? "ENABLED" : "DISABLED"}`,
    );
  });
};

const shutdown = async (signal: string): Promise<void> => {
  console.log(
    `\n[SuDu AI ERP API] Received ${signal}. Shutting down gracefully...`,
  );
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      console.log(
        "[SuDu AI ERP API] HTTP server and Prisma Client disconnected.",
      );
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

void startServer();
