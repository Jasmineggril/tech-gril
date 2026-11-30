"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { admin, db } from "@/lib/db";

async function saveProfileImpl(fd: FormData) {
  const v = await actor();
  const full_name = String(fd.get("full_name") || "").trim();
  if (full_name.length < 3) throw new Error("Informe o nome completo.");
  const conn = await db();
  const { error } = await conn.from("profiles").update({
    full_name: full_name.slice(0, 160), social_name: String(fd.get("social_name") || "").trim().slice(0, 120), bio: String(fd.get("bio") || "").trim().slice(0, 1000),
    schooling: ["fundamental_ii", "medio", "graduacao_undf", "graduacao_outra", "pos_graduacao", "professora", "outro", ""].includes(String(fd.get("schooling"))) ? String(fd.get("schooling")) : "",
    tech_level: ["nenhuma", "iniciante", "intermediaria", "avancada", ""].includes(String(fd.get("tech_level"))) ? String(fd.get("tech_level")) : "",
  }).eq("id", v.id);
  if (error) throw new Error("Não foi possível salvar o perfil.");
  revalidatePath("/", "layout");
  return "Perfil atualizado.";
}

async function savePrefsImpl(fd: FormData) {
  const v = await actor();
  const frequency = String(fd.get("frequency"));
  if (!["diaria", "semanal", "nunca"].includes(frequency)) throw new Error("Frequência inválida.");
  const conn = await db();
  const { error } = await conn.from("reminder_prefs").upsert({
    user_id: v.id, enabled: frequency !== "nunca", frequency, weekday: Math.min(6, Math.max(0, Number(fd.get("weekday") || 1))),
    email_opt_in: fd.get("email_opt_in") === "on", updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Não foi possível salvar as preferências.");
  return "Preferências de lembrete salvas.";
}

async function saveConsentImpl(fd: FormData) {
  const v = await actor();
  const kind = String(fd.get("kind"));
  if (!["uso_imagem", "exposicao_portfolio"].includes(kind)) throw new Error("Autorização inválida.");
  const granted = fd.get("granted") === "1";
  const conn = await db();
  const { error } = await conn.from("consents").insert({ user_id: v.id, kind, granted, document_version: "autorizacoes-v1-2026-11" });
  if (error) throw new Error("Não foi possível registrar.");
  if (!granted && kind === "exposicao_portfolio") {
    // Revogação: retira itens da divulgação externa
    await admin().from("portfolio_items").update({ visibility: "privado" }).eq("user_id", v.id).in("visibility", ["externo_solicitado", "externo_autorizado"]);
  }
  revalidatePath("/perfil");
  return granted ? "Autorização registrada. Menores de 18 anos dependem também da autorização da pessoa responsável." : "Autorização revogada.";
}

export const saveProfile = act(saveProfileImpl);
export const savePrefs = act(savePrefsImpl);
export const saveConsent = act(saveConsentImpl);

// ── Acesso e segurança
import { redirect } from "next/navigation";
import { auth, sessionUser } from "@/lib/neon-auth";
import { revokeAuthSessions } from "@/lib/db";
import { withTx } from "@/lib/db/pool";
import { confirmPassword } from "@/lib/reauth";
import { maskEmail } from "@/lib/privacy";
import { audit } from "@/lib/ops";

async function changePasswordImpl(fd: FormData) {
  const v = await actor();
  const current = String(fd.get("current") || ""), next = String(fd.get("next") || ""), again = String(fd.get("again") || "");
  if (next.length < 10) throw new Error("A nova senha deve ter pelo menos 10 caracteres.");
  if (next !== again) throw new Error("A confirmação não confere com a nova senha.");
  if (next === current) throw new Error("A nova senha deve ser diferente da atual.");
  const { error } = await auth.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: false });
  if (error) throw new Error("Senha atual incorreta. Se esqueceu, saia e use “Esqueci minha senha”.");
  // Encerra as OUTRAS sessões (outros dispositivos) e mantém esta.
  const me = await sessionUser();
  await withTx(undefined, (q) => q(`delete from neon_auth.session where "userId" = $1 and token is distinct from $2`, [v.id, me?.token ?? null]));
  await audit(v.id, "senha_alterada", "auth", v.id); // sem registrar senhas
  return "Senha alterada. As outras sessões abertas foram encerradas.";
}

async function revealEmailImpl(fd: FormData) {
  const v = await actor();
  if (!(await confirmPassword(v.email, String(fd.get("password") || "")))) throw new Error("Senha incorreta.");
  return { message: "E-mail exibido abaixo (somente nesta tela).", data: { email: v.email } };
}

/** Troca de e-mail: exige a senha atual, mantém o ID da conta, exige verificação do novo endereço e encerra as sessões. */
async function changeEmailImpl(fd: FormData) {
  const v = await actor();
  const email = String(fd.get("email") || "").trim().toLowerCase(), again = String(fd.get("again") || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error("Informe um e-mail válido.");
  if (email !== again) throw new Error("A confirmação não confere com o novo e-mail.");
  if (email === v.email) throw new Error("Este já é o seu e-mail.");
  if (!(await confirmPassword(v.email, String(fd.get("password") || "")))) throw new Error("Senha incorreta.");
  try {
    await withTx(undefined, (q) => q(`update neon_auth."user" set email = $1, "emailVerified" = false, "updatedAt" = now() where id = $2`, [email, v.id]));
  } catch {
    throw new Error("Não foi possível usar este e-mail. Escolha outro endereço.");
  }
  await audit(v.id, "email_alterado", "auth", v.id, { de: maskEmail(v.email), para: maskEmail(email), verificacao: "pendente" });
  await auth.emailOtp.sendVerificationOtp({ email, type: "email-verification" }).catch(() => {});
  await revokeAuthSessions(v.id);
  redirect("/entrar?msg=email");
}

async function signOutEverywhereImpl() {
  const v = await actor();
  await revokeAuthSessions(v.id);
  await audit(v.id, "sessoes_encerradas", "auth", v.id, { proprias: true });
  redirect("/entrar?msg=sessoes");
}

export const changePassword = act(changePasswordImpl);
export const revealEmail = act(revealEmailImpl);
export const changeEmail = act(changeEmailImpl);
export const signOutEverywhere = act(signOutEverywhereImpl);
