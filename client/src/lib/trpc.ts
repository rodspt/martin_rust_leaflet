// =============================================================================
// client/src/lib/trpc.ts — Cliente tRPC para React (hooks useQuery, useMutation)
// =============================================================================

import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "../../../server/routers";

/** Cliente tRPC tipado com o AppRouter do servidor. Use trpc.auth.me.useQuery(), etc. */
export const trpc = createTRPCReact<AppRouter>();
