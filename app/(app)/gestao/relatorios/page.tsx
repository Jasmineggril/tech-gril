import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildReport } from "@/lib/reports";
import { fmtDateTime, label } from "@/lib/format";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "Relatórios" };
type SP = { de?: string; ate?: string; turma?: string; escola?: string; curso?: string; projeto?: string; programa?: string };

export default async function Relatorios({ searchParams }: { searchParams: Promise<SP> }) {
  await requireViewer({ roles: ["coordenacao"] });
  const sp = await searchParams;
  const conn = await db();
  const [{ data: cohorts }, { data: schools }, { data: courses }, { data: projects }, { data: programs }] = await Promise.all([
    conn.from("cohorts").select("id,name"), conn.from("schools").select("id,name"), conn.from("courses").select("id,title"), conn.from("projects").select("id,title"), conn.from("programs").select("id,short_name"),
  ]);
  const r = await buildReport({ from: sp.de, to: sp.ate, cohort: sp.turma, school: sp.escola, course: sp.curso, project: sp.projeto, program: sp.programa });
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  const goal = (k: string) => r.goals.find((g) => g.key === k)?.target;
  const Table = ({ rows }: { rows: Record<string, unknown>[] }) => rows.length ? (
    <div className="table-wrap"><table><thead><tr>{Object.keys(rows[0]).map((k) => <th key={k}>{k.replace(/_/g, " ")}</th>)}</tr></thead><tbody>{rows.map((x, i) => <tr key={i}>{Object.values(x).map((v, j) => <td key={j}>{String(v)}</td>)}</tr>)}</tbody></table></div>
  ) : <p className="muted">Sem dados para os filtros.</p>;
  return (
    <div className="stack">
      <header className="page-head row between"><div><h1>Relatórios</h1><p>Gerado em {fmtDateTime(r.generatedAt)}. Pessoas são contadas uma única vez (presença, matrícula ou projeto), mesmo que participem de várias ações.</p></div><PrintButton /></header>
      <form className="card grid g4 no-print" method="get">
        <div><label>De<input type="date" name="de" defaultValue={sp.de} /></label></div>
        <div><label>Até<input type="date" name="ate" defaultValue={sp.ate} /></label></div>
        <div><label>Programa<select name="programa" defaultValue={sp.programa || "techgirl"}>{(programs || []).map((p) => <option key={p.id} value={p.id}>{p.short_name}</option>)}</select></label></div>
        <div><label>Turma<select name="turma" defaultValue={sp.turma || ""}><option value="">Todas</option>{(cohorts || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
        <div><label>Escola<select name="escola" defaultValue={sp.escola || ""}><option value="">Todas</option>{(schools || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
        <div><label>Curso<select name="curso" defaultValue={sp.curso || ""}><option value="">Todos</option>{(courses || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label></div>
        <div><label>Projeto<select name="projeto" defaultValue={sp.projeto || ""}><option value="">Todos</option>{(projects || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label></div>
        <div style={{ alignSelf: "end" }}><button className="btn">Aplicar</button></div>
      </form>
      <section className="card no-print"><h2>Exportar</h2><p className="row">{["atividades", "horas", "cursos", "projetos", "escolas", "json"].map((t) => <a key={t} className="btn secondary small" href={`/api/relatorios?tipo=${t}&${qs}`}>{t === "json" ? "Relatório completo (JSON)" : `${t} (CSV)`}</a>)}</p></section>
      <section className="card"><h2>Metas e execução</h2>
        <div className="table-wrap"><table><thead><tr><th>Meta</th><th>Previsto</th><th>Realizado (validado)</th><th>Em andamento</th></tr></thead><tbody>
          <tr><td>Atividades (oficinas, mentorias, palestras)</td><td>{goal("atividades")}</td><td>{r.activityStatus.validada || 0}</td><td className="small">planejadas {r.activityStatus.planejada || 0} · confirmadas {r.activityStatus.confirmada || 0} · executadas {r.activityStatus.executada || 0}</td></tr>
          <tr><td>Projetos</td><td>{goal("projetos")}</td><td>{r.projectStatus.validado || 0}</td><td className="small">{Object.entries(r.projectStatus).map(([k, v]) => `${label(k)} ${v}`).join(" · ")}</td></tr>
          <tr><td>Escolas públicas</td><td>{goal("escolas")}</td><td>{r.schools.filter((s) => s.situacao === "validada" || s.situacao === "encerrada").length}</td><td className="small">{r.schools.map((s) => label(s.situacao as string)).join(" · ")}</td></tr>
          <tr><td>Estudantes UnDF (únicas)</td><td>{goal("estudantes_undf")}</td><td>{r.uniq.universitaria}</td><td></td></tr>
          <tr><td>Estudantes educação básica (únicas, na plataforma)</td><td>{goal("estudantes_basica")}</td><td>{r.uniq.educacao_basica}</td><td className="small">+ {r.schools.reduce((a, s) => a + Number(s.estudantes_alcancadas), 0)} registradas nas escolas (contagem informada, pode sobrepor)</td></tr>
        </tbody></table></div>
        <p className="small muted">Pessoas únicas no período: {r.uniq.total} (universitárias {r.uniq.universitaria}, educação básica {r.uniq.educacao_basica}, comunidade {r.uniq.comunidade}). Entregas: {r.deliveries.entregues} (corrigidas {r.deliveries.corrigidas}, aguardando {r.deliveries.aguardando}, ajustes {r.deliveries.refazer}). Certificação: {Object.entries(r.certStatus).map(([k, v]) => `${label(k)} ${v}`).join(" · ") || "—"}.</p>
      </section>
      <section className="card"><h2>Atividades — horas previstas, registradas e validadas</h2><Table rows={r.activities} /></section>
      <section className="card"><h2>Participação por pessoa</h2><Table rows={r.hoursByPerson} /></section>
      <section className="card"><h2>Cursos</h2><Table rows={r.courses} /></section>
      <section className="card"><h2>Projetos</h2><Table rows={r.projects} /></section>
      <section className="card"><h2>Escolas</h2><Table rows={r.schools} /></section>
    </div>
  );
}
