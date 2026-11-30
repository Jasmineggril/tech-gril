import { maskEmail } from "@/lib/privacy";
import { requireViewer } from "@/lib/auth";
import { admin, db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { Pager, pageOf } from "@/components/Pager";
import { invite, portfolioDecision, revokeInvite } from "./actions";

export const metadata = { title: "Participantes e acessos" };

export default async function Pessoas({ searchParams }: { searchParams: Promise<{ q?: string; papel?: string; status?: string; pagina?: string }> }) {
  await requireViewer({ roles: ["coordenacao"] });
  const sp = await searchParams;
  const conn = await db();
  const page = pageOf(sp.pagina), SIZE = 50;
  const filt = (x: any) => { if (sp.papel) x = x.eq("role", sp.papel); if (sp.status) x = x.eq("status", sp.status); if (sp.q) x = x.ilike("full_name", `%${sp.q}%`); return x; };
  let q = conn.from("profiles").select("*, participant_records(age_group,guardian_consent_status)").order("created_at", { ascending: false });
  if (sp.papel) q = q.eq("role", sp.papel);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.q) q = q.ilike("full_name", `%${sp.q}%`);
  const [{ data: people }, { data: invites }, { data: cohorts }, { count: totalPeople }, { data: pf }] = await Promise.all([
    q.range((page - 1) * SIZE, page * SIZE - 1),
    conn.from("invitations").select("*").is("used_at", null).is("revoked_at", null).gte("expires_at", new Date().toISOString()).order("created_at", { ascending: false }),
    conn.from("cohorts").select("id,name"),
    filt(conn.from("profiles").select("*", { count: "exact", head: true })),
    admin().from("portfolio_items").select("id,title,description,link_url,user_id,profiles(full_name)").eq("visibility", "externo_solicitado"),
  ]);
  const pending = (people || []).filter((p) => p.status === "pendente");
  return (
    <div className="stack">
      <header className="page-head"><h1>Participantes e acessos</h1><p>Aprovação, papéis, convites, autorizações de menores e recuperação de acesso. Todas as alterações ficam na auditoria.</p></header>
      {pending.length > 0 && <p className="alert warn">{pending.length} pessoa(s) aguardando análise.</p>}
      <div className="grid g2">
        <section className="card">
          <h2>Novo convite</h2>
          <Form action={invite} submit="Gerar link de convite">
            <div className="grid g2"><div className="field"><label htmlFor="inv-email">E-mail (opcional — vincula o convite a esse e-mail; obrigatório para administradora)</label><input id="inv-email" name="email" type="email" autoComplete="off" /></div>
            <div className="field"><label htmlFor="inv-name">Nome completo (obrigatório para administradora)</label><input id="inv-name" name="full_name" autoComplete="off" /></div></div>
            <div className="grid g2">
              <div className="field"><label htmlFor="inv-role">Papel</label><select id="inv-role" name="role"><option value="participante">Participante</option><option value="mentora">Mentora/facilitadora</option><option value="coordenacao">Administradora (acesso completo)</option></select></div>
              <div className="field"><label htmlFor="inv-days">Validade (dias)</label><input id="inv-days" name="days" type="number" min={1} max={30} defaultValue={14} /></div>
            </div>
            <div className="field"><label htmlFor="inv-cohort">Turma (opcional)</label><select id="inv-cohort" name="cohortId" defaultValue=""><option value="">Sem turma</option>{(cohorts || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          </Form>
        </section>
        <section className="card">
          <h2>Convites ativos</h2>
          <ul className="list">{(invites || []).map((i) => <li key={i.id} className="row between"><span className="small">{i.role === "coordenacao" ? "Administradora" : label(i.role)}{i.full_name ? ` · ${i.full_name}` : ""} · {i.email ? maskEmail(i.email) : "sem e-mail vinculado"} · expira {fmtDateTime(i.expires_at)}</span><Form action={revokeInvite} submit="Revogar" secondary inline><input type="hidden" name="id" value={i.id} /></Form></li>)}{!invites?.length && <li className="muted">Nenhum convite ativo.</li>}</ul>
          <p className="small muted">Modo de entrada (convite ou aprovação) em <a href="/gestao/configuracoes">Configurações</a>.</p>
        </section>
      </div>
      {!!pf?.length && (
        <section className="card">
          <h2>Pedidos de divulgação externa (portfólio)</h2>
          {pf.map((it: any) => (
            <div key={it.id} className="card" style={{ boxShadow: "none" }}>
              <p><strong>{it.title}</strong> — {it.profiles?.full_name}<br /><span className="small">{it.description}</span> {it.link_url && <a href={it.link_url} target="_blank" rel="noopener noreferrer">link</a>}</p>
              <Form action={portfolioDecision} submit="Registrar decisão" inline><input type="hidden" name="id" value={it.id} /><select name="decision" aria-label="Decisão"><option value="autorizar">Autorizar</option><option value="negar">Não autorizar</option></select><input name="feedback" aria-label="Comentário" placeholder="Comentário" /></Form>
            </div>
          ))}
        </section>
      )}
      <form className="card grid g4" method="get">
        <div><label htmlFor="q">Nome</label><input id="q" name="q" defaultValue={sp.q} /></div>
        <div><label htmlFor="papel">Papel</label><select id="papel" name="papel" defaultValue={sp.papel || ""}><option value="">Todos</option><option value="participante">Participante</option><option value="mentora">Mentora</option><option value="coordenacao">Administradora (acesso completo)</option></select></div>
        <div><label htmlFor="status">Situação</label><select id="status" name="status" defaultValue={sp.status || ""}><option value="">Todas</option><option value="pendente">Pendente</option><option value="aprovada">Aprovada</option><option value="suspensa">Suspensa</option></select></div>
        <div style={{ alignSelf: "end" }}><button className="btn">Filtrar</button></div>
      </form>
      <div className="table-wrap"><table>
        <thead><tr><th>Nome</th><th>Papel</th><th>Situação</th><th>Faixa etária</th><th>Autorização responsável</th><th>Cadastro</th></tr></thead>
        <tbody>{(people || []).map((p: any) => (
          <tr key={p.id}><td><a href={`/gestao/pessoas/${p.id}`}>{p.full_name}</a>{p.social_name && <span className="small muted"> ({p.social_name})</span>}</td><td>{label(p.role)}</td><td><span className={`badge ${p.status === "aprovada" ? "ok" : p.status === "pendente" ? "warn" : "err"}`}>{label(p.status)}</span></td><td>{p.participant_records?.age_group || "—"}</td><td>{p.participant_records?.guardian_consent_status || "—"}</td><td className="small">{fmtDateTime(p.created_at)}</td></tr>
        ))}</tbody>
      </table></div>
      <Pager page={page} total={totalPeople || 0} size={SIZE} path="/gestao/pessoas" params={{ q: sp.q, papel: sp.papel, status: sp.status }} />
    </div>
  );
}
