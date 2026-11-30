"use server";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertValidator } from "@/lib/auth";
import { admin } from "@/lib/db";
import { audit, safeUrl } from "@/lib/ops";
import { dateField } from "@/lib/format";
import { AREAS, BRAZIL, CATEGORIES, COST, EDITION, EXPERIENCE, LANGUAGES, MODALITY, SCOPE, SKILLS, STAGES, publishProblems } from "@/lib/opportunities";

const pick = (v: FormDataEntryValue | null, allowed: Record<string, string>, fallback: string) => { const s = String(v || ""); return allowed[s] ? s : fallback; };
const many = (fd: FormData, k: string, allowed: Record<string, string>) => fd.getAll(k).map(String).filter((s) => allowed[s]);
const txt = (fd: FormData, k: string, max = 3000) => String(fd.get(k) || "").trim().slice(0, max);
const age = (v: FormDataEntryValue | null) => { const s = String(v || "").trim(); if (!s) return null; const n = Math.floor(Number(s)); if (!Number.isFinite(n) || n < 0 || n > 120) throw new Error("Idade inválida."); return n; };

async function saveImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = txt(fd, "id", 64);
  const row = {
    title: txt(fd, "title", 200), institution: txt(fd, "institution", 200), description: txt(fd, "description", 4000), benefit: txt(fd, "benefit", 1000),
    category: pick(fd.get("category"), CATEGORIES, ""), tech_areas: many(fd, "tech_areas", AREAS), stages: many(fd, "stages", STAGES),
    experience: pick(fd.get("experience"), EXPERIENCE, "qualquer"), eligible_public: txt(fd, "eligible_public", 1000), schooling_req: txt(fd, "schooling_req", 500),
    age_min: age(fd.get("age_min")), age_max: age(fd.get("age_max")), age_note: txt(fd, "age_note", 300),
    scope: pick(fd.get("scope"), SCOPE, "nao_informado"), countries: txt(fd, "countries", 500), brazil_eligibility: pick(fd.get("brazil_eligibility"), BRAZIL, "nao_confirmada"),
    location: txt(fd, "location", 200), languages: many(fd, "languages", LANGUAGES), modality: pick(fd.get("modality"), MODALITY, "online"),
    cost_type: pick(fd.get("cost_type"), COST, "nao_confirmado"), cost_note: txt(fd, "cost_note", 1000),
    deadline: dateField(fd.get("deadline"), "Prazo"), deadline_note: txt(fd, "deadline_note", 300), edition_status: pick(fd.get("edition_status"), EDITION, "aguardando_edicao"),
    official_url: safeUrl(fd.get("official_url")), source_note: txt(fd, "source_note", 1000), unconfirmed: txt(fd, "unconfirmed", 1000),
    skills: many(fd, "skills", SKILLS), requirements: txt(fd, "requirements", 2000),
    external_certificate: fd.get("external_certificate") === "on", partnership_confirmed: fd.get("partnership_confirmed") === "on",
    verified_at: dateField(fd.get("verified_at"), "Data da verificação"), updated_at: new Date().toISOString(),
  };
  if (row.title.length < 2) throw new Error("Informe o nome da oportunidade.");
  if (!row.category) throw new Error("Escolha a categoria.");
  if (row.age_min != null && row.age_max != null && row.age_min > row.age_max) throw new Error("A idade mínima não pode ser maior que a máxima.");
  if (row.verified_at && row.verified_at > new Date().toISOString().slice(0, 10)) throw new Error("A data da verificação não pode estar no futuro.");
  const svc = admin();
  const verifiedBy = row.verified_at ? { verified_by: v.id } : {};
  if (id) {
    const { data: before } = await svc.from("opportunities").select("curation_status").eq("id", id).single();
    if (!before) throw new Error("Oportunidade não encontrada.");
    // Publicada que muda volta para revisão, para nada sair sem conferência.
    const back: Record<string, string> = {};
    if (before.curation_status === "publicada") { const p = publishProblems(row); if (p.length) throw new Error(`Para continuar publicada: ${p.join("; ")}.`); }
    const { error } = await svc.from("opportunities").update({ ...row, ...verifiedBy, ...back }).eq("id", id);
    if (error) throw new Error("Não foi possível salvar.");
    await audit(v.id, "oportunidade_editada", "opportunities", id, { title: row.title, ...back });
    revalidatePath("/gestao/oportunidades"); revalidatePath("/oportunidades", "layout");
    return "curation_status" in back ? "Alterações salvas. A oportunidade voltou para revisão antes de reaparecer às participantes." : "Oportunidade atualizada.";
  }
  const { data, error } = await svc.from("opportunities").insert({ ...row, ...verifiedBy, created_by: v.id, curation_status: "rascunho" }).select("id").single();
  if (error) throw new Error("Não foi possível cadastrar.");
  await audit(v.id, "oportunidade_criada", "opportunities", data.id, { title: row.title });
  revalidatePath("/gestao/oportunidades");
  return "Oportunidade cadastrada como rascunho. Verifique na fonte oficial e envie para revisão.";
}

async function decisionImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = txt(fd, "id", 64), to = txt(fd, "to", 20);
  const svc = admin();
  const { data: o } = await svc.from("opportunities").select("*").eq("id", id).single();
  if (!o) throw new Error("Oportunidade não encontrada.");
  const extra: Record<string, unknown> = {};
  if (to === "em_revisao") {
    if (!["rascunho", "arquivada"].includes(o.curation_status)) throw new Error("Só rascunhos ou arquivadas vão para revisão.");
  } else if (to === "publicada") {
    assertValidator(v, "a publicação de oportunidades");
    if (o.curation_status !== "em_revisao") throw new Error("Envie para revisão antes de publicar.");
    const p = publishProblems(o);
    if (p.length) throw new Error(`Antes de publicar: ${p.join("; ")}.`);
    Object.assign(extra, { reviewed_by: v.id, reviewed_at: new Date().toISOString() });
  } else if (to === "rascunho") {
    if (o.curation_status !== "em_revisao") throw new Error("Só itens em revisão voltam para rascunho.");
  } else if (to === "arquivada") {
    // qualquer pessoa da coordenação pode tirar do ar (ex.: prazo vencido ou informação errada)
  } else throw new Error("Decisão inválida.");
  const { error } = await svc.from("opportunities").update({ curation_status: to, updated_at: new Date().toISOString(), ...extra }).eq("id", id);
  if (error) throw new Error("Não foi possível registrar.");
  await audit(v.id, `oportunidade_${to}`, "opportunities", id, { title: o.title });
  revalidatePath("/gestao/oportunidades"); revalidatePath("/oportunidades", "layout");
  return { em_revisao: "Enviada para revisão.", publicada: "Publicada para as participantes (área restrita).", rascunho: "Devolvida para ajustes.", arquivada: "Arquivada: não aparece mais para as participantes." }[to]!;
}

export const saveOpportunity = act(saveImpl);
export const opportunityDecision = act(decisionImpl);
