// =============================================================================
// server/_core/context.ts — Contexto de cada requisição tRPC (req, res, user)
// =============================================================================

import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { sdk } from "./sdk";

/** Contexto disponível em todas as procedures (req, res, user preenchido ou null). */
export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

/**
 * Cria o contexto para cada chamada tRPC. Tenta autenticar via cookie/sessão;
 * se falhar, user fica null (procedures públicas não exigem login).
 */
export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
