// =============================================================================
// shared/const.ts — Constantes compartilhadas entre client e server
// =============================================================================

/** Nome do cookie de sessão (JWT ou session id). */
export const COOKIE_NAME = "app_session_id";
/** Um ano em milissegundos (útil para expiração de cookie). */
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
/** Timeout padrão para requisições Axios (ms). */
export const AXIOS_TIMEOUT_MS = 30_000;
/** Mensagem de erro quando o usuário não está autenticado (tRPC UNAUTHORIZED). Usada no client para redirecionar ao login. */
export const UNAUTHED_ERR_MSG = 'Please login (10001)';
/** Mensagem de erro quando o usuário não tem permissão de admin (tRPC FORBIDDEN). */
export const NOT_ADMIN_ERR_MSG = 'You do not have required permission (10002)';
