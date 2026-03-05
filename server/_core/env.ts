// =============================================================================
// server/_core/env.ts — Variáveis de ambiente usadas na aplicação
// =============================================================================

export const ENV = {
  // ID da aplicação (ex.: para OAuth ou integrações)
  appId: process.env.VITE_APP_ID ?? "",
  // Segredo para assinar cookies/JWT de sessão
  cookieSecret: process.env.JWT_SECRET ?? "",
  // URL de conexão MySQL (Drizzle)
  databaseUrl: process.env.DATABASE_URL ?? "",
  // URL base do servidor OAuth (login social)
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  // openId do dono da aplicação (recebe role admin automaticamente)
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  // true em produção
  isProduction: process.env.NODE_ENV === "production",
  // API Forge (se usar serviço built-in)
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};
