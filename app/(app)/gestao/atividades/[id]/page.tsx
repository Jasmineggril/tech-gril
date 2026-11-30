import { DeleteRecord } from "@/components/DeleteRecord";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate, fmtDateTime, hours, label } from "@/lib/format";
import { signedUrl } from "@/lib/ops";
import { Form } from "@/components/Form";
import { EventFields } from "@/components/EventFields";
import { addEvidence, attendance, eventStatus, saveEvent } from "../actions";

const NEXT: Record<string, [string, string][]> = {
  planejada: [["confirmada", "Confirmar"], ["cancelada", "Cancelar"]],
  confirmada: [["executada", "Marcar como executada"], ["planejada", "Voltar ao planejamento"], ["cancelada", "Cancelar"]],
  executada: [["validada", "Validar (presença e evidências conferidas)"], ["confirmada", "Voltar para confirmada"]],
  validada: [["executada", "Reabrir validação"]],
  cancelada: [["planejada", "Reabrir"]],
};

export default async function GestaoAtividade({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer({ roles: ["mentora", "coordenacao"] });
  const conn = await db();
  const { data: e } = await conn.from("events").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const coord = v.profile.role === "coordenacao";
  const [{ data: regs }, { data: evs }, { data: cohorts }, { data: schools }, { data: people }] = await Promise.all([
    conn.from("event_registrations").select("*, profiles(full_name,social_name)").eq("event_id", id),
    coord ? conn.from("evidences").select("*").eq("event_id", id).order("created_at") : Promise.resolve({ data: [] as any[] }),
    conn.from("cohorts").select("id,name"), conn.from("schools").select("id,name"),
    conn.from("profiles").select("id,full_name").eq("role", "participante").eq("status", "aprovada").order("full_name"),
  ]);
  const files = await Promise.all((evs || []).map((x: any) => (x.file_path ? signedUrl(x.file_path) : Promise.resolve(""))));
  const present = (regs || []).filter((r) => r.status === "presente");
  return (
    <div className="stack">
      <nav className="small"><a href={coord ? "/gestao/atividades" : "/agenda"}>← Atividades</a></nav>
      <header className="page-head"><p className="row"><span className="badge outline">{label(e.type)}</span><span className="badge">{label(e.status)}</span></p><h1>{e.title}</h1>
        <p>{e.starts_at ? fmtDateTime(e.starts_at) : "Data a definir"} · prevista {hours(e.duration_min)} · {present.length} presentes · horas registradas {hours(present.reduce((a, r) => a + r.attended_minutes, 0))}{e.status === "validada" ? " (validadas)" : ""}</p></header>
      {coord && (
        <section className="card"><h2>Ciclo da atividade</h2>
          <ol className="steps" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))" }}>{["planejada", "confirmada", "executada", "validada"].map((s, i, arr) => { const cur = arr.indexOf(e.status); return <li key={s} className={i < cur ? "done" : i === cur ? "current" : ""}><span className="dot">{i < cur ? "✓" : i + 1}</span>{label(s)}</li>; })}</ol>
          <div className="row">{NEXT[e.status].map(([to, l]) => <Form key={to} action={eventStatus} submit={l} inline secondary={to === "cancelada" || to === "planejada"}><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} /></Form>)}</div>
        </section>
      )}
      <section className="card">
        <h2>Inscrições e presença</h2>
        <Form action={attendance} submit="Salvar presença">
          <input type="hidden" name="eventId" value={id} />
          <div className="table-wrap"><table><thead><tr><th>Participante</th><th>Situação</th><th>Minutos presentes</th><th>Validação</th></tr></thead><tbody>
            {(regs || []).map((r: any) => (
              <tr key={r.user_id}><td>{r.profiles?.social_name || r.profiles?.full_name}</td>
                <td><select name={`st_${r.user_id}`} defaultValue={r.status} aria-label="Situação">{["inscrita", "presente", "ausente", "cancelada"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></td>
                <td><input name={`min_${r.user_id}`} type="number" min={0} max={1440} defaultValue={r.attended_minutes || e.duration_min} aria-label="Minutos" style={{ maxWidth: 110 }} /></td>
                <td className="small">{r.validated_at ? `validada ${fmtDate(r.validated_at)}` : "—"}</td></tr>
            ))}
          </tbody></table></div>
          <div className="field" style={{ marginTop: ".75rem" }}><label>Incluir participante (presença sem inscrição prévia)<select name="addUser" defaultValue=""><option value="">—</option>{(people || []).filter((p) => !(regs || []).some((r) => r.user_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></label></div>
        </Form>
      </section>
      {coord && (
        <section className="card">
          <h2>Evidências</h2>
          <ul className="list">{(evs || []).map((x: any, i) => <li key={x.id}><span className="badge outline">{x.kind}</span> {x.description} <span className="small muted">· {fmtDate(x.evidence_date)} · {x.responsible}</span> {x.link_url && <a href={x.link_url} target="_blank" rel="noopener noreferrer">link</a>} {files[i] && <a href={files[i]}>{x.file_name}</a>}</li>)}{!evs?.length && <li className="muted">Nenhuma evidência.</li>}</ul>
          <Form action={addEvidence} submit="Adicionar evidência" reset>
            <input type="hidden" name="event_id" value={id} />
            <div className="grid g3">
              <div className="field"><label>Tipo<select name="kind"><option value="lista_presenca">Lista de presença</option><option value="material">Material</option><option value="entrega">Entrega</option><option value="foto_autorizada">Foto (com autorizações)</option><option value="relatorio">Relatório</option><option value="registro">Registro descritivo</option></select></label></div>
              <div className="field"><label>Data<input type="date" name="evidence_date" /></label></div>
              <div className="field"><label>Responsável<input name="responsible" defaultValue={v.name} /></label></div>
            </div>
            <div className="field"><label>Descrição<input name="description" required /></label></div>
            <div className="grid g2"><div className="field"><label>Link<input name="link_url" type="url" /></label></div><div className="field"><label>Arquivo (até 5 MB)<input name="file" type="file" /></label></div></div>
            <label className="check"><input type="checkbox" name="image_authorized" /> Confirmo que as pessoas identificáveis possuem autorização de imagem registrada.</label>
          </Form>
        </section>
      )}
      {coord && <details className="card"><summary><strong>Editar dados da atividade</strong></summary><Form action={saveEvent}><EventFields e={e} cohorts={cohorts || []} schools={schools || []} /></Form></details>}
      {coord && <section className="card"><DeleteRecord kind="atividade" id={e.id} name={e.title} /></section>}
    </div>
  );
}
