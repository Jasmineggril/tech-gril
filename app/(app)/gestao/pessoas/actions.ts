"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { admin, authUser, isEmailVerified, revokeAuthSessions } from "@/lib/db";
import { auth } from "@/lib/neon-auth";
import { hashToken, newToken } from "@/lib/invite";
import { audit, notify } from "@/lib/ops";
import { maskEmail } from "@/lib/privacy";
import { confirmPassword } from "@/lib/reauth";

import { siteOrigin } from "@/lib/origin";
const base = siteOrigin;

async function inviteImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const role = String(fd.get("role"));
  if (!["participante", "mentora", "coordenacao"].includes(role)) throw new Error("Papel inválido.");
  const email = String(fd.get("email") || "").trim().toLowerCase() || null;
  if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new Error("E-mail inválido.");
  const full_name = String(fd.get("full_name") || "").trim().slice(0, 160);
  if (role === "coordenacao" && (!email || full_name.length < 3)) throw new Error("Convite de administradora é nominal: informe o nome completo e o e-mail da pessoa.");
  const days = Math.min(role === "coordenacao" ? 7 : 30, Math.max(1, Number(fd.get("days") || (role === "coordenacao" ? 7 : 14))));
  const token = newToken();
  const { data, error } = await admin().from("invitations").insert({
    email, full_name, role, cohort_id: String(fd.get("cohortId") || "") || null, token_hash: hashToken(token),
    expires_at: new Date(Date.now() + days * 86400000).toISOString(), created_by: v.id,
  }).select("id").single();
  if (error) throw new Error("Não foi possível criar o convite.");
  await audit(v.id, "convite_criado", "invitations", data.id, { role, email: email ? maskEmail(email) : null, days });
  revalidatePath("/gestao/pessoas");
  return { message: "Convite criado. Copie o link abaixo e envie por um canal seguro (ele só é exibido agora).", data: { link: `${await base()}/convite/${token}` } };
}

async function revokeInviteImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  await admin().from("invitations").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("used_at", null);
  await audit(v.id, "convite_revogado", "invitations", id);
  revalidatePath("/gestao/pessoas");
  return "Convite revogado.";
}

async function updatePersonImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const role = String(fd.get("role"));
  const status = String(fd.get("status"));
  if (!["participante", "mentora", "coordenacao"].includes(role) || !["pendente", "aprovada", "suspensa"].includes(status)) throw new Error("Valores inválidos.");
  if (id === v.id && (role !== "coordenacao" || status !== "aprovada")) throw new Error("Você não pode remover seu próprio acesso de coordenação.");
  const svc = admin();
  const { data: before } = await svc.from("profiles").select("role,status,full_name").eq("id", id).single();
  const { data: rec } = await svc.from("participant_records").select("age_group,guardian_consent_status").eq("user_id", id).maybeSingle();
  if (status === "aprovada" && role === "participante" && rec && rec.age_group !== "18_mais" && rec.guardian_consent_status !== "validada")
    throw new Error("Participante menor de 18 anos: valide antes a autorização da pessoa responsável.");
  // Acesso administrativo: só para identidade verificada (e-mail confirmado no Neon Auth), nunca pelo nome cadastrado.
  if (role === "coordenacao" && before?.role !== "coordenacao" && !(await isEmailVerified(id)))
    throw new Error("Para conceder acesso administrativo, a pessoa precisa primeiro confirmar o próprio e-mail (código enviado pelo sistema). O caminho recomendado é o convite de administradora.");
  if (before?.role === "coordenacao" && before?.status === "aprovada" && (role !== "coordenacao" || status !== "aprovada")) {
    const { count } = await svc.from("profiles").select("*", { count: "exact", head: true }).eq("role", "coordenacao").eq("status", "aprovada").neq("id", id);
    if (!count) throw new Error("Esta é a última conta administrativa ativa. Ative outra administradora antes de alterar esta.");
  }
  const { error: ue } = await svc.from("profiles").update({ role, status, onboarding_done_at: role !== "participante" ? new Date().toISOString() : undefined }).eq("id", id);
  if (ue) throw new Error(/última conta administrativa/.test(ue.message) ? "Esta é a última conta administrativa ativa." : "Não foi possível salvar.");
  // Desativar encerra imediatamente as sessões abertas em todos os dispositivos.
  if (status === "suspensa" && before?.status !== "suspensa") await revokeAuthSessions(id);
  await audit(v.id, "pessoa_atualizada", "profiles", id, { before, after: { role, status } });
  if (before?.status !== status) await notify([id], status === "aprovada" ? "Seu acesso foi aprovado!" : status === "suspensa" ? "Seu acesso foi suspenso" : "Seu acesso está em análise", "", "/painel");
  revalidatePath("/gestao/pessoas");
  return "Dados atualizados.";
}

