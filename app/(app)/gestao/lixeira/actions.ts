"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { audit } from "@/lib/ops";
import { TRASH, deleteWithTrash, restoreFromTrash } from "@/lib/trash";

const PATHS: Record<string, string> = { escola: "/gestao/escolas", atividade: "/gestao/atividades", projeto: "/gestao/projetos", oportunidade: "/gestao/oportunidades", novidade: "/gestao/configuracoes", produto: "/gestao/configuracoes", turma: "/gestao/turmas", evidencia: "/gestao/evidencias", convite: "/gestao/pessoas", matricula: "/gestao/pessoas" };

async function deleteImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const kind = String(fd.get("kind")), id = String(fd.get("id"));
  if (!TRASH[kind]) throw new Error("Tipo inválido.");
  if (String(fd.get("confirmacao") || "").trim().toUpperCase() !== "EXCLUIR") throw new Error("Para confirmar, digite EXCLUIR.");
  const r = await deleteWithTrash(kind, id, v.id);
  await audit(v.id, `${kind}_excluido`, TRASH[kind].table, id, { lixeira: r.trashId });
  revalidatePath(PATHS[kind] || "/gestao"); revalidatePath("/gestao/lixeira");
  return `${r.title} excluído(a) e guardado(a) na lixeira, de onde pode ser restaurado(a).`;
}

async function restoreImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const r = await restoreFromTrash(id, v.id);
  await audit(v.id, "registro_restaurado", "deleted_records", id);
  revalidatePath("/gestao", "layout");
  return `${r.title} restaurado(a).`;
}

export const deleteRecord = act(deleteImpl);
export const restoreRecord = act(restoreImpl);
