import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Referências e caminhos" };
const CAT: Record<string, string> = { curso_livre: "Cursos livres", tecnico: "Formação técnica", graduacao: "Graduação e ingresso", bolsa: "Bolsas", oportunidade: "Olimpíadas e oportunidades", comunidade: "Comunidades" };

const Verified = ({ v, r }: { v: string | null; r: string }) =>
  v ? <span className="small muted">Fonte verificada em {fmtDate(v)}</span> : <span className="small muted">Registrado em {fmtDate(r)} · <span className="badge warn">verificação da fonte pendente</span></span>;

export default async function Caminhos() {
  await requireViewer();
  const conn = await db();
  const [{ data: refs }, { data: paths }] = await Promise.all([
    conn.from("references_women").select("*").order("sort"),
    conn.from("pathways").select("*").order("sort"),
  ]);
  const groups = Object.keys(CAT).map((k) => [k, (paths || []).filter((p) => p.category === k)] as const).filter(([, l]) => l.length);
  return (
    <div className="stack">
      <header className="page-head"><h1>Referências femininas e caminhos</h1><p>Mulheres que construíram a tecnologia e caminhos para você continuar estudando. Informações sujeitas a mudança: confira sempre a fonte oficial, datas e critérios de cada edital.</p></header>
      <section>
        <h2>Mulheres na tecnologia</h2>
        <div className="grid g3">{(refs || []).map((r) => (
          <article key={r.id} className="card"><p className="eyebrow">{r.area}</p><h3>{r.name}</h3><p className="small">{r.summary}</p><p className="small"><a href={r.source_url} target="_blank" rel="noopener noreferrer">Fonte</a></p><Verified v={r.verified_on} r={r.recorded_on} /></article>
        ))}</div>
      </section>
      <section>
        <h2>Caminhos para continuar</h2>
        {groups.map(([k, list]) => (
          <div key={k} style={{ marginBottom: "1rem" }}>
            <h3>{CAT[k]}</h3>
            <div className="grid g2">{list.map((p) => <article key={p.id} className="card"><h4 style={{ margin: 0 }}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a></h4><p className="small muted" style={{ margin: 0 }}>{p.institution}</p><p className="small">{p.description}</p><Verified v={p.verified_on} r={p.recorded_on} /></article>)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
