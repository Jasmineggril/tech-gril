import { notFound } from "next/navigation";
import { requireViewer, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { RULES } from "@/lib/docs";
import { Form } from "@/components/Form";
import { moderate, post } from "../actions";

export default async function Turma({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const conn = await db();
  const { data: cohort } = await conn.from("cohorts").select("*").eq("id", id).maybeSingle();
  if (!cohort) notFound();
  const [{ data: members }, { data: posts }] = await Promise.all([
    conn.from("cohort_members").select("member_role, profiles(id,full_name,social_name)").eq("cohort_id", id),
    conn.from("cohort_posts").select("*, profiles!cohort_posts_user_id_fkey(full_name,social_name,role)").eq("cohort_id", id).order("created_at", { ascending: false }).limit(100),
  ]);
  const staff = isStaff(v);
  const roots = (posts || []).filter((p) => !p.parent_id);
  const replies = (pid: string) => (posts || []).filter((p) => p.parent_id === pid).reverse();
  const name = (p: any) => p.profiles?.social_name || p.profiles?.full_name || "Participante";
  const Post = ({ p }: { p: any }) => (
    <div style={{ opacity: p.hidden ? 0.6 : 1 }}>
      <p style={{ margin: 0 }}><strong>{name(p)}</strong>{p.profiles?.role !== "participante" ? <span className="badge outline" style={{ marginLeft: 6 }}>equipe</span> : null} <span className="small muted">{fmtDateTime(p.created_at)}</span></p>
      {p.hidden ? <p className="small muted">[Mensagem ocultada pela moderação{p.hidden_reason ? `: ${p.hidden_reason}` : ""}]</p> : <p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>}
      {staff && (
        <Form action={moderate} submit={p.hidden ? "Restaurar" : "Ocultar"} secondary inline>
          <input type="hidden" name="id" value={p.id} />
          {!p.hidden && <input name="reason" aria-label="Motivo" placeholder="Motivo (opcional)" style={{ maxWidth: 220 }} />}
        </Form>
      )}
    </div>
  );
  return (
    <div className="stack">
      <header className="page-head"><p className="eyebrow">Turma · {label(cohort.modality)}</p><h1>{cohort.name}</h1><p>{cohort.description}</p></header>
      <div className="grid g2">
        <section className="card">
          <h2>Combinados de convivência</h2>
          <ol className="small">{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
          {cohort.rules && <p className="small" style={{ whiteSpace: "pre-wrap" }}>{cohort.rules}</p>}
          <p className="small">Algo te incomodou? Use o <a href="/ajuda">canal reservado</a>. Só a coordenação vê.</p>
        </section>
        <section className="card">
          <h2>Pessoas</h2>
          <ul className="small">{(members || []).map((m: any) => <li key={m.profiles?.id}>{m.profiles?.social_name || m.profiles?.full_name} {m.member_role === "mentora" && <span className="badge outline">mentora</span>}</li>)}</ul>
        </section>
      </div>
      <section className="card">
        <h2>Mural da turma</h2>
        <Form action={post} submit="Publicar" reset>
          <input type="hidden" name="cohortId" value={id} />
          <div className="field"><label htmlFor="body">Nova mensagem</label><textarea id="body" name="body" required maxLength={4000} style={{ minHeight: 80 }} /></div>
        </Form>
        <ul className="list" style={{ marginTop: "1rem" }}>
          {roots.map((p) => (
            <li key={p.id}>
              <Post p={p} />
              <div style={{ marginLeft: "1.25rem", borderLeft: "3px solid var(--line)", paddingLeft: ".75rem" }}>
                {replies(p.id).map((r) => <Post key={r.id} p={r} />)}
                <details><summary className="small">Responder</summary>
                  <Form action={post} submit="Responder" reset><input type="hidden" name="cohortId" value={id} /><input type="hidden" name="parentId" value={p.id} /><label className="sr-only" htmlFor={`r-${p.id}`}>Resposta</label><textarea id={`r-${p.id}`} name="body" required style={{ minHeight: 60 }} /></Form>
                </details>
              </div>
            </li>
          ))}
          {!roots.length && <li className="muted">Ainda não há mensagens. Que tal se apresentar?</li>}
        </ul>
      </section>
    </div>
  );
}
