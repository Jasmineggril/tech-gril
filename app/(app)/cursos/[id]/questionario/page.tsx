import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { courseForViewer } from "@/lib/course-view";
import { attemptsLeft } from "@/lib/learning";
import { fmtDateTime } from "@/lib/format";
import { QuizForm } from "@/components/QuizForm";
import { submitQuiz } from "../../actions";

export default async function Questionario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const d = await courseForViewer(id, v.id);
  if (!d.enrollment) redirect(`/cursos/${id}`);
  const left = attemptsLeft(d.version.max_attempts, d.enrollment.extra_attempts, d.attempts.length);
  const passed = d.enrollment.best_score >= d.version.passing_score;
  return (
    <div className="stack" style={{ maxWidth: 820 }}>
      <nav className="small"><a href={`/cursos/${id}`}>← {d.course.title}</a></nav>
      <header className="page-head">
        <h1>Questionário</h1>
        <p>Nota mínima: {d.version.passing_score}. Tentativas restantes: <strong>{left}</strong> de {d.version.max_attempts + d.enrollment.extra_attempts}. A correção é feita no servidor e vale sua melhor nota.</p>
      </header>
      {passed && <p className="alert ok">Você já alcançou a nota mínima (melhor nota: {d.enrollment.best_score}). Pode refazer para praticar, se ainda tiver tentativas.</p>}
      {left === 0 && !passed && <p className="alert warn">Suas tentativas acabaram. Revise as aulas e peça à sua mentora para liberar uma nova tentativa — isso é normal no processo de aprendizagem.</p>}
      <section className="card">
        <QuizForm action={submitQuiz} questions={d.version.content.questions} enrollmentId={d.enrollment.id} retry={passed} disabled={left === 0} />
      </section>
      {d.attempts.length > 0 && (
        <section className="card">
          <h2>Histórico de tentativas</h2>
          <ul className="list">{d.attempts.map((a, i) => <li key={i} className="row between"><span>{fmtDateTime(a.created_at)}</span><span className={`badge ${a.passed ? "ok" : "warn"}`}>Nota {a.score}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
