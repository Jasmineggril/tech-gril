"use server";
import { dateField, brasiliaToIso } from "@/lib/format";
import { act } from "@/lib/action";
import { revalidatePath } from "next/cache";
import { actor, assertValidator } from "@/lib/auth";
import { admin } from "@/lib/db";
import { audit, safeUrl } from "@/lib/ops";

async function settingsImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const mode = String(fd.get("enrollment_mode"));
  if (!["convite", "aprovacao", "ambos"].includes(mode)) throw new Error("Modo inválido.");
  await admin().from("settings").upsert({ program_id: "techgirl", key: "enrollment_mode", value: mode, updated_at: new Date().toISOString(), updated_by: v.id });
  await audit(v.id, "config_modo_entrada", "settings", "enrollment_mode", { mode });
  revalidatePath("/gestao/configuracoes");
  return "Modo de entrada atualizado.";
}

async function goalsImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const program = String(fd.get("program") || "techgirl");
  const svc = admin();
  const { data: goals } = await svc.from("program_goals").select("key,target").eq("program_id", program);
  const changes: Record<string, [number, number]> = {};
  for (const g of goals || []) {
    const n = Number(fd.get("t_" + g.key));
    if (Number.isInteger(n) && n >= 0 && n !== g.target) {
      await svc.from("program_goals").update({ target: n, source: String(fd.get("source") || "").slice(0, 300) || undefined, updated_at: new Date().toISOString() }).eq("program_id", program).eq("key", g.key);
      changes[g.key] = [g.target, n];
    }
  }
  await audit(v.id, "metas_atualizadas", "program_goals", program, changes);
  revalidatePath("/gestao/configuracoes"); revalidatePath("/gestao");
  return Object.keys(changes).length ? "Metas atualizadas." : "Nenhuma alteração.";
}

async function deliverableImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id"));
  await admin().from("deliverables").update({ status: String(fd.get("status")), owner: String(fd.get("owner") || "").slice(0, 200), due_on: dateField(fd.get("due_on"), "Prazo"), link_url: safeUrl(fd.get("link_url")), notes: String(fd.get("notes") || "").slice(0, 2000), updated_at: new Date().toISOString() }).eq("id", id);
  await audit(v.id, "produto_atualizado", "deliverables", id);
  revalidatePath("/gestao/configuracoes");
  return "Produto atualizado.";
}

async function programImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const id = String(fd.get("id") || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(id)) throw new Error("Identificador inválido.");
  const svc = admin();
  const { error } = await svc.from("programs").insert({ id, name: String(fd.get("name") || "").slice(0, 300), short_name: String(fd.get("short_name") || id).slice(0, 80), audience: String(fd.get("audience") || ""), territory: String(fd.get("territory") || ""), description: String(fd.get("description") || "") });
  if (error) throw new Error("Já existe um programa com esse identificador.");
  await svc.from("program_goals").insert([["atividades", "Atividades"], ["projetos", "Projetos"], ["escolas", "Escolas"]].map(([k, l], i) => ({ program_id: id, key: k, label: l, target: 0, source: "A definir conforme documento do programa", sort: i })));
  await audit(v.id, "programa_criado", "programs", id);
  revalidatePath("/gestao/configuracoes");
  return "Programa cadastrado separadamente (metas, evidências e relatórios próprios).";
}

async function publicationImpl(fd: FormData) {
  const v = await actor(["coordenacao"]);
  const svc = admin();
  const id = String(fd.get("id") || "");
  const action = String(fd.get("action"));
  const owner = (process.env.TECH_GIRL_OWNER_EMAIL || "").toLowerCase();
  const now = new Date().toISOString();
  if (action === "criar") {
    const title = String(fd.get("title") || "").trim();
    const responsible = String(fd.get("responsible") || "").trim();
    if (title.length < 3) throw new Error("Informe o título.");
    if (responsible.length < 3) throw new Error("Informe a pessoa responsável pelo conteúdo.");
    const audience = fd.get("audience") === "externa" ? "externa" : "interna";
    await svc.from("publications").insert({ title: title.slice(0, 200), body: String(fd.get("body") || "").slice(0, 20000), responsible: responsible.slice(0, 200), audience, created_by: v.id, updated_at: now });
  } else if (action === "solicitar") {
    await svc.from("publications").update({ status: "aguardando_aprovacao", updated_at: now }).eq("id", id).eq("status", "rascunho");
  } else if (action === "aprovar") {
    assertValidator(v, "a aprovação de novidades");
    const { data: pub } = await svc.from("publications").select("audience,created_by").eq("id", id).single();
    if (!pub) throw new Error("Publicação não encontrada.");
    if (pub.audience === "externa" && (!owner || v.email !== owner)) throw new Error("Divulgação externa só pode ser aprovada pela proprietária da plataforma (TECH_GIRL_OWNER_EMAIL). A área pública segue desativada.");
    await svc.from("publications").update({ status: "aprovada", approved_by: v.id, approved_at: now, reviewed_by: v.id, reviewed_at: now, updated_at: now }).eq("id", id);
  } else if (action === "retirar") {
    await svc.from("publications").update({ status: "retirada", updated_at: now }).eq("id", id);
  }
  await audit(v.id, "publicacao_" + action, "publications", id);
  revalidatePath("/gestao/configuracoes"); revalidatePath("/novidades");
  return action === "aprovar" ? "Revisada e aprovada: a novidade aparece para quem tem acesso à plataforma." : "Registro atualizado.";
}

export const settings = act(settingsImpl);
export const goals = act(goalsImpl);
export const deliverable = act(deliverableImpl);
export const program = act(programImpl);
export const publication = act(publicationImpl);
