"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { db } from "@/lib/db";
import { TRACK } from "@/lib/opportunities";

/** Acompanhamento individual: gravado com RLS (somente a própria participante lê e escreve). */
async function trackImpl(fd: FormData) {
  const v = await actor();
  const id = String(fd.get("opportunityId") || "");
  const conn = await db();
  const { data: o } = await conn.from("opportunities").select("id").eq("id", id).eq("curation_status", "publicada").maybeSingle();
  if (!o) throw new Error("Oportunidade não encontrada.");
  const { data: cur } = await conn.from("opportunity_tracking").select("*").eq("user_id", v.id).eq("opportunity_id", id).maybeSingle();
  const op = String(fd.get("op") || "salvar");
  const row: Record<string, unknown> = { user_id: v.id, opportunity_id: id, saved: cur?.saved ?? false, status: cur?.status ?? null, note: cur?.note ?? "", result_note: cur?.result_note ?? "", updated_at: new Date().toISOString() };
  let msg = "Salvo na sua área.";
  if (op === "favoritar") { row.saved = !cur?.saved; msg = row.saved ? "Oportunidade salva." : "Removida das salvas."; }
  else if (op === "remover") {
    const { error } = await conn.from("opportunity_tracking").delete().eq("user_id", v.id).eq("opportunity_id", id);
    if (error) throw new Error("Não foi possível remover.");
    revalidatePath("/oportunidades", "layout");
    return "Acompanhamento removido.";
  } else {
    const st = String(fd.get("status") || "");
    row.status = st && TRACK[st] ? st : null;
    row.note = String(fd.get("note") || "").slice(0, 2000);
    row.result_note = String(fd.get("result_note") || "").slice(0, 1000);
    if (row.status) row.saved = true;
    msg = row.status ? `Situação: ${TRACK[row.status as string]}.` : "Anotação salva.";
  }
  const { error } = await conn.from("opportunity_tracking").upsert(row, { onConflict: "user_id,opportunity_id" });
  if (error) throw new Error("Não foi possível salvar.");
  revalidatePath("/oportunidades", "layout");
  return msg;
}
export const trackOpportunity = act(trackImpl);
