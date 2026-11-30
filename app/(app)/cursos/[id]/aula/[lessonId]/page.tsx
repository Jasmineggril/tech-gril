import { notFound, redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { courseForViewer } from "@/lib/course-view";
import { touchLesson } from "@/lib/enrollment";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { DraftBox } from "@/components/DraftBox";
import { Form } from "@/components/Form";
import { PrintButton } from "@/components/PrintButton";
import { ReadingProgress } from "@/components/ReadingProgress";
import { askAssistant, askQuestion, completeLesson } from "../../../actions";
import { StudyAssistant } from "@/components/StudyAssistant";

export default async function Aula({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await params;
  const v = await requireViewer();
  const d = await courseForViewer(id, v.id);
  if (!d.enrollment) redirect(`/cursos/${id}`);
  const idx = d.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) notFound();
  const lesson = d.lessons[idx];
  const mod = d.version.content.modules.find((m) => m.lessons.some((l) => l.id === lessonId))!;
  await touchLesson(v.id, d.enrollment.id, lessonId);
  const conn = await db();
  const key = `exercicio:${d.enrollment.id}:${lessonId}`;
  const [{ data: draft }, { data: questions }] = await Promise.all([
    conn.from("drafts").select("content,updated_at").eq("user_id", v.id).eq("key", key).maybeSingle(),
    conn.from("lesson_questions").select("id,body,created_at,user_id,status,profiles(full_name,social_name),lesson_answers(id,body,created_at,profiles(full_name,social_name,role))").eq("course_id", id).eq("lesson_id", lessonId).order("created_at", { ascending: false }).limit(30),
  ]);
  const done = d.progress[lessonId] === "concluida";
  const prev = d.lessons[idx - 1], next = d.lessons[idx + 1];
  return (
    <article className="stack">
      <ReadingProgress />
      <nav className="small row between no-print">
        <a href={`/cursos/${id}`}>← {d.course.title}</a>
        <PrintButton label="Imprimir aula" />
      </nav>
      <header className="page-head">
        <p className="eyebrow">{mod.title} · Aula {idx + 1} de {d.lessons.length}</p>
        <h1>{lesson.title}</h1>
        <div className="row">
          <span className={`badge ${done ? "ok" : "info"}`}>{done ? "Aula concluída" : "Em estudo"}</span>
          <span className="small muted">{d.done} de {d.lessons.length} aulas concluídas</span>
        </div>
        <div className="progress" style={{ marginTop: ".5rem", maxWidth: 360 }} role="progressbar" aria-valuenow={d.done} aria-valuemin={0} aria-valuemax={d.lessons.length} aria-label="Aulas concluídas no curso"><span style={{ width: `${(d.done / d.lessons.length) * 100}%` }} /></div>
      </header>
      <section className="card"><div className="lesson-body">{lesson.body}</div></section>
      <section className="card">
        <h2>Exercício</h2>
        <p>{lesson.exercise}</p>
        <form>
          <DraftBox draftKey={key} name="exercise" initial={draft?.content || ""} initialSavedAt={draft?.updated_at} label="Suas anotações e respostas (salvas automaticamente)" hint="Você pode fazer no papel e registrar aqui depois. O rascunho fica salvo na sua conta." />
        </form>
        <p className="small muted">Exercícios de código podem ser testados no <a href="/laboratorio">Laboratório</a>.</p>
      </section>
      <section className="lesson-actions no-print" aria-label="Ações da aula">
        {prev ? <a className="btn ghost small" href={`/cursos/${id}/aula/${prev.id}`} aria-label={`Aula anterior: ${prev.title}`}>←<span className="hide-sm"> Anterior</span></a> : <span />}
        <Form action={completeLesson} submit={done ? "Desmarcar" : "✓ Concluir aula"} pending="Salvando…" secondary={done} inline>
          <input type="hidden" name="enrollmentId" value={d.enrollment.id} />
          <input type="hidden" name="lessonId" value={lessonId} />
          {done && <input type="hidden" name="undo" value="1" />}
        </Form>
        {next
          ? <a className={`btn small${done ? "" : " ghost"}`} href={`/cursos/${id}/aula/${next.id}`} aria-label={`Próxima aula: ${next.title}`}><span className="hide-sm">Próxima </span>→</a>
          : <a className={`btn small${done ? "" : " ghost"}`} href={`/cursos/${id}/questionario`}>Questionário →</a>}
      </section>
      <section className="card no-print">
        <h2>Dúvidas sobre esta aula</h2>
        <StudyAssistant action={askAssistant} enrollmentId={d.enrollment.id} lessonId={lessonId} />
        <h3 style={{ marginTop: "1.25rem" }}>Pergunte à equipe</h3>
        <Form action={askQuestion} submit="Enviar dúvida" reset>
          <input type="hidden" name="enrollmentId" value={d.enrollment.id} />
          <input type="hidden" name="lessonId" value={lessonId} />
          <div className="field"><label htmlFor="q-body">Qual é a sua dúvida?</label><textarea id="q-body" name="body" required minLength={5} maxLength={4000} style={{ minHeight: 90 }} /></div>
          {d.enrollment.cohort_id && <label className="check"><input type="checkbox" name="share" defaultChecked /> Compartilhar com minha turma (colegas podem ajudar)</label>}
        </Form>
        <ul className="list" style={{ marginTop: "1rem" }}>
          {(questions || []).map((q: any) => (
            <li key={q.id}>
              <p style={{ margin: 0 }}><strong>{q.user_id === v.id ? "Você" : q.profiles?.social_name || q.profiles?.full_name || "Colega"}</strong> <span className="small muted">· {fmtDateTime(q.created_at)}</span></p>
              <p style={{ whiteSpace: "pre-wrap" }}>{q.body}</p>
              {(q.lesson_answers || []).map((a: any) => (
                <div key={a.id} className="alert info small"><strong>{a.profiles?.social_name || a.profiles?.full_name}</strong>{a.profiles?.role !== "participante" ? " (equipe)" : ""}: <span style={{ whiteSpace: "pre-wrap" }}>{a.body}</span></div>
              ))}
            </li>
          ))}
          {!questions?.length && <li className="muted small">Nenhuma dúvida registrada ainda.</li>}
        </ul>
      </section>
    </article>
  );
}
