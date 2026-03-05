// =============================================================================
// drizzle/schema.ts — Schema do banco MySQL (Drizzle ORM)
// Define as tabelas e tipos (User, InsertUser). Estenda com novas tabelas conforme o produto.
// =============================================================================

import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Tabela de usuários usada no fluxo de autenticação (OAuth).
 * Colunas em camelCase para alinhar com o banco e com os tipos gerados.
 */
export const users = mysqlTable("users", {
  /** Chave primária numérica, auto-incremento; use para relações com outras tabelas. */
  id: int("id").autoincrement().primaryKey(),
  /** Identificador OAuth (openId) retornado pelo callback. Único por usuário. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  /** Nome do usuário (opcional). */
  name: text("name"),
  /** E-mail (opcional, até 320 caracteres). */
  email: varchar("email", { length: 320 }),
  /** Método de login (ex.: "google", "github"). */
  loginMethod: varchar("loginMethod", { length: 64 }),
  /** Papel: "user" ou "admin"; padrão "user". */
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  /** Data de criação do registro. */
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  /** Data da última atualização (atualizada automaticamente). */
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  /** Data do último login (atualizada no upsert após autenticação). */
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/** Tipo de uma linha lida da tabela users. */
export type User = typeof users.$inferSelect;
/** Tipo para inserção (campos opcionais conforme defaults). */
export type InsertUser = typeof users.$inferInsert;

// TODO: Add your tables here
