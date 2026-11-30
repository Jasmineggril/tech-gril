import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, fmtLong, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { cancelMentorship, createSlot, recordGuidance } from "../../mentorias/actions";

export const metadata = { title: "Agenda de mentorias" };

export default async function EquipeMentorias() {
  const v = await requireViewer({ roles: ["mentora", "coordenacao"] });
  const conn = await db();
  const [{ data: slots }, { data: reqs }] = await Promise.all([
    conn.from("mentor_slots").select("*").eq("mentor_id", v.id).gte("starts_at", new Date(Date.now() - 86400000).toISOString()).order("starts_at"),
    conn.from("mentorship_requests").select("*, profiles!mentorship_requests_user_id_fkey(full_name,social_name)").in("status", ["solicitada", "agendada", "realizada"]).order("created_at", { ascending: false }).limit(500),
  ]);
  return (
    <div className="stack">
      <header className="page-head"><h1>Agenda de mentorias</h1><p>Disponibilize horários, acompanhe solicitações das suas turmas e registre as orientações.</p></header>
      <div className="grid g2">
        <section className="card">
          <h2>Novo horário disponível</h2>
          <Form action={createSlot} submit="Disponibilizar horário" reset>
            <div className="field"><label htmlFor="starts_at">Data e hora (Brasília)</label><input id="starts_at" name="starts_at" type="datetime-local" required /></div>
            <div className="field"><label htmlFor="duration_min">Duração (min)</label><input id="duration_min" name="duration_min" type="number" min={10} max={240} defaultValue={30} /></div>
            <div className="field"><label htmlFor="modality">Modalidade</label><select id="modality" name="modality"><option value="online">On-line</option><option value="presencial">Presencial</option></select></div>
            <div className="field"><label htmlFor="location">Local ou link</label><input id="location" name="location" /></div>
            <div className="field"><label htmlFor="topics">Temas (opcional)</label><input id="topics" name="topics" /></div>
          </Form>
        </section>
        <section className="card">
          <h2>Meus horários</h2>
          <ul className="list">{(slots || []).map((s) => <li key={s.id} className="row between"><span>{fmtLong(s.starts_at)} · {s.duration_min} min</span><span className={`badge ${s.booked_request_id ? "info" : "outline"}`}>{s.booked_request_id ? "Reservado" : "Livre"}</span></li>)}{!slots?.length && <li className="muted">Nenhum horário cadastrado.</li>}</ul>
        </section>
      </div>
      <section className="card">
        <h2>Solicitações</h2>
        <ul className="list">
          {(reqs || []).map((r: any) => (
            <li key={r.id}>
              <p className="row"><strong>{r.profiles?.social_name || r.profiles?.full_name}</strong> — {r.topic}<span className={`badge ${r.status === "realizada" ? "ok" : "info"}`}>{label(r.status)}</span>{r.scheduled_at && <span className="small muted">{fmtLong(r.scheduled_at)}</span>}</p>
              {r.details && <p className="small" style={{ whiteSpace: "pre-wrap" }}>{r.details}</p>}
              {r.preferred_times && <p className="small muted">Horários preferidos: {r.preferred_times}</p>}
              {r.status !== "realizada" ? (
                <details><summary>Registrar orientação</summary>
                  <Form action={recordGuidance} submit="Registrar e concluir">
                    <input type="hidden" name="id" value={r.id} />
                    <div className="field"><label htmlFor={`g-${r.id}`}>Orientação (visível à participante)</label><textarea id={`g-${r.id}`} name="guidance" required /></div>
                    <div className="field"><label htmlFor={`n-${r.id}`}>Nota interna de acompanhamento (somente equipe, opcional)</label><textarea id={`n-${r.id}`} name="private_note" style={{ minHeight: 70 }} /></div>
                  </Form>
                  <Form action={cancelMentorship} submit="Cancelar mentoria" secondary inline confirm="Cancelar?"><input type="hidden" name="id" value={r.id} /></Form>
                </details>
              ) : <p className="alert info small">{r.guidance}</p>}
              <p className="small muted" style={{ margin: 0 }}>{fmtDateTime(r.created_at)}</p>
            </li>
          ))}
          {!reqs?.length && <li className="muted">Nenhuma solicitação das suas turmas.</li>}
        </ul>
      </section>
    </div>
  );
}
