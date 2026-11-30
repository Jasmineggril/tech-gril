import { DeleteRecord } from "@/components/DeleteRecord";
import { requireViewer, canValidate } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { Form } from "@/components/Form";
import { Pager, pageOf } from "@/components/Pager";
import { saveOpportunity, opportunityDecision } from "./actions";
import { AREAS, BRAZIL, CATEGORIES, COST, CURATION, EDITION, EXPERIENCE, LANGUAGES, MODALITY, SCOPE, SKILLS, STAGES, isStale, publishProblems, type Opportunity } from "@/lib/opportunities";

export const metadata = { title: "Curadoria de oportunidades" };
const SIZE = 20;

const Sel = ({ name, label, opts, v }: { name: string; label: string; opts: Record<string, string>; v?: string }) => (
  <div className="field"><label>{label}<select name={name} defaultValue={v}>{Object.entries(opts).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
);
const Checks = ({ name, label, opts, v = [] }: { name: string; label: string; opts: Record<string, string>; v?: string[] }) => (
  <fieldset className="field"><legend>{label}</legend><div className="row">{Object.entries(opts).map(([k, l]) => <label key={k} className="check"><input type="checkbox" name={name} value={k} defaultChecked={v.includes(k)} /> {l}</label>)}</div></fieldset>
);

function Fields({ o }: { o?: Opportunity }) {
  return (
    <>
      {o && <input type="hidden" name="id" value={o.id} />}
      <div className="grid g3">
        <div className="field"><label>Nome<input name="title" required defaultValue={o?.title} /></label></div>
        <div className="field"><label>Instituição responsável<input name="institution" defaultValue={o?.institution} /></label></div>
        <Sel name="category" label="Categoria" opts={CATEGORIES} v={o?.category} />
      </div>
      <div className="field"><label>Descrição<textarea name="description" defaultValue={o?.description} /></label></div>
      <div className="grid g2">
        <div className="field"><label>Benefício oferecido<input name="benefit" defaultValue={o?.benefit} /></label></div>
        <div className="field"><label>Público elegível<input name="eligible_public" defaultValue={o?.eligible_public} /></label></div>
        <div className="field"><label>Escolaridade exigida<input name="schooling_req" defaultValue={o?.schooling_req} /></label></div>
        <div className="field"><label>Requisitos adicionais<input name="requirements" defaultValue={o?.requirements} /></label></div>
      </div>
      <div className="grid g3">
        <div className="field"><label>Idade mínima<input name="age_min" type="number" min={0} max={120} defaultValue={o?.age_min ?? ""} /></label></div>
        <div className="field"><label>Idade máxima<input name="age_max" type="number" min={0} max={120} defaultValue={o?.age_max ?? ""} /></label></div>
        <div className="field"><label>Observação sobre idade<input name="age_note" defaultValue={o?.age_note} /></label></div>
        <Sel name="scope" label="Abrangência" opts={SCOPE} v={o?.scope || "nao_informado"} />
        <div className="field"><label>Países aceitos<input name="countries" defaultValue={o?.countries} placeholder="Ex.: Brasil; todos os países" /></label></div>
        <Sel name="brazil_eligibility" label="Residentes no Brasil" opts={BRAZIL} v={o?.brazil_eligibility || "nao_confirmada"} />
        <Sel name="modality" label="Modalidade" opts={MODALITY} v={o?.modality} />
        <div className="field"><label>Local (se presencial)<input name="location" defaultValue={o?.location} /></label></div>
        <Sel name="experience" label="Experiência" opts={EXPERIENCE} v={o?.experience} />
        <Sel name="cost_type" label="Custo" opts={COST} v={o?.cost_type || "nao_confirmado"} />
        <div className="field"><label>Detalhe do custo<input name="cost_note" defaultValue={o?.cost_note} placeholder="Ex.: associação anual; conferência paga à parte" /></label></div>
        <Sel name="edition_status" label="Situação das inscrições" opts={EDITION} v={o?.edition_status || "aguardando_edicao"} />
        <div className="field"><label>Prazo<input name="deadline" type="date" defaultValue={o?.deadline || ""} /></label></div>
        <div className="field"><label>Observação do prazo<input name="deadline_note" defaultValue={o?.deadline_note} placeholder="Ex.: fluxo contínuo; edição anual em março" /></label></div>
        <div className="field"><label>Link oficial<input name="official_url" type="url" defaultValue={o?.official_url} placeholder="https://" /></label></div>
      </div>
      <Checks name="languages" label="Idiomas" opts={LANGUAGES} v={o?.languages} />
      <Checks name="stages" label="Etapas de ensino" opts={STAGES} v={o?.stages} />
      <Checks name="tech_areas" label="Áreas tecnológicas" opts={AREAS} v={o?.tech_areas} />
      <Checks name="skills" label="Competências dos cursos TECH GIRL relacionadas" opts={SKILLS} v={o?.skills} />
      <div className="grid g2">
        <div className="field"><label>Data da última verificação na fonte oficial<input name="verified_at" type="date" defaultValue={o?.verified_at || ""} /></label></div>
        <div className="field"><label>Fonte consultada (página oficial, edital…)<input name="source_note" defaultValue={o?.source_note} /></label></div>
      </div>
      <div className="field"><label>Informações ainda não confirmadas<textarea name="unconfirmed" defaultValue={o?.unconfirmed} style={{ minHeight: 60 }} placeholder="Deixe vazio só quando tudo estiver conferido na fonte oficial" /></label></div>
      <div className="row">
        <label className="check"><input type="checkbox" name="external_certificate" defaultChecked={o?.external_certificate} /> Emite certificado externo</label>
        <label className="check"><input type="checkbox" name="partnership_confirmed" defaultChecked={o?.partnership_confirmed} /> Parceria com o TECH GIRL confirmada formalmente</label>
      </div>
    </>
  );
}

export default async function Curadoria({ searchParams }: { searchParams: Promise<{ etapa?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const v = await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const etapa = sp.etapa || "";
  let q = conn.from("opportunities").select("*", { count: "exact" }).order("updated_at", { ascending: false });
  if (etapa) q = q.eq("curation_status", etapa);
  const page = pageOf(sp.pagina);
  const { data, count } = await q.range((page - 1) * SIZE, page * SIZE - 1);
  const { data: counts } = await conn.from("opportunities").select("curation_status");
  const n = (k: string) => (counts || []).filter((c) => c.curation_status === k).length;
  const today = new Date().toISOString().slice(0, 10);
  const validator = canValidate(v);
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Curadoria de oportunidades</h1>
        <p>Cadastre, verifique e mantenha a Central de Oportunidades. Só entram para as participantes as oportunidades <strong>publicadas</strong>, com link oficial e data de verificação.</p>
      </header>
      <nav className="tabs" aria-label="Filtrar por etapa da curadoria">
        <a href="/gestao/oportunidades" aria-current={!etapa ? "page" : undefined}>Todas ({(counts || []).length})</a>
        {Object.entries(CURATION).map(([k, l]) => <a key={k} href={`/gestao/oportunidades?etapa=${k}`} aria-current={etapa === k ? "page" : undefined}>{l} ({n(k)})</a>)}
      </nav>
      <details className="card"><summary><strong>Nova oportunidade</strong></summary><Form action={saveOpportunity} submit="Cadastrar como rascunho" reset><Fields /></Form></details>
      {(data || []).map((o: Opportunity) => {
        const probs = publishProblems(o);
        return (
          <section key={o.id} className="card">
            <div className="row between"><h2 style={{ margin: 0, fontSize: "1.1rem" }}>{o.title}</h2><span className={`badge ${o.curation_status === "publicada" ? "ok" : o.curation_status === "em_revisao" ? "info" : "outline"}`}>{CURATION[o.curation_status]}</span></div>
            <p className="small muted">{o.institution || "Instituição a confirmar"} · {CATEGORIES[o.category]} · {EDITION[o.edition_status]} · {COST[o.cost_type]} · {BRAZIL[o.brazil_eligibility]} · verificada em {o.verified_at ? fmtDate(o.verified_at) : "—"}</p>
            {isStale(o, today) && <p className="alert warn small">O prazo passou, mas as inscrições estão marcadas como abertas. Confira a fonte oficial e atualize a situação.</p>}
            {o.unconfirmed && <p className="small"><span className="badge warn">Não confirmado</span> {o.unconfirmed}</p>}
            {o.curation_status !== "publicada" && probs.length > 0 && <p className="small"><strong>Falta para publicar:</strong> {probs.join("; ")}.</p>}
            <div className="row">
              {["rascunho", "arquivada"].includes(o.curation_status) && <Form action={opportunityDecision} submit="Enviar para revisão" secondary inline><input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value="em_revisao" /></Form>}
              {o.curation_status === "em_revisao" && validator && <Form action={opportunityDecision} submit="Publicar" inline confirm="Confirmou requisitos, custos e prazos na fonte oficial?"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value="publicada" /></Form>}
              {o.curation_status === "em_revisao" && <Form action={opportunityDecision} submit="Devolver para ajustes" secondary inline><input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value="rascunho" /></Form>}
              {o.curation_status !== "arquivada" && <Form action={opportunityDecision} submit="Arquivar" secondary inline confirm="Arquivar? Ela deixa de aparecer para as participantes."><input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value="arquivada" /></Form>}
            </div>
            <details><summary>Editar e registrar verificação</summary><Form action={saveOpportunity}><Fields o={o} /></Form></details>
            <DeleteRecord kind="oportunidade" id={o.id} name={o.title} />
          </section>
        );
      })}
      {!(data || []).length && <p className="muted">Nenhuma oportunidade nesta etapa.</p>}
      <Pager page={page} total={count || 0} size={SIZE} path="/gestao/oportunidades" params={{ etapa }} />
    </div>
  );
}
