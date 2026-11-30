"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertValidator, type Viewer } from "@/lib/auth";
import { admin } from "@/lib/db";
import { brasiliaToIso, dateField } from "@/lib/format";
import { audit, notify, safeUrl, storeUpload } from "@/lib/ops";

async function canRunEvent(v: Viewer, eventId: string) {
  if (v.profile.role === "coordenacao") return;
  const svc = admin();
  const { data: e } = await svc.from("events").select("cohort_id").eq("id", eventId).single();
  if (!e?.cohort_id) throw new Error("Somente a coordenação gerencia atividades sem turma.");
  const { count } = await svc.from("cohort_members").select("*", { count: "exact", head: true }).eq("cohort_id", e.cohort_id).eq("user_id", v.id).eq("member_role", "mentora");
  if (!count) throw new Error("Esta atividade não é de uma turma sob sua responsabilidade.");
}

async function saveEventImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id") || "");
  const cap = String(fd.get("capacity") || "");
  const row = {
    title: String(fd.get("title") || "").trim().slice(0, 200), type: String(fd.get("type")), theme: String(fd.get("theme") || "").slice(0, 120),
    modality: String(fd.get("modality")), cohort_id: String(fd.get("cohort_id") || "") || null, school_id: String(fd.get("school_id") || "") || null,
    planned_month: String(fd.get("planned_month") || "").slice(0, 20), starts_at: brasiliaToIso(String(fd.get("starts_at") || "")),
    duration_min: Math.max(0, Math.min(1440, Number(fd.get("duration_min") || 0))), location: String(fd.get("location") || "").slice(0, 300),
    online_link: safeUrl(fd.get("online_link")), responsible: String(fd.get("responsible") || "").slice(0, 300),
    capacity: cap === "" ? null : Math.max(0, Number(cap)), registration_open: fd.get("registration_open") === "on",
    description: String(fd.get("description") || "").slice(0, 6000),
    audience: String(fd.get("audience") || "").slice(0, 300), prerequisites: String(fd.get("prerequisites") || "").slice(0, 600), materials: String(fd.get("materials") || "").slice(0, 6000),
    counts_for_goal: fd.get("counts_for_goal") === "on", updated_at: new Date().toISOString(),
  };
  if (row.title.length < 2) throw new Error("Informe o título.");
  const svc = admin();
  const r = id ? await svc.from("events").update(row).eq("id", id).select("id").single() : await svc.from("events").insert({ ...row, status: "planejada" }).select("id").single();
  if (r.error) throw new Error("Não foi possível salvar. Revise tipo, modalidade e datas.");
  await audit(v.id, id ? "atividade_editada" : "atividade_criada", "events", r.data.id);
  revalidatePath("/gestao/atividades"); revalidatePath("/agenda");
  return "Atividade salva.";
}

async function eventStatusImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const to = String(fd.get("to"));
  const svc = admin();
  const { data: e } = await svc.from("events").select("*").eq("id", id).single();
  if (!e) throw new Error("Atividade não encontrada.");
  const allowed: Record<string, string[]> = { planejada: ["confirmada", "cancelada"], confirmada: ["executada", "cancelada", "planejada"], executada: ["validada", "confirmada"], validada: ["executada"], cancelada: ["planejada"] };
  if (!allowed[e.status]?.includes(to)) throw new Error(`Transição inválida: ${e.status} → ${to}.`);
  if (to === "validada") assertValidator(v, "a validação de atividades");
  if (to === "confirmada" && !e.starts_at) throw new Error("Defina data e horário antes de confirmar.");
  if (to === "executada") {
    const { count } = await svc.from("event_registrations").select("*", { count: "exact", head: true }).eq("event_id", id).eq("status", "presente");
    if (!count) throw new Error("Registre a presença antes de marcar como executada.");
  }
  if (to === "validada") {
    const { count } = await svc.from("evidences").select("*", { count: "exact", head: true }).eq("event_id", id);
    if (!count) throw new Error("Anexe ao menos uma evidência (lista de presença, material ou registro) antes de validar.");
    await svc.from("event_registrations").update({ validated_at: new Date().toISOString(), validated_by: v.id }).eq("event_id", id).eq("status", "presente");
  }
  if (e.status === "validada" && to === "executada") await svc.from("event_registrations").update({ validated_at: null, validated_by: null }).eq("event_id", id);
  await svc.from("events").update({ status: to, updated_at: new Date().toISOString() }).eq("id", id);
  await audit(v.id, `atividade_${to}`, "events", id, { from: e.status });
  if (to === "cancelada" || to === "confirmada") {
    const { data: regs } = await svc.from("event_registrations").select("user_id").eq("event_id", id).neq("status", "cancelada");
    await notify((regs || []).map((r) => r.user_id), to === "cancelada" ? `Atividade cancelada: ${e.title}` : `Atividade confirmada: ${e.title}`, "", `/agenda/${id}`);
  }
  revalidatePath(`/gestao/atividades/${id}`); revalidatePath("/agenda");
  return `Situação alterada para ${to}.`;
}

