"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actor } from "@/lib/auth";
import { admin } from "@/lib/db";
import { allLessons, attemptsLeft, gradeQuiz, type AnswerKeys } from "@/lib/learning";
import { ownEnrollment, recompute } from "@/lib/enrollment";
import { notify, safeUrl, storeUpload, teamOf } from "@/lib/ops";

export async function enroll(fd: FormData) {
  const v = await actor();
  const courseId = String(fd.get("courseId") || "");
  const svc = admin();
  const { data: c } = await svc.from("courses").select("id,published_version").eq("id", courseId).maybeSingle();
  if (!c?.published_version) throw new Error("Este curso ainda não está disponível.");
  const { data: existing } = await svc.from("enrollments").select("id").eq("user_id", v.id).eq("course_id", courseId).maybeSingle();
  if (!existing) {
    const { data: cm } = await svc.from("cohort_members").select("cohort_id").eq("user_id", v.id).eq("member_role", "participante").limit(1);
    const { error } = await svc.from("enrollments").insert({ user_id: v.id, course_id: courseId, course_version: c.published_version, cohort_id: cm?.[0]?.cohort_id || null });
    if (error && !/duplicate/.test(error.message)) throw new Error("Não foi possível registrar a matrícula.");
  }
  revalidatePath("/cursos");
  redirect(`/cursos/${courseId}`);
}

async function completeLessonImpl(fd: FormData) {
  const v = await actor();
  const { e, v: ver } = await ownEnrollment(v.id, String(fd.get("enrollmentId")));
  const lessonId = String(fd.get("lessonId"));
  if (!allLessons(ver.content).some((l) => l.id === lessonId)) throw new Error("Aula inválida para esta versão do curso.");
  const undo = fd.get("undo") === "1";
  await admin().from("lesson_progress").upsert({
    enrollment_id: e.id, user_id: v.id, lesson_id: lessonId,
    status: undo ? "iniciada" : "concluida", completed_at: undo ? null : new Date().toISOString(), updated_at: new Date().toISOString(),
  }, { onConflict: "enrollment_id,lesson_id" });
  await recompute(e.id);
  revalidatePath(`/cursos/${e.course_id}`, "layout");
  return undo ? "Aula marcada como não concluída." : "Aula concluída e salva.";
}

async function submitQuizImpl(fd: FormData) {
  const v = await actor();
  const { e, v: ver } = await ownEnrollment(v.id, String(fd.get("enrollmentId")));
  const svc = admin();
  if (e.best_score >= ver.passing_score && fd.get("retry") !== "1") throw new Error("Você já alcançou a nota mínima neste questionário.");
  const { count } = await svc.from("quiz_attempts").select("*", { count: "exact", head: true }).eq("enrollment_id", e.id);
  if (attemptsLeft(ver.max_attempts, e.extra_attempts, count || 0) <= 0)
    throw new Error("Você usou todas as tentativas. Fale com sua mentora para revisar o conteúdo e liberar uma nova tentativa.");
  const answers = ver.content.questions.map((_, i) => {
    const raw = fd.get(`q${i}`);
    return raw === null ? -1 : Number(raw);
  });
  const { data: keyRow } = await svc.from("course_answer_keys").select("keys").eq("course_id", e.course_id).eq("version", e.course_version).single();
  const { score, feedback } = gradeQuiz(ver.content, keyRow!.keys as AnswerKeys, answers);
  const passed = score >= ver.passing_score;
  await svc.from("quiz_attempts").insert({ enrollment_id: e.id, user_id: v.id, course_version: e.course_version, answers, score, passed, feedback });
  await svc.from("enrollments").update({ best_score: Math.max(e.best_score, score), attempts: (count || 0) + 1, updated_at: new Date().toISOString() }).eq("id", e.id);
  await recompute(e.id);
  revalidatePath(`/cursos/${e.course_id}`, "layout");
  return { message: passed ? `Nota ${score}. Você alcançou a nota mínima (${ver.passing_score})!` : `Nota ${score}. A nota mínima é ${ver.passing_score}. Revise as aulas indicadas e tente novamente.`, data: { score, passed, feedback } };
}

async function submitPracticeImpl(fd: FormData) {
  const v = await actor();
  const { e } = await ownEnrollment(v.id, String(fd.get("enrollmentId")));
  const svc = admin();
  const { data: last } = await svc.from("submissions").select("*").eq("enrollment_id", e.id).eq("kind", "pratica").order("created_at", { ascending: false }).limit(1);
  const prev = last?.[0];
  if (prev && ["entregue", "em_correcao"].includes(prev.status)) throw new Error("Sua entrega anterior ainda está aguardando correção.");
  if (prev && prev.status === "corrigida") throw new Error("Sua atividade já foi corrigida. Se quiser melhorar a nota, peça à mentora para devolvê-la para ajustes.");
  const content = String(fd.get("content") || "").trim();
  const link = safeUrl(fd.get("link"));
  const file = await storeUpload(fd.get("file") as File | null, `entregas/${v.id}`);
  if (content.length < 80 && !link && !file) throw new Error("Escreva sua entrega (mínimo de 80 caracteres) ou anexe um link/arquivo com uma breve descrição.");
  if (content.length > 30000) throw new Error("O texto está muito longo (máximo 30.000 caracteres).");
  const { error } = await svc.from("submissions").insert({
    enrollment_id: e.id, user_id: v.id, kind: "pratica", attempt: (prev?.attempt || 0) + 1,
    content, link_url: link, file_path: file?.path || "", file_name: file?.name || "", status: "entregue",
  });
  if (error) throw new Error("Não foi possível registrar a entrega.");
  await svc.from("drafts").delete().eq("user_id", v.id).eq("key", `pratica:${e.id}`);
  const team = await teamOf(v.id);
  await notify(team.mentors.length ? team.mentors : team.coords, "Nova entrega para correção", `${v.name} — ${e.course_id}`, "/equipe/entregas");
  await recompute(e.id);
  revalidatePath(`/cursos/${e.course_id}`, "layout");
  return "Atividade entregue! Você receberá o feedback aqui e nas notificações.";
}