async function guardianImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const st = String(fd.get("guardian_consent_status"));
  if (!["pendente", "recebida", "validada", "recusada", "nao_aplicavel"].includes(st)) throw new Error("Situação inválida.");
  const ref = String(fd.get("guardian_consent_ref") || "").slice(0, 300);
  if (st === "validada" && ref.length < 3) throw new Error("Informe a referência do termo de autorização arquivado (ex.: nº do processo ou local de arquivamento).");
  await admin().from("participant_records").update({
    guardian_consent_status: st, guardian_consent_ref: ref, admin_notes: String(fd.get("admin_notes") || "").slice(0, 4000),
    validated_by: st === "validada" ? v.id : null, validated_at: st === "validada" ? new Date().toISOString() : null, updated_at: new Date().toISOString(),
  }).eq("user_id", id);
  if (st === "validada") await admin().from("consents").insert({ user_id: id, kind: "responsavel_legal", granted: true, document_version: ref });
  await audit(v.id, "autorizacao_responsavel", "participant_records", id, { status: st, ref });
  revalidatePath(`/gestao/pessoas/${id}`);
  return "Registro administrativo atualizado.";
}

async function recoveryLinkImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const u = await authUser(id);
  if (!u?.email) throw new Error("Conta não encontrada.");
  const { error } = await auth.requestPasswordReset({ email: u.email, redirectTo: `${await base()}/auth/nova-senha` });
  if (error) throw new Error("Não foi possível enviar o e-mail de redefinição agora.");
  await audit(v.id, "email_redefinicao_enviado", "auth", id);
  return "E-mail de redefinição de senha enviado para a própria pessoa (verifique também o spam).";
}

async function revokeSessionsImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const n = await revokeAuthSessions(id);
  await audit(v.id, "sessoes_encerradas", "auth", id, { sessoes: n });
  revalidatePath(`/gestao/pessoas/${id}`);
  return id === v.id ? "Suas sessões foram encerradas. Entre novamente." : `${n} sessão(ões) encerrada(s). A pessoa precisará entrar de novo.`;
}

/** Revela o e-mail completo de outra pessoa: só administradora, com autenticação recente (senha) e registro na auditoria. */
async function revealPersonEmailImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  if (!(await confirmPassword(v.email, String(fd.get("password") || "")))) throw new Error("Senha incorreta.");
  const u = await authUser(id);
  if (!u?.email) throw new Error("Conta não encontrada.");
  await audit(v.id, "email_revelado", "profiles", id);
  return { message: "E-mail exibido somente nesta tela.", data: { email: u.email } };
}

async function portfolioDecisionImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const ok = fd.get("decision") === "autorizar";
  const svc = admin();
  const { data: it } = await svc.from("portfolio_items").select("user_id,title,visibility").eq("id", id).single();
  if (!it || it.visibility !== "externo_solicitado") throw new Error("Item sem pedido de divulgação.");
  if (ok) {
    const { data: c } = await svc.from("consents").select("granted").eq("user_id", it.user_id).eq("kind", "exposicao_portfolio").order("created_at", { ascending: false }).limit(1);
    const { data: rec } = await svc.from("participant_records").select("age_group,guardian_consent_status").eq("user_id", it.user_id).maybeSingle();
    if (!c?.[0]?.granted) throw new Error("A participante não possui autorização de exposição registrada.");
    if (rec && rec.age_group !== "18_mais" && rec.guardian_consent_status !== "validada") throw new Error("Menor de 18 anos sem autorização validada da pessoa responsável.");
  }
  await svc.from("portfolio_items").update({ visibility: ok ? "externo_autorizado" : "privado", feedback: String(fd.get("feedback") || "") }).eq("id", id);
  await audit(v.id, ok ? "divulgacao_autorizada" : "divulgacao_negada", "portfolio_items", id);
  await notify([it.user_id], ok ? "Divulgação do seu trabalho autorizada" : "Pedido de divulgação não aprovado", it.title, "/portfolio");
  revalidatePath("/gestao/pessoas");
  return ok ? "Divulgação autorizada (o site segue privado; publicação externa depende da área de divulgação futura)." : "Pedido recusado.";
}

export const revokeSessions = act(revokeSessionsImpl);
export const revealPersonEmail = act(revealPersonEmailImpl);
export const invite = act(inviteImpl);
export const revokeInvite = act(revokeInviteImpl);
export const updatePerson = act(updatePersonImpl);
export const guardian = act(guardianImpl);
export const recoveryLink = act(recoveryLinkImpl);
export const portfolioDecision = act(portfolioDecisionImpl);
