import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { allLessons } from "@/lib/learning";
import { Form } from "@/components/Form";
import { followup, grantAttempt } from "../actions";

export const metadata = { title: "Acompanhamento" };
const DAY = 86400000;

export default async function Acompanhamento() {
  const v = await requireViewer({ roles: ["mentora", "coordenacao"] });
  const conn = await db(); // RLS restringe às participantes acompanhadas
  const { data: people } = await conn.from("profiles").select("id,full_name,social_name,created_at").eq("role", "participante").eq("status", "aprovada").order("full_name");
  const ids = (people || []).map((p) => p.id);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const [{ data: ens }, { data: prog }, { data: subs }, { data: access }, { data: notes }, { data: vers }, { data: atts }] = await Promise.all([
    conn.from("enrollments").select("*").in("user_id", ids.length ? ids : none),
    conn.from("lesson_progress").select("user_id,enrollment_id,lesson_id,status,updated_at").in("user_id", ids.length ? ids : none),
    conn.from("submissions").select("user_id,status,created_at").in("user_id", ids.length ? ids : none),
    conn.from("access_conditions").select("*").in("user_id", ids.length ? ids : none),
    conn.from("followup_notes").select("user_id,body,created_at,author_id").in("user_id", ids.length ? ids : none).order("created_at", { ascending: false }),
    conn.from("course_versions").select("course_id,version,content,max_attempts"),
    conn.from("quiz_attempts").select("enrollment_id"),
  ]);
  const rows = (people || []).map((p) => {
    const mine = (ens || []).filter((e) => e.user_id === p.id);
    const myProg = (prog || []).filter((x) => x.user_id === p.id);
    const last = [...myProg.map((x) => x.updated_at), ...(subs || []).filter((s) => s.user_id === p.id).map((s) => s.created_at), ...mine.map((e) => e.updated_at)].sort().pop() || p.created_at;
    let pendingLessons = 0;
    const exhausted: { id: string; course: string }[] = [];
    for (const e of mine) {
      const ver = (vers || []).find((x) => x.course_id === e.course_id && x.version === e.course_version);
      if (!ver) continue;
      const done = new Set(myProg.filter((x) => x.enrollment_id === e.id && x.status === "concluida").map((x) => x.lesson_id));
      pendingLessons += allLessons(ver.content as any).filter((l) => !done.has(l.id)).length;
      const used = (atts || []).filter((a) => a.enrollment_id === e.id).length;
      if (e.best_score < 70 && used >= ver.max_attempts + e.extra_attempts) exhausted.push({ id: e.id, course: e.course_id });
    }
    const redo = (subs || []).filter((s) => s.user_id === p.id && s.status === "refazer").length;
    const acc = (access || []).find((a) => a.user_id === p.id);
    const idle = Math.floor((Date.now() - new Date(last).getTime()) / DAY);
    const reasons = [
      idle >= 10 ? `sem atividade há ${idle} dias` : "",
      pendingLessons >= 6 ? `${pendingLessons} aulas acumuladas` : "",
      redo ? `${redo} atividade(s) devolvida(s)` : "",
      exhausted.length ? "tentativas esgotadas" : "",
      acc?.needs_support ? "pediu apoio de acesso" : "",
      !mine.length ? "sem matrícula em curso" : "",
    ].filter(Boolean);
    return { p, mine, last, pendingLessons, reasons, acc, exhausted, notes: (notes || []).filter((n) => n.user_id === p.id).slice(0, 3) };
  }).sort((a, b) => b.reasons.length - a.reasons.length);
  return (
    <div className="stack">
      <header className="page-head"><h1>Acompanhamento e permanência</h1><p>Identifique atividades acumuladas e necessidade de apoio. Ordenado por sinais de atenção. Um contato acolhedor faz diferença.</p></header>
      {rows.map(({ p, mine, last, pendingLessons, reasons, acc, exhausted, notes: ns }) => (
        <section key={p.id} className="card">
          <div className="row between"><h2 style={{ margin: 0, fontSize: "1.1rem" }}>{p.social_name || p.full_name}</h2>{reasons.length ? <span className="badge warn">Precisa de atenção</span> : <span className="badge ok">Em dia</span>}</div>
          <p className="small muted">Última atividade: {fmtDateTime(last)} · {mine.length} curso(s) · {pendingLessons} aula(s) pendente(s){acc ? ` · acesso: ${acc.device || "—"}, internet ${acc.internet || "—"}` : ""}</p>
          {reasons.length > 0 && <p className="row">{reasons.map((r) => <span key={r} className="badge warn">{r}</span>)}</p>}
          {acc?.accessibility_needs && <p className="small"><strong>Acessibilidade:</strong> {acc.accessibility_needs}</p>}
          <p className="row small">{mine.map((e) => <span key={e.id} className="badge outline">{e.course_id}: {label(e.status)}</span>)}</p>
          {exhausted.map((x) => <Form key={x.id} action={grantAttempt} submit={`Liberar nova tentativa (${x.course})`} secondary inline><input type="hidden" name="enrollmentId" value={x.id} /></Form>)}
          <details><summary>Registrar acompanhamento</summary>
            {ns.map((n, i) => <p key={i} className="small alert">{fmtDateTime(n.created_at)} — {n.body}</p>)}
            <Form action={followup} submit="Salvar" reset>
              <input type="hidden" name="userId" value={p.id} />
              <div className="field"><label htmlFor={`m-${p.id}`}>Mensagem acolhedora para a participante (notificação interna)</label><textarea id={`m-${p.id}`} name="message" style={{ minHeight: 60 }} placeholder="Oi! Notamos que você está com algumas aulas acumuladas. Quer marcar uma mentoria?" /></div>
              <div className="field"><label htmlFor={`n-${p.id}`}>Nota interna (somente equipe)</label><textarea id={`n-${p.id}`} name="note" style={{ minHeight: 60 }} /></div>
            </Form>
          </details>
        </section>
      ))}
      {!rows.length && <p className="alert info">Nenhuma participante nas suas turmas ainda.</p>}
    </div>
  );
}
