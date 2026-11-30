"use server";
import { redirect } from "next/navigation";
import { auth } from "@/lib/neon-auth";
import type { ActionState } from "@/lib/action";

export async function signIn(_p: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  if (!email || !password) return { ok: false, message: "Informe e-mail e senha." };
  const { error } = await auth.signIn.email({ email, password });
  if (error) return { ok: false, message: "E-mail ou senha incorretos. Se esqueceu a senha, use a recuperação de acesso." };
  const back = String(fd.get("voltar") || "");
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : "/painel");
}
