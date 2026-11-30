import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { certDecision } from "../actions";

export const metadata = { title: "Certificação — gestão" };
const NEXT: Record<string, [string, string][]> = {
  solicitada: [["em_validacao", "Iniciar conferência / encaminhar à UnDF"], ["pendencias", "Apontar pendências"]],
  em_validacao: [["validada", "Registrar validação institucional"], ["pendencias", "Apontar pendências"]],
  pendencias: [["em_validacao", "Retomar conferência"]],
  validada: [["emitida", "Disponibilizar certificado emitido"], ["pendencias", "Apontar pendências"]],
  emitida: [],
};

export default async function GestaoCert() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const { data } = await conn.from("certification_requests").select("*, profiles(full_name), enrollments(course_id,course_version,best_score), certification_events(to_status,note,created_at)").order("updated_at", { ascending: false });
  return (
    <div className="stack">
      <header className="page-head"><h1>Certificação institucional</h1><p>Confira requisitos e evidências, registre decisões e disponibilize o documento <strong>efetivamente emitido pela UnDF</strong> (PROEXTC ou setor competente). A plataforma não gera certificados nem simula assinatura.</p></header>
      {(data || []).map((r: any) => (
        <section key={r.id} className="card">
          <div className="row between"><h2 style={{ margin: 0, fontSize: "1.1rem" }}>{r.profiles?.full_name} — {r.enrollments?.course_id} (v{r.enrollments?.course_version})</h2><span className="badge">{label(r.status)}</span></div>
          <details><summary>Critérios aprovados e evidências registradas na solicitação</summary>
            <ul className="small">{(r.requirements?.criteria || []).map((c: any) => <li key={c.key}>{c.ok ? "✓" : "✗"} {c.label}</li>)}</ul>
            <p className="small">Carga horária: {r.requirements?.hours} h ({r.requirements?.hours_status === "proposta" ? "PROPOSTA — não aprovada" : "aprovada"}) · nota mínima {r.requirements?.passing_score}</p>
            <p className="small">Aulas concluídas: {(r.requirements?.evidence?.lessons || []).length} · melhor questionário: {r.requirements?.evidence?.quiz?.score} · atividade: tentativa {r.requirements?.evidence?.practice?.attempt}, nota {r.requirements?.evidence?.practice?.score}</p>
            <p className="small"><a href={`/certificacao/registro/${r.enrollment_id}`}>Registro interno</a></p>
          </details>
          <details><summary>Histórico de decisões</summary><ul className="small">{(r.certification_events || []).sort((a: any, b: any) => a.created_at.localeCompare(b.created_at)).map((e: any, i: number) => <li key={i}>{fmtDateTime(e.created_at)} — {label(e.to_status)} {e.note && `: ${e.note}`}</li>)}</ul></details>
          {r.status === "emitida" ? <p className="alert ok small">Documento: <a href={r.document_url} target="_blank" rel="noopener noreferrer">{r.document_reference}</a> · {r.issued_by}</p> : (
            <div className="stack">
              {NEXT[r.status].map(([to, l]) => (
                <Form key={to} action={certDecision} submit={l} secondary={to === "pendencias"}>
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="to" value={to} />
                  <div className="field"><label>{to === "pendencias" ? "Pendências (visível à participante)" : "Registro da decisão"}<input name="note" required={to === "pendencias"} /></label></div>
                  {to === "emitida" && (
                    <div className="grid g3">
                      <div className="field"><label>Link do documento oficial<input name="document_url" type="url" required /></label></div>
                      <div className="field"><label>Referência (nº/processo)<input name="document_reference" required /></label></div>
                      <div className="field"><label>Emitido por<input name="issued_by" required defaultValue="PROEXTC/UnDF" /></label></div>
                      <label className="check"><input type="checkbox" name="confirm_institutional" required /> Confirmo que este documento foi emitido pela UnDF.</label>
                    </div>
                  )}
                </Form>
              ))}
            </div>
          )}
        </section>
      ))}
      {!data?.length && <p className="alert info">Nenhuma solicitação de certificação.</p>}
    </div>
  );
}
