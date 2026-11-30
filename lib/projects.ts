import "server-only";
import { admin } from "./db";
import type { Viewer } from "./auth";

/** Integrante do projeto, mentora responsável ou coordenação. */
export async function assertProjectAccess(v: Viewer, projectId: string) {
  if (v.profile.role === "coordenacao") return;
  const svc = admin();
  const { data: p } = await svc.from("projects").select("mentor_id").eq("id", projectId).maybeSingle();
  if (!p) throw new Error("Projeto não encontrado.");
  if (p.mentor_id === v.id) return;
  const { count } = await svc.from("project_members").select("*", { count: "exact", head: true }).eq("project_id", projectId).eq("user_id", v.id);
  if (!count) throw new Error("Você não faz parte deste projeto.");
}
