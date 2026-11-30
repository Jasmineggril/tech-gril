import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { act, type ActionState } from "@/lib/action";
import { fmtDateTime, label } from "@/lib/format";
import { notify, teamOf } from "@/lib/ops";
import { Form } from "@/components/Form";
import { RULES } from "@/lib/docs";

export const metadata = { title: "Pedir ajuda" };

async function sendReport(p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd) => {
    const v = await requireViewer();
    const kind = String(fd.get("kind"));
    const body = String(fd.get("body") || "").trim();
    if (!["dificuldade", "desrespeito", "acesso", "outro"].includes(kind)) throw new Error("Escolha o tipo.");
    if (body.length < 5) throw new Error("Conte um pouco mais para podermos ajudar.");
    const conn = await db(); // RLS: insere somente em nome da própria usuária
    const { error } = await conn.from("support_reports").insert({ user_id: v.id, kind, body: body.slice(0, 6000) });
    if (error) throw new Error("Não foi possível enviar. Tente novamente.");
    const t = await teamOf(v.id);
    await notify(t.coords, kind === "desrespeito" ? "Relato reservado recebido (convivência)" : "Novo pedido de ajuda", "Acesse o canal reservado.", "/gestao/relatos");
    revalidatePath("/ajuda");
    return "Recebemos sua mensagem. A coordenação vai responder por aqui, de forma reservada.";
  })(p, fd);
}

export default async function Ajuda() {
  const v = await requireViewer();
  const conn = await db();
  const { data } = await conn.from("support_reports").select("*").eq("user_id", v.id).order("created_at", { ascending: false });
  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <header className="page-head"><h1>Pedir ajuda</h1><p>Canal reservado com a coordenação. Use para dificuldades de estudo ou acesso, e para comunicar situações de desrespeito. Somente você e a coordenação veem estas mensagens.</p></header>
      <div className="grid g2">
        <section className="card"><h2>Dúvida de conteúdo?</h2><p>Pergunte na própria aula (campo “Dúvidas sobre esta aula”) ou <a href="/mentorias">solicite uma mentoria</a>.</p></section>
        <section className="card"><h2>Regras de convivência</h2><ol className="small">{RULES.map((r) => <li key={r}>{r}</li>)}</ol></section>
      </div>
      <section className="card">
        <h2>Falar com a coordenação</h2>
        <Form action={sendReport} submit="Enviar mensagem reservada" reset>
          <div className="field"><label htmlFor="kind">Assunto</label>
            <select id="kind" name="kind" required defaultValue=""><option value="" disabled>Selecione</option><option value="dificuldade">Dificuldade para acompanhar</option><option value="acesso">Acesso a computador ou internet</option><option value="desrespeito">Situação de desrespeito ou desconforto</option><option value="outro">Outro assunto</option></select></div>
          <div className="field"><label htmlFor="body">Mensagem</label><textarea id="body" name="body" required minLength={5} maxLength={6000} /></div>
        </Form>
        <p className="small muted">Em caso de emergência ou risco imediato, procure ajuda presencial ou os serviços públicos de emergência.</p>
      </section>
      {!!data?.length && (
        <section className="card">
          <h2>Minhas mensagens</h2>
          <ul className="list">{data.map((r) => <li key={r.id}><p className="row"><span className="badge outline">{r.kind}</span><span className="badge">{label(r.status)}</span><span className="small muted">{fmtDateTime(r.created_at)}</span></p><p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p>{r.response && <p className="alert info small"><strong>Resposta da coordenação:</strong> {r.response}</p>}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
