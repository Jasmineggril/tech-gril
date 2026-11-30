"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { db } from "@/lib/db";
import { notify, safeUrl, teamOf } from "@/lib/ops";

async function saveItemImpl(fd: FormData) {
  const v = await actor();
  const conn = await db(); // RLS: somente a dona cria/edita; "externo_autorizado" só pela coordenação
  const id = String(fd.get("id") || "");
  const visibility = String(fd.get("visibility") || "privado");
  if (!["privado", "equipe", "externo_solicitado"].includes(visibility)) throw new Error("Visibilidade inválida.");
  if (visibility === "externo_solicitado") {
    const { data: c } = await conn.from("consents").select("granted").eq("user_id", v.id).eq("kind", "exposicao_portfolio").order("created_at", { ascending: false }).limit(1);
    if (!c?.[0]?.granted) throw new Error("Para solicitar divulgação externa, registre antes a autorização em Perfil e privacidade.");
  }
  const row = {
    title: String(fd.get("title") || "").trim().slice(0, 180), kind: String(fd.get("kind") || "projeto"),
    description: String(fd.get("description") || "").slice(0, 4000), link_url: safeUrl(fd.get("link_url")), code: String(fd.get("code") || "").slice(0, 30000),
    competencies: String(fd.get("competencies") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12), visibility, updated_at: new Date().toISOString(),
  };
  if (row.title.length < 2) throw new Error("Dê um título ao trabalho.");
  const { error } = id ? await conn.from("portfolio_items").update(row).eq("id", id).eq("user_id", v.id) : await conn.from("portfolio_items").insert({ ...row, user_id: v.id });
  if (error) throw new Error("Não foi possível salvar.");
  if (visibility === "externo_solicitado") {
    const t = await teamOf(v.id);
    await notify(t.coords, "Pedido de divulgação externa no portfólio", `${v.name}: ${row.title}`, "/gestao/pessoas");
  }
  revalidatePath("/portfolio");
  return "Portfólio salvo.";
}
async function removeItemImpl(fd: FormData) {
  const v = await actor();
  const conn = await db();
  await conn.from("portfolio_items").delete().eq("id", String(fd.get("id"))).eq("user_id", v.id);
  revalidatePath("/portfolio");
  return "Item removido.";
}
export const saveItem = act(saveItemImpl);
export const removeItem = act(removeItemImpl);
