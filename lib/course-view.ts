import "server-only";
import { notFound } from "next/navigation";
import { db } from "./db";
import { allLessons, requirements, type CourseVersion } from "./learning";

/** Dados do curso para a usuária atual — leituras via RLS. */
export async function courseForViewer(courseId: string, userId: string) {
  const conn = await db();
  const { data: course } = await conn.from("courses").select("*").eq("id", courseId).maybeSingle();
  if (!course) notFound();
  const { data: enrollment } = await conn.from("enrollments").select("*").eq("course_id", courseId).eq("user_id", userId).maybeSingle();
  const versionNo = enrollment?.course_version ?? course.published_version;
  if (!versionNo) notFound();
  const { data: version } = await conn.from("course_versions").select("*").eq("course_id", courseId).eq("version", versionNo).maybeSingle<CourseVersion>();
  if (!version) notFound();
  let progress: Record<string, string> = {};
  let attempts: { score: number; passed: boolean; created_at: string; feedback: { id: string; correct: boolean; explanation: string }[] }[] = [];
  let submissions: Record<string, any>[] = [];
  let cert: Record<string, any> | null = null;
  if (enrollment) {
    const [p, a, s, c] = await Promise.all([
      conn.from("lesson_progress").select("lesson_id,status").eq("enrollment_id", enrollment.id),
      conn.from("quiz_attempts").select("score,passed,created_at,feedback").eq("enrollment_id", enrollment.id).order("created_at", { ascending: false }),
      conn.from("submissions").select("*").eq("enrollment_id", enrollment.id).eq("kind", "pratica").order("created_at", { ascending: false }),
      conn.from("certification_requests").select("*").eq("enrollment_id", enrollment.id).maybeSingle(),
    ]);
    progress = Object.fromEntries((p.data || []).map((x) => [x.lesson_id, x.status]));
    attempts = (a.data as typeof attempts) || [];
    submissions = s.data || [];
    cert = c.data;
  }
  const lessons = allLessons(version.content);
  const done = lessons.filter((l) => progress[l.id] === "concluida").length;
  const last = submissions[0];
  const req = requirements({
    lessonsDone: done, lessonsTotal: lessons.length, bestScore: enrollment?.best_score || 0, passingScore: version.passing_score,
    practice: last ? { status: last.status, score: last.score } : null,
  });
  const newer = enrollment && course.published_version && course.published_version > enrollment.course_version;
  return { course, version, enrollment, progress, attempts, submissions, cert, lessons, done, req, newer };
}
