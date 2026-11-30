import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { newVersion, saveVersion, transition } from "../actions";

const NEXT: Record<string, [string, string][]> = {
  rascunho: [["em_revisao", "Enviar para revisão pedagógica"]],
  em_revisao: [["aprovada", "Aprovar (parecer obrigatório)"], ["rascunho", "Devolver para rascunho"]],
  aprovada: [["publicada", "Publicar para participantes"], ["rascunho", "Devolver para rascunho"]],
  publicada: [["arquivada", "Arquivar (retira do catálogo)"]],
  arquivada: [],
};

export default async function GestaoCurso({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const { data: course } = await conn.from("courses").select("*").eq("id", id).maybeSingle();
  if (!course) notFound();
  const { data: versions } = await conn.from("course_versions").select("*").eq("course_id", id).order("version", { ascending: false });
  const sel = (versions || []).find((v) => String(v.version) === sp.v) || versions?.[0];
  if (!sel) notFound();
  const { data: keys } = await conn.from("course_answer_keys").select("keys").eq("course_id", id).eq("version", sel.version).maybeSingle();
  const { count } = await conn.from("enrollments").select("*", { count: "exact", head: true }).eq("course_id", id).eq("course_version", sel.version);
  const editable = ["rascunho", "em_revisao"].includes(sel.status);
  const merged = { ...sel.content, questions: sel.content.questions.map((q: any) => ({ ...q, correct: keys?.keys?.[q.id]?.correct ?? 0, explanation: keys?.keys?.[q.id]?.explanation ?? "" })) };
  return (
    <div className="stack">
      <nav className="small"><a href="/gestao/cursos">← Cursos</a> · <a href={`/cursos/${id}`}>ver como participante</a></nav>
      <header className="page-head"><p className="eyebrow">{course.track}</p><h1>{course.title}</h1>
        <p className="row">{(versions || []).map((v) => <a key={v.version} href={`?v=${v.version}`} className={`badge ${v.version === sel.version ? "" : "outline"}`}>v{v.version} · {label(v.status)}</a>)}</p></header>
      <section className="card">
        <div className="row between"><h2 style={{ margin: 0 }}>Versão {sel.version} — {label(sel.status)}</h2><span className="small muted">{count || 0} matrícula(s) nesta versão</span></div>
        <p className="small">Carga horária: {Number(sel.hours)} h ({sel.hours_status}) · nota mínima {sel.passing_score} · {sel.max_attempts} tentativas · responsável: {sel.owner_name || "—"}</p>
        {sel.review_note && <p className="alert info small"><strong>Parecer:</strong> {sel.review_note} {sel.reviewed_at && `(${fmtDateTime(sel.reviewed_at)})`}</p>}
        <div className="row">
          {NEXT[sel.status].map(([to, l]) => (
            <Form key={to} action={transition} submit={l} secondary={to === "rascunho" || to === "arquivada"} inline confirm={to === "publicada" ? "Publicar esta versão? Novas matrículas usarão esta versão." : undefined}>
              <input type="hidden" name="courseId" value={id} /><input type="hidden" name="version" value={sel.version} /><input type="hidden" name="to" value={to} />
              {to === "aprovada" && <><input name="note" aria-label="Parecer" placeholder="Parecer da revisão pedagógica" required minLength={5} /><label className="check" style={{ margin: 0 }}><input type="checkbox" name="hours_approved" /> carga horária aprovada</label></>}
            </Form>
          ))}
          {!editable && <Form action={newVersion} submit="Criar nova versão para editar" inline><input type="hidden" name="courseId" value={id} /></Form>}
        </div>
      </section>
      <section className="card">
        <h2>{editable ? "Editar conteúdo" : "Conteúdo (somente leitura)"}</h2>
        <Form action={saveVersion} submit="Salvar versão">
          <input type="hidden" name="courseId" value={id} /><input type="hidden" name="version" value={sel.version} />
          <fieldset disabled={!editable}>
            <div className="grid g3">
              <div className="field"><label>Título<input name="title" defaultValue={course.title} /></label></div>
              <div className="field"><label>Trilha<input name="track" defaultValue={course.track} /></label></div>
              <div className="field"><label>Responsável pelo conteúdo<input name="owner_name" defaultValue={sel.owner_name} /></label></div>
              <div className="field"><label>Carga horária (h)<input name="hours" type="number" step="0.5" defaultValue={Number(sel.hours)} /></label></div>
              <div className="field"><label>Nota mínima<input name="passing_score" type="number" min={0} max={100} defaultValue={sel.passing_score} /></label></div>
              <div className="field"><label>Tentativas<input name="max_attempts" type="number" min={1} max={20} defaultValue={sel.max_attempts} /></label></div>
            </div>
            <div className="field"><label>Nota da alteração<input name="change_note" defaultValue={sel.change_note} /></label></div>
            <div className="field"><label htmlFor="json">Conteúdo (JSON: apresentação, módulos, aulas, prática, critérios e questões com gabarito em <code>correct</code>)</label>
              <textarea id="json" name="json" defaultValue={JSON.stringify(merged, null, 2)} style={{ fontFamily: "ui-monospace, monospace", minHeight: 420, fontSize: ".85rem" }} /></div>
          </fieldset>
        </Form>
      </section>
    </div>
  );
}
