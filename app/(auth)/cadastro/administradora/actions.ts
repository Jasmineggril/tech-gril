"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { admin, deleteAuthUser } from "@/lib/db";
import { auth } from "@/lib/neon-auth";
import { slotForEmail } from "@/lib/admins";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/docs";
import type { ActionState } from "@/lib/action";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(200),
  password: z.string().min(10, "A senha deve ter pelo menos 10 caracteres.").max(200),
  confirm: z.string(),
});

/**
 * Ativação individual de administradora. Só cria conta quando o e-mail está num campo protegido (EMAIL_ADMIN_*).
 * A resposta é a mesma em qualquer caso (não revela se o e-mail está autorizado ou cadastrado).
 * O papel administrativo só passa a valer depois que a titular confirma o código enviado ao próprio e-mail.
 */
export async function activate(_p: ActionState, fd: FormData): Promise<ActionState> {
  if (String(fd.get("site") || "")) return { ok: false, message: "Não foi possível enviar." };
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const f = parsed.data;
  if (f.password !== f.confirm) return { ok: false, message: "As senhas digitadas não são iguais." };
  if (fd.get("terms") !== "on" || fd.get("privacy") !== "on") return { ok: false, message: "Aceite as regras de participação e o aviso de privacidade." };
  const slot = slotForEmail(f.email);
  if (slot) {
    const { data: created } = await auth.signUp.email({ email: f.email, password: f.password, name: slot.name });
    const uid = created?.user?.id;
    if (uid) {
      const svc = admin();
      const { error } = await svc.from("profiles").insert({ id: uid, full_name: slot.name, role: "coordenacao", status: "aprovada", audience: "universitaria", onboarding_done_at: new Date().toISOString() });
      if (error) await deleteAuthUser(uid);
      else {
        await svc.from("participant_records").insert({ user_id: uid, age_group: "18_mais", guardian_consent_status: "nao_aplicavel" });
        await svc.from("consents").insert([
          { user_id: uid, kind: "termos_participacao", granted: true, document_version: TERMS_VERSION },
          { user_id: uid, kind: "privacidade", granted: true, document_version: PRIVACY_VERSION },
        ]);
        await svc.from("reminder_prefs").insert({ user_id: uid });
        await svc.from("audit_log").insert({ actor_id: uid, action: "administradora_conta_criada", entity: "profiles", entity_id: uid, details: { posto: slot.key, verificacao: "pendente" } });
        await auth.emailOtp.sendVerificationOtp({ email: f.email, type: "email-verification" }).catch(() => {});
      }
      await auth.signOut().catch(() => {}); // mesma experiência para todos: a titular entra depois com a própria senha
    }
  }
  redirect("/cadastro/administradora?enviado=1");
}
