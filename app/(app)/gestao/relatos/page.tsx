import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { reportResponse } from "../actions";

export const metadata = { title: "Canal reservado" };

export default async function Relatos() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const { data } = await conn.from("support_reports").select("*, profiles(full_name)").order("status").order("created_at", { ascending: false });
  return (
    <div className="stack">
      <header className="page-head"><h1>Canal reservado</h1><p>Pedidos de ajuda e relatos de dificuldades ou desrespeito. Acesso exclusivo da coordenação. Trate com sigilo e acolhimento.</p></header>
      {(data || []).map((r: any) => (
        <section key={r.id} className="card">
          <p className="row"><strong>{r.profiles?.full_name}</strong><span className={`badge ${r.kind === "desrespeito" ? "err" : "outline"}`}>{r.kind}</span><span className="badge">{label(r.status)}</span><span className="small muted">{fmtDateTime(r.created_at)}</span></p>
          <p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p>
          <Form action={reportResponse}>
            <input type="hidden" name="id" value={r.id} />
            <div className="grid g2"><div className="field"><label>Situação<select name="status" defaultValue={r.status}><option value="recebido">Recebido</option><option value="em_acompanhamento">Em acompanhamento</option><option value="encerrado">Encerrado</option></select></label></div></div>
            <div className="field"><label>Resposta à participante<textarea name="response" defaultValue={r.response} style={{ minHeight: 70 }} /></label></div>
          </Form>
        </section>
      ))}
      {!data?.length && <p className="alert ok">Nenhum registro.</p>}
    </div>
  );
}
