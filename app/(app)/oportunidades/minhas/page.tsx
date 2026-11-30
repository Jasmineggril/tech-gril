import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { Form } from "@/components/Form";
import { trackOpportunity } from "../actions";
import { EDITION, TRACK } from "@/lib/opportunities";

export const metadata = { title: "Minhas oportunidades" };

export default async function Minhas() {
  const v = await requireViewer();
  const conn = await db();
  const { data: rows } = await conn.from("opportunity_tracking").select("*, opportunities(id,title,institution,deadline,edition_status,curation_status)").eq("user_id", v.id).order("updated_at", { ascending: false });
  const list = (rows || []).filter((r) => r.opportunities?.curation_status === "publicada");
  const groups: [string, string][] = [...Object.entries(TRACK), ["", "Salvas, sem candidatura"]];
  return (
    <div className="stack">
      <p className="small"><a href="/oportunidades">← Central de Oportunidades</a></p>
      <header className="page-head"><h1>Minhas oportunidades</h1><p>Salvas e candidaturas em acompanhamento. Estes registros são privados: só você vê.</p></header>
      {!list.length && <section className="card empty"><p>Você ainda não salvou nenhuma oportunidade. <a href="/oportunidades">Explore a Central</a>.</p></section>}
      {groups.map(([k, l]) => {
        const g = list.filter((r) => (r.status || "") === k);
        if (!g.length) return null;
        return (
          <section key={k || "salvas"} className="card" aria-labelledby={`g-${k || "salvas"}`}>
            <h2 id={`g-${k || "salvas"}`}>{l} ({g.length})</h2>
            <ul className="list">{g.map((r) => (
              <li key={r.opportunity_id} className="row between">
                <span><a href={`/oportunidades/${r.opportunity_id}`}><strong>{r.opportunities.title}</strong></a> · {r.opportunities.institution}<br />
                  <span className="small muted">{EDITION[r.opportunities.edition_status]} · prazo {r.opportunities.deadline ? fmtDate(r.opportunities.deadline) : "—"}{r.note ? ` · ${r.note.slice(0, 80)}` : ""}</span></span>
                <Form action={trackOpportunity} submit="Remover" secondary inline confirm="Remover este acompanhamento?"><input type="hidden" name="opportunityId" value={r.opportunity_id} /><input type="hidden" name="op" value="remover" /></Form>
              </li>
            ))}</ul>
          </section>
        );
      })}
    </div>
  );
}
