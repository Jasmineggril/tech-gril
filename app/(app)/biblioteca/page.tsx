import { requireViewer, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate, label } from "@/lib/format";

export const metadata = { title: "Biblioteca" };
const UNDF_NORMAS = "https://universidade.df.gov.br/normas-e-cartilhas";
const TEMAS = ["Mulheres na ciência", "Inclusão", "Acessibilidade", "Antirracismo", "Prevenção ao assédio"];

export default async function Biblioteca() {
  const v = await requireViewer();
  const conn = await db();
  const [{ data: courses }, { data: versions }, { data: plans }] = await Promise.all([
    conn.from("courses").select("id,title,track,published_version").not("published_version", "is", null).order("sort"),
    conn.from("course_versions").select("course_id,version,owner_name,created_at,content").eq("status", "publicada"),
    isStaff(v) ? conn.from("lesson_plans").select("id,title,status,duration_min,updated_at").order("title") : Promise.resolve({ data: [] as any[] }),
  ]);
  return (
    <div className="stack">
      <header className="page-head"><h1>Biblioteca</h1><p>Materiais autorais do TECH GIRL e referências institucionais, com autoria identificada. As cartilhas institucionais são materiais de apoio e não substituem o plano pedagógico nem as regras do projeto.</p></header>
      <section className="card">
        <h2>Materiais do TECH GIRL</h2>
        <p className="small muted">Autoria: equipe TECH GIRL UnDF. Conteúdo didático das aulas publicadas, com versão e data. Para estudar sem conexão, abra a aula e use “Imprimir aula” para salvar em PDF.</p>
        <div className="table-wrap"><table><thead><tr><th>Material</th><th>Trilha</th><th>Aulas</th><th>Responsável e versão</th></tr></thead>
          <tbody>{(courses || []).map((c) => { const ver = (versions || []).find((x) => x.course_id === c.id && x.version === c.published_version); const lessons = (ver?.content?.modules || []).flatMap((m: any) => m.lessons); return (
            <tr key={c.id}><td><a href={`/cursos/${c.id}`}>{c.title}</a></td><td>{c.track}</td><td className="small">{lessons.map((l: any) => <div key={l.id}><a href={`/cursos/${c.id}/aula/${l.id}`}>{l.title}</a></div>)}</td><td className="small">{ver?.owner_name || "Equipe TECH GIRL"} · v{c.published_version} · {fmtDate(ver?.created_at)}</td></tr>
          ); })}</tbody></table></div>
        <p className="small muted">As aulas abrem depois da matrícula no curso, que fica registrada no seu progresso.</p>
      </section>
      {isStaff(v) && (
        <section className="card">
          <h2>Kit da facilitadora</h2>
          <p className="small muted">Planos de aula com objetivos, duração, recursos, exercícios, avaliação e alternativas para poucos equipamentos. Só os aprovados devem ser usados nas atividades.</p>
          <ul className="list">{(plans || []).map((p: any) => <li key={p.id} className="row between"><a href={`/kit?id=${p.id}`}>{p.title}</a><span className={`badge ${p.status === "aprovado" ? "ok" : "warn"}`}>{label(p.status)} · {p.duration_min} min</span></li>)}</ul>
          <p className="small muted">Slides e apresentações ainda não foram produzidos: entram como materiais do kit depois de elaborados e aprovados.</p>
        </section>
      )}
      <section className="card">
        <h2>Referências institucionais da UnDF</h2>
        <p><a href={UNDF_NORMAS} target="_blank" rel="noopener noreferrer">Normas e cartilhas — Universidade do Distrito Federal</a></p>
        <p className="small">Temas de apoio indicados pela coordenação: {TEMAS.join(" · ")}.</p>
        <p className="alert warn small">A disponibilidade do link e dos documentos não foi conferida nesta versão, porque o ambiente de desenvolvimento não acessa o site da UnDF. A coordenação deve conferir os documentos e registrar aqui cada cartilha (título, órgão autor, data e link). Documento indisponível deve ser indicado como tal.</p>
      </section>
      <section className="card">
        <h2>Referências femininas e caminhos de formação</h2>
        <p className="small">Mulheres na tecnologia e oportunidades de continuidade dos estudos, com fonte e data de registro: <a href="/caminhos">Referências e caminhos</a>.</p>
      </section>
    </div>
  );
}
