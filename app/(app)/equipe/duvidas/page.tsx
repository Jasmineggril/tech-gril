import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { Form } from "@/components/Form";
import { answerQuestion } from "../actions";

export const metadata = { title: "Dúvidas" };

export default async function Duvidas() {
  await requireViewer({ roles: ["mentora", "coordenacao"] });
  const conn = await db();
  const { data } = await conn.from("lesson_questions").select("*, profiles(full_name,social_name), lesson_answers(body,created_at)").in("status", ["aberta", "respondida"]).order("status").order("created_at", { ascending: false }).limit(500);
  return (
    <div className="stack">
      <header className="page-head"><h1>Dúvidas das participantes</h1></header>
      {(data || []).map((q: any) => (
        <section key={q.id} className="card">
          <p className="row"><strong>{q.profiles?.social_name || q.profiles?.full_name}</strong><span className="small muted">{q.course_id} · <a href={`/cursos/${q.course_id}/aula/${q.lesson_id}`}>aula</a> · {fmtDateTime(q.created_at)}</span><span className={`badge ${q.status === "aberta" ? "warn" : "ok"}`}>{q.status}</span></p>
          <p style={{ whiteSpace: "pre-wrap" }}>{q.body}</p>
          {q.lesson_answers.map((a: any, i: number) => <p key={i} className="alert info small">{a.body}</p>)}
          <Form action={answerQuestion} submit="Responder" reset><input type="hidden" name="id" value={q.id} /><label className="sr-only" htmlFor={`a-${q.id}`}>Resposta</label><textarea id={`a-${q.id}`} name="body" required style={{ minHeight: 70 }} /></Form>
          <Form action={answerQuestion} submit="Ocultar (moderação)" secondary inline confirm="Ocultar esta dúvida?"><input type="hidden" name="id" value={q.id} /><input type="hidden" name="hide" value="1" /></Form>
        </section>
      ))}
      {!data?.length && <p className="alert ok">Nenhuma dúvida no momento.</p>}
    </div>
  );
}
