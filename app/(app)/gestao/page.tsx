import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildReport } from "@/lib/reports";
import { Team, PROGRAM_NAME } from "@/components/Program";
import { OrbitArt, Journey } from "@/components/OrbitArt";
import { admin } from "@/lib/db";

export const metadata = { title: "Coordenação" };

export default async function Gestao() {
  const v = await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [r, pend, subs, certs, reps, reviews, deliverables, hack] = await Promise.all([
    buildReport({}),
    conn.from("profiles").select("*", { count: "exact", head: true }).eq("status", "pendente"),
    conn.from("submissions").select("*", { count: "exact", head: true }).in("status", ["entregue", "em_correcao"]),
    conn.from("certification_requests").select("*", { count: "exact", head: true }).in("status", ["solicitada", "em_validacao", "validada"]),
    conn.from("support_reports").select("*", { count: "exact", head: true }).neq("status", "encerrado"),
    conn.from("course_versions").select("*", { count: "exact", head: true }).in("status", ["rascunho", "em_revisao", "aprovada"]),
    conn.from("deliverables").select("*").order("sort"),
    conn.from("hackathons").select("*", { count: "exact", head: true }).eq("status", "validada"),
  ]);
  // "Seu próximo passo" (inspirado na versão 5): contagens a partir do banco
  const svc = admin();
  const today = new Date().toISOString().slice(0, 10);
  const [undated, projs, members, schoolsTalk] = await Promise.all([
    svc.from("events").select("*", { count: "exact", head: true }).is("starts_at", null).neq("status", "cancelada"),
    svc.from("projects").select("id").neq("status", "cancelado"),
    svc.from("project_members").select("project_id"),
    svc.from("schools").select("*", { count: "exact", head: true }).in("status", ["proposta", "em_contato"]),
  ]);
  const withTeam = new Set((members.data || []).map((m) => m.project_id));
  const noTeam = (projs.data || []).filter((x) => !withTeam.has(x.id)).length;
  const dueNow = (deliverables.data || []).filter((d) => d.status !== "concluido" && d.due_on && d.due_on <= today).length;
  const next: [number, string, string, string][] = [
    [undated.count || 0, "Atividades sem data", "Abra a agenda e marque os encontros", "/agenda?sem_data=1"],
    [noTeam, "Projetos sem equipe", "Defina quem vai construir cada ideia", "/gestao/projetos"],
    [schoolsTalk.count || 0, "Escolas em articulação", "Acompanhe os próximos contatos", "/gestao/escolas"],
    [dueNow, "Entregas no prazo limite", "Com vencimento hoje ou em atraso", "/gestao/configuracoes"],
  ];
  const goal = (k: string) => r.goals.find((g) => g.key === k)?.target ?? 0;
  const bars: [string, number, number][] = [
    ["Atividades validadas", r.activityStatus.validada || 0, goal("atividades")],
    ["Projetos validados", r.projectStatus.validado || 0, goal("projetos")],
    ["Hackathon realizado e validado", hack.count || 0, goal("hackathon")],
    ["Escolas com ação validada", r.schools.filter((s) => s.situacao === "validada" || s.situacao === "encerrada").length, goal("escolas")],
    ["Estudantes UnDF (únicas)", r.uniq.universitaria, goal("estudantes_undf")],
    ["Estudantes da educação básica (únicas)", r.uniq.educacao_basica, goal("estudantes_basica")],
  ];
  const todo: [number | null, string, string][] = [
    [pend.count, "pessoa(s) aguardando aprovação", "/gestao/pessoas?status=pendente"],
    [subs.count, "entrega(s) aguardando correção", "/equipe/entregas"],
    [certs.count, "solicitação(ões) de certificação em andamento", "/gestao/certificacao"],
    [reps.count, "registro(s) abertos no canal reservado", "/gestao/relatos"],
    [reviews.count, "versão(ões) de curso aguardando revisão/publicação", "/gestao/cursos"],
  ];
  return (
    <div className="stack">
      <section className="hero" aria-labelledby="ola">
        <div className="hero-copy">
          <p className="hero-kicker">TECH GIRL 2026/2027 · Administração</p>
          <h1 id="ola" className="hero-title">Olá, {v.name.split(" ")[0]}.<br /><span>O próximo capítulo da tecnologia tem a nossa voz.</span></h1>
          <p className="hero-lead">{PROGRAM_NAME}. Da primeira linha de código ao impacto na comunidade.</p>
          <div className="hero-actions">
            <a className="btn" href="/gestao/atividades">Planejar uma atividade</a>
            <a className="btn secondary" href="/agenda">Ver calendário</a>
          </div>
        </div>
        <OrbitArt />
      </section>
      <section className="card" aria-labelledby="proximo">
        <p className="eyebrow">Do plano à ação</p>
        <h2 id="proximo">Seu próximo passo</h2>
        <div className="next-grid">
          {next.map(([n, t, d, h]) => <a key={t} className="next-card" href={h}><strong>{n}</strong><span>{t}</span><small>{d}</small></a>)}
        </div>
      </section>
      <section className="card" aria-labelledby="jornada">
        <h2 id="jornada">Uma jornada, muitas descobertas</h2>
        <p className="small">Do aprendizado à transformação social. <a href="/sobre#jornada">Ver o percurso</a></p>
        <Journey />
        <p className="small muted">Percurso de referência · calendário sujeito à validação da coordenação.</p>
      </section>
      <section className="card"><h2>Pendências</h2><div className="stack">{todo.filter(([n]) => n).map(([n, t, h]) => <a key={h} className="todo" href={h}><span className="ico">{n}</span><span><strong>{t}</strong></span></a>)}{!todo.some(([n]) => n) && <p className="muted">Nenhuma pendência no momento.</p>}</div></section>
      <section className="card"><h2>Metas (valores configuráveis)</h2>
        <div className="stack">{bars.map(([l, v, t]) => (
          <div key={l}><div className="row between small"><span>{l}</span><span>{v} / {t}</span></div><div className="progress" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={t} aria-label={l}><span style={{ width: `${t ? Math.min(100, (v / t) * 100) : 0}%` }} /></div></div>
        ))}</div>
        <p className="small muted">Contam apenas itens validados. Atividades em planejamento: {r.activityStatus.planejada || 0}; confirmadas: {r.activityStatus.confirmada || 0}; executadas aguardando validação: {r.activityStatus.executada || 0}. <a href="/gestao/relatorios">Relatório completo</a>.</p>
      </section>
      <section className="card"><h2>Produtos e prazos</h2><ul className="list">{(deliverables.data || []).map((d) => <li key={d.id} className="row between"><span>{d.title}{d.due_on && <span className="small muted"> · prazo {d.due_on.split("-").reverse().join("/")}</span>}</span><span className={`badge ${d.status === "concluido" ? "ok" : d.status === "em_andamento" ? "info" : "outline"}`}>{d.status.replace("_", " ")}</span></li>)}</ul><a className="small" href="/gestao/configuracoes#produtos">Atualizar produtos</a></section>
      <section><h2>Equipe</h2><Team /></section>
    </div>
  );
}
