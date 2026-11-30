"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { admin, deleteAuthUser } from "@/lib/db";
import { auth } from "@/lib/neon-auth";
import { hashToken } from "@/lib/invite";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/docs";
import type { ActionState } from "@/lib/action";
import { notify } from "@/lib/ops";

const schema = z.object({
  full_name: z.string().trim().min(3, "Informe seu nome completo.").max(160),
  social_name: z.string().trim().max(120).default(""),
  email: z.string().trim().toLowerCase().email("E-mail inválido.").max(200),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres.").max(200),
  age_group: z.enum(["menor_14", "14_17", "18_mais"], { errorMap: () => ({ message: "Informe sua faixa etária." }) }),
  audience: z.enum(["educacao_basica", "universitaria", "comunidade"], { errorMap: () => ({ message: "Informe seu vínculo." }) }),
  institution: z.string().trim().max(200).default(""),
  schooling: z.enum(["fundamental_ii", "medio", "graduacao_undf", "graduacao_outra", "pos_graduacao", "professora", "outro"], { errorMap: () => ({ message: "Informe sua escolaridade." }) }),
  tech_level: z.enum(["nenhuma", "iniciante", "intermediaria", "avancada"], { errorMap: () => ({ message: "Informe sua experiência com tecnologia." }) }),
  guardian_name: z.string().trim().max(160).default(""),
  guardian_contact: z.string().trim().max(200).default(""),
});

export async function register(_p: ActionState, fd: FormData): Promise<ActionState> {
  if (String(fd.get("site") || "")) return { ok: false, message: "Não foi possível enviar." }; // honeypot
  const token = String(fd.get("token") || "");
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const f = parsed.data;
  if (fd.get("terms") !== "on" || fd.get("privacy") !== "on")
    return { ok: false, message: "Para participar é preciso aceitar as regras de participação e o aviso de privacidade." };
  const minor = f.age_group !== "18_mais";
  if (minor && (f.guardian_name.length < 3 || f.guardian_contact.length < 5))
    return { ok: false, message: "Para menores de 18 anos, informe o nome e um contato da pessoa responsável." };

  const svc = admin();
  let invite: { id: string; role: string; email: string | null; cohort_id: string | null; program_id: string } | null = null;
  if (token) {
    const { data } = await svc.from("invitations").select("*").eq("token_hash", hashToken(token)).maybeSingle();
    if (!data || data.used_at || data.revoked_at || new Date(data.expires_at) < new Date())
      return { ok: false, message: "Este convite é inválido, expirou ou já foi utilizado. Peça um novo à coordenação." };
    if (data.email && data.email.toLowerCase() !== f.email) return { ok: false, message: "Use o mesmo e-mail para o qual o convite foi enviado." };
    invite = data;
  } else {
    const { data: s } = await svc.from("settings").select("value").eq("program_id", "techgirl").eq("key", "enrollment_mode").maybeSingle();
    if ((s?.value as string) === "convite") return { ok: false, message: "No momento a participação é somente por convite da coordenação." };
  }

  // Conta no Neon Auth (sign-up também abre a sessão da pessoa neste navegador).
  const { data: created, error } = await auth.signUp.email({ email: f.email, password: f.password, name: f.social_name || f.full_name });
  if (error || !created?.user)
    return { ok: false, message: /exist|already|registered|USER_ALREADY/i.test(`${error?.message} ${(error as { code?: string })?.code}`) ? "Já existe uma conta com este e-mail. Use “Entrar” ou recupere a senha." : "Não foi possível criar a conta agora. Tente novamente." };
  const uid = created.user.id;
  const role = invite?.role || "participante";
  // Convite aprova a conta; menores ficam pendentes até a validação da autorização da pessoa responsável.
  const status = invite && !(minor && role === "participante") ? "aprovada" : "pendente";
  const { error: pe } = await svc.from("profiles").insert({
    id: uid, program_id: invite?.program_id || "techgirl", full_name: f.full_name, social_name: f.social_name, role, status, audience: f.audience, schooling: f.schooling, tech_level: f.tech_level,
    onboarding_done_at: role === "participante" ? null : new Date().toISOString(),
  });
  if (pe) {
    await deleteAuthUser(uid);
    return { ok: false, message: "Não foi possível concluir o cadastro. Tente novamente." };
  }
  await svc.from("participant_records").insert({
    user_id: uid, age_group: f.age_group, institution: f.institution,
    guardian_name: minor ? f.guardian_name : "", guardian_contact: minor ? f.guardian_contact : "",
    guardian_consent_status: minor ? "pendente" : "nao_aplicavel",
  });
  await svc.from("consents").insert([
    { user_id: uid, kind: "termos_participacao", granted: true, document_version: TERMS_VERSION },
    { user_id: uid, kind: "privacidade", granted: true, document_version: PRIVACY_VERSION },
  ]);
  await svc.from("reminder_prefs").insert({ user_id: uid });
  if (invite) {
    await svc.from("invitations").update({ used_at: new Date().toISOString(), used_by: uid }).eq("id", invite.id);
    if (invite.cohort_id) await svc.from("cohort_members").insert({ cohort_id: invite.cohort_id, user_id: uid, member_role: role === "mentora" ? "mentora" : "participante" });
  }
  await svc.from("audit_log").insert({ actor_id: uid, action: invite ? "cadastro_convite" : "solicitacao_participacao", entity: "profiles", entity_id: uid, details: { role, status, minor } });
  if (status === "pendente") {
    const { data: coords } = await svc.from("profiles").select("id").eq("role", "coordenacao").eq("status", "aprovada");
    await notify((coords || []).map((c) => c.id), "Nova participação aguardando análise", `${f.full_name}${minor ? " (menor de 18 — validar autorização da responsável)" : ""}`, "/gestao/pessoas");
  }
  redirect(status === "aprovada" ? (role === "participante" ? "/boas-vindas" : "/painel") : "/aguardando");
}
