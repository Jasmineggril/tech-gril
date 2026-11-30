import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";
import { Form } from "@/components/Form";
import { createCourse } from "./actions";

export const metadata = { title: "Cursos e revisão" };

export default async function GestaoCursos() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [{ data: courses }, { data: versions }, { data: ens }] = await Promise.all([
    conn.from("courses").select("*").order("sort"),
    conn.from("course_versions").select("course_id,version,status,hours,hours_status,review_note"),
    conn.from("enrollments").select("course_id,status"),
  ]);
  const pendingReview = (versions || []).filter((v) => ["rascunho", "em_revisao", "aprovada"].includes(v.status) || v.hours_status === "proposta");
  return (
    <div className="stack">
      <header className="page-head"><h1>Cursos e revisão pedagógica</h1><p>Revise e aprove conteúdos antes da disponibilização. Cada edição gera uma nova versão; matrículas preservam a versão em que começaram.</p></header>
      <section className="card">
        <h2>Pendências de aprovação pedagógica</h2>
        <ul className="list">{pendingReview.map((v) => <li key={v.course_id + v.version} className="row"><a href={`/gestao/cursos/${v.course_id}`}>{v.course_id} · v{v.version}</a><span className="badge warn">{label(v.status)}</span>{v.hours_status === "proposta" && <span className="badge outline">carga horária proposta ({Number(v.hours)} h)</span>}</li>)}</ul>
      </section>
      <div className="table-wrap"><table>
        <thead><tr><th>Curso</th><th>Trilha</th><th>Versão publicada</th><th>Versões</th><th>Matrículas</th><th>Concluídas</th></tr></thead>
        <tbody>{(courses || []).map((c) => {
          const vs = (versions || []).filter((v) => v.course_id === c.id).sort((a, b) => b.version - a.version);
          const e = (ens || []).filter((x) => x.course_id === c.id);
          return <tr key={c.id}><td><a href={`/gestao/cursos/${c.id}`}>{c.title}</a></td><td>{c.track}</td><td>{c.published_version ? `v${c.published_version}` : <span className="badge warn">não publicado</span>}</td><td className="small">{vs.map((v) => `v${v.version} ${label(v.status)}`).join(" · ")}</td><td>{e.length}</td><td>{e.filter((x) => x.status !== "em_andamento").length}</td></tr>;
        })}</tbody>
      </table></div>
      <section className="card"><h2>Novo curso</h2>
        <Form action={createCourse} submit="Criar curso (rascunho)" reset>
          <div className="grid g3"><div className="field"><label>Identificador<input name="id" required pattern="[a-z0-9-]{3,60}" placeholder="ex.: robotica-basica" /></label></div><div className="field"><label>Título<input name="title" required /></label></div><div className="field"><label>Trilha<input name="track" /></label></div></div>
        </Form>
      </section>
    </div>
  );
}
