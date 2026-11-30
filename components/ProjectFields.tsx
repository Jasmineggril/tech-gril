import { label } from "@/lib/format";

export function ProjectFields({ p, coord, cohorts, mentors, hackathons }: { p?: any; coord: boolean; cohorts: any[]; mentors: any[]; hackathons: any[] }) {
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid g3">
        <div className="field"><label>Título<input name="title" required defaultValue={p?.title} /></label></div>
        <div className="field"><label>Etapa<select name="stage" defaultValue={p?.stage || "proposta"}>{["proposta", "ideacao", "desenvolvimento", "validacao", "apresentado"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label></div>
        {coord && <>
          <div className="field"><label>Situação<select name="status" defaultValue={p?.status || "planejado"}>{["planejado", "confirmado", "em_execucao", "executado", "validado", "cancelado"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label></div>
          <div className="field"><label>Turma<select name="cohort_id" defaultValue={p?.cohort_id || ""}><option value="">—</option>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
          <div className="field"><label>Orientadora<select name="mentor_id" defaultValue={p?.mentor_id || ""}><option value="">—</option>{mentors.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></label></div>
          <div className="field"><label>Hackathon<select name="hackathon_id" defaultValue={p?.hackathon_id || ""}><option value="">Não é equipe do hackathon</option>{hackathons.map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}</select></label></div>
        </>}
        <div className="field"><label>Apresentação final (link)<input name="final_presentation_url" type="url" defaultValue={p?.final_presentation_url} /></label></div>
        <div className="field"><label>Data da apresentação<input name="presented_at" type="date" defaultValue={p?.presented_at || ""} /></label></div>
      </div>
      <div className="field"><label>Descrição<textarea name="description" defaultValue={p?.description} style={{ minHeight: 60 }} /></label></div>
      <div className="grid g2">
        <div className="field"><label>Objetivos<textarea name="objectives" defaultValue={p?.objectives} style={{ minHeight: 60 }} /></label></div>
        <div className="field"><label>Repositório (link https://)<input name="repository_url" type="url" defaultValue={p?.repository_url} /></label></div>
      </div>
      <div className="field"><label>Orientação registrada (visível à equipe)<textarea name="guidance" defaultValue={p?.guidance} style={{ minHeight: 60 }} /></label></div>
    </>
  );
}
