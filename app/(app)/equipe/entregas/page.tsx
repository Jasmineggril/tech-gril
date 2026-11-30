import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { signedUrl } from "@/lib/ops";
import { Form } from "@/components/Form";
import { returnForImprovement, reviewSubmission } from "../actions";

export const metadata = { title: "Entregas a corrigir" };

export default async function Entregas({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireViewer({ roles: ["mentora", "coordenacao"] });
  const sp = await searchParams;
  const conn = await db(); // RLS: somente participantes acompanhadas
  const statuses = sp.ver === "corrigidas" ? ["corrigida", "refazer"] : ["entregue", "em_correcao"];
  const { data: subs } = await conn.from("submissions").select("*, profiles!submissions_user_id_fkey(full_name,social_name), enrollments(course_id, course_version), projects(title)").in("status", statuses).order("created_at").limit(500);
  const courseIds = [...new Set((subs || []).map((s: any) => s.enrollments?.course_id).filter(Boolean))];
  const { data: vers } = courseIds.length ? await conn.from("course_versions").select("course_id,version,content,passing_score").in("course_id", courseIds) : { data: [] as any[] };
  const files = await Promise.all((subs || []).map((s) => (s.file_path ? signedUrl(s.file_path) : Promise.resolve(""))));
  return (
    <div className="stack">
      <header className="page-head"><h1>Entregas</h1><p>Corrija com feedback descritivo. A participante pode refazer quando você devolver para ajustes.</p></header>
      <nav className="tabs"><a href="/equipe/entregas" aria-current={sp.ver !== "corrigidas" ? "page" : undefined}>Aguardando correção</a><a href="/equipe/entregas?ver=corrigidas" aria-current={sp.ver === "corrigidas" ? "page" : undefined}>Corrigidas / devolvidas</a></nav>
      {(subs || []).map((s: any, i) => {
        const ver = (vers || []).find((x: any) => x.course_id === s.enrollments?.course_id && x.version === s.enrollments?.course_version);
        return (
          <section key={s.id} className="card">
            <div className="row between"><h2 style={{ margin: 0, fontSize: "1.1rem" }}>{s.profiles?.social_name || s.profiles?.full_name} — {s.enrollments?.course_id || s.projects?.title}</h2><span className="badge">{label(s.status)}</span></div>
            <p className="small muted">Tentativa {s.attempt} · {fmtDateTime(s.created_at)}{ver ? ` · nota mínima ${ver.passing_score}` : ""}</p>
            {ver && <details><summary>Enunciado e critérios</summary><p className="small" style={{ whiteSpace: "pre-wrap" }}>{ver.content.practicePrompt}</p><ul className="small">{ver.content.criteria.map((c: string) => <li key={c}>{c}</li>)}</ul></details>}
            {s.content && <div className="card" style={{ boxShadow: "none", background: "#fff" }}><p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{s.content}</p></div>}
            {s.link_url && <p className="small">Link: <a href={s.link_url} target="_blank" rel="noopener noreferrer">{s.link_url}</a></p>}
            {files[i] && <p className="small">Arquivo: <a href={files[i]}>{s.file_name}</a></p>}
            {statuses.includes("entregue") ? (
              <Form action={reviewSubmission} submit="Registrar correção">
                <input type="hidden" name="id" value={s.id} />
                <div className="grid g3">
                  <div className="field"><label htmlFor={`sc-${s.id}`}>Nota (0–100){s.project_id ? " — opcional" : ""}</label><input id={`sc-${s.id}`} name="score" type="number" min={0} max={100} required={!s.project_id} /></div>
                  <div className="field"><label htmlFor={`de-${s.id}`}>Decisão</label><select id={`de-${s.id}`} name="decision" defaultValue="corrigida"><option value="corrigida">Corrigida</option><option value="refazer">Devolver para ajustes</option></select></div>
                </div>
                <div className="field"><label htmlFor={`fb-${s.id}`}>Feedback para a participante</label><textarea id={`fb-${s.id}`} name="feedback" required minLength={10} /></div>
              </Form>
            ) : (
              <>
                <p className="alert info small">Nota {s.score ?? "—"} · {s.feedback}</p>
                {s.status === "corrigida" && !s.project_id && <Form action={returnForImprovement} submit="Liberar nova tentativa" secondary inline><input type="hidden" name="id" value={s.id} /></Form>}
              </>
            )}
          </section>
        );
      })}
      {!subs?.length && <p className="alert ok">Nada pendente por aqui. 🎉</p>}
    </div>
  );
}
