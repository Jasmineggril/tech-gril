import { requireViewer, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";

export const metadata = { title: "Projetos" };

export default async function Projetos() {
  const v = await requireViewer();
  const conn = await db();
  const { data } = await conn.from("projects").select("*, project_members(user_id)").order("created_at");
  const list = (data || []).filter((p: any) => isStaff(v) || p.project_members.some((m: any) => m.user_id === v.id));
  return (
    <div className="stack">
      <header className="page-head"><h1>Projetos</h1><p>Projetos em equipe com etapas, tarefas, entregas, orientação e apresentação final.</p></header>
      {v.profile.role === "coordenacao" && <a className="btn small" href="/gestao/projetos">Gerenciar projetos</a>}
      <div className="grid g2">{list.map((p: any) => (
        <a key={p.id} href={`/projetos/${p.id}`} className="card" style={{ textDecoration: "none", color: "inherit" }}>
          <h2 style={{ fontSize: "1.1rem" }}>{p.title}</h2>
          <p className="row"><span className="badge outline">Etapa: {label(p.stage)}</span><span className="badge">{label(p.status)}</span><span className="badge outline">{p.project_members.length} integrante(s)</span></p>
          <p className="small">{p.description}</p>
        </a>
      ))}</div>
      {!list.length && <p className="alert info">Você ainda não faz parte de uma equipe de projeto. A coordenação forma as equipes ao longo do programa.</p>}
    </div>
  );
}
