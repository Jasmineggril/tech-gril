import "server-only";
import { withTx } from "./db/pool";
import { siteOrigin } from "./origin";

/**
 * Autenticação recente para operações sensíveis: confere a senha da pessoa logada no Neon Auth
 * sem trocar a sessão do navegador (a sessão criada para a conferência é encerrada em seguida).
 * A senha nunca é registrada nem devolvida.
 */
export async function confirmPassword(email: string, password: string): Promise<boolean> {
  if (!password) return false;
  const r = await fetch(`${process.env.NEON_AUTH_BASE_URL}/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: await siteOrigin() },
    body: JSON.stringify({ email, password, rememberMe: false }),
    cache: "no-store",
  }).catch(() => null);
  if (!r?.ok) return false;
  const j = (await r.json().catch(() => null)) as { token?: string; user?: { email?: string } } | null;
  if (j?.token) await withTx(undefined, (q) => q(`delete from neon_auth.session where token = $1`, [j.token]));
  return (j?.user?.email || "").toLowerCase() === email.toLowerCase();
}
