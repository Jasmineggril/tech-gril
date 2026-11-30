"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { admin } from "@/lib/db";
import { ownEnrollment, recompute } from "@/lib/enrollment";
import { notify, teamOf } from "@/lib/ops";

async function requestCertImpl(fd: FormData) {
  const v = await actor();
  const { e, v: ver } = await ownEnrollment(v.id, String(fd.get("enrollmentId")));
  const r = await recompute(e.id);
  if (!r?.met) throw new Error("Ainda há requisitos pendentes. Confira a lista do curso.");
  const svc = admin();
  const [{ data: prog }, { data: sub }, { data: best }] = await Promise.all([
    svc.from("lesson_progress").select("lesson_id,completed_at").eq("enrollment_id", e.id).eq("status", "concluida"),
    svc.from("submissions").select("id,attempt,score,reviewed_by,reviewed_at").eq("enrollment_id", e.id).eq("kind", "pratica").order("created_at", { ascending: false }).limit(1).single(),
    svc.from("quiz_attempts").select("id,score,created_at").eq("enrollment_id", e.id).order("score", { ascending: false }).limit(1).single(),
  ]);
  const snapshot = {
    course: e.course_id, version: e.course_version, hours: ver.hours, hours_status: ver.hours_status, passing_score: ver.passing_score,
    criteria: r.items, evidence: { lessons: prog, quiz: best, practice: sub },
  };
  const { data: existing } = await svc.from("certification_requests").select("*").eq("enrollment_id", e.id).maybeSingle();
  let id = existing?.id;
  if (existing) {
    if (existing.status !== "pendencias") return "Sua solicitação já está registrada.";
    await svc.from("certification_requests").update({ status: "solicitada", requirements: snapshot, updated_at: new Date().toISOString() }).eq("id", existing.id);
  } else {
    const { data } = await svc.from("certification_requests").insert({ enrollment_id: e.id, user_id: v.id, requirements: snapshot }).select("id").single();
    id = data!.id;
  }
  await svc.from("certification_events").insert({ request_id: id, actor_id: v.id, from_status: existing?.status || null, to_status: "solicitada", note: existing ? "Reenvio após pendências" : "Solicitação da participante" });
  const team = await teamOf(v.id);
  await notify(team.coords, "Nova solicitação de certificação", `${v.name} — ${e.course_id}`, "/gestao/certificacao");
  revalidatePath("/certificacao");
  return "Solicitação enviada para conferência da coordenação.";
}
export const requestCert = act(requestCertImpl);
