"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { admin, db } from "@/lib/db";
import { audit, notify } from "@/lib/ops";

async function postImpl(fd: FormData) {
  const v = await actor();
  const cohort_id = String(fd.get("cohortId"));
  const body = String(fd.get("body") || "").trim();
  if (body.length < 2) throw new Error("Escreva sua mensagem.");
  const conn = await db(); // RLS: só publica em turma da qual participa
  const { error } = await conn.from("cohort_posts").insert({ cohort_id, user_id: v.id, body: body.slice(0, 4000), parent_id: String(fd.get("parentId") || "") || null });
  if (error) throw new Error("Você não pode publicar nesta turma.");
  revalidatePath(`/turma/${cohort_id}`);
  return "Mensagem publicada.";
}

async function moderateImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const svc = admin();
  const { data: p } = await svc.from("cohort_posts").select("id,cohort_id,user_id,hidden").eq("id", String(fd.get("id"))).single();
  if (!p) throw new Error("Mensagem não encontrada.");
  if (v.profile.role === "mentora") {
    const { count } = await svc.from("cohort_members").select("*", { count: "exact", head: true }).eq("cohort_id", p.cohort_id).eq("user_id", v.id).eq("member_role", "mentora");
    if (!count) throw new Error("Você não modera esta turma.");
  }
  const hide = !p.hidden;
  const reason = String(fd.get("reason") || "").slice(0, 300);
  await svc.from("cohort_posts").update({ hidden: hide, hidden_reason: hide ? reason : "", hidden_by: hide ? v.id : null }).eq("id", p.id);
  await audit(v.id, hide ? "post_ocultado" : "post_restaurado", "cohort_posts", p.id, { reason });
  if (hide) await notify([p.user_id], "Uma mensagem sua foi ocultada pela moderação", reason || "Consulte as regras de convivência.", `/turma/${p.cohort_id}`);
  revalidatePath(`/turma/${p.cohort_id}`);
  return hide ? "Mensagem ocultada." : "Mensagem restaurada.";
}
export const post = act(postImpl);
export const moderate = act(moderateImpl);
