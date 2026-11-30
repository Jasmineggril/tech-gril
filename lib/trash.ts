import "server-only";
import { withTx } from "./db/pool";

type Rule = { table: string; label: string; title: string; blockers: [string, string][]; statusBlock?: [string, string[]] };
/**
 * Exclusões administrativas permitidas. Registros que fazem parte do histórico do programa (validados, com presença,
 * membros, entregas ou acompanhamento de participantes) não são excluídos: devem ser arquivados/cancelados.
 * Toda exclusão guarda uma cópia integral na lixeira (deleted_records), de onde pode ser restaurada.
 */
export const TRASH: Record<string, Rule> = {
  escola: { table: "schools", label: "name", title: "Escola", statusBlock: ["status", ["validada", "encerrada"]], blockers: [
    ["select count(*) from public.events where school_id = $1", "atividades vinculadas"], ["select count(*) from public.cohorts where school_id = $1", "turmas vinculadas"],
    ["select count(*) from public.evidences where school_id = $1", "evidências vinculadas"], ["select count(*) from public.school_contacts where school_id = $1", "contatos cadastrados (remova-os antes)"]] },
  atividade: { table: "events", label: "title", title: "Atividade", statusBlock: ["status", ["executada", "validada"]], blockers: [
    ["select count(*) from public.event_registrations where event_id = $1", "inscrições/presenças registradas"], ["select count(*) from public.evidences where event_id = $1", "evidências vinculadas"]] },
  projeto: { table: "projects", label: "title", title: "Projeto", statusBlock: ["status", ["validado"]], blockers: [
    ["select count(*) from public.project_members where project_id = $1", "integrantes"], ["select count(*) from public.submissions where project_id = $1", "entregas"],
    ["select count(*) from public.evidences where project_id = $1", "evidências"]] },
  oportunidade: { table: "opportunities", label: "title", title: "Oportunidade", blockers: [
    ["select count(*) from public.opportunity_tracking where opportunity_id = $1", "participantes acompanhando (arquive em vez de excluir)"]] },
  novidade: { table: "publications", label: "title", title: "Novidade", blockers: [] },
  produto: { table: "deliverables", label: "title", title: "Produto/entrega do plano", blockers: [] },
  turma: { table: "cohorts", label: "name", title: "Turma", blockers: [
    ["select count(*) from public.cohort_members where cohort_id = $1", "integrantes"], ["select count(*) from public.enrollments where cohort_id = $1", "matrículas"]] },
  evidencia: { table: "evidences", label: "description", title: "Evidência", blockers: [
    ["select count(*) from public.evidences x join public.events e on e.id = x.event_id where x.id = $1 and e.status = 'validada'", "atividade já validada (a evidência sustenta a validação)"]] },
  matricula: { table: "enrollments", label: "course_id", title: "Matrícula", statusBlock: ["status", ["requisitos_cumpridos", "finalizado"]], blockers: [
    ["select count(*) from public.lesson_progress where enrollment_id = $1", "aulas registradas"], ["select count(*) from public.quiz_attempts where enrollment_id = $1", "tentativas de questionário"],
    ["select count(*) from public.submissions where enrollment_id = $1", "entregas"], ["select count(*) from public.certification_requests where enrollment_id = $1", "pedido de certificação"]] },
  convite: { table: "invitations", label: "role", title: "Convite", blockers: [] },
};

export async function deleteWithTrash(kind: string, id: string, actorId: string) {
  const r = TRASH[kind];
  if (!r) throw new Error("Tipo de registro não pode ser excluído por aqui.");
  return withTx(undefined, async (q) => {
    const row = (await q(`select * from public.${r.table} where id = $1 for update`, [id])).rows[0] as Record<string, unknown> | undefined;
    if (!row) throw new Error("Registro não encontrado (talvez já tenha sido excluído).");
    if (r.statusBlock && r.statusBlock[1].includes(String(row[r.statusBlock[0]])))
      throw new Error(`${r.title} já faz parte do histórico do programa (${row[r.statusBlock[0]]}). Arquive ou encerre em vez de excluir.`);
    const reasons: string[] = [];
    for (const [sql, why] of r.blockers) if (Number((await q(sql, [id])).rows[0].count) > 0) reasons.push(why);
    if (reasons.length) throw new Error(`Não é possível excluir: há ${reasons.join(", ")}. Para preservar o histórico, arquive, cancele ou encerre.`);
    const copy = { ...row };
    if ("token_hash" in copy) copy.token_hash = "[removido]"; // nunca guardar tokens
    const label = String(row[r.label] ?? "").slice(0, 200);
    const t = (await q(`insert into public.deleted_records (entity, record_id, label, data, deleted_by) values ($1,$2,$3,$4,$5) returning id`, [kind, id, label, JSON.stringify(copy), actorId])).rows[0];
    await q(`delete from public.${r.table} where id = $1`, [id]);
    return { trashId: t.id as string, label, title: r.title };
  });
}

export async function restoreFromTrash(trashId: string, actorId: string) {
  return withTx(undefined, async (q) => {
    const t = (await q(`select * from public.deleted_records where id = $1 for update`, [trashId])).rows[0] as { entity: string; data: Record<string, unknown>; restored_at: string | null; label: string } | undefined;
    if (!t || t.restored_at) throw new Error("Item não encontrado na lixeira ou já restaurado.");
    const r = TRASH[t.entity];
    if (!r || r.table === "invitations") throw new Error("Este tipo de registro não pode ser restaurado (convites devem ser gerados de novo).");
    try {
      await q(`insert into public.${r.table} select * from jsonb_populate_record(null::public.${r.table}, $1::jsonb)`, [JSON.stringify(t.data)]);
    } catch {
      throw new Error("Não foi possível restaurar: algum registro relacionado não existe mais ou já há um registro com o mesmo identificador.");
    }
    await q(`update public.deleted_records set restored_at = now(), restored_by = $2 where id = $1`, [trashId, actorId]);
    return { label: t.label, title: r.title };
  });
}
