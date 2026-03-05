// =============================================================================
// server/_core/trpc.ts — Configuração do tRPC (router, procedures, middlewares)
// =============================================================================

import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

// Inicializa tRPC com o contexto tipado e superjson para serializar Date/Map/Set etc.
const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
// Procedure que não exige autenticação
export const publicProcedure = t.procedure;

// Middleware que exige usuário logado; senão lança UNAUTHORIZED com UNAUTHED_ERR_MSG
const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

// Procedure que exige usuário autenticado
export const protectedProcedure = t.procedure.use(requireUser);

// Procedure que exige usuário com role === 'admin'; senão FORBIDDEN com NOT_ADMIN_ERR_MSG
export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
