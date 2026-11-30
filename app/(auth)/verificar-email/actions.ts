"use server";
import { redirect } from "next/navigation";
import { auth, sessionUser } from "@/lib/neon-auth";
import { admin, revokeAuthSessions } from "@/lib/db";
import type { ActionState } from "@/lib/action";

/** Envia o código de verificação ao e-mail da PRÓPRIA conta logada (nunca a um endereço digitado). */
export async function sendCode(_p: ActionState): Promise<ActionState> {
  const u = await sessionUser();
  if (!u) redirect("/entrar");
  const { error } = await auth.emailOtp.sendVerificationOtp({ email: u.email, type: "email-verification" });
  if (error) return { ok: false, message: "Não foi possível enviar o código agora. Aguarde um minuto e tente de novo." };
  return { ok: true, message: "Código enviado para o seu e-mail (confira também o spam). Ele vale por poucos minutos." };
}

export async function confirmCode(_p: ActionState, fd: FormData): Promise<ActionState> {
  const u = await sessionUser();
  if (!u) redirect("/entrar");
  const otp = String(fd.get("otp") || "").replace(/\D/g, "");
  if (otp.length < 6) return { ok: false, message: "Digite o código de 6 dígitos." };
  const { error } = await auth.emailOtp.verifyEmail({ email: u.email, otp });
  if (error) return { ok: false, message: "Código incorreto ou expirado. Peça um novo código." };
  await admin().from("audit_log").insert({ actor_id: u.id, action: "email_verificado", entity: "auth", entity_id: u.id, details: {} });
  // Encerra todas as sessões (inclusive alguma aberta por terceiros antes da verificação) e pede novo login.
  await revokeAuthSessions(u.id);
  redirect("/entrar?msg=verificado");
}
