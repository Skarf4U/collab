import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

// Plain module-level singleton. Do NOT wrap in a JS Proxy: Auth.js and other
// libraries introspect adapter/client objects, and a Proxy breaks them.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function isNeonConnectionString(connectionString: string) {
  try {
    const { hostname } = new URL(connectionString);
    return (
      hostname.endsWith(".neon.tech") ||
      hostname.endsWith(".neon.build") ||
      hostname.includes("neon.tech")
    );
  } catch {
    return connectionString.includes("neon.tech");
  }
}

function createPrismaClient() {
  const connectionString =
    process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Provision the database and pull env vars (vercel env pull .env.local).",
    );
  }

  const log =
    process.env.NODE_ENV === "development"
      ? (["error", "warn"] as const)
      : (["error"] as const);

  // Neon serverless uses HTTP/WebSocket. Local/self-hosted Postgres needs the
  // TCP pg adapter so `npm run db:seed` and the Next.js runtime work offline.
  if (isNeonConnectionString(connectionString)) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({ adapter, log: [...log] });
  }

  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
    });
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pgPool = pool;
  }

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter, log: [...log] });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
