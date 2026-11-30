import "server-only";
import { db } from "./db";
import { allLessons, requirements, type CourseVersion } from "./learning";

export type CourseState = {
  id: string; enrollmentId: string; title: string; status: string; pct: number;
  nextLesson: { id: string; title: string } | null; lessonsDone: number; lessonsTotal: number;
  quizPassed: boolean; bestScore: number; passing: number;
  practice: { status: string; score: number | null; feedback: string; reviewed_at: string | null } | null;
  reqMet: boolean; cert: { status: string; pending_note: string } | null;
};

/** Estado de aprendizagem de uma pessoa (leituras via RLS). */
export async function learningState(userId: string): Promise<CourseState[]> {
  const conn = await db();
  const { data: ens } = await conn.from("enrollments").select("*, courses(title)").eq("user_id", userId).order("updated_at", { ascending: false });
  if (!ens?.length) return [];
  const ids = ens.map((e) => e.id);
  const [{ data: vers }, { data: prog }, { data: subs }, { data: certs }] = await Promise.all([
    conn.from("course_versions").select("course_id,version,content,passing_score").in("course_id", ens.map((e) => e.course_id)),
    conn.from("lesson_progress").select("enrollment_id,lesson_id,status").in("enrollment_id", ids),
    conn.from("submissions").select("enrollment_id,status,score,feedback,reviewed_at,created_at").in("enrollment_id", ids).eq("kind", "pratica").order("created_at", { ascending: false }),
    conn.from("certification_requests").select("enrollment_id,status,pending_note").in("enrollment_id", ids),
  ]);
  return ens.map((e) => {
    const v = (vers || []).find((x) => x.course_id === e.course_id && x.version === e.course_version) as CourseVersion | undefined;
    const lessons = v ? allLessons(v.content) : [];
    const doneSet = new Set((prog || []).filter((p) => p.enrollment_id === e.id && p.status === "concluida").map((p) => p.lesson_id));
    const done = lessons.filter((l) => doneSet.has(l.id)).length;
    const lastLesson = lessons.find((l) => l.id === e.last_lesson_id && !doneSet.has(l.id));
    const next = lastLesson || lessons.find((l) => !doneSet.has(l.id)) || null;
    const sub = (subs || []).find((s) => s.enrollment_id === e.id) || null;
    const passing = v?.passing_score ?? 70;
    const r = requirements({ lessonsDone: done, lessonsTotal: lessons.length, bestScore: e.best_score, passingScore: passing, practice: sub ? { status: sub.status, score: sub.score } : null });
    const okCount = r.items.filter((i) => i.ok).length;
    return {
      id: e.course_id, enrollmentId: e.id, title: (e as any).courses?.title || e.course_id, status: e.status,
      pct: Math.round((okCount / r.items.length) * 100),
      nextLesson: next ? { id: next.id, title: next.title } : null, lessonsDone: done, lessonsTotal: lessons.length,
      quizPassed: e.best_score >= passing, bestScore: e.best_score, passing,
      practice: sub ? { status: sub.status, score: sub.score, feedback: sub.feedback, reviewed_at: sub.reviewed_at } : null,
      reqMet: r.met, cert: (certs || []).find((c) => c.enrollment_id === e.id) || null,
    };
  });
}

export function nextActions(cs: CourseState[]) {
  const out: { icon: string; title: string; detail: string; href: string }[] = [];
  for (const c of cs) {
    if (c.status === "finalizado") continue;
    if (c.practice?.status === "refazer") out.push({ icon: "✏️", title: `Ajustar a atividade de ${c.title}`, detail: "A equipe pediu ajustes. Veja o feedback e reenvie.", href: `/cursos/${c.id}/pratica` });
    else if (c.nextLesson) out.push({ icon: "📖", title: `Continuar: ${c.nextLesson.title}`, detail: `${c.title} · ${c.lessonsDone}/${c.lessonsTotal} aulas concluídas`, href: `/cursos/${c.id}/aula/${c.nextLesson.id}` });
    else if (!c.quizPassed) out.push({ icon: "📝", title: `Fazer o questionário de ${c.title}`, detail: `Nota mínima ${c.passing}`, href: `/cursos/${c.id}/questionario` });
    else if (!c.practice) out.push({ icon: "📤", title: `Entregar a atividade prática de ${c.title}`, detail: "Último passo antes da correção.", href: `/cursos/${c.id}/pratica` });
    else if (c.reqMet && !c.cert) out.push({ icon: "🎓", title: `Solicitar validação de ${c.title}`, detail: "Você cumpriu os requisitos!", href: "/certificacao" });
    else if (c.cert?.status === "pendencias") out.push({ icon: "⚠️", title: `Resolver pendências da certificação de ${c.title}`, detail: c.cert.pending_note, href: "/certificacao" });
  }
  return out;
}
