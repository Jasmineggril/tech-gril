import { DeleteRecord } from "@/components/DeleteRecord";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { Form } from "@/components/Form";
import { ProjectFields } from "@/components/ProjectFields";
import { projectMember, saveProject } from "../actions";

export default async function GestaoProjeto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer({ roles: ["coordenacao", "mentora"] });
  const conn = await db();
  const { data: p } = await conn.from("projects").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const coord = v.profile.role === "coordenacao";
  const [{ data: members }, { data: people }, { data: cohorts }, { data: mentors }, { data: hacks }] = await Promise.all([
    conn.from("project_members").select("user_id, profiles(full_name)").eq("project_id", id),
    conn.from("profiles").select("id,full_name").eq("role", "participante").eq("status", "aprovada").order("full_name"),
    conn.from("cohorts").select("id,name"), conn.from("profiles").select("id,full_name").in("role", ["mentora", "coordenacao"]).eq("status", "aprovada"),
    conn.from("hackathons").select("id,title"),
  ]);
  return (
    <div className="stack">
      <nav className="small"><a href="/gestao/projetos">← Projetos</a> · <a href={`/projetos/${id}`}>ver como equipe (tarefas e entregas)</a></nav>
      <header className="page-head"><h1>{p.title}</h1></header>
      <section className="card"><h2>Dados, etapa e orientação</h2><Form action={saveProject}><ProjectFields p={p} coord={coord} cohorts={cohorts || []} mentors={mentors || []} hackathons={hacks || []} /></Form></section>
      {coord && (
        <section className="card"><h2>Equipe</h2>
          <ul className="list">{(members || []).map((m: any) => <li key={m.user_id} className="row between">{m.profiles?.full_name}<Form action={projectMember} submit="Remover" secondary inline><input type="hidden" name="projectId" value={id} /><input type="hidden" name="userId" value={m.user_id} /><input type="hidden" name="remove" value="1" /></Form></li>)}</ul>
          <Form action={projectMember} submit="Adicionar integrante" inline><input type="hidden" name="projectId" value={id} /><select name="userId" aria-label="Participante" required defaultValue="">{[<option key="" value="" disabled>Selecione</option>, ...(people || []).filter((x) => !(members || []).some((m) => m.user_id === x.id)).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)]}</select></Form>
        </section>
      )}
      {v.profile.role === "coordenacao" && <section className="card"><DeleteRecord kind="projeto" id={id} name={p.title} /></section>}
    </div>
  );
}
