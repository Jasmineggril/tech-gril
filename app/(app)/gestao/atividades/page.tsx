import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { EventFields } from "@/components/EventFields";
import { saveEvent } from "./actions";

export const metadata = { title: "Atividades" };

export default async function GestaoAtividades() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [{ data: events }, { data: cohorts }, { data: schools }, { data: goals }] = await Promise.all([
    conn.from("events").select("*, event_registrations(status)").order("starts_at", { nullsFirst: false }),
    conn.from("cohorts").select("id,name"), conn.from("schools").select("id,name"),
    conn.from("program_goals").select("*").eq("key", "atividades").maybeSingle(),
  ]);
  const goalTypes = ["oficina", "mentoria", "palestra"];
  const counted = (events || []).filter((e) => e.counts_for_goal && goalTypes.includes(e.type));
  const by = (s: string) => counted.filter((e) => e.status === s).length;
  return (
    <div className="stack">
      <header className="page-head"><h1>Atividades</h1><p>Meta: {goals?.target ?? 12} atividades (oficinas, mentorias e palestras). Só contam como realizadas as atividades <strong>validadas</strong> (executadas com presença e evidência conferidas).</p></header>
      <div className="grid g4">
        {["planejada", "confirmada", "executada", "validada"].map((s) => <div key={s} className="card stat"><b>{by(s)}</b><span>{label(s)}</span></div>)}
      </div>
      <details className="card"><summary><strong>Nova atividade</strong></summary><Form action={saveEvent} submit="Criar atividade (planejamento)" reset><EventFields cohorts={cohorts || []} schools={schools || []} /></Form></details>
      <div className="table-wrap"><table>
        <thead><tr><th>Atividade</th><th>Tipo</th><th>Data</th><th>Situação</th><th>Inscritas</th><th>Presentes</th></tr></thead>
        <tbody>{(events || []).map((e: any) => (
          <tr key={e.id}><td><a href={`/gestao/atividades/${e.id}`}>{e.title}</a>{!e.counts_for_goal && <span className="small muted"> (não conta na meta)</span>}</td><td>{label(e.type)}</td><td className="small">{e.starts_at ? fmtDateTime(e.starts_at) : `a definir ${e.planned_month}`}</td><td><span className="badge">{label(e.status)}</span></td>
            <td>{e.event_registrations.filter((r: any) => r.status !== "cancelada").length}</td><td>{e.event_registrations.filter((r: any) => r.status === "presente").length}</td></tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
