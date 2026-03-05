// =============================================================================
// drizzle.config.ts — Configuração do Drizzle Kit (migrations, studio)
// Comandos: pnpm drizzle-kit generate, pnpm drizzle-kit migrate, pnpm drizzle-kit studio
// =============================================================================

import { defineConfig } from "drizzle-kit";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run drizzle commands");
}

export default defineConfig({
  schema: "./drizzle/schema.ts",   // Schema fonte
  out: "./drizzle",                // Pasta de migrations e meta
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
