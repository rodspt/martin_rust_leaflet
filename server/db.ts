// =============================================================================
// server/db.ts — Acesso ao banco de dados MySQL via Drizzle ORM
// =============================================================================

// Importa operador de igualdade do Drizzle e o driver MySQL
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
// Tipos e tabela de usuários definidos no schema
import { InsertUser, users } from "../drizzle/schema";
// Variáveis de ambiente validadas
import { ENV } from './_core/env';

// Instância única do cliente Drizzle (lazy); null se ainda não conectou
let _db: ReturnType<typeof drizzle> | null = null;

/**
 * Obtém ou cria a conexão com o banco. Em ambiente sem DATABASE_URL (ex.: ferramentas locais),
 * retorna sem conectar para não quebrar scripts.
 */
export async function getDb() {
  // Só tenta conectar se existir DATABASE_URL e ainda não tiver instância
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

/**
 * Insere ou atualiza um usuário por openId (usado após login OAuth).
 * Se o usuário já existir, atualiza name, email, loginMethod, lastSignedIn, role.
 */
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    // Objeto base para INSERT (openId obrigatório)
    const values: InsertUser = {
      openId: user.openId,
    };
    // Campos a serem atualizados no ON DUPLICATE KEY UPDATE
    const updateSet: Record<string, unknown> = {};

    // Campos opcionais de texto: normaliza undefined → null e preenche values + updateSet
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    // lastSignedIn: atualiza se informado
    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    // role: usa o informado ou, se for o dono da app (OWNER_OPEN_ID), força admin
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    // Garante lastSignedIn na inserção se não foi passado
    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    // Se não houver nada para atualizar, pelo menos atualiza lastSignedIn
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    // INSERT ... ON DUPLICATE KEY UPDATE (MySQL)
    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

/**
 * Busca um usuário pelo openId (identificador do provedor OAuth).
 */
export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.
