"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertValidator } from "@/lib/auth";
import { admin } from "@/lib/db";
import { editableSchema } from "@/lib/course-schema";
import { audit } from "@/lib/ops";

async function latest(courseId: string) {
  const { data } = await admin().from("course_versions").select("*").eq("course_id", courseId).order("version", { ascending: false }).limit(1).single();
  return data;
}

async function newVersionImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const courseId = String(fd.get("courseId"));
  const svc = admin();
  const last = await latest(courseId);
  if (!last) throw new Error("Curso sem versão.");
  if (["rascunho", "em_revisao", "aprovada"].includes(last.status)) throw new Error(`Já existe a versão ${last.version} em edição/revisão.`);
  const { data: keys } = await svc.from("course_answer_keys").select("keys").eq("course_id", courseId).eq("version", last.version).single();
  const nv = last.version + 1;
  await svc.from("course_versions").insert({ ...last, version: nv, status: "rascunho", created_by: v.id, created_at: new Date().toISOString(), reviewed_by: null, reviewed_at: null, approved_by: null, approved_at: null, review_note: "", change_note: `Versão ${nv} (a partir da ${last.version})` });
  await svc.from("course_answer_keys").insert({ course_id: courseId, version: nv, keys: keys?.keys || {} });
  await audit(v.id, "versao_criada", "course_versions", `${courseId}@${nv}`);
  revalidatePath(`/gestao/cursos/${courseId}`);
  return `Versão ${nv} criada como rascunho. As matrículas existentes continuam na versão em que começaram.`;
}

async function saveVersionImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const courseId = String(fd.get("courseId"));
  const version = Number(fd.get("version"));
  const svc = admin();
  const { data: cur } = await svc.from("course_versions").select("status").eq("course_id", courseId).eq("version", version).single();
  if (!cur || !["rascunho", "em_revisao"].includes(cur.status)) throw new Error("Somente versões em rascunho ou revisão podem ser editadas. Crie uma nova versão.");
  let parsed;
  try { parsed = editableSchema.safeParse({ content: JSON.parse(String(fd.get("json") || "")) }); } catch { throw new Error("O conteúdo não é um JSON válido."); }
  if (!parsed.success) throw new Error("Conteúdo inválido: " + parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
  const { questions, ...rest } = parsed.data.content;
  const content = { ...rest, questions: questions.map(({ id, prompt, options }) => ({ id, prompt, options })) };
  const keys = Object.fromEntries(questions.map((q) => [q.id, { correct: q.correct, explanation: q.explanation }]));
  const hours = Number(fd.get("hours"));
  const passing = Number(fd.get("passing_score"));
  const attempts = Number(fd.get("max_attempts"));
  if (!(hours > 0 && hours <= 400) || !(passing >= 0 && passing <= 100) || !(attempts >= 1 && attempts <= 20)) throw new Error("Revise carga horária, nota mínima e tentativas.");
  await svc.from("course_versions").update({ content, hours, passing_score: passing, max_attempts: attempts, owner_name: String(fd.get("owner_name") || "").slice(0, 200), change_note: String(fd.get("change_note") || "").slice(0, 1000) }).eq("course_id", courseId).eq("version", version);
  await svc.from("course_answer_keys").upsert({ course_id: courseId, version, keys });
  await svc.from("courses").update({ title: String(fd.get("title") || "").slice(0, 200) || undefined, track: String(fd.get("track") || "").slice(0, 120) || undefined, updated_at: new Date().toISOString() }).eq("id", courseId);
  await audit(v.id, "versao_editada", "course_versions", `${courseId}@${version}`);
  revalidatePath(`/gestao/cursos/${courseId}`);
  return "Versão salva.";
}

async function transitionImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const courseId = String(fd.get("courseId"));
  const version = Number(fd.get("version"));
  const to = String(fd.get("to"));
  const note = String(fd.get("note") || "").slice(0, 2000);
  const svc = admin();
  const { data: cur } = await svc.from("course_versions").select("status").eq("course_id", courseId).eq("version", version).single();
  if (!cur) throw new Error("Versão não encontrada.");
  const allowed: Record<string, string[]> = { rascunho: ["em_revisao"], em_revisao: ["aprovada", "rascunho"], aprovada: ["publicada", "rascunho"], publicada: ["arquivada"], arquivada: [] };
  if (!allowed[cur.status]?.includes(to)) throw new Error(`Transição inválida: ${cur.status} → ${to}.`);
  if (to === "aprovada" || to === "publicada") assertValidator(v, "a aprovação e a publicação de cursos");
  if (to === "aprovada" && note.length < 5) throw new Error("Registre o parecer da revisão pedagógica.");
  const patch: Record<string, unknown> = { status: to };
  if (to === "aprovada") Object.assign(patch, { review_note: note, reviewed_by: v.id, reviewed_at: new Date().toISOString(), approved_by: v.id, approved_at: new Date().toISOString(), hours_status: fd.get("hours_approved") === "on" ? "aprovada" : "proposta" });
  if (to === "publicada") {
    const { data: c } = await svc.from("courses").select("published_version").eq("id", courseId).single();
    if (c?.published_version && c.published_version !== version) await svc.from("course_versions").update({ status: "arquivada" }).eq("course_id", courseId).eq("version", c.published_version);
    await svc.from("courses").update({ published_version: version, updated_at: new Date().toISOString() }).eq("id", courseId);
  }
  if (to === "arquivada") await svc.from("courses").update({ published_version: null }).eq("id", courseId).eq("published_version", version);
  await svc.from("course_versions").update(patch).eq("course_id", courseId).eq("version", version);
  await audit(v.id, `versao_${to}`, "course_versions", `${courseId}@${version}`, { note });
  revalidatePath(`/gestao/cursos/${courseId}`); revalidatePath("/cursos");
  return `Versão ${version}: ${to.replace("_", " ")}.`;
}

async function createCourseImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id") || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,60}$/.test(id)) throw new Error("Identificador: use letras minúsculas, números e hífens.");
  const title = String(fd.get("title") || "").trim();
  const svc = admin();
  const { error } = await svc.from("courses").insert({ id, title, track: String(fd.get("track") || title), sort: 200 });
  if (error) throw new Error("Já existe um curso com esse identificador.");
  const content = { summary: "Resumo do curso (edite).", intro: "", level: "Iniciante", prerequisites: "Nenhum.", objectives: ["Objetivo 1"], competencies: ["Competência 1"], modules: [{ id: `${id}-m1`, title: "Módulo 1", lessons: [{ id: `${id}-1`, title: "Aula 1", body: "Conteúdo da aula — substitua este texto por pelo menos 30 caracteres.", exercise: "" }] }], practicePrompt: "Enunciado da atividade prática (edite, mínimo 30 caracteres).", criteria: ["Critério 1"], questions: [{ id: `${id}-q1`, prompt: "Pergunta", options: ["A", "B"] }] };
  await svc.from("course_versions").insert({ course_id: id, version: 1, status: "rascunho", content, hours: 4, created_by: v.id, owner_name: "" });
  await svc.from("course_answer_keys").insert({ course_id: id, version: 1, keys: { [`${id}-q1`]: { correct: 0, explanation: "" } } });
  await audit(v.id, "curso_criado", "courses", id);
  revalidatePath("/gestao/cursos");
  return "Curso criado como rascunho.";
}

export const newVersion = act(newVersionImpl);
export const saveVersion = act(saveVersionImpl);
export const transition = act(transitionImpl);
export const createCourse = act(createCourseImpl);
