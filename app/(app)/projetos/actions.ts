"use server";
import { dateField, brasiliaToIso } from "@/lib/format";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { admin } from "@/lib/db";
import { assertProjectAccess } from "@/lib/projects";
import { notify, safeUrl, storeUpload } from "@/lib/ops";

async function addTaskImpl(fd: FormData) {
  const v = await actor();
  const pid = String(fd.get("projectId"));
  await assertProjectAccess(v, pid);
  const title = String(fd.get("title") || "").trim();
  if (title.length < 2) throw new Error("Descreva a tarefa.");
  await admin().from("project_tasks").insert({ project_id: pid, title: title.slice(0, 200), stage: String(fd.get("stage") || "desenvolvimento"), due_on: dateField(fd.get("due_on"), "Prazo"), assignee_id: String(fd.get("assignee") || "") || null });
  revalidatePath(`/projetos/${pid}`);
  return "Tarefa adicionada.";
}
async function toggleTaskImpl(fd: FormData) {
  const v = await actor();
  const svc = admin();
  const { data: t } = await svc.from("project_tasks").select("id,project_id,done").eq("id", String(fd.get("id"))).single();
  if (!t) throw new Error("Tarefa não encontrada.");
  await assertProjectAccess(v, t.project_id);
  await svc.from("project_tasks").update({ done: !t.done }).eq("id", t.id);
  revalidatePath(`/projetos/${t.project_id}`);
  return t.done ? "Tarefa reaberta." : "Tarefa concluída.";
}
async function deliverImpl(fd: FormData) {
  const v = await actor();
  const pid = String(fd.get("projectId"));
  await assertProjectAccess(v, pid);
  const content = String(fd.get("content") || "").trim();
  const link = safeUrl(fd.get("link"));
  const file = await storeUpload(fd.get("file") as File | null, `projetos/${pid}`);
  if (content.length < 20 && !link && !file) throw new Error("Descreva a entrega e/ou anexe link ou arquivo.");
  const svc = admin();
  const { count } = await svc.from("submissions").select("*", { count: "exact", head: true }).eq("project_id", pid);
  await svc.from("submissions").insert({ project_id: pid, user_id: v.id, kind: String(fd.get("kind")) === "hackathon" ? "hackathon" : "projeto", attempt: (count || 0) + 1, content, link_url: link, file_path: file?.path || "", file_name: file?.name || "" });
  const { data: p } = await svc.from("projects").select("mentor_id,title").eq("id", pid).single();
  if (p?.mentor_id) await notify([p.mentor_id], "Nova entrega de projeto", p.title, `/gestao/projetos/${pid}`);
  revalidatePath(`/projetos/${pid}`);
  return "Entrega registrada.";
}
export const addTask = act(addTaskImpl);
export const toggleTask = act(toggleTaskImpl);
export const deliver = act(deliverImpl);
