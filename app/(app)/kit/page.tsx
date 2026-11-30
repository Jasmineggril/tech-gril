import { revalidatePath } from "next/cache";
import { requireViewer, actor, assertValidator } from "@/lib/auth";
import { admin, db } from "@/lib/db";
import { act, type ActionState } from "@/lib/action";
import { audit } from "@/lib/ops";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "Kit da facilitadora" };
const F: [string, string][] = [["objectives", "Objetivos"], ["resources", "Recursos necessários"], ["steps", "Roteiro da aula"], ["exercises", "Exercícios"], ["assessment", "Orientações de avaliação"], ["low_equipment", "Alternativas para poucos equipamentos"]];

async function savePlan(p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd) => {
    const v = await actor(["mentora", "coordenacao"]);
    const id = String(fd.get("id"));
    const decision = String(fd.get("decision") || "");
    const row: Record<string, unknown> = { title: String(fd.get("title") || "").slice(0, 200), duration_min: Number(fd.get("duration_min") || 120), updated_at: new Date().toISOString() };
    for (const [k] of F) row[k] = String(fd.get(k) || "").slice(0, 8000);
    if (decision === "aprovado") {
      assertValidator(v, "a aprovação de planos de aula");
      Object.assign(row, { status: "aprovado", reviewed_by: v.id, reviewed_at: new Date().toISOString() });
    } else row.status = v.profile.role === "coordenacao" && decision === "rascunho" ? "rascunho" : "em_revisao";
    await admin().from("lesson_plans").update(row).eq("id", id);
    await audit(v.id, "plano_aula_" + row.status, "lesson_plans", id);
    revalidatePath("/kit");
    return row.status === "aprovado" ? "Plano aprovado." : "Plano salvo e enviado para revisão da coordenação.";
  })(p, fd);
}

export default async function Kit({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const v = await requireViewer({ roles: ["mentora", "coordenacao"] });
  const sp = await searchParams;
  const conn = await db();
  const { data: plans } = await conn.from("lesson_plans").select("*").order("title");
  const sel = (plans || []).find((p) => p.id === sp.id);
  return (
    <div className="stack">
      <header className="page-head row between"><div><h1>Kit da facilitadora</h1><p>Planos de aula com objetivos, duração, recursos, exercícios, avaliação e alternativas para poucos equipamentos. Conteúdos passam por revisão da coordenação antes do uso.</p></div><PrintButton /></header>
      {!sel ? (
        <div className="grid g2">{(plans || []).map((p) => (
          <a key={p.id} className="card" href={`/kit?id=${p.id}`} style={{ textDecoration: "none", color: "inherit" }}>
            <h2 style={{ fontSize: "1.05rem" }}>{p.title}</h2>
            <p className="row"><span className={`badge ${p.status === "aprovado" ? "ok" : "warn"}`}>{label(p.status)}</span><span className="badge outline">{p.duration_min} min</span></p>
          </a>
        ))}</div>
      ) : (
        <section className="card">
          <p className="no-print"><a href="/kit">← Todos os planos</a></p>
          <p className="row"><span className={`badge ${sel.status === "aprovado" ? "ok" : "warn"}`}>{label(sel.status)}</span>{sel.reviewed_at && <span className="small muted">Aprovado em {fmtDateTime(sel.reviewed_at)}</span>}</p>
          <Form action={savePlan} submit="Salvar">
            <input type="hidden" name="id" value={sel.id} />
            <div className="grid g2"><div className="field"><label htmlFor="title">Título</label><input id="title" name="title" defaultValue={sel.title} /></div><div className="field"><label htmlFor="duration_min">Duração (min)</label><input id="duration_min" name="duration_min" type="number" defaultValue={sel.duration_min} /></div></div>
            {F.map(([k, l]) => <div className="field" key={k}><label htmlFor={k}>{l}</label><textarea id={k} name={k} defaultValue={(sel as any)[k]} /></div>)}
            {v.profile.role === "coordenacao" && <div className="field"><label htmlFor="decision">Situação</label><select id="decision" name="decision" defaultValue=""><option value="">Salvar em revisão</option><option value="aprovado">Aprovar para uso</option><option value="rascunho">Voltar para rascunho</option></select></div>}
          </Form>
        </section>
      )}
    </div>
  );
}