async function askQuestionImpl(fd: FormData) {
  const v = await actor();
  const { e, v: ver } = await ownEnrollment(v.id, String(fd.get("enrollmentId")));
  const lessonId = String(fd.get("lessonId"));
  if (!allLessons(ver.content).some((l) => l.id === lessonId)) throw new Error("Aula inválida.");
  const body = String(fd.get("body") || "").trim();
  if (body.length < 5) throw new Error("Escreva sua dúvida com um pouco mais de detalhe.");
  const share = fd.get("share") === "on";
  const { error } = await admin().from("lesson_questions").insert({ user_id: v.id, course_id: e.course_id, lesson_id: lessonId, cohort_id: share ? e.cohort_id : null, body: body.slice(0, 4000) });
  if (error) throw new Error("Não foi possível enviar a dúvida.");
  const team = await teamOf(v.id);
  await notify(team.mentors.length ? team.mentors : team.coords, "Nova dúvida em aula", body.slice(0, 120), "/equipe/duvidas");
  revalidatePath(`/cursos/${e.course_id}/aula/${lessonId}`);
  return "Dúvida enviada para a equipe.";
}

export const completeLesson = act(completeLessonImpl);
export const submitQuiz = act(submitQuizImpl);
export const submitPractice = act(submitPracticeImpl);
export const askQuestion = act(askQuestionImpl);

// ── Assistente de estudos (Neon AI Gateway)
import { AI_DAILY_LIMIT, AI_MODEL, AiUnavailable, chat } from "@/lib/ai";
async function askAssistantImpl(fd: FormData) {
  const v = await actor();
  const { e, v: ver } = await ownEnrollment(v.id, String(fd.get("enrollmentId")));
  const lessonId = String(fd.get("lessonId"));
  const lesson = allLessons(ver.content).find((l) => l.id === lessonId);
  if (!lesson) throw new Error("Aula inválida.");
  const question = String(fd.get("question") || "").trim().slice(0, 1200);
  if (question.length < 5) throw new Error("Escreva sua pergunta com um pouco mais de detalhe.");
  const svc = admin();
  const since = new Date(Date.now() - 86400000).toISOString();
  const { count } = await svc.from("ai_usage").select("*", { count: "exact", head: true }).eq("user_id", v.id).gte("created_at", since);
  if ((count || 0) >= AI_DAILY_LIMIT) throw new Error(`Você usou as ${AI_DAILY_LIMIT} perguntas de hoje. Envie a dúvida para a equipe no campo abaixo.`);
  const system = `Você é a assistente de estudos do programa TECH GIRL – Códigos que Incluem (UnDF), que forma meninas e mulheres em tecnologia.
Responda em português do Brasil, com linguagem acolhedora, clara e respeitosa, adequada a adolescentes e adultas.
Explique conceitos e dê exemplos curtos. NÃO entregue a solução pronta de exercícios, questionários ou da atividade prática: oriente o raciocínio com perguntas e dicas.
Baseie-se no conteúdo da aula abaixo; se a pergunta fugir do tema ou exigir decisão da equipe (notas, prazos, certificação, problemas pessoais), oriente a falar com a mentora ou usar "Pedir ajuda".
Nunca peça dados pessoais. Responda em no máximo 8 frases.

Curso: ${ver.content.summary}
Aula: ${lesson.title}
Conteúdo da aula:
${lesson.body.slice(0, 6000)}
Exercício da aula: ${lesson.exercise.slice(0, 1500)}`;
  try {
    const answer = await chat([{ role: "system", content: system }, { role: "user", content: question }]);
    await svc.from("ai_usage").insert({ user_id: v.id, course_id: e.course_id, lesson_id: lessonId, model: AI_MODEL, ok: true });
    return { message: "Resposta gerada.", data: { answer } };
  } catch (err) {
    await svc.from("ai_usage").insert({ user_id: v.id, course_id: e.course_id, lesson_id: lessonId, model: AI_MODEL, ok: false });
    if (err instanceof AiUnavailable) throw err;
    throw new Error("O assistente não respondeu agora. Tente de novo ou envie a dúvida para a equipe.");
  }
}
export const askAssistant = act(askAssistantImpl);
