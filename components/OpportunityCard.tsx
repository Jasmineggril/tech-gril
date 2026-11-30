import { fmtDate } from "@/lib/format";
import { BRAZIL, CATEGORIES, COST, EDITION, MODALITY, LANGUAGES, SCOPE, TRACK, ageText, isAccessible, type Opportunity } from "@/lib/opportunities";

const costTone = (c: string) => (c === "gratuita" ? "ok" : c === "nao_confirmado" ? "warn" : "outline");
const brTone = (b: string) => (b === "confirmada" ? "ok" : b === "nao_elegivel" ? "err" : "warn");

/** Cartão acessível: benefício, elegibilidade, custo e prazo em destaque. */
export function OpportunityCard({ o, track, today }: { o: Opportunity; track?: { saved: boolean; status: string | null }; today: string }) {
  const stale = o.edition_status === "aberta" && o.deadline && o.deadline < today;
  return (
    <article className={`card opp-card${isAccessible(o) ? " opp-accessible" : ""}`} aria-labelledby={`opp-${o.id}`}>
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <p className="eyebrow" style={{ margin: 0 }}>{CATEGORIES[o.category]}</p>
        <span className={`badge ${o.edition_status === "aberta" ? "ok" : o.edition_status === "encerrada" ? "outline" : "info"}`}>{EDITION[o.edition_status]}</span>
      </div>
      <h2 id={`opp-${o.id}`} className="opp-title"><a href={`/oportunidades/${o.id}`}>{o.title}</a></h2>
      <p className="small muted" style={{ margin: 0 }}>{o.institution} · <span className="badge outline">Instituição externa{o.partnership_confirmed ? " · parceria confirmada" : ""}</span></p>
      {isAccessible(o) && <p className="opp-flag" role="note">✦ Gratuita e aberta a quem mora no Brasil</p>}
      <dl className="opp-facts">
        <div><dt>Benefício</dt><dd>{o.benefit || "A confirmar"}</dd></div>
        <div><dt>Quem pode</dt><dd>{o.eligible_public || "A confirmar"}<br /><span className={`badge ${brTone(o.brazil_eligibility)}`}>{o.scope === "global" ? "Global · " : ""}{BRAZIL[o.brazil_eligibility]}</span></dd></div>
        <div><dt>Custo</dt><dd><span className={`badge ${costTone(o.cost_type)}`}>{COST[o.cost_type]}</span>{o.cost_note ? <><br /><span className="small">{o.cost_note}</span></> : null}</dd></div>
        <div><dt>Prazo</dt><dd>{o.deadline ? fmtDate(o.deadline) : o.deadline_note || "Sem prazo informado"}{o.deadline && o.deadline_note ? <><br /><span className="small">{o.deadline_note}</span></> : null}{stale ? <><br /><span className="badge warn">Prazo passou · confirmar edição</span></> : null}</dd></div>
      </dl>
      <p className="small muted" style={{ margin: ".25rem 0 0" }}>{MODALITY[o.modality]} · {o.languages.map((l) => LANGUAGES[l]).join(", ") || "idioma a confirmar"} · {SCOPE[o.scope]} · {ageText(o)}</p>
      {o.unconfirmed && <p className="small" style={{ margin: ".35rem 0 0" }}><span className="badge warn">Não confirmado</span> {o.unconfirmed}</p>}
      <div className="row between small" style={{ marginTop: ".6rem" }}>
        <span className="muted">Verificado em {o.verified_at ? fmtDate(o.verified_at) : "—"}</span>
        {track?.status ? <span className="badge info">{TRACK[track.status]}</span> : track?.saved ? <span className="badge outline">★ Salva</span> : null}
      </div>
    </article>
  );
}
