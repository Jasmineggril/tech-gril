import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Novidades" };

export default async function Novidades() {
  const v = await requireViewer();
  const conn = await db(); // RLS: somente itens internos aprovados (coordenação vê todos)
  const { data } = await conn.from("publications").select("*").eq("status", "aprovada").eq("audience", "interna").order("updated_at", { ascending: false }).limit(50);
  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <header className="page-head"><h1>Novidades</h1><p>Informações do programa revisadas e aprovadas pela coordenação, com responsável e data de atualização.</p></header>
      {v.profile.role === "coordenacao" && <p className="small"><a href="/gestao/configuracoes#novidades">Criar e revisar novidades</a></p>}
      {(data || []).map((p) => (
        <article key={p.id} className="card">
          <h2 style={{ fontSize: "1.15rem" }}>{p.title}</h2>
          <p className="small muted">Responsável: {p.responsible || "—"} · atualizado em {fmtDateTime(p.updated_at || p.created_at)} · revisado em {fmtDateTime(p.reviewed_at || p.approved_at)}</p>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>
        </article>
      ))}
      {!data?.length && <p className="alert info">Ainda não há novidades publicadas.</p>}
    </div>
  );
}
