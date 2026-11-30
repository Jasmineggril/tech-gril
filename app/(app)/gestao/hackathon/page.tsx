import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { isoToBrasiliaInput, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { hackathonSave, score } from "../projetos/actions";

export const metadata = { title: "Hackathon" };

export default async function GestaoHackathon() {
  const v = await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const { data: h } = await conn.from("hackathons").select("*").order("created_at").limit(1).maybeSingle();
  if (!h) return <p className="alert info">Nenhum hackathon cadastrado.</p>;
  const [{ data: regs }, { data: teams }, { data: scores }] = await Promise.all([
    conn.from("hackathon_registrations").select("user_id, interests, profiles(full_name)").eq("hackathon_id", h.id),
    conn.from("projects").select("id,title, project_members(user_id)").eq("hackathon_id", h.id),
    conn.from("hackathon_scores").select("*").eq("hackathon_id", h.id),
  ]);
  const crit = h.criteria as { id: string; label: string; weight: number }[];
  const ranking = (teams || []).map((t) => {
    const ss = (scores || []).filter((s) => s.project_id === t.id);
    const avg = ss.length ? ss.reduce((a, s) => a + crit.reduce((b, c) => b + (Number(s.scores[c.id]) || 0) * c.weight / 10, 0), 0) / ss.length : null;
    return { t, n: ss.length, avg };
  }).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  const inTeam = new Set((teams || []).flatMap((t: any) => t.project_members.map((m: any) => m.user_id)));
  return (
    <div className="stack">
      <header className="page-head"><h1>Hackathon — gestão</h1><p>Regulamento, inscrições, equipes (projetos vinculados), cronograma, critérios e resultados. Equipes são criadas em <a href="/gestao/projetos">Projetos</a> com o campo “Hackathon”.</p></header>
      <div className="grid g3">
        <div className="card stat"><b>{regs?.length || 0}</b><span>inscrições</span></div>
        <div className="card stat"><b>{teams?.length || 0}</b><span>equipes</span></div>
        <div className="card stat"><b>{(regs || []).filter((r) => !inTeam.has(r.user_id)).length}</b><span>inscritas sem equipe</span></div>
      </div>
      <section className="card"><h2>Inscritas</h2><ul className="small">{(regs || []).map((r: any) => <li key={r.user_id}>{r.profiles?.full_name} {inTeam.has(r.user_id) ? "✓ em equipe" : <span className="badge warn">sem equipe</span>} {r.interests && `— ${r.interests}`}</li>)}</ul></section>
      <section className="card"><h2>Avaliação e resultado (pontuação ponderada, 0–100)</h2>
        {ranking.map(({ t, n, avg }) => (
          <details key={t.id} className="card" style={{ boxShadow: "none" }}><summary><strong>{t.title}</strong> — {avg === null ? "sem avaliações" : `${avg.toFixed(1)} (${n} avaliação(ões))`}</summary>
            <Form action={score} submit="Registrar minha avaliação">
              <input type="hidden" name="hackathonId" value={h.id} /><input type="hidden" name="projectId" value={t.id} />
              <div className="grid g3">{crit.map((c) => <div key={c.id} className="field"><label>{c.label} ({c.weight}%) — 0 a 10<input type="number" name={`c_${c.id}`} min={0} max={10} step={0.5} required defaultValue={(scores || []).find((s) => s.project_id === t.id && s.evaluator_id === v.id)?.scores?.[c.id]} /></label></div>)}</div>
              <div className="field"><label>Comentário<textarea name="comment" style={{ minHeight: 50 }} /></label></div>
            </Form>
          </details>
        ))}
        {!ranking.length && <p className="muted">Nenhuma equipe formada.</p>}
      </section>
      <section className="card"><h2>Configuração</h2>
        <Form action={hackathonSave}>
          <input type="hidden" name="id" value={h.id} />
          <div className="grid g3">
            <div className="field"><label>Título<input name="title" defaultValue={h.title} /></label></div>
            <div className="field"><label>Situação<select name="status" defaultValue={h.status}>{["planejada", "confirmada", "executada", "validada", "cancelada"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label></div>
            <div className="field"><label>Início (Brasília)<input type="datetime-local" name="starts_at" defaultValue={isoToBrasiliaInput(h.starts_at)} /></label></div>
            <div className="field"><label>Local<input name="location" defaultValue={h.location} /></label></div>
            <div className="field"><label>Regulamento<select name="regulation_status" defaultValue={h.regulation_status}><option value="rascunho">Minuta (rascunho)</option><option value="aprovado">Aprovado</option></select></label></div>
          </div>
          <label className="check"><input type="checkbox" name="registration_open" defaultChecked={h.registration_open} /> Inscrições abertas</label>
          <div className="grid g2">
            <div className="field"><label>Infraestrutura (espaço, equipamentos, internet, alimentação)<textarea name="infrastructure" defaultValue={h.infrastructure} style={{ minHeight: 70 }} /></label></div>
            <div className="field"><label>Mentorias (temas, mentoras, horários)<textarea name="mentoring" defaultValue={h.mentoring} style={{ minHeight: 70 }} /></label></div>
          </div>
          <div className="field"><label>Regulamento<textarea name="regulation" defaultValue={h.regulation} style={{ minHeight: 220 }} /></label></div>
          <div className="field"><label>Cronograma (JSON: [{`{"title":"…","when":"…"}`}])<textarea name="schedule" defaultValue={JSON.stringify(h.schedule, null, 1)} style={{ fontFamily: "monospace", minHeight: 120 }} /></label></div>
          <div className="field"><label>Critérios (JSON com pesos somando 100)<textarea name="criteria" defaultValue={JSON.stringify(h.criteria, null, 1)} style={{ fontFamily: "monospace", minHeight: 120 }} /></label></div>
          <div className="field"><label>Resultados (registro final)<textarea name="results" defaultValue={h.results} /></label></div>
        </Form>
      </section>
    </div>
  );
}
