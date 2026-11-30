import { DeleteRecord } from "@/components/DeleteRecord";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { authUser, db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { guardian, recoveryLink, revealPersonEmail, revokeSessions, updatePerson } from "../actions";
import { RevealEmail } from "@/components/RevealEmail";
import { maskEmail } from "@/lib/privacy";

export default async function Pessoa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const { data: p } = await conn.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: rec }, { data: consents }, { data: ens }, { data: access }, u] = await Promise.all([
    conn.from("participant_records").select("*").eq("user_id", id).maybeSingle(),
    conn.from("consents").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    conn.from("enrollments").select("id,course_id,status,best_score,updated_at").eq("user_id", id),
    conn.from("access_conditions").select("*").eq("user_id", id).maybeSingle(),
    authUser(id),
  ]);
  const minor = rec && rec.age_group !== "18_mais" && rec.age_group !== "";
  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <nav className="small"><a href="/gestao/pessoas">← Participantes</a></nav>
      <header className="page-head"><h1>{p.full_name}</h1><p><RevealEmail masked={maskEmail(u?.email)} action={revealPersonEmail} targetId={id} /> {u?.email_verified ? <span className="badge ok">e-mail verificado</span> : <span className="badge warn">e-mail não verificado</span>} · cadastro em {fmtDateTime(p.created_at)} · último acesso {fmtDateTime(u?.last_sign_in_at)}</p></header>
      <div className="grid g2">
        <section className="card">
          <h2>Papel e situação</h2>
          <Form action={updatePerson}>
            <input type="hidden" name="id" value={id} />
            <div className="field"><label htmlFor="role">Papel</label><select id="role" name="role" defaultValue={p.role}><option value="participante">Participante</option><option value="mentora">Mentora/facilitadora</option><option value="coordenacao">Coordenação</option></select></div>
            <div className="field"><label htmlFor="status">Situação</label><select id="status" name="status" defaultValue={p.status}><option value="pendente">Pendente</option><option value="aprovada">Aprovada</option><option value="suspensa">Suspensa</option></select></div>
          </Form>
        </section>
        <section className="card">
          <h2>Recuperação de acesso</h2>
          <p className="small">Envia à própria pessoa um e-mail com o link para criar uma nova senha.</p>
          <Form action={recoveryLink} submit="Enviar e-mail de redefinição" secondary><input type="hidden" name="id" value={id} /></Form>
          <h3 style={{ marginTop: "1rem" }}>Sessões</h3>
          <p className="small">{u?.active_sessions ?? 0} sessão(ões) ativa(s). Encerrar obriga a pessoa a entrar de novo em todos os dispositivos. Para desativar a conta, mude a situação para “Suspensa” (as sessões são encerradas automaticamente).</p>
          <Form action={revokeSessions} submit="Encerrar sessões" secondary confirm="Encerrar todas as sessões desta pessoa?"><input type="hidden" name="id" value={id} /></Form>
        </section>
      </div>
      <section className="card">
        <h2>Informações administrativas restritas</h2>
        <p className="small muted">Visíveis somente para a coordenação.</p>
        <p>Faixa etária: <strong>{rec?.age_group || "—"}</strong> · Instituição: {rec?.institution || "—"} · Vínculo: {p.audience || "—"}</p>
        {minor && <p>Responsável: <strong>{rec!.guardian_name}</strong> · contato: {rec!.guardian_contact}</p>}
        <Form action={guardian}>
          <input type="hidden" name="id" value={id} />
          <div className="grid g2">
            <div className="field"><label htmlFor="gcs">Autorização da pessoa responsável</label><select id="gcs" name="guardian_consent_status" defaultValue={rec?.guardian_consent_status || "nao_aplicavel"}><option value="nao_aplicavel">Não se aplica (maior de 18)</option><option value="pendente">Pendente</option><option value="recebida">Recebida (aguardando conferência)</option><option value="validada">Validada</option><option value="recusada">Recusada</option></select></div>
            <div className="field"><label htmlFor="gcr">Referência do termo arquivado</label><input id="gcr" name="guardian_consent_ref" defaultValue={rec?.guardian_consent_ref} /><p className="hint">Ex.: nº SEI/processo ou local de arquivamento. Não anexe documentos pessoais aqui.</p></div>
          </div>
          <div className="field"><label htmlFor="an">Notas administrativas</label><textarea id="an" name="admin_notes" defaultValue={rec?.admin_notes} style={{ minHeight: 70 }} /></div>
        </Form>
        {rec?.validated_at && <p className="small muted">Validada em {fmtDateTime(rec.validated_at)}</p>}
      </section>
      <div className="grid g2">
        <section className="card"><h2>Autorizações registradas</h2><ul className="list small">{(consents || []).map((c) => <li key={c.id}>{c.kind}: {c.granted ? "concedida" : "negada/revogada"} · {c.document_version} · {fmtDateTime(c.created_at)}</li>)}</ul></section>
        <section className="card"><h2>Cursos</h2><ul className="list small">{(ens || []).map((e) => <li key={e.course_id}>{e.course_id}: {label(e.status)} · melhor nota {e.best_score}{e.id && <DeleteRecord kind="matricula" id={e.id} name={`matrícula em ${e.course_id}`} />}</li>)}{!ens?.length && <li className="muted">Sem matrículas.</li>}</ul>
          {access && <p className="small">Acesso: {access.device || "—"} · internet {access.internet || "—"}{access.needs_support ? " · pediu apoio" : ""}</p>}</section>
      </div>
    </div>
  );
}
