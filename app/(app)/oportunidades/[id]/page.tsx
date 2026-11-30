import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { Form } from "@/components/Form";
import { trackOpportunity } from "../actions";
import { AREAS, BRAZIL, CATEGORIES, COST, EDITION, EXPERIENCE, LANGUAGES, MODALITY, SCOPE, SKILLS, STAGES, TRACK, ageText, isAccessible, matchSkills, type Opportunity } from "@/lib/opportunities";

export const metadata = { title: "Oportunidade" };

export default async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer();
  const conn = await db();
  const [{ data: o }, { data: t }, { data: enr }] = await Promise.all([
    conn.from("opportunities").select("*").eq("id", id).eq("curation_status", "publicada").maybeSingle<Opportunity>(),
    conn.from("opportunity_tracking").select("*").eq("user_id", v.id).eq("opportunity_id", id).maybeSingle(),
    conn.from("enrollments").select("course_id,status").eq("user_id", v.id),
  ]);
  if (!o) notFound();
  const m = matchSkills(o.skills, enr || []);
  const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div><dt>{k}</dt><dd>{children}</dd></div>;
  return (
    <div className="stack">
      <p className="small"><a href="/oportunidades">← Central de Oportunidades</a></p>
      <header className="page-head">
        <p className="eyebrow">{CATEGORIES[o.category]} · {EDITION[o.edition_status]}</p>
        <h1>{o.title}</h1>
        <p style={{ margin: 0 }}>{o.institution} · <span className="badge outline">Instituição externa{o.partnership_confirmed ? " · parceria confirmada com o TECH GIRL" : " · sem parceria confirmada"}</span></p>
        {isAccessible(o) && <p className="opp-flag" role="note">✦ Gratuita e aberta a quem mora no Brasil</p>}
      </header>
      {o.unconfirmed && <p className="alert warn"><strong>Ainda não confirmado:</strong> {o.unconfirmed}</p>}
      {(o.category === "curso_externo" || o.external_certificate) && <p className="alert info small">Curso ou certificado <strong>externo</strong>, emitido pela instituição responsável. Não substitui as formações nem a certificação institucional da UnDF no TECH GIRL.</p>}
      <div className="grid g2">
        <section className="card">
          <h2>Sobre</h2>
          <p style={{ whiteSpace: "pre-line" }}>{o.description || "Descrição a confirmar."}</p>
          <dl className="opp-facts">
            <Row k="Benefício oferecido">{o.benefit}</Row>
            <Row k="Custo"><span className="badge">{COST[o.cost_type]}</span>{o.cost_note && <><br />{o.cost_note}</>}</Row>
            <Row k="Prazo">{o.deadline ? fmtDate(o.deadline) : "Sem data"}{o.deadline_note && <> · {o.deadline_note}</>}</Row>
            <Row k="Situação das inscrições">{EDITION[o.edition_status]}</Row>
          </dl>
        </section>
        <section className="card">
          <h2>Quem pode participar</h2>
          <dl className="opp-facts">
            <Row k="Público elegível">{o.eligible_public || "A confirmar"}</Row>
            <Row k="Escolaridade">{o.schooling_req || "Sem exigência informada"}{o.stages.length ? <><br /><span className="small">{o.stages.map((s) => STAGES[s]).join(" · ")}</span></> : null}</Row>
            <Row k="Idade">{ageText(o)}</Row>
            <Row k="Países aceitos">{o.countries || "A confirmar"}<br /><span className="badge">{o.scope === "global" ? "Global · " : ""}{BRAZIL[o.brazil_eligibility]}</span></Row>
            <Row k="Experiência">{EXPERIENCE[o.experience]}</Row>
            <Row k="Idioma e modalidade">{o.languages.map((l) => LANGUAGES[l]).join(", ") || "Idioma a confirmar"} · {MODALITY[o.modality]}{o.location ? ` · ${o.location}` : ""} · {SCOPE[o.scope]}</Row>
            {o.tech_areas.length > 0 && <Row k="Áreas">{o.tech_areas.map((a) => AREAS[a]).join(", ")}</Row>}
          </dl>
        </section>
      </div>
      <section className="card" aria-labelledby="prep">
        <h2 id="prep">Como os cursos do TECH GIRL preparam você</h2>
        {o.skills.length === 0 ? <p className="small">A curadoria não associou competências dos cursos a esta oportunidade.</p> : (
          <ul className="list">
            {m.have.map((s) => <li key={s}><span className="badge ok">✓ Desenvolvida</span> {SKILLS[s]}</li>)}
            {m.inProgress.map((s) => <li key={s}><span className="badge info">Em andamento</span> {SKILLS[s]}: conclua o curso para cumprir este requisito. <a href={`/cursos/${s}`}>Continuar</a></li>)}
            {m.missing.map((s) => <li key={s}><span className="badge warn">Falta</span> {SKILLS[s]}: ainda não iniciado. <a href={`/cursos/${s}`}>Ver o curso</a></li>)}
          </ul>
        )}
        {o.requirements && <p className="small"><strong>Outros requisitos da instituição:</strong> {o.requirements}</p>}
        <p className="small muted">Concluir os cursos do TECH GIRL ajuda na preparação, mas não garante a aprovação: quem decide é a instituição responsável.</p>
      </section>
      <section className="card" aria-labelledby="minha">
        <h2 id="minha">Meu acompanhamento</h2>
        <p className="small muted">Privado: somente você vê o que registra aqui.</p>
        <div className="row">
          <Form action={trackOpportunity} submit={t?.saved ? "★ Salva (remover)" : "☆ Salvar oportunidade"} secondary inline><input type="hidden" name="opportunityId" value={o.id} /><input type="hidden" name="op" value="favoritar" /></Form>
          {o.official_url && <a className="btn ghost small" href={o.official_url} target="_blank" rel="noopener noreferrer">Abrir site oficial ↗</a>}
        </div>
        <Form action={trackOpportunity} submit="Salvar acompanhamento">
          <input type="hidden" name="opportunityId" value={o.id} />
          <div className="field"><label htmlFor="status">Situação</label>
            <select id="status" name="status" defaultValue={t?.status || ""}><option value="">Sem candidatura</option>{Object.entries(TRACK).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="note">Anotações (documentos, datas, próximos passos)</label><textarea id="note" name="note" defaultValue={t?.note} maxLength={2000} /></div>
          <div className="field"><label htmlFor="result_note">Resultado recebido (opcional)</label><input id="result_note" name="result_note" defaultValue={t?.result_note} maxLength={1000} /></div>
        </Form>
      </section>
      <p className="small muted">Verificado pela equipe em {o.verified_at ? fmtDate(o.verified_at) : "—"}{o.source_note ? ` · fonte: ${o.source_note}` : ""}. Confirme sempre no site oficial antes de se inscrever.</p>
    </div>
  );
}
