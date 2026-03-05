// =============================================================================
// client/src/lib/utils.ts — Utilitários compartilhados do frontend
// =============================================================================

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combina classes CSS com clsx e tailwind-merge.
 * clsx: junta classes condicionais; twMerge: resolve conflitos do Tailwind.
 * Ex: cn("p-4", isActive && "bg-blue-500", "p-2") → "p-2 bg-blue-500" (p-2 sobrescreve p-4)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
