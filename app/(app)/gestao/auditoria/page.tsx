import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { Pager, pageOf } from "@/components/Pager";

export const metadata = { title: "Auditoria" };

export default async function Auditoria({ searchParams }: { searchParams: Promise<{ acao?: string; pagina?: string }> }) {
  await requireViewer({ roles: ["coordenacao"] });
  const sp = await searchParams;
  const conn = await db();
  const page = pageOf(sp.pagina), SIZE = 100;
  let q = conn.from("audit_log").select("*").order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  let c = conn.from("audit_log").select("*", { count: "exact", head: true });
  if (sp.acao) { q = q.ilike("action", `%${sp.acao}%`); c = c.ilike("action", `%${sp.acao}%`); }
  const [{ data }, { count: total }] = await Promise.all([q, c]);
  const ids = [...new Set((data || []).map((d) => d.actor_id).filter(Boolean))];
  const { data: people } = ids.length ? await conn.from("profiles").select("id,full_name").in("id", ids) : { data: [] as any[] };
  const name = (id: string) => people?.find((p) => p.id === id)?.full_name || id?.slice(0, 8) || "sistema";
  return (
    <div className="stack">
      <header className="page-head"><h1>Trilha de auditoria</h1><p>Registro das alterações administrativas (aprovações, papéis, correções, certificação, conteúdos, metas, presença e exportações).</p></header>
      <form method="get" className="row"><label>Ação <input name="acao" defaultValue={sp.acao} /></label><button className="btn small">Filtrar</button></form>
      <div className="table-wrap"><table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Entidade</th><th>Detalhes</th></tr></thead>
        <tbody>{(data || []).map((d) => <tr key={d.id}><td className="small">{fmtDateTime(d.created_at)}</td><td>{name(d.actor_id)}</td><td>{d.action}</td><td className="small">{d.entity} {d.entity_id?.slice(0, 36)}</td><td className="small"><code>{JSON.stringify(d.details).slice(0, 200)}</code></td></tr>)}</tbody></table></div>
      <Pager page={page} total={total || 0} size={SIZE} path="/gestao/auditoria" params={{ acao: sp.acao }} />
    </div>
  );
}
