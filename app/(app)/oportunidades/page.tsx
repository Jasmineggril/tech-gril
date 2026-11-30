import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { Pager, pageOf } from "@/components/Pager";
import { OpportunityCard } from "@/components/OpportunityCard";
import { AREAS, CATEGORIES, EDITION, EXPERIENCE, LANGUAGES, MODALITY, SCOPE, STAGES, isAccessible, type Opportunity } from "@/lib/opportunities";

export const metadata = { title: "Central de Oportunidades" };
type SP = { q?: string; categoria?: string; area?: string; etapa?: string; experiencia?: string; local?: string; modalidade?: string; idioma?: string; gratuita?: string; brasil?: string; situacao?: string; pagina?: string };
const SIZE = 12;

export default async function Oportunidades({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const v = await requireViewer();
  const conn = await db();
  // A Central é curta (curadoria manual): filtramos no servidor depois de ler as publicadas.
  const [{ data: all }, { data: mine }] = await Promise.all([
    conn.from("opportunities").select("*").eq("curation_status", "publicada").order("updated_at", { ascending: false }),
    conn.from("opportunity_tracking").select("opportunity_id,saved,status").eq("user_id", v.id),
  ]);
  const track = new Map((mine || []).map((t) => [t.opportunity_id, t]));
  const q = (sp.q || "").toLowerCase().trim();
  const situacao = sp.situacao ?? "ativas";
  const list = ((all || []) as Opportunity[]).filter((o) =>
    (!q || [o.title, o.institution, o.description, o.benefit].join(" ").toLowerCase().includes(q)) &&
    (!sp.categoria || o.category === sp.categoria) &&
    (!sp.area || o.tech_areas.includes(sp.area)) &&
    (!sp.etapa || o.stages.includes(sp.etapa) || o.stages.length === 0) &&
    (!sp.experiencia || o.experience === sp.experiencia || o.experience === "qualquer") &&
    (!sp.local || o.scope === sp.local) &&
    (!sp.modalidade || o.modality === sp.modalidade) &&
    (!sp.idioma || o.languages.includes(sp.idioma)) &&
    (!sp.gratuita || o.cost_type === "gratuita") &&
    (!sp.brasil || o.brazil_eligibility === "confirmada") &&
    (situacao === "todas" || (situacao === "ativas" ? o.edition_status !== "encerrada" : o.edition_status === situacao)),
  );
  // Destaque: gratuitas e acessíveis a brasileiras primeiro; depois abertas; depois o restante.
  const rank = (o: Opportunity) => (isAccessible(o) ? 0 : 2) + (o.edition_status === "aberta" ? 0 : 1);
  list.sort((a, b) => rank(a) - rank(b) || (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  const page = pageOf(sp.pagina);
  const shown = list.slice((page - 1) * SIZE, page * SIZE);
  const today = new Date().toISOString().slice(0, 10);
  const sel = (name: keyof SP, label: string, opts: Record<string, string>, any = "Todas") => (
    <div className="field"><label htmlFor={`f-${name}`}>{label}</label>
      <select id={`f-${name}`} name={name} defaultValue={sp[name] || ""}><option value="">{any}</option>{Object.entries(opts).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
  );
  const active = Object.entries(sp).some(([k, val]) => val && !["pagina", "situacao"].includes(k)) || (sp.situacao && sp.situacao !== "ativas");
  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">Estudo, carreira e colaboração</p>
        <h1>Central de Oportunidades</h1>
        <p>Comunidades, bolsas, estágios, mentorias, cursos, eventos, hackathons e programas de liderança e de retorno ao mercado, com curadoria da equipe TECH GIRL. Requisitos, custos e prazos são conferidos nas fontes oficiais; o que ainda não foi confirmado aparece marcado.</p>
        <p className="row small" style={{ margin: 0 }}><a className="btn secondary small" href="/oportunidades/minhas">Minhas oportunidades ({(mine || []).length})</a></p>
      </header>
      <p className="alert info small">As organizações listadas são <strong>instituições externas</strong>: parcerias com o TECH GIRL só existem quando indicadas como confirmadas. Cursos e certificados externos <strong>não</strong> fazem parte da formação nem da certificação institucional da UnDF.</p>
      <details className="card filters" open={!!active}>
        <summary><strong>Buscar e filtrar</strong></summary>
        <form method="get" className="stack" style={{ marginTop: ".75rem" }}>
          <div className="field"><label htmlFor="f-q">Buscar</label><input id="f-q" name="q" defaultValue={sp.q} placeholder="Nome, instituição ou benefício" /></div>
          <div className="grid g3">
            {sel("categoria", "Categoria", CATEGORIES)}
            {sel("area", "Área tecnológica", AREAS)}
            {sel("etapa", "Etapa de ensino", STAGES)}
            {sel("experiencia", "Experiência", EXPERIENCE, "Qualquer")}
            {sel("local", "Localização", SCOPE, "Qualquer")}
            {sel("modalidade", "Modalidade", MODALITY, "Qualquer")}
            {sel("idioma", "Idioma", LANGUAGES, "Qualquer")}
            <div className="field"><label htmlFor="f-situacao">Situação das inscrições</label>
              <select id="f-situacao" name="situacao" defaultValue={situacao}><option value="ativas">Abertas, recorrentes e aguardando edição</option>{Object.entries(EDITION).map(([k, l]) => <option key={k} value={k}>{l}</option>)}<option value="todas">Todas, inclusive encerradas</option></select></div>
          </div>
          <div className="row">
            <label className="check"><input type="checkbox" name="gratuita" value="1" defaultChecked={!!sp.gratuita} /> Somente gratuitas</label>
            <label className="check"><input type="checkbox" name="brasil" value="1" defaultChecked={!!sp.brasil} /> Somente com elegibilidade confirmada para residentes no Brasil</label>
          </div>
          <div className="row"><button className="btn small">Aplicar filtros</button><a className="btn ghost small" href="/oportunidades">Limpar</a></div>
        </form>
      </details>
      {shown.length ? (
        <div className="grid g2">{shown.map((o) => <OpportunityCard key={o.id} o={o} track={track.get(o.id)} today={today} />)}</div>
      ) : (
        <section className="card empty"><h2>{(all || []).length ? "Nenhuma oportunidade com esses filtros" : "A curadoria ainda está preparando o catálogo"}</h2>
          <p className="small">{(all || []).length ? "Tente remover algum filtro." : "Cada oportunidade só entra depois de verificada na fonte oficial pela equipe. Volte em breve."}</p></section>
      )}
      <Pager page={page} total={list.length} size={SIZE} path="/oportunidades" params={{ ...sp, pagina: undefined }} />
    </div>
  );
}
