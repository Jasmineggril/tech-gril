"use server";
import { dateField, brasiliaToIso } from "@/lib/format";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertValidator } from "@/lib/auth";
import { admin } from "@/lib/db";
import { assertProjectAccess } from "@/lib/projects";
import { audit, notify, safeUrl } from "@/lib/ops";

async function saveProjectImpl(fd: FormData) {
  const v = await actor(["coordenacao", "mentora"]);
  const id = String(fd.get("id") || "");
  if (id) await assertProjectAccess(v, id); else if (v.profile.role !== "coordenacao") throw new Error("Somente a coordenação cria projetos.");
  const row: Record<string, unknown> = {
    title: String(fd.get("title") || "").trim().slice(0, 200), description: String(fd.get("description") || "").slice(0, 4000),
    objectives: String(fd.get("objectives") || "").slice(0, 4000), repository_url: safeUrl(fd.get("repository_url")),
    stage: String(fd.get("stage") || "proposta"), guidance: String(fd.get("guidance") || "").slice(0, 6000),
    final_presentation_url: safeUrl(fd.get("final_presentation_url")), presented_at: dateField(fd.get("presented_at"), "Data da apresentação"), updated_at: new Date().toISOString(),
  };
  if (v.profile.role === "coordenacao") Object.assign(row, {
    status: String(fd.get("status") || "planejado"), cohort_id: String(fd.get("cohort_id") || "") || null,
    mentor_id: String(fd.get("mentor_id") || "") || null, hackathon_id: String(fd.get("hackathon_id") || "") || null,
  });
  if ((row.title as string).length < 2) throw new Error("Informe o título.");
  if (row.status === "validado") assertValidator(v, "a validação de projetos");
  if (row.status === "validado" && !row.final_presentation_url) throw new Error("Para validar, registre o link da apresentação final.");
  const svc = admin();
  const r = id ? await svc.from("projects").update(row).eq("id", id).select("id").single() : await svc.from("projects").insert(row).select("id").single();
  if (r.error) throw new Error("Não foi possível salvar o projeto.");
  await audit(v.id, id ? "projeto_editado" : "projeto_criado", "projects", r.data.id, { status: row.status, stage: row.stage });
  revalidatePath("/gestao/projetos"); revalidatePath(`/gestao/projetos/${r.data.id}`);
  return "Projeto salvo.";
}

async function projectMemberImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const pid = String(fd.get("projectId"));
  const uid = String(fd.get("userId"));
  const svc = admin();
  if (fd.get("remove") === "1") await svc.from("project_members").delete().eq("project_id", pid).eq("user_id", uid);
  else {
    await svc.from("project_members").upsert({ project_id: pid, user_id: uid });
    await notify([uid], "Você entrou em uma equipe de projeto", "", `/projetos/${pid}`);
  }
  await audit(v.id, fd.get("remove") === "1" ? "integrante_removido" : "integrante_adicionado", "project_members", pid, { uid });
  revalidatePath(`/gestao/projetos/${pid}`);
  return "Equipe atualizada.";
}

async function hackathonSaveImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  let schedule, criteria;
  try { schedule = JSON.parse(String(fd.get("schedule") || "[]")); criteria = JSON.parse(String(fd.get("criteria") || "[]")); } catch { throw new Error("Cronograma ou critérios com JSON inválido."); }
  if (!Array.isArray(criteria) || criteria.reduce((a: number, c: any) => a + Number(c.weight || 0), 0) !== 100) throw new Error("Os pesos dos critérios devem somar 100.");
  const startsRaw = String(fd.get("starts_at") || "");
  await admin().from("hackathons").update({
    title: String(fd.get("title") || "").slice(0, 200), status: String(fd.get("status")), location: String(fd.get("location") || "").slice(0, 300),
    starts_at: brasiliaToIso(startsRaw), regulation: String(fd.get("regulation") || "").slice(0, 20000),
    regulation_status: fd.get("regulation_status") === "aprovado" ? "aprovado" : "rascunho", schedule, criteria,
    infrastructure: String(fd.get("infrastructure") || "").slice(0, 6000), mentoring: String(fd.get("mentoring") || "").slice(0, 6000),
    registration_open: fd.get("registration_open") === "on", results: String(fd.get("results") || "").slice(0, 10000), updated_at: new Date().toISOString(),
  }).eq("id", id);
  await audit(v.id, "hackathon_editado", "hackathons", id);
  revalidatePath("/gestao/hackathon"); revalidatePath("/hackathon");
  return "Hackathon salvo.";
}

async function scoreImpl(fd: FormData) {
  const v = await actor(["coordenacao", "mentora"]);
  const hid = String(fd.get("hackathonId"));
  const pid = String(fd.get("projectId"));
  const svc = admin();
  const { data: h } = await svc.from("hackathons").select("criteria").eq("id", hid).single();
  const scores: Record<string, number> = {};
  for (const c of (h?.criteria as any[]) || []) {
    const n = Number(fd.get(`c_${c.id}`));
    if (!Number.isFinite(n) || n < 0 || n > 10) throw new Error("Notas de 0 a 10 em todos os critérios.");
    scores[c.id] = n;
  }
  await svc.from("hackathon_scores").upsert({ hackathon_id: hid, project_id: pid, evaluator_id: v.id, scores, comment: String(fd.get("comment") || "").slice(0, 2000) });
  await audit(v.id, "hackathon_avaliacao", "hackathon_scores", pid, scores);
  revalidatePath("/gestao/hackathon");
  return "Avaliação registrada.";
}

export const saveProject = act(saveProjectImpl);
export const projectMember = act(projectMemberImpl);
export const hackathonSave = act(hackathonSaveImpl);
export const score = act(scoreImpl);
