import "server-only";
import { admin } from "./db";
import { allLessons, requirements, type CourseVersion } from "./learning";

/** Recalcula o estado da matrícula a partir dos registros (fonte única de verdade). */
export async function recompute(enrollmentId: string) {
  const svc = admin();
  const { data: e } = await svc.from("enrollments").select("*").eq("id", enrollmentId).single();
  if (!e) return null;
  const { data: v } = await svc.from("course_versions").select("*").eq("course_id", e.course_id).eq("version", e.course_version).single<CourseVersion>();
  const { data: prog } = await svc.from("lesson_progress").select("lesson_id,status").eq("enrollment_id", e.id);
  const { data: subs } = await svc.from("submissions").select("status,score,created_at").eq("enrollment_id", e.id).eq("kind", "pratica").order("created_at", { ascending: false }).limit(1);
  const ids = new Set(allLessons(v!.content).map((l) => l.id));
  const done = (prog || []).filter((p) => p.status === "concluida" && ids.has(p.lesson_id)).length;
  const r = requirements({
    lessonsDone: done, lessonsTotal: ids.size, bestScore: e.best_score, passingScore: v!.passing_score,
    practice: subs?.[0] ? { status: subs[0].status, score: subs[0].score } : null,
  });
  if (e.status !== "finalizado") {
    const status = r.met ? "requisitos_cumpridos" : "em_andamento";
    await svc.from("enrollments").update({
      status, updated_at: new Date().toISOString(),
      requirements_met_at: r.met ? e.requirements_met_at || new Date().toISOString() : null,
    }).eq("id", e.id);
  }
  return r;
}

/** Carrega matrícula da própria usuária (verificação explícita de dono). */
export async function ownEnrollment(userId: string, enrollmentId: string) {
  const svc = admin();
  const { data: e } = await svc.from("enrollments").select("*").eq("id", enrollmentId).eq("user_id", userId).maybeSingle();
  if (!e) throw new Error("Matrícula não encontrada nesta conta.");
  const { data: v } = await svc.from("course_versions").select("*").eq("course_id", e.course_id).eq("version", e.course_version).single<CourseVersion>();
  return { e, v: v! };
}

/** Registra que a aula foi aberta (para "continuar de onde parou"). */
export async function touchLesson(userId: string, enrollmentId: string, lessonId: string) {
  const svc = admin();
  await svc.from("lesson_progress").upsert(
    { enrollment_id: enrollmentId, user_id: userId, lesson_id: lessonId, updated_at: new Date().toISOString() },
    { onConflict: "enrollment_id,lesson_id", ignoreDuplicates: true },
  );
  await svc.from("enrollments").update({ last_lesson_id: lessonId, updated_at: new Date().toISOString() }).eq("id", enrollmentId).eq("user_id", userId);
}

