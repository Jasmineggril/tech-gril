"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertCanFollow } from "@/lib/auth";
import { admin, db } from "@/lib/db";
import { brasiliaToIso } from "@/lib/format";
import { audit, notify, teamOf } from "@/lib/ops";

async function requestMentorshipImpl(fd: FormData) {
  const v = await actor();
  const topic = String(fd.get("topic") || "").trim();
  if (topic.length < 3) throw new Error("Informe o tema da mentoria.");
  const conn = await db();
  const { error } = await conn.from("mentorship_requests").insert({
    user_id: v.id, topic: topic.slice(0, 200), details: String(fd.get("details") || "").slice(0, 4000), preferred_times: String(fd.get("preferred_times") || "").slice(0, 500),
  });
  if (error) throw new Error("Não foi possível registrar a solicitação.");
  const t = await teamOf(v.id);
  await notify(t.mentors.length ? t.mentors : t.coords, "Nova solicitação de mentoria", topic, "/equipe/mentorias");
  revalidatePath("/mentorias");
  return "Solicitação registrada. Você pode também escolher um horário disponível abaixo.";
}

async function bookSlotImpl(fd: FormData) {
  const v = await actor();
  const svc = admin();
  const slotId = String(fd.get("slotId"));
  const requestId = String(fd.get("requestId") || "");
  const { data: slot } = await svc.from("mentor_slots").select("*").eq("id", slotId).maybeSingle();
  if (!slot || slot.booked_request_id) throw new Error("Este horário não está mais disponível.");
  if (new Date(slot.starts_at) < new Date()) throw new Error("Este horário já passou.");
  let reqId = requestId;
  if (reqId) {
    const { data: r } = await svc.from("mentorship_requests").select("id,user_id,status").eq("id", reqId).maybeSingle();
    if (!r || r.user_id !== v.id || r.status !== "solicitada") throw new Error("Solicitação inválida.");
  } else {
    const topic = String(fd.get("topic") || "Mentoria").trim().slice(0, 200) || "Mentoria";
    const { data: r } = await svc.from("mentorship_requests").insert({ user_id: v.id, topic }).select("id").single();
    reqId = r!.id;
  }
  // Reserva atômica: só reserva se ainda estiver livre
  const { data: booked } = await svc.from("mentor_slots").update({ booked_request_id: reqId }).eq("id", slotId).is("booked_request_id", null).select("id");
  if (!booked?.length) throw new Error("Outra pessoa reservou este horário agora. Escolha outro.");
  await svc.from("mentorship_requests").update({ status: "agendada", slot_id: slotId, mentor_id: slot.mentor_id, scheduled_at: slot.starts_at, updated_at: new Date().toISOString() }).eq("id", reqId);
  await notify([slot.mentor_id], "Mentoria agendada", `${v.name} reservou um horário.`, "/equipe/mentorias");
  revalidatePath("/mentorias");
  return "Mentoria agendada! Ela aparece no seu painel.";
}

async function cancelMentorshipImpl(fd: FormData) {
  const v = await actor();
  const svc = admin();
  const { data: r } = await svc.from("mentorship_requests").select("*").eq("id", String(fd.get("id"))).maybeSingle();
  if (!r) throw new Error("Solicitação não encontrada.");
  if (r.user_id !== v.id && r.mentor_id !== v.id && v.profile.role !== "coordenacao") throw new Error("Sem permissão.");
  if (r.slot_id) await svc.from("mentor_slots").update({ booked_request_id: null }).eq("id", r.slot_id);
  await svc.from("mentorship_requests").update({ status: "cancelada", slot_id: null, updated_at: new Date().toISOString() }).eq("id", r.id);
  await notify([r.user_id === v.id ? r.mentor_id : r.user_id], "Mentoria cancelada", r.topic, r.user_id === v.id ? "/equipe/mentorias" : "/mentorias");
  revalidatePath("/mentorias"); revalidatePath("/equipe/mentorias");
  return "Mentoria cancelada.";
}

// ── Equipe
async function createSlotImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const starts_at = brasiliaToIso(String(fd.get("starts_at") || ""));
  if (!starts_at || new Date(starts_at) < new Date()) throw new Error("Informe um horário futuro.");
  const conn = await db();
  const { error } = await conn.from("mentor_slots").insert({
    mentor_id: v.id, starts_at, duration_min: Number(fd.get("duration_min") || 30), modality: fd.get("modality") === "presencial" ? "presencial" : "online",
    location: String(fd.get("location") || "").slice(0, 300), topics: String(fd.get("topics") || "").slice(0, 300),
  });
  if (error) throw new Error("Não foi possível criar o horário.");
  revalidatePath("/equipe/mentorias");
  return "Horário disponibilizado para as participantes.";
}

async function recordGuidanceImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const svc = admin();
  const { data: r } = await svc.from("mentorship_requests").select("*").eq("id", String(fd.get("id"))).maybeSingle();
  if (!r) throw new Error("Solicitação não encontrada.");
  if (r.mentor_id !== v.id) await assertCanFollow(v, r.user_id);
  const guidance = String(fd.get("guidance") || "").trim();
  if (guidance.length < 5) throw new Error("Registre a orientação dada.");
  await svc.from("mentorship_requests").update({ guidance: guidance.slice(0, 4000), status: "realizada", mentor_id: r.mentor_id || v.id, updated_at: new Date().toISOString() }).eq("id", r.id);
  const note = String(fd.get("private_note") || "").trim();
  if (note) await svc.from("followup_notes").insert({ user_id: r.user_id, author_id: v.id, body: note.slice(0, 4000) });
  await audit(v.id, "mentoria_registrada", "mentorship_requests", r.id);
  await notify([r.user_id], "Orientação registrada na sua mentoria", r.topic, "/mentorias");
  revalidatePath("/equipe/mentorias");
  return "Orientação registrada e compartilhada com a participante.";
}

export const requestMentorship = act(requestMentorshipImpl);
export const bookSlot = act(bookSlotImpl);
export const cancelMentorship = act(cancelMentorshipImpl);
export const createSlot = act(createSlotImpl);
export const recordGuidance = act(recordGuidanceImpl);
