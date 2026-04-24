import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const prismaGlobal = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
}

function getOrCreatePrisma(): PrismaClient {
  if (!prismaGlobal.prisma) {
    prismaGlobal.prisma = createPrismaClient();
  }
  return prismaGlobal.prisma;
}

// Lazy proxy: PrismaClient is only instantiated on first database access, not at
// module-import time. Next.js imports route modules during "Collecting page data"
// before any request arrives — eager init would throw because DATABASE_URL is
// not present in the build worker environment at that point.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_, prop) {
    const client = getOrCreatePrisma();
    const value = Reflect.get(client, prop);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export type { Prisma } from "@prisma/client";
