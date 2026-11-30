// E2E da Central de Oportunidades. Requer servidor (BASE) e QA_FILE (tests/qa-fixtures.mjs up).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync, mkdirSync } from "node:fs";
import { getPool } from "../../scripts/neon-pool.mjs";
const BASE = process.env.BASE || "http://localhost:3000";
const OUT = process.env.OUT || "e2e-out"; mkdirSync(OUT, { recursive: true });
const qa = JSON.parse(readFileSync(process.env.QA_FILE, "utf8"));
const pool = await getPool(true);
const sql = async (s, p) => (await pool.query(s, p)).rows;
const [opp] = await sql(`insert into opportunities (title, institution, category, benefit, eligible_public, cost_type, scope, brazil_eligibility, countries, languages, modality, edition_status, deadline_note, official_url, verified_at, skills, curation_status, unconfirmed)
  values ('QA Comunidade Teste','Instituição QA (externa)','comunidade','Mentoria em grupo','Mulheres em tecnologia','gratuita','global','confirmada','Todos os países','{pt,en}','online','recorrente','Fluxo contínuo','https://example.org',current_date,'{logica-programacao,git-github}','em_revisao','') returning id`);
const b = await chromium.launch();
const login = async (p, email) => { await p.goto(`${BASE}/entrar`); await p.fill("input[name=email]", email); await p.fill("input[name=password]", qa.password); await p.click("button[type=submit]"); await p.waitForURL((u) => !u.pathname.startsWith("/entrar")); };
let ok = 0, fail = 0;
const step = async (name, fn) => { try { const r = await fn(); console.log(`✓ ${name}${r ? " — " + r : ""}`); ok++; } catch (e) { console.log(`✗ ${name} — ${e.message.split("\n")[0]}`); fail++; } };
try {
  const ana = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await login(ana, qa.users.bia.email); // Bia já concluiu o acolhimento nas contas de QA
  await step("Participante: item em revisão não aparece no catálogo", async () => {
    await ana.goto(`${BASE}/oportunidades`);
    if (await ana.getByText("QA Comunidade Teste").count()) throw new Error("apareceu antes de publicar");
    const r = await ana.goto(`${BASE}/oportunidades/${opp.id}`); if (r.status() !== 404) throw new Error(`status ${r.status()}`);
  });
  const coord = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  await login(coord, qa.users.coord.email);
  await step("Coordenação: publica após revisão", async () => {
    await coord.goto(`${BASE}/gestao/oportunidades?etapa=em_revisao`);
    coord.once("dialog", (d) => d.accept());
    await coord.locator("section", { hasText: "QA Comunidade Teste" }).getByRole("button", { name: "Publicar" }).click();
    await coord.getByText("Publicada para as participantes").first().waitFor();
    const [r] = await sql("select curation_status, reviewed_by from opportunities where id=$1", [opp.id]);
    if (r.curation_status !== "publicada" || r.reviewed_by !== qa.users.coord.id) throw new Error(JSON.stringify(r));
  });
  await step("Participante: vê destaque gratuita + Brasil e filtra", async () => {
    await ana.goto(`${BASE}/oportunidades?gratuita=1&brasil=1&categoria=comunidade`);
    const card = ana.locator("article", { hasText: "QA Comunidade Teste" });
    await card.getByText("Gratuita e aberta a quem mora no Brasil").waitFor();
    await ana.screenshot({ path: `${OUT}/oportunidades-celular.png`, fullPage: true });
    await ana.goto(`${BASE}/oportunidades?categoria=bolsa`);
    if (await ana.getByText("QA Comunidade Teste").count()) throw new Error("filtro de categoria falhou");
  });
  await step("Participante: salva, marca 'Inscrita' e vê competências faltantes", async () => {
    await ana.goto(`${BASE}/oportunidades/${opp.id}`);
    await ana.getByText("Lógica de programação").first().waitFor();
    await ana.getByRole("button", { name: "☆ Salvar oportunidade" }).click();
    await ana.getByText("Oportunidade salva").first().waitFor();
    await ana.selectOption("#status", "inscrita");
    await ana.fill("#note", "Enviei o formulário.");
    await ana.getByRole("button", { name: "Salvar acompanhamento" }).click();
    await ana.getByText("Situação: Inscrita").first().waitFor();
    await ana.screenshot({ path: `${OUT}/oportunidade-detalhe-celular.png`, fullPage: true });
    await ana.goto(`${BASE}/oportunidades/minhas`);
    await ana.getByText("Inscrita (1)").waitFor();
    const [t] = await sql("select saved, status, note from opportunity_tracking where user_id=$1 and opportunity_id=$2", [qa.users.bia.id, opp.id]);
    if (!t.saved || t.status !== "inscrita") throw new Error(JSON.stringify(t));
    return "gravado no banco";
  });
  await step("Mentora: não vê o acompanhamento da participante", async () => {
    const bia = await (await b.newContext()).newPage(); await login(bia, qa.users.mentora.email);
    await bia.goto(`${BASE}/oportunidades/minhas`);
    if (await bia.getByText("QA Comunidade Teste").count()) throw new Error("vazou");
  });
  await step("Coordenação: curadoria lista os rascunhos de referência como não verificados", async () => {
    await coord.goto(`${BASE}/gestao/oportunidades?etapa=rascunho`);
    await coord.getByText("TCS Rebegin").first().waitFor();
    await coord.getByText("registre o link oficial").first().waitFor();
    await coord.screenshot({ path: `${OUT}/curadoria.png` });
  });
} finally {
  await sql("delete from opportunities where id=$1", [opp.id]);
  await b.close(); await pool.end();
  console.log(`\n${ok}/${ok + fail} etapas OK`);
}
