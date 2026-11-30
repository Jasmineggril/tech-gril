import "server-only";
import { admin } from "./db";
import { putObject, signedGetUrl } from "./db/storage";

/** Trilha de alterações administrativas. */
export async function audit(actorId: string, action: string, entity: string, entityId: string, details: Record<string, unknown> = {}) {
  await admin().from("audit_log").insert({ actor_id: actorId, action, entity, entity_id: entityId, details });
}

/** Notificação interna (não envia e-mail). */
export async function notify(userIds: string[], title: string, body = "", link = "") {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  await admin().from("notifications").insert(ids.map((user_id) => ({ user_id, title, body, link })));
}

/** IDs da coordenação e das mentoras de uma participante (para avisos). */
export async function teamOf(userId: string) {
  const svc = admin();
  const { data: coords } = await svc.from("profiles").select("id").eq("role", "coordenacao").eq("status", "aprovada");
  const { data: cohorts } = await svc.from("cohort_members").select("cohort_id").eq("user_id", userId);
  const ids = (cohorts || []).map((c) => c.cohort_id);
  const { data: mentors } = ids.length
    ? await svc.from("cohort_members").select("user_id").in("cohort_id", ids).eq("member_role", "mentora")
    : { data: [] as { user_id: string }[] };
  return { coords: (coords || []).map((c) => c.id), mentors: (mentors || []).map((m) => m.user_id) };
}

export function safeUrl(v: FormDataEntryValue | null) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (!/^https:\/\/[^\s]+$/i.test(s) || s.length > 2000) throw new Error("Use um link completo começando com https://");
  return s;
}

export function text(fd: FormData, key: string, max = 4000, min = 0) {
  const s = String(fd.get(key) ?? "").trim();
  if (s.length < min) throw new Error(min > 1 ? `O campo "${key}" precisa de pelo menos ${min} caracteres.` : `Preencha o campo "${key}".`);
  if (s.length > max) throw new Error(`O campo "${key}" aceita no máximo ${max} caracteres.`);
  return s;
}

const ALLOWED: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "text/plain": [".txt", ".md", ".py", ".js", ".html", ".css"],
  "text/html": [".html", ".htm"],
  "text/css": [".css"],
  "application/zip": [".zip"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
};
export const MAX_UPLOAD = 5 * 1024 * 1024;

const MAGIC: [string, number[]][] = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["application/zip", [0x50, 0x4b, 0x03, 0x04]],
];

/** Valida tipo, extensão, tamanho e assinatura do arquivo e o guarda no bucket privado. */
export async function storeUpload(file: File | null, folder: string) {
  if (!file || file.size === 0) return null;
  if (file.size > MAX_UPLOAD) throw new Error("O arquivo deve ter no máximo 5 MB.");
  const name = file.name.replace(/[^\w.\-]+/g, "_").slice(-120);
  const ext = (name.match(/\.[a-z0-9]+$/i)?.[0] || "").toLowerCase();
  let type = file.type || "application/octet-stream";
  if ([".py", ".js", ".md", ".txt"].includes(ext)) type = "text/plain";
  if (type.includes("zip")) type = "application/zip";
  const exts = ALLOWED[type];
  if (!exts || !exts.includes(ext)) throw new Error("Formato não aceito. Use PDF, imagem (PNG/JPG/WEBP), texto/código, ZIP, DOCX ou PPTX.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const magic = MAGIC.find(([t]) => t === type || (type.includes("openxml") && t === "application/zip"));
  if (magic && !magic[1].every((b, i) => buf[i] === b)) throw new Error("O conteúdo do arquivo não corresponde ao formato informado.");
  if (type === "image/webp" && String.fromCharCode(...buf.slice(8, 12)) !== "WEBP") throw new Error("Imagem WEBP inválida.");
  const path = `${folder}/${crypto.randomUUID()}${ext}`;
  try { await putObject(path, buf, type); } catch { throw new Error("Não foi possível guardar o arquivo. Tente novamente."); }
  return { path, name };
}

export async function signedUrl(path: string) {
  if (!path) return "";
  try { return await signedGetUrl(path, 600); } catch { return ""; }
}
