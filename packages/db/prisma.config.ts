import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "prisma/config";
import { config } from "dotenv";

// ESM-safe: __dirname is not available in ESM modules
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load root .env (two levels up from packages/db/)
config({ path: path.resolve(__dirname, "../../.env") });

export default defineConfig({
  schema: path.join(__dirname, "prisma", "schema.prisma"),
  datasource: {
    // DIRECT_URL bypasses connection poolers (e.g. pgbouncer/Supabase) for migrations
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
