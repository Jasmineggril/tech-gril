import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { cookies } from "next/headers";
import { admin, db, isEmailVerified, sessionAlive } from "./db";
import { sessionUser } from "./neon-auth";
import { slotForEmail } from "./admins";

export type Role = "participante" | "mentora" | "coordenacao";
export type Profile = {
  id: string;
  program_id: string;
  full_name: string;
  social_name: string;
  role: Role;
  status: "pendente" | "aprovada" | "suspensa";
  audience: string;
  bio: string;
  onboarding_done_at: string | null;
  rules_accepted_at: string | null;
  created_at: string;
  can_validate?: boolean;
};
/** mode: experiência exibida para administradoras ("gestao" ou "participante"); não altera permissões.
 *  adminPending: conta com papel administrativo cuja identidade (e-mail) ainda não foi verificada — age como participante. */
export type Viewer = { id: string; email: string; profile: Profile; name: string; emailVerified: boolean; adminPending: boolean; mode: "gestao" | "participante" };
export const MODE_COOKIE = "tg_area";



/** Sessão atual + perfil (lido com RLS). Memoizado por requisição. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await sessionUser();
  if (!user) return null;
  if (!(await sessionAlive(user.id, user.token))) return null; // sessão encerrada (sair de todos os dispositivos / conta desativada)
  const conn = await db();
  let { data: profile } = await conn.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  const email = (user.email || "").toLowerCase();
  const verified = await isEmailVerified(user.id);
  // Administradora: e-mail presente num campo protegido (EMAIL_ADMIN_*) E verificado no Neon Auth (código enviado ao próprio e-mail).
  const slot = verified ? slotForEmail(email) : null;
  if (slot && (!profile || profile.role !== "coordenacao" || profile.status !== "aprovada")) {
    const svc = admin();
    await svc.from("profiles").upsert({
      id: user.id,
      full_name: profile?.full_name || slot.name,
      role: "coordenacao",
      status: "aprovada",
      onboarding_done_at: profile?.onboarding_done_at || new Date().toISOString(),
    });
    await svc.from("audit_log").insert({ actor_id: user.id, action: "administradora_ativada", entity: "profiles", entity_id: user.id, details: { posto: slot.key, via: "configuracao_protegida+email_verificado" } });
    ({ data: profile } = await conn.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>());
  }
  if (!profile) return null;
  // Sem identidade verificada, o papel administrativo não vale (o banco aplica a mesma regra em my_role()).
  const adminPending = profile.role === "coordenacao" && !verified;
  const effective: Profile = adminPending ? { ...profile, role: "participante" } : profile;
  const jar = await cookies();
  const mode = effective.role === "coordenacao" && jar.get(MODE_COOKIE)?.value === "participante" ? "participante" : "gestao";
  return { id: user.id, email, profile: effective, name: profile.social_name || profile.full_name, emailVerified: verified, adminPending, mode };
});

type Opts = { roles?: Role[]; allowPending?: boolean; allowOnboarding?: boolean };

/** Exige sessão, situação aprovada, acolhimento concluído e (opcionalmente) papel. */
export async function requireViewer(opts: Opts = {}): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/entrar");
  if (v.profile.status !== "aprovada" && !opts.allowPending) redirect("/aguardando");
  if (
    v.profile.status === "aprovada" &&
    v.profile.role === "participante" &&
    !v.profile.onboarding_done_at &&
    !opts.allowOnboarding
  )
    redirect("/boas-vindas");
  if (opts.roles && !opts.roles.includes(v.profile.role)) redirect(v.adminPending && opts.roles.includes("coordenacao") ? "/verificar-email" : "/sem-permissao");
  return v;
}

export const isStaff = (v: Viewer) => v.profile.role === "mentora" || v.profile.role === "coordenacao";
export const isCoord = (v: Viewer) => v.profile.role === "coordenacao";
/** Administradoras (papel "coordenacao") têm todos os poderes administrativos, inclusive validar e publicar. */
export const canValidate = (v: Viewer) => v.profile.role === "coordenacao" && v.profile.status === "aprovada";
export function assertValidator(v: Viewer, what = "esta validação") {
  if (!canValidate(v)) throw new Error(`Somente uma administradora pode realizar ${what}.`);
}
/** Conflito de interesse: ninguém corrige, valida ou decide sobre os próprios registros de participante. */
export function assertNotSelf(v: Viewer, ownerId: string | null | undefined, what = "esta decisão") {
  if (ownerId && ownerId === v.id) throw new Error(`Você não pode realizar ${what} sobre os seus próprios registros de participante. Peça a outra administradora.`);
}

/** Para Server Actions: lança erro em vez de redirecionar. */
export async function actor(roles?: Role[]): Promise<Viewer> {
  const v = await getViewer();
  if (!v || v.profile.status !== "aprovada") throw new Error("Sessão expirada ou acesso não aprovado. Entre novamente.");
  if (roles && !roles.includes(v.profile.role))
    throw new Error(v.adminPending && roles.includes("coordenacao") ? "Confirme o seu e-mail (código de verificação) para liberar as funções administrativas." : "Você não tem permissão para esta ação.");
  return v;
}

/** Mentora só atua sobre participantes das turmas que acompanha; coordenação sobre todas. */
export async function assertCanFollow(v: Viewer, userId: string) {
  if (v.profile.role === "coordenacao" || v.id === userId) return;
  if (v.profile.role !== "mentora") throw new Error("Você não tem permissão para acompanhar esta participante.");
  const svc = admin();
  const { data: mine } = await svc.from("cohort_members").select("cohort_id").eq("user_id", v.id).eq("member_role", "mentora");
  const ids = (mine || []).map((m) => m.cohort_id);
  if (!ids.length) throw new Error("Você não tem turmas atribuídas.");
  const { count } = await svc
    .from("cohort_members")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("member_role", "participante")
    .in("cohort_id", ids);
  if (!count) throw new Error("Esta participante não está em uma turma sob sua responsabilidade.");
}
