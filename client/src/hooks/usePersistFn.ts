// =============================================================================
// client/src/hooks/usePersistFn.ts — Função estável que sempre chama a versão mais recente
// Alternativa ao useCallback: evita dependências e re-renders
// =============================================================================

import { useRef } from "react";

type noop = (...args: any[]) => any;

/** Retorna uma função que mantém referência estável mas sempre executa a versão atual de fn. */
export function usePersistFn<T extends noop>(fn: T) {
  const fnRef = useRef<T>(fn);
  fnRef.current = fn;

  const persistFn = useRef<T>(null);
  if (!persistFn.current) {
    persistFn.current = function (this: unknown, ...args) {
      return fnRef.current!.apply(this, args);
    } as T;
  }

  return persistFn.current!;
}
