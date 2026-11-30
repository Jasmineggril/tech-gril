"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertNotSelf, assertValidator } from "@/lib/auth";
import { admin } from "@/lib/db";
import { audit, notify, safeUrl } from "@/lib/ops";

async function saveSchoolImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id") || "");
  const row = {
    name: String(fd.get("name") || "").trim().slice(0, 200), region: String(fd.get("region") || "").slice(0, 120),
    education_stage: ["fundamental_ii", "medio", "fundamental_ii_medio", ""].includes(String(fd.get("education_stage"))) ? String(fd.get("education_stage")) : "",
    infrastructure: String(fd.get("infrastructure") || "").slice(0, 3000), needs: String(fd.get("needs") || "").slice(0, 3000),
    responsible: String(fd.get("responsible") || "").slice(0, 200), status: String(fd.get("status") || "proposta"),
    students_reached: Math.max(0, Number(fd.get("students_reached") || 0)), notes: String(fd.get("notes") || "").slice(0, 3000), updated_at: new Date().toISOString(),
  };
  if (row.name.length < 2) throw new Error("Informe o nome da escola.");
  if (["validada"].includes(row.status) && row.students_reached === 0) throw new Error("Para validar a ação na escola, registre o número de estudantes alcançadas.");
  const svc = admin();
  const r = id ? await svc.from("schools").update(row).eq("id", id).select("id").single() : await svc.from("schools").insert(row).select("id").single();
  if (r.error) throw new Error("Não foi possível salvar.");
  await audit(v.id, id ? "escola_editada" : "escola_criada", "schools", r.data.id, { status: row.status });
  revalidatePath("/gestao/escolas");
  return "Escola salva.";
}

async function schoolContactImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const svc = admin();
  if (fd.get("remove")) {
    await svc.from("school_contacts").delete().eq("id", String(fd.get("remove")));
    await audit(v.id, "contato_escola_removido", "school_contacts", String(fd.get("remove")));
  } else {
    const name = String(fd.get("name") || "").trim();
    if (name.length < 2) throw new Error("Informe o nome do contato.");
    await svc.from("school_contacts").insert({ school_id: String(fd.get("schoolId")), name: name.slice(0, 160), role: String(fd.get("role") || "").slice(0, 120), email: String(fd.get("email") || "").slice(0, 200), phone: String(fd.get("phone") || "").slice(0, 60), notes: String(fd.get("notes") || "").slice(0, 1000) });
    await audit(v.id, "contato_escola_criado", "school_contacts", String(fd.get("schoolId")));
  }
  revalidatePath("/gestao/escolas");
  return "Contatos atualizados.";
}

const CERT_NEXT: Record<string, string[]> = { solicitada: ["em_validacao", "pendencias"], em_validacao: ["validada", "pendencias"], pendencias: ["em_validacao"], validada: ["emitida", "pendencias"], emitida: [] };

async function certDecisionImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const to = String(fd.get("to"));
  const note = String(fd.get("note") || "").trim().slice(0, 3000);
  const svc = admin();
  const { data: r } = await svc.from("certification_requests").select("*").eq("id", id).single();
  if (!r) throw new Error("Solicitação não encontrada.");
  if (!CERT_NEXT[r.status]?.includes(to)) throw new Error(`Transição inválida: ${r.status} → ${to}.`);
  assertNotSelf(v, r.user_id, "a análise da certificação");
  if (to === "validada" || to === "emitida") assertValidator(v, "a validação da certificação");
  const patch: Record<string, unknown> = { status: to, updated_at: new Date().toISOString() };
  if (to === "pendencias") { if (note.length < 5) throw new Error("Descreva as pendências para a participante."); patch.pending_note = note; }
  if (to === "emitida") {
    const url = safeUrl(fd.get("document_url"));
    const ref = String(fd.get("document_reference") || "").trim();
    const by = String(fd.get("issued_by") || "").trim();
    if (!url || ref.length < 3 || by.length < 3 || fd.get("confirm_institutional") !== "on")
      throw new Error("Informe o link do documento oficial, a referência, o órgão emissor e confirme que foi emitido pela UnDF.");
    Object.assign(patch, { document_url: url, document_reference: ref.slice(0, 200), issued_by: by.slice(0, 200), issued_at: new Date().toISOString() });
  }
  await svc.from("certification_requests").update(patch).eq("id", id);
  await svc.from("certification_events").insert({ request_id: id, actor_id: v.id, from_status: r.status, to_status: to, note });
  if (to === "validada") await svc.from("enrollments").update({ status: "finalizado", finished_at: new Date().toISOString() }).eq("id", r.enrollment_id);
  if (to === "pendencias" && r.status === "validada") await svc.from("enrollments").update({ status: "requisitos_cumpridos", finished_at: null }).eq("id", r.enrollment_id);
  await audit(v.id, `certificacao_${to}`, "certification_requests", id, { note });
  await notify([r.user_id], to === "emitida" ? "Seu certificado institucional está disponível" : to === "pendencias" ? "Há pendências na sua certificação" : `Certificação: ${to.replace("_", " ")}`, note.slice(0, 140), "/certificacao");
  revalidatePath("/gestao/certificacao");
  return "Decisão registrada.";
}

async function reportResponseImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  const status = String(fd.get("status"));
  if (!["recebido", "em_acompanhamento", "encerrado"].includes(status)) throw new Error("Situação inválida.");
  const svc = admin();
  const { data: r } = await svc.from("support_reports").select("user_id").eq("id", id).single();
  await svc.from("support_reports").update({ status, response: String(fd.get("response") || "").slice(0, 6000), handled_by: v.id, updated_at: new Date().toISOString() }).eq("id", id);
  await audit(v.id, "relato_atualizado", "support_reports", id, { status });
  if (r) await notify([r.user_id], "Resposta da coordenação no canal reservado", "", "/ajuda");
  revalidatePath("/gestao/relatos");
  return "Registro atualizado.";
}

export const saveSchool = act(saveSchoolImpl);
export const schoolContact = act(schoolContactImpl);
export const certDecision = act(certDecisionImpl);
export const reportResponse = act(reportResponseImpl);
