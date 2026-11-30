"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertCanFollow, assertNotSelf } from "@/lib/auth";
import { admin } from "@/lib/db";
import { recompute } from "@/lib/enrollment";
import { assertProjectAccess } from "@/lib/projects";
import { audit, notify } from "@/lib/ops";

async function reviewSubmissionImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const svc = admin();
  const { data: s } = await svc.from("submissions").select("*").eq("id", String(fd.get("id"))).single();
  if (!s) throw new Error("Entrega não encontrada.");
  assertNotSelf(v, s.user_id, "a correção");
  if (s.project_id) await assertProjectAccess(v, s.project_id); else await assertCanFollow(v, s.user_id);
  const decision = String(fd.get("decision"));
  if (!["corrigida", "refazer"].includes(decision)) throw new Error("Escolha a decisão.");
  const feedback = String(fd.get("feedback") || "").trim();
  if (feedback.length < 10) throw new Error("Escreva um feedback descritivo (mínimo de 10 caracteres).");
  const scoreRaw = String(fd.get("score") || "");
  const score = scoreRaw === "" ? null : Number(scoreRaw);
  if (!s.project_id && (score === null || !Number.isInteger(score) || score < 0 || score > 100)) throw new Error("Informe uma nota inteira de 0 a 100.");
  await svc.from("submissions").update({ status: decision, score, feedback: feedback.slice(0, 6000), reviewed_by: v.id, reviewed_at: new Date().toISOString() }).eq("id", s.id);
  await audit(v.id, "entrega_corrigida", "submissions", s.id, { decision, score });
  if (s.enrollment_id) await recompute(s.enrollment_id);
  const { data: e } = s.enrollment_id ? await svc.from("enrollments").select("course_id").eq("id", s.enrollment_id).single() : { data: null };
  await notify([s.user_id], decision === "corrigida" ? "Sua atividade foi corrigida" : "Sua atividade precisa de ajustes", feedback.slice(0, 140), e ? `/cursos/${e.course_id}/pratica` : `/projetos/${s.project_id}`);
  revalidatePath("/equipe/entregas");
  return decision === "corrigida" ? "Correção registrada e participante notificada." : "Atividade devolvida para ajustes, com feedback.";
}

async function returnForImprovementImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const svc = admin();
  const { data: s } = await svc.from("submissions").select("*").eq("id", String(fd.get("id"))).single();
  if (!s || s.status !== "corrigida") throw new Error("Somente entregas corrigidas podem ser reabertas.");
  assertNotSelf(v, s.user_id, "a reabertura de entrega");
  await assertCanFollow(v, s.user_id);
  await svc.from("submissions").update({ status: "refazer", feedback: s.feedback + "\n\n[Reaberta para nova tentativa]" }).eq("id", s.id);
  await audit(v.id, "entrega_reaberta", "submissions", s.id);
  if (s.enrollment_id) await recompute(s.enrollment_id);
  await notify([s.user_id], "Você pode refazer sua atividade", "A equipe liberou uma nova entrega.", "/painel");
  revalidatePath("/equipe/entregas");
  return "Nova tentativa liberada.";
}

async function grantAttemptImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const svc = admin();
  const { data: e } = await svc.from("enrollments").select("id,user_id,extra_attempts,course_id").eq("id", String(fd.get("enrollmentId"))).single();
  if (!e) throw new Error("Matrícula não encontrada.");
  assertNotSelf(v, e.user_id, "a liberação de tentativa extra");
  await assertCanFollow(v, e.user_id);
  await svc.from("enrollments").update({ extra_attempts: Math.min(20, e.extra_attempts + 1) }).eq("id", e.id);
  await audit(v.id, "tentativa_extra", "enrollments", e.id);
  await notify([e.user_id], "Nova tentativa liberada no questionário", "Revise as aulas e tente novamente com calma.", `/cursos/${e.course_id}/questionario`);
  revalidatePath("/equipe/acompanhamento");
  return "Tentativa extra liberada.";
}

async function answerQuestionImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const svc = admin();
  const { data: q } = await svc.from("lesson_questions").select("*").eq("id", String(fd.get("id"))).single();
  if (!q) throw new Error("Dúvida não encontrada.");
  await assertCanFollow(v, q.user_id);
  const body = String(fd.get("body") || "").trim();
  if (fd.get("hide") === "1") {
    await svc.from("lesson_questions").update({ status: "oculta" }).eq("id", q.id);
    await audit(v.id, "duvida_ocultada", "lesson_questions", q.id);
    revalidatePath("/equipe/duvidas");
    return "Dúvida ocultada.";
  }
  if (body.length < 2) throw new Error("Escreva a resposta.");
  await svc.from("lesson_answers").insert({ question_id: q.id, user_id: v.id, body: body.slice(0, 4000) });
  await svc.from("lesson_questions").update({ status: "respondida" }).eq("id", q.id);
  await notify([q.user_id], "Sua dúvida foi respondida", body.slice(0, 120), `/cursos/${q.course_id}/aula/${q.lesson_id}`);
  revalidatePath("/equipe/duvidas");
  return "Resposta enviada.";
}

async function followupImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const uid = String(fd.get("userId"));
  await assertCanFollow(v, uid);
  const note = String(fd.get("note") || "").trim();
  const message = String(fd.get("message") || "").trim();
  if (!note && !message) throw new Error("Escreva uma nota ou uma mensagem.");
  if (note) await admin().from("followup_notes").insert({ user_id: uid, author_id: v.id, body: note.slice(0, 4000) });
  if (message) await notify([uid], `Mensagem de ${v.name}`, message.slice(0, 500), "/painel");
  revalidatePath("/equipe/acompanhamento");
  return message ? "Mensagem enviada à participante." : "Nota registrada.";
}

export const reviewSubmission = act(reviewSubmissionImpl);
export const returnForImprovement = act(returnForImprovementImpl);
export const grantAttempt = act(grantAttemptImpl);
export const answerQuestion = act(answerQuestionImpl);
export const followup = act(followupImpl);
