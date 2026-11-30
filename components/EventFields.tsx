import { isoToBrasiliaInput, label } from "@/lib/format";

export function EventFields({ e, cohorts, schools }: { e?: any; cohorts: any[]; schools: any[] }) {
  return (
    <>
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="grid g3">
        <div className="field"><label>Título<input name="title" required defaultValue={e?.title} /></label></div>
        <div className="field"><label>Tipo<select name="type" defaultValue={e?.type || "oficina"}>{["oficina", "mentoria", "palestra", "encontro", "hackathon", "escola"].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></label></div>
        <div className="field"><label>Tema<input name="theme" defaultValue={e?.theme} /></label></div>
        <div className="field"><label>Modalidade<select name="modality" defaultValue={e?.modality || "presencial"}><option value="presencial">Presencial</option><option value="online">On-line</option><option value="hibrida">Híbrida</option></select></label></div>
        <div className="field"><label>Data e hora (Brasília)<input type="datetime-local" name="starts_at" defaultValue={isoToBrasiliaInput(e?.starts_at)} /></label></div>
        <div className="field"><label>Duração (min)<input type="number" name="duration_min" min={0} max={1440} defaultValue={e?.duration_min ?? 120} /></label></div>
        <div className="field"><label>Mês previsto (M1–M12)<input name="planned_month" defaultValue={e?.planned_month} /></label></div>
        <div className="field"><label>Local<input name="location" defaultValue={e?.location} /></label></div>
        <div className="field"><label>Link (on-line)<input name="online_link" type="url" defaultValue={e?.online_link} /></label></div>
        <div className="field"><label>Responsáveis<input name="responsible" defaultValue={e?.responsible} /></label></div>
        <div className="field"><label>Vagas (vazio = sem limite)<input name="capacity" type="number" min={0} defaultValue={e?.capacity ?? ""} /></label></div>
        <div className="field"><label>Turma<select name="cohort_id" defaultValue={e?.cohort_id || ""}><option value="">Aberta a todas</option>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
        <div className="field"><label>Escola<select name="school_id" defaultValue={e?.school_id || ""}><option value="">—</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div>
      </div>
      <div className="field"><label>Descrição<textarea name="description" defaultValue={e?.description} style={{ minHeight: 70 }} /></label></div>
      <div className="grid g2">
        <div className="field"><label>Público<input name="audience" defaultValue={e?.audience} placeholder="Ex.: estudantes do Ensino Médio; graduandas da UnDF" /></label></div>
        <div className="field"><label>Pré-requisitos<input name="prerequisites" defaultValue={e?.prerequisites} placeholder="Ex.: nenhum; ter concluído Lógica" /></label></div>
      </div>
      <div className="field"><label>Materiais (links e orientações)<textarea name="materials" defaultValue={e?.materials} style={{ minHeight: 60 }} /></label></div>
      <label className="check"><input type="checkbox" name="registration_open" defaultChecked={!!e?.registration_open} /> Inscrições abertas (quando confirmada)</label>
      <label className="check"><input type="checkbox" name="counts_for_goal" defaultChecked={e ? !!e.counts_for_goal : true} /> Conta para a meta de atividades</label>
    </>
  );
}