async function attendanceImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const id = String(fd.get("eventId"));
  await canRunEvent(v, id);
  const svc = admin();
  const { data: e } = await svc.from("events").select("status,duration_min").eq("id", id).single();
  if (e?.status === "validada") throw new Error("Presença de atividade validada não pode ser alterada. Reabra a validação.");
  const add = String(fd.get("addUser") || "");
  if (add) await svc.from("event_registrations").upsert({ event_id: id, user_id: add, status: "inscrita" }, { onConflict: "event_id,user_id", ignoreDuplicates: true });
  const updates = [...fd.keys()].filter((k) => k.startsWith("st_"));
  for (const k of updates) {
    const uid = k.slice(3);
    const st = String(fd.get(k));
    if (!["inscrita", "presente", "ausente", "cancelada"].includes(st)) continue;
    const mins = Number(fd.get("min_" + uid) || (st === "presente" ? e?.duration_min || 0 : 0));
    await svc.from("event_registrations").update({ status: st, attended_minutes: st === "presente" ? Math.max(0, Math.min(1440, mins)) : 0 }).eq("event_id", id).eq("user_id", uid);
  }
  await audit(v.id, "presenca_registrada", "events", id, { count: updates.length, add: add || null });
  revalidatePath(`/gestao/atividades/${id}`);
  return "Presença salva.";
}

async function addEvidenceImpl(fd: FormData) {
  const v = await actor(["mentora", "coordenacao"]);
  const eventId = String(fd.get("event_id") || "") || null;
  if (eventId) await canRunEvent(v, eventId); else if (v.profile.role !== "coordenacao") throw new Error("Sem permissão.");
  const description = String(fd.get("description") || "").trim();
  if (description.length < 3) throw new Error("Descreva a evidência.");
  const kind = String(fd.get("kind") || "registro");
  const imageAuth = fd.get("image_authorized") === "on";
  if (kind === "foto_autorizada" && !imageAuth) throw new Error("Fotos com pessoas exigem confirmação de que as autorizações de imagem estão registradas.");
  const file = await storeUpload(fd.get("file") as File | null, `evidencias/${eventId || "geral"}`);
  const link = safeUrl(fd.get("link_url"));
  if (!file && !link && kind !== "registro") throw new Error("Anexe um arquivo ou link.");
  const { data, error } = await admin().from("evidences").insert({
    event_id: eventId, project_id: String(fd.get("project_id") || "") || null, school_id: String(fd.get("school_id") || "") || null,
    kind, description: description.slice(0, 2000), evidence_date: dateField(fd.get("evidence_date"), "Data da evidência"), responsible: String(fd.get("responsible") || v.name).slice(0, 200),
    link_url: link, file_path: file?.path || "", file_name: file?.name || "", image_authorized: imageAuth, created_by: v.id,
  }).select("id").single();
  if (error) throw new Error("Não foi possível registrar a evidência.");
  await audit(v.id, "evidencia_registrada", "evidences", data.id, { eventId, kind });
  revalidatePath("/gestao/evidencias"); if (eventId) revalidatePath(`/gestao/atividades/${eventId}`);
  return "Evidência registrada.";
}

export const saveEvent = act(saveEventImpl);
export const eventStatus = act(eventStatusImpl);
export const attendance = act(attendanceImpl);
export const addEvidence = act(addEvidenceImpl);
