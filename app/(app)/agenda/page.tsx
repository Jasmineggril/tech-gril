import { requireViewer, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtLong, label } from "@/lib/format";

export const metadata = { title: "Agenda" };
type SP = { q?: string; tipo?: string; tema?: string; modalidade?: string; turma?: string; escola?: string; status?: string; mes?: string; ver?: string; sem_data?: string };

const ymd = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export default async function Agenda({ searchParams }: { searchParams: Promise<SP> }) {
  const v = await requireViewer();
  const sp = await searchParams;
  const conn = await db();
  let q = conn.from("events").select("*, cohorts(name)").order("starts_at", { ascending: true, nullsFirst: false });
  if (sp.tipo) q = q.eq("type", sp.tipo);
  if (sp.modalidade) q = q.eq("modality", sp.modalidade);
  if (sp.turma) q = q.eq("cohort_id", sp.turma);
  if (sp.escola) q = q.eq("school_id", sp.escola);
  if (sp.sem_data) q = q.is("starts_at", null);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.tema) q = q.ilike("theme", `%${sp.tema}%`);
  if (sp.q) q = q.or(`title.ilike.%${sp.q.replace(/[,()%]/g, " ")}%,description.ilike.%${sp.q.replace(/[,()%]/g, " ")}%`);
  const [{ data: events }, { data: cohorts }, { data: regs }, { data: schools }] = await Promise.all([
    q.limit(300),
    conn.from("cohorts").select("id,name"),
    conn.from("event_registrations").select("event_id,status").eq("user_id", v.id),
    conn.from("schools").select("id,name"),
  ]);
  const mine = new Map((regs || []).map((r) => [r.event_id, r.status]));
  const now = new Date();
  const [yy, mm] = (sp.mes || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`).split("-").map(Number);
  const first = new Date(Date.UTC(yy, mm - 1, 1));
  const startDow = first.getUTCDay();
  const days = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const monthStr = `${yy}-${String(mm).padStart(2, "0")}`;
  const prev = mm === 1 ? `${yy - 1}-12` : `${yy}-${String(mm - 1).padStart(2, "0")}`;
  const next = mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, "0")}`;
  const byDay: Record<string, any[]> = {};
  for (const e of events || []) if (e.starts_at) (byDay[ymd(e.starts_at)] ||= []).push(e);
  const undated = (events || []).filter((e) => !e.starts_at);
  const keep = (extra: Record<string, string>) => "?" + new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, x]) => x)), ...extra } as Record<string, string>).toString();
  const view = sp.ver === "lista" ? "lista" : "calendario";
  return (
    <div className="stack">
      <header className="page-head row between">
        <div><h1>Agenda</h1><p>Oficinas, mentorias, palestras, encontros e o hackathon. {isStaff(v) ? "Você vê também as atividades em planejamento." : ""}</p></div>
        <div className="row"><a className="btn secondary small" href="/api/agenda.ics">Exportar calendário (.ics)</a>{v.profile.role === "coordenacao" && <a className="btn small" href="/gestao/atividades">Gerenciar atividades</a>}</div>
      </header>
      <details className="card filters" open={!!(sp.q || sp.tipo || sp.tema || sp.modalidade || sp.turma || sp.escola || sp.status || sp.sem_data)}>
        <summary><strong>Buscar e filtrar</strong> {(() => { const n = [sp.q, sp.tipo, sp.tema, sp.modalidade, sp.turma, sp.escola, sp.status, sp.sem_data].filter(Boolean).length; return n ? <span className="badge">{n} ativo{n > 1 ? "s" : ""}</span> : <span className="small muted">tipo, tema, modalidade, turma, status</span>; })()}</summary>
      <form className="grid g4" method="get" role="search" aria-label="Filtrar atividades" style={{ marginTop: ".75rem" }}>
        <div><label htmlFor="q">Buscar</label><input id="q" name="q" type="search" defaultValue={sp.q} /></div>
        <div><label htmlFor="tipo">Tipo</label><select id="tipo" name="tipo" defaultValue={sp.tipo || ""}><option value="">Todos</option>{["oficina", "mentoria", "palestra", "encontro", "hackathon", "escola"].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></div>
        <div><label htmlFor="tema">Tema</label><input id="tema" name="tema" defaultValue={sp.tema} /></div>
        <div><label htmlFor="modalidade">Modalidade</label><select id="modalidade" name="modalidade" defaultValue={sp.modalidade || ""}><option value="">Todas</option>{["presencial", "online", "hibrida"].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></div>
        <div><label htmlFor="turma">Turma</label><select id="turma" name="turma" defaultValue={sp.turma || ""}><option value="">Todas</option>{(cohorts || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label htmlFor="escola">Escola</label><select id="escola" name="escola" defaultValue={sp.escola || ""}><option value="">Todas</option>{(schools || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={sp.status || ""}><option value="">Todos</option>{["planejada", "confirmada", "executada", "validada", "cancelada"].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></div>
        <div style={{ alignSelf: "end" }}><label className="check" style={{ margin: 0 }}><input type="checkbox" name="sem_data" value="1" defaultChecked={!!sp.sem_data} /> Somente sem data</label></div>
        <input type="hidden" name="ver" value={view} /><input type="hidden" name="mes" value={monthStr} />
        <div style={{ alignSelf: "end" }}><button className="btn" type="submit">Filtrar</button> <a className="btn ghost" href="/agenda">Limpar</a></div>
      </form>
      </details>
      <nav className="tabs" aria-label="Visualização">
        <a href={keep({ ver: "calendario" })} aria-current={view === "calendario" ? "page" : undefined}>Calendário</a>
        <a href={keep({ ver: "lista" })} aria-current={view === "lista" ? "page" : undefined}>Lista</a>
      </nav>
      {view === "calendario" ? (
        <section className="card">
          <div className="cal-head">
            <a className="btn ghost small" href={keep({ mes: prev })} aria-label="Mês anterior">←</a>
            <h2 style={{ margin: 0 }} aria-live="polite">{(() => { const t = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(first); return t.charAt(0).toUpperCase() + t.slice(1); })()}</h2>
            <a className="btn ghost small" href={keep({ mes: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}` })}>Hoje</a>
            <a className="btn ghost small" href={keep({ mes: next })} aria-label="Próximo mês">→</a>
          </div>
          <div className="cal" role="grid" aria-label="Calendário do mês">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <div key={d} className="dow" role="columnheader">{d}</div>)}
            {Array.from({ length: startDow }).map((_, i) => <div key={"o" + i} className="day out" aria-hidden="true" />)}
            {Array.from({ length: days }).map((_, i) => {
              const key = `${monthStr}-${String(i + 1).padStart(2, "0")}`;
              const evs = byDay[key] || [];
              const today = key === ymd(new Date().toISOString());
              return (
                <div key={key} className={`day${today ? " today" : ""}${evs.length ? " has" : ""}`} role="gridcell" aria-label={`${i + 1}${evs.length ? `, ${evs.length} atividade(s)` : ""}`}>
                  <span className="n">{i + 1}</span>
                  {evs.map((e) => <a key={e.id} href={`/agenda/${e.id}`} title={e.title}>{e.title}</a>)}
                </div>
              );
            })}
          </div>
          {undated.length > 0 && <p className="small muted" style={{ marginTop: ".75rem" }}>{undated.length} atividade(s) sem data definida — veja na <a href={keep({ ver: "lista" })}>lista</a>.</p>}
        </section>
      ) : (
        <section className="card">
          <ul className="list">
            {(events || []).map((e: any) => (
              <li key={e.id}>
                <p className="row" style={{ margin: 0 }}><a href={`/agenda/${e.id}`}><strong>{e.title}</strong></a><span className="badge outline">{label(e.type)}</span><span className={`badge ${e.status === "validada" || e.status === "executada" ? "ok" : e.status === "cancelada" ? "err" : e.status === "confirmada" ? "info" : "warn"}`}>{label(e.status)}</span>{mine.get(e.id) && <span className="badge ok">{label(mine.get(e.id))}</span>}</p>
                <p className="small muted" style={{ margin: 0 }}>{e.starts_at ? fmtLong(e.starts_at) : `Data a definir${e.planned_month ? ` · previsto para ${e.planned_month}` : ""}`} · {label(e.modality)}{e.cohorts?.name ? ` · ${e.cohorts.name}` : ""}{e.theme ? ` · ${e.theme}` : ""}</p>
              </li>
            ))}
            {!events?.length && <li className="muted">Nenhuma atividade encontrada.</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
