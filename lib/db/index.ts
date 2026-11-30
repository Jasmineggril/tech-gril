import "server-only";
import { Query, rpc } from "./query";
import { withTx } from "./pool";
import { sessionUser } from "../neon-auth";

/**
 * Cliente com a sessão da pessoa logada: cada consulta roda como o papel restrito app_user,
 * com app.user_id = ID da sessão. As políticas RLS do banco decidem quais linhas ela vê e altera.
 */
export async function db() {
  const u = await sessionUser();
  const uid = u?.id ?? null;
  return {
    uid,
    from: (table: string) => new Query(table, uid),
    rpc: (fn: string, args: Record<string, unknown>) => rpc(uid, fn, args),
  };
}

/**
 * Cliente administrativo (papel dono do banco, sem RLS). Usar SOMENTE depois de verificar o papel
 * da pessoa no servidor, para escritas avaliativas/administrativas (notas, feedback, certificação, papéis).
 */
export function admin() {
  return {
    from: (table: string) => new Query(table, undefined),
    rpc: (fn: string, args: Record<string, unknown>) => rpc(undefined, fn, args),
  };
}

/** Dados da conta no Neon Auth (somente servidor, papel dono). */
export async function authUser(id: string) {
  const r = await withTx(undefined, (q) => q(`select u.id, u.email, u.name, u."createdAt" as created_at, u."emailVerified" as email_verified,
    (select count(*)::int from neon_auth.session s where s."userId" = u.id and s."expiresAt" > now()) as active_sessions,
    (select max(s."createdAt") from neon_auth.session s where s."userId" = u.id) as last_sign_in_at
    from neon_auth."user" u where u.id = $1`, [id]));
  return (r.rows[0] as { id: string; email: string; name: string; created_at: string; email_verified: boolean; active_sessions: number; last_sign_in_at: string | null } | undefined) ?? null;
}
/** Encerra todas as sessões da conta (todos os dispositivos). */
export async function revokeAuthSessions(id: string) {
  const r = await withTx(undefined, (q) => q(`delete from neon_auth.session where "userId" = $1`, [id]));
  return r.rowCount ?? 0;
}
/** Sessão ainda existe no Neon Auth? (encerramentos e desativações valem na hora, mesmo com cache de cookie) */
export async function sessionAlive(userId: string, token?: string) {
  const r = await withTx(undefined, (q) => token
    ? q(`select 1 from neon_auth.session where token = $1 and "userId" = $2 and "expiresAt" > now()`, [token, userId])
    : q(`select 1 from neon_auth.session where "userId" = $1 and "expiresAt" > now() limit 1`, [userId]));
  return r.rows.length > 0;
}
export async function isEmailVerified(id: string) {
  const r = await withTx(undefined, (q) => q(`select "emailVerified" as v from neon_auth."user" where id = $1`, [id]));
  return !!(r.rows[0] as { v?: boolean } | undefined)?.v;
}
export async function deleteAuthUser(id: string) {
  await withTx(undefined, (q) => q(`delete from neon_auth."user" where id = $1`, [id]));
}
