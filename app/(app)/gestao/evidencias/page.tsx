import { DeleteRecord } from "@/components/DeleteRecord";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { signedUrl } from "@/lib/ops";
import { Form } from "@/components/Form";
import { Pager, pageOf } from "@/components/Pager";
import { addEvidence } from "../atividades/actions";

export const metadata = { title: "Evidências" };

export default async function Evidencias({ searchParams }: { searchParams: Promise<{ atividade?: string; tipo?: string; pagina?: string }> }) {
  const v = await requireViewer({ roles: ["coordenacao"] });
  const sp = await searchParams;
  const conn = await db();
  let q = conn.from("evidences").select("*, events(title), projects(title), schools(name)").order("evidence_date", { ascending: false, nullsFirst: false });
  if (sp.atividade) q = q.eq("event_id", sp.atividade);
  if (sp.tipo) q = q.eq("kind", sp.tipo);
  const page = pageOf(sp.pagina), SIZE = 100;
  let cq = conn.from("evidences").select("*", { count: "exact", head: true });
  if (sp.atividade) cq = cq.eq("event_id", sp.atividade);
  if (sp.tipo) cq = cq.eq("kind", sp.tipo);
  const [{ data: evs }, { data: events }, { data: projects }, { data: schools }, { count: total }] = await Promise.all([q.range((page - 1) * SIZE, page * SIZE - 1), conn.from("events").select("id,title"), conn.from("projects").select("id,title"), conn.from("schools").select("id,name"), cq]);
  const files = await Promise.all((evs || []).map((x) => (x.file_path ? signedUrl(x.file_path) : Promise.resolve(""))));
  return (
    <div className="stack">
      <header className="page-head"><h1>Evidências</h1><p>Organizadas por atividade, com data, responsável, materiais, entregas e registros autorizados. Fotos com pessoas só com autorização de imagem.</p></header>
      <details className="card"><summary><strong>Registrar evidência</strong></summary>
        <Form action={addEvidence} submit="Registrar" reset>
          <div className="grid g3">
            <div className="field"><label>Atividade<select name="event_id" defaultValue=""><option value="">—</option>{(events || []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label></div>
            <div className="field"><label>Projeto<select name="project_id" defaultValue=""><option value="">—</option>{(projects || []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label></div>
            <div className="field"><label>Escola<select name="school_id" defaultValue=""><option value="">—</option>{(schools || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label></div>
            <div className="field"><label>Tipo<select name="kind"><option value="lista_presenca">Lista de presença</option><option value="material">Material</option><option value="entrega">Entrega</option><option value="foto_autorizada">Foto (com autorizações)</option><option value="relatorio">Relatório</option><option value="registro">Registro descritivo</option></select></label></div>
            <div className="field"><label>Data<input type="date" name="evidence_date" /></label></div>
            <div className="field"><label>Responsável<input name="responsible" defaultValue={v.name} /></label></div>
          </div>
          <div className="field"><label>Descrição<input name="description" required /></label></div>
          <div className="grid g2"><div className="field"><label>Link<input name="link_url" type="url" /></label></div><div className="field"><label>Arquivo (até 5 MB)<input name="file" type="file" /></label></div></div>
          <label className="check"><input type="checkbox" name="image_authorized" /> Confirmo as autorizações de imagem das pessoas identificáveis.</label>
        </Form>
      </details>
      <form className="row" method="get"><label>Atividade <select name="atividade" defaultValue={sp.atividade || ""}><option value="">Todas</option>{(events || []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label><button className="btn small">Filtrar</button></form>
      <div className="table-wrap"><table><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Vínculo</th><th>Responsável</th><th>Arquivo/link</th></tr></thead>
        <tbody>{(evs || []).map((x: any, i) => <tr key={x.id}><td>{fmtDate(x.evidence_date)}</td><td>{x.kind}{x.image_authorized ? " ✓img" : ""}</td><td>{x.description}</td><td className="small">{x.events?.title || x.projects?.title || x.schools?.name || "—"}</td><td>{x.responsible}</td><td>{files[i] && <a href={files[i]}>{x.file_name}</a>} {x.link_url && <a href={x.link_url} target="_blank" rel="noopener noreferrer">link</a>}<DeleteRecord kind="evidencia" id={x.id} name={x.description} /></td></tr>)}</tbody></table></div>
      <Pager page={page} total={total || 0} size={SIZE} path="/gestao/evidencias" params={{ atividade: sp.atividade, tipo: sp.tipo }} />
    </div>
  );
}
