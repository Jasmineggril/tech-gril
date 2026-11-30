import { notFound } from "next/navigation";
import { requireViewer, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtLong, hours, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { register } from "../actions";

export default async function Atividade({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const conn = await db();
  const { data: e } = await conn.from("events").select("*, cohorts(name), schools(name)").eq("id", id).maybeSingle();
  if (!e) notFound();
  const { data: reg } = await conn.from("event_registrations").select("status").eq("event_id", id).eq("user_id", v.id).maybeSingle();
  const active = reg && reg.status !== "cancelada";
  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <nav className="small"><a href="/agenda">← Agenda</a></nav>
      <header className="page-head">
        <p className="row"><span className="badge outline">{label(e.type)}</span><span className="badge">{label(e.status)}</span>{active && <span className="badge ok">Você está {label(reg!.status).toLowerCase()}</span>}</p>
        <h1>{e.title}</h1>
        <p>{e.starts_at ? fmtLong(e.starts_at) : `Data a definir${e.planned_month ? ` (previsto: ${e.planned_month})` : ""}`}{e.duration_min ? ` · ${hours(e.duration_min)}` : ""}</p>
      </header>
      <section className="card">
        <dl className="grid g2">
          <div><dt className="small muted">Modalidade</dt><dd>{label(e.modality)}</dd></div>
          <div><dt className="small muted">Local</dt><dd>{e.location || "—"}</dd></div>
          {e.online_link && active && <div><dt className="small muted">Link</dt><dd><a href={e.online_link} target="_blank" rel="noopener noreferrer">{e.online_link}</a></dd></div>}
          <div><dt className="small muted">Responsáveis</dt><dd>{e.responsible || "A definir"}</dd></div>
          <div><dt className="small muted">Tema</dt><dd>{e.theme || "—"}</dd></div>
          <div><dt className="small muted">Público</dt><dd>{e.audience || "A definir"}</dd></div>
          <div><dt className="small muted">Pré-requisitos</dt><dd>{e.prerequisites || "Nenhum informado"}</dd></div>
          {(e as any).schools?.name && <div><dt className="small muted">Escola</dt><dd>{(e as any).schools.name}</dd></div>}
          <div><dt className="small muted">Turma</dt><dd>{(e as any).cohorts?.name || "Aberta a todas"}</dd></div>
          {e.capacity !== null && <div><dt className="small muted">Vagas</dt><dd>{e.capacity}</dd></div>}
        </dl>
        {e.description && <p style={{ whiteSpace: "pre-wrap" }}>{e.description}</p>}
        {e.materials && (<><h2>Materiais</h2><p style={{ whiteSpace: "pre-wrap" }}>{e.materials}</p></>)}
      </section>
      {v.profile.role === "participante" && e.status === "confirmada" && (
        <section className="card">
          {active ? (
            <Form action={register} submit="Cancelar minha inscrição" secondary confirm="Cancelar inscrição?"><input type="hidden" name="eventId" value={id} /><input type="hidden" name="cancel" value="1" /></Form>
          ) : e.registration_open ? (
            <Form action={register} submit="Quero participar"><input type="hidden" name="eventId" value={id} /></Form>
          ) : <p className="muted">As inscrições não estão abertas.</p>}
        </section>
      )}
      {isStaff(v) && <p><a className="btn secondary" href={`/gestao/atividades/${id}`}>Presença, evidências e edição</a></p>}
    </div>
  );
}
