// =============================================================================
// server/routers.ts — Agregação das rotas tRPC (system, auth, etc.)
// =============================================================================

import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";

export const appRouter = router({
  // Rotas de API devem começar com '/api/' para o gateway rotear corretamente.
  // Para socket.io, registrar em server/_core/index.ts.
  system: systemRouter,
  auth: router({
    // Retorna o usuário logado (ou null)
    me: publicProcedure.query(opts => opts.ctx.user),
    // Limpa o cookie de sessão e retorna success
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
