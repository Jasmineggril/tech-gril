import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { learningState } from "@/lib/dashboard";
import { CERT_FLOW, certStage } from "@/lib/learning";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { requestCert } from "./actions";

export const metadata = { title: "Certificação" };

export default async function Certificacao() {
  const v = await requireViewer();
  const cs = await learningState(v.id);
  const conn = await db();
  const { data: reqs } = await conn.from("certification_requests").select("*, certification_events(to_status,note,created_at)").eq("user_id", v.id);
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Certificação</h1>
        <p>Fluxo: matrícula → aulas → atividades → avaliação → conferência dos requisitos → solicitação → validação institucional → certificado emitido disponível. Somente o documento emitido pela UnDF é certificado oficial.</p>
      </header>
      {!cs.length && <p className="alert info">Matricule-se em um curso para acompanhar a certificação.</p>}
      {cs.map((c) => {
        const req = (reqs || []).find((r) => r.enrollment_id === c.enrollmentId);
        const stage = certStage({ lessonsDone: c.lessonsDone, lessonsTotal: c.lessonsTotal, practiceSent: !!c.practice, quizPassed: c.quizPassed, practiceApproved: c.practice?.status === "corrigida" && (c.practice.score ?? 0) >= c.passing, request: req || null });
        return (
          <section key={c.id} className="card">
            <div className="row between"><h2 style={{ margin: 0 }}>{c.title}</h2>{req && <span className={`badge ${req.status === "emitida" ? "ok" : req.status === "pendencias" ? "warn" : "info"}`}>{label(req.status)}</span>}</div>
            <ol className="steps" style={{ marginTop: ".75rem" }}>
              {CERT_FLOW.map(([k, l], i) => (
                <li key={k} className={i < stage ? "done" : i === stage ? "current" : ""} aria-current={i === stage ? "step" : undefined}><span className="dot">{i < stage ? "✓" : i + 1}</span>{l}</li>
              ))}
            </ol>
            {req?.status === "pendencias" && <p className="alert warn"><strong>Pendências apontadas pela coordenação:</strong> {req.pending_note}</p>}
            {req?.status === "emitida" && (
              <div className="alert ok">
                <p><strong>Certificado institucional disponível.</strong> Emitido por: {req.issued_by} · referência {req.document_reference} · {fmtDateTime(req.issued_at)}</p>
                <a className="btn" href={req.document_url} target="_blank" rel="noopener noreferrer">Abrir certificado emitido</a>
              </div>
            )}
            {!req && c.reqMet && (
              <Form action={requestCert} submit="Solicitar validação para certificação"><input type="hidden" name="enrollmentId" value={c.enrollmentId} /></Form>
            )}
            {req?.status === "pendencias" && c.reqMet && (
              <Form action={requestCert} submit="Reenviar solicitação"><input type="hidden" name="enrollmentId" value={c.enrollmentId} /></Form>
            )}
            {!c.reqMet && <p className="small muted">Requisitos pendentes: veja a página do <a href={`/cursos/${c.id}`}>curso</a>.</p>}
            {req && (
              <details style={{ marginTop: ".75rem" }}>
                <summary>Histórico da solicitação</summary>
                <ul className="list">{(req.certification_events || []).sort((a: any, b: any) => a.created_at.localeCompare(b.created_at)).map((ev: any, i: number) => <li key={i}><span className="small muted">{fmtDateTime(ev.created_at)}</span> — {label(ev.to_status)}{ev.note ? `: ${ev.note}` : ""}</li>)}</ul>
              </details>
            )}
            {c.reqMet && <p className="small"><a href={`/certificacao/registro/${c.enrollmentId}`}>Registro interno de conclusão</a> (sem validade institucional)</p>}
          </section>
        );
      })}
    </div>
  );
}
