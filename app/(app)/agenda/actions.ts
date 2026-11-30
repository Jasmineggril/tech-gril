"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor } from "@/lib/auth";
import { admin } from "@/lib/db";
import { db } from "@/lib/db";

async function registerImpl(fd: FormData) {
  const v = await actor();
  const id = String(fd.get("eventId"));
  const conn = await db(); // RLS: só enxerga atividades permitidas
  const { data: ev } = await conn.from("events").select("id,registration_open,capacity,status,starts_at").eq("id", id).maybeSingle();
  if (!ev) throw new Error("Atividade não encontrada.");
  const svc = admin();
  if (fd.get("cancel") === "1") {
    await svc.from("event_registrations").update({ status: "cancelada" }).eq("event_id", id).eq("user_id", v.id).eq("status", "inscrita");
    revalidatePath(`/agenda/${id}`);
    return "Inscrição cancelada.";
  }
  if (!ev.registration_open || !["confirmada"].includes(ev.status)) throw new Error("As inscrições desta atividade não estão abertas.");
  if (ev.capacity) {
    const { count } = await svc.from("event_registrations").select("*", { count: "exact", head: true }).eq("event_id", id).in("status", ["inscrita", "presente"]);
    if ((count || 0) >= ev.capacity) throw new Error("As vagas estão esgotadas.");
  }
  const { error } = await svc.from("event_registrations").upsert({ event_id: id, user_id: v.id, status: "inscrita" }, { onConflict: "event_id,user_id" });
  if (error) throw new Error("Não foi possível registrar a inscrição.");
  revalidatePath(`/agenda/${id}`);
  return "Inscrição confirmada! A atividade aparece no seu painel.";
}
export const register = act(registerImpl);
