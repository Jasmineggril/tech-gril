import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";
import { Form } from "@/components/Form";
import { ProjectFields } from "@/components/ProjectFields";
import { saveProject } from "./actions";

export const metadata = { title: "Projetos" };

export default async function GestaoProjetos() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [{ data: projects }, { data: cohorts }, { data: mentors }, { data: hacks }] = await Promise.all([
    conn.from("projects").select("*, project_members(user_id)").order("created_at"),
    conn.from("cohorts").select("id,name"), conn.from("profiles").select("id,full_name").in("role", ["mentora", "coordenacao"]).eq("status", "aprovada"),
    conn.from("hackathons").select("id,title"),
  ]);
  const by = (s: string) => (projects || []).filter((p) => p.status === s).length;
  return (
    <div className="stack">
      <header className="page-head"><h1>Projetos</h1><p>Meta de referência: 10 projetos. Cadastros iniciais são vagas propostas, sem equipes ou resultados.</p></header>
      <div className="grid g4">{["planejado", "confirmado", "em_execucao", "executado", "validado"].map((s) => <div key={s} className="card stat"><b>{by(s)}</b><span>{label(s)}</span></div>)}</div>
      <details className="card"><summary><strong>Novo projeto</strong></summary><Form action={saveProject} submit="Criar" reset><ProjectFields coord cohorts={cohorts || []} mentors={mentors || []} hackathons={hacks || []} /></Form></details>
      <div className="table-wrap"><table><thead><tr><th>Projeto</th><th>Etapa</th><th>Situação</th><th>Equipe</th><th>Hackathon</th></tr></thead>
        <tbody>{(projects || []).map((p: any) => <tr key={p.id}><td><a href={`/gestao/projetos/${p.id}`}>{p.title}</a></td><td>{label(p.stage)}</td><td><span className="badge">{label(p.status)}</span></td><td>{p.project_members.length}</td><td>{p.hackathon_id ? "sim" : "—"}</td></tr>)}</tbody></table></div>
    </div>
  );
}
