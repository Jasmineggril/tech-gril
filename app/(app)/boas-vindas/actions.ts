"use server";
import { act } from "@/lib/action";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { db } from "@/lib/db";
import { admin } from "@/lib/db";

const AREAS = ["seguranca", "logica", "web", "javascript", "python", "git", "ia", "nuvem"] as const;
const scale = (fd: FormData, k: string) => {
  const n = Number(fd.get(k));
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error("Responda todas as perguntas de 1 a 5.");
  return n;
};

export async function acceptRules() {
  const v = await actor();
  const conn = await db();
  await conn.from("profiles").update({ rules_accepted_at: new Date().toISOString() }).eq("id", v.id);
  redirect("/boas-vindas?etapa=2");
}

/** Salva diagnóstico (inicial ou final) e condições de acesso. */
async function saveDiagnosticImpl(fd: FormData) {
  const v = await actor();
  const phase = fd.get("phase") === "final" ? "final" : "inicial";
  const knowledge: Record<string, number> = {};
  for (const a of AREAS) {
    const n = Number(fd.get("k_" + a));
    if (!Number.isInteger(n) || n < 0 || n > 3) throw new Error("Indique seu nível em todas as áreas.");
    knowledge[a] = n;
  }
  const row = {
    user_id: v.id, phase, program_id: v.profile.program_id, knowledge,
    interest: scale(fd, "interest"), confidence: scale(fd, "confidence"), belonging: scale(fd, "belonging"),
    pathways: scale(fd, "pathways"), intention: scale(fd, "intention"),
    interests: fd.getAll("interests").map(String).filter((x) => x.length < 40).slice(0, 12),
  };
  // Escrita pelo servidor: a política RLS só permite leitura das próprias respostas.
  const { error } = await admin().from("diagnostics").upsert(row);
  if (error) throw new Error("Não foi possível salvar. Tente novamente.");
  if (phase === "inicial") {
    const device = String(fd.get("device") || "");
    const internet = String(fd.get("internet") || "");
    await admin().from("access_conditions").upsert({
      user_id: v.id, device, internet,
      needs_support: fd.get("needs_support") === "on" || device === "sem_dispositivo" || internet === "sem_acesso",
      accessibility_needs: String(fd.get("accessibility_needs") || "").slice(0, 2000),
      updated_at: new Date().toISOString(),
    });
    redirect("/boas-vindas?etapa=3");
  }
  revalidatePath("/perfil");
  return "Avaliação final registrada. Obrigada por contribuir!";
}

export async function finishOnboarding() {
  const v = await actor();
  const conn = await db();
  await conn.from("profiles").update({ onboarding_done_at: new Date().toISOString() }).eq("id", v.id);
  redirect("/painel?bemvinda=1");
}

export const saveDiagnostic = act(saveDiagnosticImpl);
