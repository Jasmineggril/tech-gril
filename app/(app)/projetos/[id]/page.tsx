import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate, fmtDateTime, label } from "@/lib/format";
import { signedUrl } from "@/lib/ops";
import { Form } from "@/components/Form";
import { addTask, deliver, toggleTask } from "../actions";

const STAGES = ["proposta", "ideacao", "desenvolvimento", "validacao", "apresentado"];

export default async function Projeto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const conn = await db();
  const { data: p } = await conn.from("projects").select("*, mentor:profiles!projects_mentor_id_fkey(full_name,social_name)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: members }, { data: tasks }, { data: subs }] = await Promise.all([
    conn.from("project_members").select("user_id, profiles(full_name,social_name)").eq("project_id", id),
    conn.from("project_tasks").select("*").eq("project_id", id).order("created_at"),
    conn.from("submissions").select("*").eq("project_id", id).order("created_at", { ascending: false }),
  ]);
  const files = await Promise.all((subs || []).map((s) => (s.file_path ? signedUrl(s.file_path) : Promise.resolve(""))));
  const si = STAGES.indexOf(p.stage);
  return (
    <div className="stack">
      <nav className="small"><a href="/projetos">← Projetos</a></nav>
      <header className="page-head"><h1>{p.title}</h1><p>{p.description}</p>{p.objectives && <p className="small"><strong>Objetivos:</strong> {p.objectives}</p>}{p.repository_url && <p className="small"><strong>Repositório:</strong> <a href={p.repository_url} target="_blank" rel="noopener noreferrer">{p.repository_url}</a></p>}<p className="row"><span className="badge">{label(p.status)}</span>{p.mentor && <span className="badge outline">Orientação: {(p as any).mentor.social_name || (p as any).mentor.full_name}</span>}</p></header>
      <ol className="steps" aria-label="Etapas do projeto" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
        {STAGES.map((s, i) => <li key={s} className={i < si ? "done" : i === si ? "current" : ""}><span className="dot">{i < si ? "✓" : i + 1}</span>{label(s)}</li>)}
      </ol>
      <div className="grid g2">
        <section className="card"><h2>Equipe</h2><ul>{(members || []).map((m: any) => <li key={m.user_id}>{m.profiles?.social_name || m.profiles?.full_name}</li>)}</ul>{!members?.length && <p className="muted">Equipe a definir.</p>}</section>
        <section className="card"><h2>Orientação</h2>{p.guidance ? <p style={{ whiteSpace: "pre-wrap" }}>{p.guidance}</p> : <p className="muted">Sem orientações registradas.</p>}
          <h3>Apresentação final</h3>{p.final_presentation_url ? <p><a href={p.final_presentation_url} target="_blank" rel="noopener noreferrer">Abrir apresentação</a> {p.presented_at && `· apresentado em ${fmtDate(p.presented_at)}`}</p> : <p className="muted">Ainda não registrada.</p>}</section>
      </div>
      <section className="card">
        <h2>Tarefas</h2>
        <ul className="list">{(tasks || []).map((t) => (
          <li key={t.id} className="row between"><span>{t.done ? "✅" : "⬜"} {t.title} <span className="small muted">· {label(t.stage)}{t.due_on ? ` · até ${fmtDate(t.due_on)}` : ""}</span></span>
            <Form action={toggleTask} submit={t.done ? "Reabrir" : "Concluir"} secondary inline><input type="hidden" name="id" value={t.id} /></Form></li>
        ))}{!tasks?.length && <li className="muted">Nenhuma tarefa ainda.</li>}</ul>
        <details><summary>Adicionar tarefa</summary>
          <Form action={addTask} submit="Adicionar" reset>
            <input type="hidden" name="projectId" value={id} />
            <div className="grid g3">
              <div><label htmlFor="t-title">Tarefa</label><input id="t-title" name="title" required /></div>
              <div><label htmlFor="t-stage">Etapa</label><select id="t-stage" name="stage" defaultValue="desenvolvimento">{STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></div>
              <div><label htmlFor="t-due">Prazo</label><input id="t-due" name="due_on" type="date" /></div>
            </div>
          </Form>
        </details>
      </section>
      <section className="card">
        <h2>Entregas</h2>
        <Form action={deliver} submit="Registrar entrega" reset>
          <input type="hidden" name="projectId" value={id} /><input type="hidden" name="kind" value={p.hackathon_id ? "hackathon" : "projeto"} />
          <div className="field"><label htmlFor="content">Descrição</label><textarea id="content" name="content" style={{ minHeight: 80 }} /></div>
          <div className="grid g2"><div className="field"><label htmlFor="link">Link</label><input id="link" name="link" type="url" placeholder="https://" /></div><div className="field"><label htmlFor="file">Arquivo (até 5 MB)</label><input id="file" name="file" type="file" /></div></div>
        </Form>
        <ul className="list">{(subs || []).map((s, i) => <li key={s.id}><span className="small muted">{fmtDateTime(s.created_at)}</span> {s.content && <p style={{ whiteSpace: "pre-wrap" }}>{s.content}</p>}{s.link_url && <a href={s.link_url} target="_blank" rel="noopener noreferrer">{s.link_url}</a>} {files[i] && <a href={files[i]}>{s.file_name}</a>}{s.feedback && <p className="alert info small">Feedback: {s.feedback}</p>}</li>)}</ul>
      </section>
    </div>
  );
}
