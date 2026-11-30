import { requireViewer } from "@/lib/auth";
import { courseForViewer } from "@/lib/course-view";
import { fmtDate, label } from "@/lib/format";
import { attemptsLeft } from "@/lib/learning";
import { Requirements } from "@/components/Requirements";
import { enroll } from "../actions";
import { SubmitButton } from "@/components/SubmitButton";

export default async function Curso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const d = await courseForViewer(id, v.id);
  const { course, version: ver, enrollment: e } = d;
  const c = ver.content;
  const last = d.submissions[0];
  const left = e ? attemptsLeft(ver.max_attempts, e.extra_attempts, d.attempts.length) : ver.max_attempts;
  return (
    <div className="stack">
      <nav className="small"><a href="/cursos">← Cursos</a></nav>
      <header className="page-head">
        <p className="eyebrow">{course.track}</p>
        <h1>{course.title}</h1>
        <p>{c.summary}</p>
        <p className="row small">
          <span className="badge outline">Nível: {c.level}</span>
          {(course.audiences || []).length > 0 && <span className="badge outline">Público recomendado: {(course.audiences || []).map((a: string) => ({ fundamental_ii: "Ensino Fundamental II", medio: "Ensino Médio", universitaria: "Graduação", comunidade: "Professoras e comunidade" } as Record<string, string>)[a]).join(", ")}</span>}
          <span className="badge outline">Carga horária {ver.hours_status === "proposta" ? "proposta" : "aprovada"}: {Number(ver.hours)} h</span>
          <span className="badge outline">Versão {ver.version}</span>
          {ver.status !== "publicada" && <span className="badge warn">{label(ver.status)}</span>}
          {e && <span className={`badge ${e.status === "em_andamento" ? "info" : "ok"}`}>{label(e.status)}</span>}
        </p>
      </header>
      {ver.hours_status === "proposta" && <p className="alert warn small">A carga horária e os critérios deste curso são <strong>propostas em validação pedagógica</strong>. Não representam reconhecimento institucional de horas.</p>}
      {d.newer && <p className="alert info small">Há uma versão mais nova deste curso. Você continua na versão {e!.course_version}, em que se matriculou; seu histórico é preservado.</p>}

      <div className="grid g2">
        <section className="card">
          <h2>Apresentação</h2>
          <p>{c.intro}</p>
          <h3>Objetivos</h3>
          <ul>{c.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
          <h3>Competências desenvolvidas</h3>
          <p className="row">{c.competencies.map((o) => <span key={o} className="badge">{o}</span>)}</p>
          <h3>Pré-requisitos</h3>
          <p>{c.prerequisites}</p>
          <p className="small muted">Responsável pelo conteúdo: {ver.owner_name || "a definir"} · versão {ver.version} de {fmtDate(ver.created_at)}</p>
        </section>
        <section className="card">
          <h2>Critérios de conclusão</h2>
          {e ? <Requirements items={d.req.items} /> : (
            <ul>
              <li>Concluir todas as aulas</li>
              <li>Questionário com nota mínima {ver.passing_score} ({ver.max_attempts} tentativas)</li>
              <li>Entregar a atividade prática</li>
              <li>Atividade prática corrigida com nota mínima {ver.passing_score}</li>
            </ul>
          )}
          {!e && (
            <form action={enroll as unknown as (fd: FormData) => void}>
              <input type="hidden" name="courseId" value={course.id} />
              <SubmitButton pending="Matriculando…" disabled={ver.status !== "publicada"}>Matricular-me neste curso</SubmitButton>
            </form>
          )}
          {e && d.req.met && (
            <p className="alert ok">Você concluiu o curso! {d.cert ? <>Acompanhe a <a href="/certificacao">certificação</a>.</> : <>Agora você pode <a href="/certificacao">solicitar a validação para certificação</a>.</>}</p>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Aulas</h2>
        {c.modules.map((m, mi) => (
          <div key={m.id} style={{ marginBottom: "1rem" }}>
            <h3>Módulo {mi + 1}: {m.title}</h3>
            <ol className="list">
              {m.lessons.map((l) => {
                const st = d.progress[l.id];
                return (
                  <li key={l.id} className="row between">
                    {e ? <a href={`/cursos/${course.id}/aula/${l.id}`}>{l.id === e.last_lesson_id && st !== "concluida" ? "▶ " : ""}{l.title}</a> : <span>{l.title}</span>}
                    <span className={`badge ${st === "concluida" ? "ok" : st ? "info" : "outline"}`}>{st === "concluida" ? "Aula concluída" : st ? "Iniciada" : "Não iniciada"}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>

      {e && (
        <div className="grid g2">
          <section className="card">
            <h2>Questionário</h2>
            <p className="small">{c.questions.length} questões · nota mínima {ver.passing_score} · tentativas restantes: {left}</p>
            <p>Melhor nota: <strong>{e.best_score}</strong> {e.best_score >= ver.passing_score ? <span className="badge ok">Nota mínima alcançada</span> : null}</p>
            <a className="btn secondary" href={`/cursos/${course.id}/questionario`}>{d.attempts.length ? "Ver resultado / nova tentativa" : "Responder questionário"}</a>
          </section>
          <section className="card">
            <h2>Atividade prática</h2>
            {last ? (
              <p>Situação: <span className={`badge ${last.status === "corrigida" ? "ok" : last.status === "refazer" ? "warn" : "info"}`}>{label(last.status)}</span>{last.score !== null && <> · nota {last.score}</>}</p>
            ) : <p className="small">Ainda não entregue.</p>}
            {last?.feedback && <p className="alert info small"><strong>Feedback:</strong> {last.feedback}</p>}
            <a className="btn secondary" href={`/cursos/${course.id}/pratica`}>{last ? "Abrir atividade" : "Fazer a atividade"}</a>
          </section>
        </div>
      )}
    </div>
  );
}
