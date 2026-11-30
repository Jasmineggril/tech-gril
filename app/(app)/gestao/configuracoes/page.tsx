import { DeleteRecord } from "@/components/DeleteRecord";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { deliverable, goals as saveGoals, program, publication, settings } from "./actions";

export const metadata = { title: "Metas e configurações" };

export default async function Config() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [{ data: s }, { data: goals }, { data: dels }, { data: programs }, { data: pubs }] = await Promise.all([
    conn.from("settings").select("*").eq("program_id", "techgirl"),
    conn.from("program_goals").select("*").order("sort"),
    conn.from("deliverables").select("*").order("sort"),
    conn.from("programs").select("*"),
    conn.from("publications").select("*").order("created_at", { ascending: false }),
  ]);
  const get = (k: string) => s?.find((x) => x.key === k)?.value;
  return (
    <div className="stack">
      <header className="page-head"><h1>Metas e configurações</h1></header>
      <section className="card"><h2>Entrada de participantes</h2>
        <Form action={settings}><div className="field"><label>Modo<select name="enrollment_mode" defaultValue={(get("enrollment_mode") as string) || "convite"}><option value="convite">Somente por convite</option><option value="aprovacao">Solicitação com aprovação da coordenação</option><option value="ambos">Convite e solicitação com aprovação</option></select></label></div></Form>
      </section>
      {(programs || []).map((p) => (
        <section key={p.id} className="card"><h2>Metas — {p.short_name}</h2><p className="small muted">{p.name}</p>
          <Form action={saveGoals}>
            <input type="hidden" name="program" value={p.id} />
            <div className="grid g3">{(goals || []).filter((g) => g.program_id === p.id).map((g) => <div key={g.key} className="field"><label>{g.label}<input name={`t_${g.key}`} type="number" min={0} defaultValue={g.target} /></label><p className="hint">Fonte: {g.source}</p></div>)}</div>
            <div className="field"><label>Documento de referência (se alterado)<input name="source" placeholder="Ex.: Plano de trabalho revisado, versão de 01/12/2026" /></label></div>
          </Form>
        </section>
      ))}
      <section className="card" id="produtos"><h2>Produtos e prazos</h2>
        {(dels || []).map((d) => (
          <details key={d.id}><summary>{d.title} — <span className="badge outline">{d.status.replace("_", " ")}</span></summary>
            <Form action={deliverable}><input type="hidden" name="id" value={d.id} />
              <div className="grid g4"><div><label>Situação<select name="status" defaultValue={d.status}><option value="a_iniciar">A iniciar</option><option value="em_andamento">Em andamento</option><option value="concluido">Concluído</option></select></label></div><div><label>Responsável<input name="owner" defaultValue={d.owner} /></label></div><div><label>Prazo<input type="date" name="due_on" defaultValue={d.due_on || ""} /></label></div><div><label>Link<input name="link_url" type="url" defaultValue={d.link_url} /></label></div></div>
              <div className="field"><label>Notas<input name="notes" defaultValue={d.notes} /></label></div></Form>
            <DeleteRecord kind="produto" id={d.id} name={d.title} />
          </details>
        ))}
      </section>
      <section className="card"><h2>Integrações</h2>
        <p>E-mail: <span className="badge warn">desativado</span> — lembretes por e-mail dependem de autorização explícita da coordenação e de SMTP próprio. Os e-mails de acesso (redefinição de senha) são enviados pelo Neon Auth; em produção, configure SMTP personalizado no Neon (Auth → Email). As participantes podem autorizar e-mails no perfil; sem isso, apenas notificações internas são usadas.</p>
      </section>
      <section className="card"><h2>Outros programas (ex.: PoC Girl Techs/STEMulheres)</h2>
        <p className="small">Cada programa tem públicos, metas, territórios, evidências e relatórios identificados separadamente.</p>
        <Form action={program} submit="Cadastrar programa" reset>
          <div className="grid g3"><div><label>Identificador<input name="id" required placeholder="stemulheres" /></label></div><div><label>Nome curto<input name="short_name" required /></label></div><div><label>Território<input name="territory" /></label></div></div>
          <div className="field"><label>Nome completo<input name="name" required /></label></div><div className="field"><label>Público<input name="audience" /></label></div>
        </Form>
      </section>
      <section className="card" id="novidades"><h2>Novidades (revisão antes da publicação)</h2>
        <p className="small">Notícias, resultados e informações institucionais: rascunho → revisão → aprovação. Cada item registra responsável e data de atualização. Itens <strong>internos</strong> aprovados aparecem em Novidades para quem tem acesso. A <strong>divulgação externa</strong> só pode ser aprovada pela proprietária e a área pública segue desativada.</p>
        <Form action={publication} submit="Criar rascunho" reset><input type="hidden" name="action" value="criar" />
          <div className="grid g3"><div className="field"><label>Título<input name="title" required /></label></div><div className="field"><label>Responsável pelo conteúdo<input name="responsible" required /></label></div><div className="field"><label>Alcance<select name="audience" defaultValue="interna"><option value="interna">Interna (plataforma)</option><option value="externa">Externa (exige aprovação da proprietária)</option></select></label></div></div>
          <div className="field"><label>Texto<textarea name="body" /></label></div></Form>
        <ul className="list">{(pubs || []).map((p) => <li key={p.id}><p className="row"><strong>{p.title}</strong><span className="badge">{p.status.replace("_", " ")}</span><span className="badge outline">{p.audience}</span><span className="small muted">responsável: {p.responsible || "—"} · atualizado {fmtDateTime(p.updated_at || p.created_at)}{p.reviewed_at ? ` · revisado ${fmtDateTime(p.reviewed_at)}` : ""}</span></p>
          <div className="row">{p.status === "rascunho" && <Form action={publication} submit="Enviar para revisão" inline secondary><input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value="solicitar" /></Form>}
            {p.status === "aguardando_aprovacao" && <Form action={publication} submit="Revisar e aprovar" inline><input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value="aprovar" /></Form>}
            {p.status === "aprovada" && <Form action={publication} submit="Retirar" inline secondary><input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value="retirar" /></Form>}</div><DeleteRecord kind="novidade" id={p.id} name={p.title} /></li>)}</ul>
      </section>
    </div>
  );
}
