import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, fmtLong, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { bookSlot, cancelMentorship, requestMentorship } from "./actions";

export const metadata = { title: "Mentorias" };

export default async function Mentorias() {
  const v = await requireViewer();
  const conn = await db();
  const [{ data: mine }, { data: slots }] = await Promise.all([
    conn.from("mentorship_requests").select("*, mentor:profiles!mentorship_requests_mentor_id_fkey(full_name,social_name)").eq("user_id", v.id).order("created_at", { ascending: false }),
    conn.from("mentor_slots").select("*, profiles(full_name,social_name)").is("booked_request_id", null).gte("starts_at", new Date().toISOString()).order("starts_at").limit(30),
  ]);
  const open = (mine || []).filter((m) => m.status === "solicitada");
  return (
    <div className="stack">
      <header className="page-head"><h1>Mentorias</h1><p>Converse com uma mentora sobre dúvidas, projetos ou caminhos na tecnologia. Solicite um tema e escolha um horário disponível.</p></header>
      <div className="grid g2">
        <section className="card">
          <h2>Solicitar mentoria</h2>
          <Form action={requestMentorship} submit="Enviar solicitação" reset>
            <div className="field"><label htmlFor="topic">Tema</label><input id="topic" name="topic" required maxLength={200} placeholder="Ex.: dúvida no questionário de Python" /></div>
            <div className="field"><label htmlFor="details">Detalhes (opcional)</label><textarea id="details" name="details" maxLength={4000} style={{ minHeight: 80 }} /></div>
            <div className="field"><label htmlFor="preferred_times">Melhores horários para você (opcional)</label><input id="preferred_times" name="preferred_times" maxLength={500} placeholder="Ex.: terças à tarde" /></div>
          </Form>
        </section>
        <section className="card">
          <h2>Horários disponíveis</h2>
          {slots?.length ? (
            <ul className="list">{slots.map((s: any) => (
              <li key={s.id}>
                <p style={{ margin: 0 }}><strong>{fmtLong(s.starts_at)}</strong> · {s.duration_min} min · {label(s.modality)}</p>
                <p className="small muted" style={{ margin: 0 }}>Com {s.profiles?.social_name || s.profiles?.full_name}{s.topics ? ` · temas: ${s.topics}` : ""}</p>
                <Form action={bookSlot} submit="Reservar" inline>
                  <input type="hidden" name="slotId" value={s.id} />
                  {open.length ? (
                    <select name="requestId" aria-label="Para qual solicitação" defaultValue={open[0].id} style={{ maxWidth: 260 }}>{open.map((o) => <option key={o.id} value={o.id}>{o.topic}</option>)}</select>
                  ) : <input name="topic" aria-label="Tema" placeholder="Tema" required style={{ maxWidth: 220 }} />}
                </Form>
              </li>
            ))}</ul>
          ) : <p className="muted">Nenhum horário disponível no momento. Envie sua solicitação: a equipe entrará em contato.</p>}
        </section>
      </div>
      <section className="card">
        <h2>Minhas mentorias</h2>
        <ul className="list">
          {(mine || []).map((m: any) => (
            <li key={m.id}>
              <p className="row"><strong>{m.topic}</strong><span className={`badge ${m.status === "realizada" ? "ok" : m.status === "agendada" ? "info" : "outline"}`}>{label(m.status)}</span>{m.scheduled_at && <span className="small muted">{fmtLong(m.scheduled_at)}</span>}</p>
              {m.mentor && <p className="small muted" style={{ margin: 0 }}>Mentora: {m.mentor.social_name || m.mentor.full_name}</p>}
              {m.guidance && <p className="alert info small"><strong>Orientação registrada:</strong> {m.guidance}</p>}
              {["solicitada", "agendada"].includes(m.status) && <Form action={cancelMentorship} submit="Cancelar" secondary inline confirm="Cancelar esta mentoria?"><input type="hidden" name="id" value={m.id} /></Form>}
              <p className="small muted" style={{ margin: 0 }}>Solicitada em {fmtDateTime(m.created_at)}</p>
            </li>
          ))}
          {!mine?.length && <li className="muted">Você ainda não solicitou mentorias.</li>}
        </ul>
      </section>
    </div>
  );
}
