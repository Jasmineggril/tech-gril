import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { courseForViewer } from "@/lib/course-view";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { signedUrl } from "@/lib/ops";
import { DraftBox } from "@/components/DraftBox";
import { Form } from "@/components/Form";
import { submitPractice } from "../../actions";

export default async function Pratica({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const d = await courseForViewer(id, v.id);
  if (!d.enrollment) redirect(`/cursos/${id}`);
  const conn = await db();
  const key = `pratica:${d.enrollment.id}`;
  const { data: draft } = await conn.from("drafts").select("content,updated_at").eq("user_id", v.id).eq("key", key).maybeSingle();
  const last = d.submissions[0];
  const canSubmit = !last || last.status === "refazer";
  const files = await Promise.all(d.submissions.map((s) => (s.file_path ? signedUrl(s.file_path) : Promise.resolve(""))));
  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <nav className="small"><a href={`/cursos/${id}`}>← {d.course.title}</a></nav>
      <header className="page-head"><h1>Atividade prática</h1></header>
      <section className="card">
        <h2>Enunciado</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{d.version.content.practicePrompt}</p>
        <h3>Critérios de avaliação</h3>
        <ul>{d.version.content.criteria.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className="small muted">Nota mínima: {d.version.passing_score}. Se a equipe pedir ajustes, você pode reenviar.</p>
      </section>
      {canSubmit ? (
        <section className="card">
          <h2>{last ? `Nova entrega (tentativa ${last.attempt + 1})` : "Sua entrega"}</h2>
          <Form action={submitPractice} submit="Entregar atividade" pending="Enviando…">
            <input type="hidden" name="enrollmentId" value={d.enrollment.id} />
            <DraftBox draftKey={key} name="content" initial={draft?.content || ""} initialSavedAt={draft?.updated_at} label="Texto da entrega" rows={12} minChars={80} hint="Salvo automaticamente como rascunho. Pode ser feito offline e enviado depois." />
            <div className="field"><label htmlFor="link">Link (opcional)</label><input id="link" name="link" type="url" placeholder="https://" /><p className="hint">Repositório, página publicada, apresentação…</p></div>
            <div className="field"><label htmlFor="file">Arquivo (opcional, até 5 MB)</label><input id="file" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.py,.js,.html,.css,.zip,.docx,.pptx" /><p className="hint">PDF, imagem, código, ZIP, DOCX ou PPTX. Não envie fotos de pessoas sem autorização.</p></div>
          </Form>
        </section>
      ) : (
        <p className="alert info">{last.status === "corrigida" ? "Sua atividade foi corrigida." : "Sua entrega está aguardando correção. Você será notificada quando houver feedback."}</p>
      )}
      {d.submissions.length > 0 && (
        <section className="card">
          <h2>Histórico de entregas</h2>
          <ul className="list">
            {d.submissions.map((s, i) => (
              <li key={s.id}>
                <p className="row"><strong>Tentativa {s.attempt}</strong><span className="small muted">{fmtDateTime(s.created_at)}</span><span className={`badge ${s.status === "corrigida" ? "ok" : s.status === "refazer" ? "warn" : "info"}`}>{label(s.status)}</span>{s.score !== null && <span className="badge outline">Nota {s.score}</span>}</p>
                {s.content && <details><summary>Ver texto entregue</summary><p style={{ whiteSpace: "pre-wrap" }}>{s.content}</p></details>}
                {s.link_url && <p className="small">Link: <a href={s.link_url} rel="noopener noreferrer" target="_blank">{s.link_url}</a></p>}
                {files[i] && <p className="small">Arquivo: <a href={files[i]}>{s.file_name}</a></p>}
                {s.feedback && <p className="alert info small"><strong>Feedback da equipe ({fmtDateTime(s.reviewed_at)}):</strong> {s.feedback}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
