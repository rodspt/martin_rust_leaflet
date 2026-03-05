// =============================================================================
// tailwind.config.ts — Configuração do Tailwind CSS
// content: arquivos escaneados para classes (purge em produção)
// =============================================================================

import type { Config } from "tailwindcss";

export default {
  content: ["./client/index.html", "./client/src/**/*.{js,ts,jsx,tsx}"],
} satisfies Config;
