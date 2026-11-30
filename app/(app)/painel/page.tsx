import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { learningState, nextActions } from "@/lib/dashboard";
import { fmtDateTime, fmtLong, label } from "@/lib/format";
import { recommend } from "@/lib/recommend";
import { enroll } from "../cursos/actions";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "O que fazer agora" };

export default async function Painel({ searchParams }: { searchParams: Promise<{ bemvinda?: string }> }) {
  const v = await requireViewer();
  // Administradoras veem o próprio painel de participante quando estão em "Minha área de participante".
  if (v.profile.role === "coordenacao" && v.mode !== "participante") redirect("/gestao");
  if (v.profile.role === "mentora") redirect("/equipe");
  const sp = await searchParams;
  const conn = await db();
  const now = new Date().toISOString();
  const [cs, { data: regs }, { data: ments }, { data: notifs }] = await Promise.all([
    learningState(v.id),
    conn.from("event_registrations").select("status, events(id,title,starts_at,modality,location,online_link,status)").eq("user_id", v.id),
    conn.from("mentorship_requests").select("id,topic,status,scheduled_at,guidance,updated_at").eq("user_id", v.id).order("updated_at", { ascending: false }).limit(10),
    conn.from("notifications").select("*").eq("user_id", v.id).is("read_at", null).order("created_at", { ascending: false }).limit(5),
  ]);
  const todo = nextActions(cs);
  let suggestions: { id: string; title: string; track: string }[] = [];
  if (!cs.length) {
    const [{ data: diag }, { data: pub }] = await Promise.all([
      conn.from("diagnostics").select("knowledge").eq("user_id", v.id).eq("phase", "inicial").maybeSingle(),
      conn.from("courses").select("id,title,track").not("published_version", "is", null),
    ]);
    const ids = recommend((diag?.knowledge as Record<string, number>) || null, (pub || []).map((c) => c.id));
    suggestions = ids.map((id) => (pub || []).find((c) => c.id === id)!).filter(Boolean);
  }
  const overall = cs.length ? Math.round(cs.reduce((a, c) => a + c.pct, 0) / cs.length) : 0;
  const upcoming = [
    ...(regs || []).map((r: any) => r.events).filter((e: any) => e && e.starts_at && e.starts_at >= now && e.status !== "cancelada").map((e: any) => ({ when: e.starts_at, title: e.title, where: e.modality === "online" ? "On-line" : e.location, href: `/agenda/${e.id}` })),
    ...(ments || []).filter((m) => m.status === "agendada" && m.scheduled_at && m.scheduled_at >= now).map((m) => ({ when: m.scheduled_at!, title: `Mentoria: ${m.topic}`, where: "", href: "/mentorias" })),
  ].sort((a, b) => a.when.localeCompare(b.when));
  const feedback = [
    ...cs.filter((c) => c.practice?.feedback).map((c) => ({ when: c.practice!.reviewed_at || "", title: c.title, text: c.practice!.feedback, status: c.practice!.status, href: `/cursos/${c.id}/pratica` })),
    ...(ments || []).filter((m) => m.guidance).map((m) => ({ when: m.updated_at, title: `Mentoria: ${m.topic}`, text: m.guidance, status: "realizada", href: "/mentorias" })),
  ].sort((a, b) => b.when.localeCompare(a.when)).slice(0, 4);
  const pendingDeliveries = cs.filter((c) => !c.practice || c.practice.status === "refazer");

  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">Olá, {v.name.split(" ")[0]}</p>
        <h1>O que preciso fazer agora?</h1>
        {cs.length > 0 && <p className="small" style={{ margin: 0 }}>Você está em {cs.length} curso{cs.length > 1 ? "s" : ""} · {overall}% dos critérios cumpridos, em média.</p>}
      </header>
      {sp.bemvinda && <p className="alert ok" role="status">Boas-vindas concluídas! Sua jornada começa aqui. 💜</p>}
      <a className="card about-callout" href="/sobre">
        <span aria-hidden="true">🎗️</span>
        <span><strong>O que é o TECH GIRL?</strong> Conheça o programa de extensão do PIBEX/UnDF: objetivos, público, cursos, equipe e como funciona a certificação.</span>
        <span className="about-go" aria-hidden="true">→</span>
      </a>

      <section className="card" aria-labelledby="agora">
        <h2 id="agora">Próximos passos</h2>
        {todo.length ? (
          <div className="stack">{todo.slice(0, 4).map((t) => (
            <a key={t.href + t.title} className="todo" href={t.href}><span className="ico" aria-hidden="true">{t.icon}</span><span><strong>{t.title}</strong><br /><span className="small muted">{t.detail}</span></span></a>
          ))}</div>
        ) : cs.length ? <p>Tudo em dia! 🎉 Que tal explorar outro curso ou o <a href="/laboratorio">Laboratório</a>?</p> : (
          <div className="stack">
            <p style={{ margin: 0 }}>Comece pela sua <strong>trilha recomendada</strong>, montada a partir do diagnóstico:</p>
            {suggestions.map((c, i) => (
              <div key={c.id} className="todo" style={{ alignItems: "center" }}>
                <span className="ico" aria-hidden="true">{i + 1}</span>
                <span style={{ flex: 1 }}><strong><a href={`/cursos/${c.id}`}>{c.title}</a></strong><br /><span className="small muted">{c.track}</span></span>
                <form action={enroll as unknown as (fd: FormData) => void}><input type="hidden" name="courseId" value={c.id} /><SubmitButton className="btn small" pending="…">Começar</SubmitButton></form>
              </div>
            ))}
            <a className="small" href="/cursos">Ver todos os cursos</a>
          </div>
        )}
      </section>

      <div className="grid g2">
        <section className="card">
          <h2>Meus cursos</h2>
          {cs.length ? (
            <ul className="list">{cs.map((c) => (
              <li key={c.id}>
                <div className="row between"><a href={`/cursos/${c.id}`}><strong>{c.title}</strong></a><span className={`badge ${c.status === "em_andamento" ? "info" : "ok"}`}>{label(c.status)}</span></div>
                <div className="progress" role="progressbar" aria-valuenow={c.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso em ${c.title}`} style={{ margin: ".4rem 0" }}><span style={{ width: `${c.pct}%` }} /></div>
                <p className="small muted" style={{ margin: 0 }}>Aulas {c.lessonsDone}/{c.lessonsTotal} · Questionário {c.quizPassed ? `✓ (${c.bestScore})` : "pendente"} · Atividade {c.practice ? label(c.practice.status) : "não entregue"}</p>
              </li>
            ))}</ul>
          ) : <p className="muted">Você ainda não está matriculada em nenhum curso.</p>}
        </section>
        <section className="card">
          <h2>Encontros agendados</h2>
          {upcoming.length ? <ul className="list">{upcoming.slice(0, 5).map((u) => <li key={u.href + u.when}><a href={u.href}>{u.title}</a><br /><span className="small muted">{fmtLong(u.when)}{u.where ? ` · ${u.where}` : ""}</span></li>)}</ul> : <p className="muted">Nenhum encontro agendado. Veja a <a href="/agenda">agenda</a>.</p>}
        </section>
        <section className="card">
          <h2>Entregas pendentes</h2>
          {pendingDeliveries.length ? <ul className="list">{pendingDeliveries.map((c) => <li key={c.id}><a href={`/cursos/${c.id}/pratica`}>{c.title}</a> <span className={`badge ${c.practice ? "warn" : "outline"}`}>{c.practice ? "Ajustes solicitados" : "Não entregue"}</span></li>)}</ul> : <p className="muted">Nenhuma entrega pendente.</p>}
        </section>
        <section className="card">
          <h2>Feedback recebido</h2>
          {feedback.length ? <ul className="list">{feedback.map((f) => <li key={f.href + f.when}><a href={f.href}><strong>{f.title}</strong></a> <span className="small muted">{fmtDateTime(f.when)}</span><p className="small" style={{ margin: ".2rem 0 0", whiteSpace: "pre-wrap" }}>{f.text.slice(0, 280)}</p></li>)}</ul> : <p className="muted">Quando a equipe corrigir suas atividades, o feedback aparece aqui.</p>}
        </section>
        <section className="card">
          <h2>Certificação</h2>
          {cs.length ? <ul className="list">{cs.map((c) => <li key={c.id} className="row between"><span>{c.title}</span><span className={`badge ${c.cert?.status === "emitida" ? "ok" : c.cert ? "info" : c.reqMet ? "ok" : "outline"}`}>{c.cert ? label(c.cert.status) : c.reqMet ? "Pronto para solicitar" : `${c.pct}% dos requisitos`}</span></li>)}</ul> : <p className="muted">Disponível após a matrícula.</p>}
          <a href="/certificacao" className="small">Ver detalhes da certificação</a>
        </section>
        <section className="card">
          <h2>Avisos</h2>
          {notifs?.length ? <ul className="list">{notifs.map((n) => <li key={n.id}><a href={n.link || "/notificacoes"}>{n.title}</a><br /><span className="small muted">{n.body}</span></li>)}</ul> : <p className="muted">Sem avisos novos.</p>}
          <p className="small"><a href="/ajuda">Precisa de ajuda? Fale com a equipe</a></p>
        </section>
      </div>
    </div>
  );
}
