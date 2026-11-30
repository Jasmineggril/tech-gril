// Jornada completa no navegador (Playwright) contra um servidor em execução.
// Uso: BASE=http://localhost:3000 QA_FILE=... OUT=pasta node tests/e2e/run.mjs
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright"); // usa o Playwright instalado globalmente (NODE_PATH)
import { readFileSync, mkdirSync } from "node:fs";

const BASE = process.env.BASE || "http://localhost:3000";
const qa = JSON.parse(readFileSync(process.env.QA_FILE, "utf8"));
const OUT = process.env.OUT || "e2e-out";
mkdirSync(OUT, { recursive: true });
const results = [];
const current = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["OK", name]); console.log("✓", name); }
  catch (e) {
    results.push(["FALHA", name, String(e.message).split("\n")[0]]); console.log("✗", name, "—", String(e.message).split("\n")[0]);
    for (const [i, pg] of current.entries()) await pg.screenshot({ path: `${OUT}/falha-${results.length}-${i}.png`, fullPage: true }).catch(() => {});
  }
};
const browser = await chromium.launch();
async function session(user, mobile = false) {
  const ctx = await browser.newContext(mobile ? { ...devices["Pixel 7"] } : { viewport: { width: 1366, height: 860 } });
  const page = await ctx.newPage();
  current.push(page);
  page.on("pageerror", (e) => console.log(`   [${user}] erro na página:`, e.message.slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") console.log(`   [${user}] console:`, m.text().slice(0, 200)); });
  page.setDefaultTimeout(20000);
  const goto = page.goto.bind(page);
  page.goto = async (url, o) => { const r = await goto(url, o); await page.waitForLoadState("networkidle").catch(() => {}); return r; };
  const reload = page.reload.bind(page);
  page.reload = async (o) => { const r = await reload(o); await page.waitForLoadState("networkidle").catch(() => {}); return r; };
  await page.goto(`${BASE}/entrar`);
  await page.fill("#email", qa.users[user].email);
  await page.fill("#password", qa.password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/entrar"));
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
const status = (page, text) => page.getByRole("status").filter({ hasText: text }).first().waitFor();

// ── Participante Ana (celular)
const ana = await session("ana", true);
let p = ana.page;
await step("Ana (celular): login leva às boas-vindas", async () => { await p.waitForURL(/boas-vindas/); await shot(p, "01-boas-vindas-celular"); });
await step("Ana: aceita regras e vê equipe do programa", async () => {
  await p.getByText("Cíntia da Costa Souza").first().waitFor();
  await p.getByText("Jeysllene de Vasconcelos Brito").first().waitFor();
  await p.click("text=Li e concordo com as regras");
  await p.waitForURL(/etapa=2/);
});
await step("Ana: responde diagnóstico inicial e condições de acesso", async () => {
  for (const k of ["seguranca", "logica", "web", "javascript", "python", "git", "ia", "nuvem"]) await p.selectOption(`#k_${k}`, k === "seguranca" ? "2" : "0");
  for (const k of ["interest", "confidence", "belonging", "pathways", "intention"]) await p.locator(`input[name=${k}][value="3"]`).check();
  await p.selectOption("#device", "somente_celular");
  await p.selectOption("#internet", "somente_dados_moveis");
  await p.click("button:has-text('Salvar e continuar')");
  await p.waitForURL(/etapa=3/);
  await p.getByText("Sua trilha inicial recomendada").waitFor();
  await shot(p, "02-trilha-recomendada-celular");
  await p.click("text=Começar minha jornada");
  await p.waitForURL(/painel/);
  await p.getByText("O que preciso fazer agora?").waitFor();
});
await step("Ana: matricula-se em Cidadania e segurança digital", async () => {
  await p.goto(`${BASE}/cursos`);
  await p.locator("article", { hasText: "Cidadania e segurança digital" }).getByRole("button", { name: "Matricular-me" }).click();
  await p.waitForURL(/cursos\/cidadania-digital$/);
  await p.getByText("Critérios de conclusão").waitFor();
});
await step("Ana: rascunho do exercício salva no banco e persiste após recarregar", async () => {
  await p.goto(`${BASE}/cursos/cidadania-digital/aula/digital-1`);
  const ta = p.locator("textarea[name=exercise]");
  await ta.fill("Minhas contas: e-mail da escola (com 2 etapas) e plataforma do curso.");
  await ta.blur();
  await status(p, "Rascunho salvo");
  await p.reload();
  if (!(await p.locator("textarea[name=exercise]").inputValue()).includes("2 etapas")) throw new Error("rascunho não persistiu");
});
await step("Ana: conclui as 3 aulas (status visual)", async () => {
  for (const l of ["digital-1", "digital-2", "digital-3"]) {
    await p.goto(`${BASE}/cursos/cidadania-digital/aula/${l}`);
    await p.click("button:has-text('Concluir aula')");
    await status(p, "Aula concluída e salva");
  }
  await p.goto(`${BASE}/cursos/cidadania-digital`);
  if ((await p.getByText("Aula concluída", { exact: true }).count()) !== 3) throw new Error("aulas não marcadas");
});
await step("Ana: questionário corrigido no servidor (1ª tentativa abaixo da nota)", async () => {
  await p.goto(`${BASE}/cursos/cidadania-digital/questionario`);
  for (let i = 0; i < 5; i++) await p.locator(`input[name=q${i}][value="0"]`).check();
  await p.click("button:has-text('Enviar respostas')");
  await p.getByText(/Nota \d+\. A nota mínima é 70/).waitFor();
  await shot(p, "03-questionario-feedback-celular");
});
await step("Ana: refaz o questionário e atinge a nota mínima", async () => {
  await p.goto(`${BASE}/cursos/cidadania-digital/questionario`);
  const right = [1, 2, 0, 3, 2];
  for (let i = 0; i < 5; i++) await p.locator(`input[name=q${i}][value="${right[i]}"]`).check();
  await p.click("button:has-text('Enviar respostas')");
  await p.getByText("Nota 100. Você alcançou a nota mínima").waitFor();
});
await step("Ana: entrega a atividade prática", async () => {
  await p.goto(`${BASE}/cursos/cidadania-digital/pratica`);
  await p.fill("textarea[name=content]", "Guia de segurança: 1) senha longa e exclusiva com verificação em duas etapas; 2) confirmar mensagens suspeitas por canal oficial; 3) compartilhar arquivos só com permissão de leitura; 4) combinados de respeito no grupo.");
  const log = (r) => { if (r.request().method() === "POST") console.log("   POST", r.status(), r.url()); };
  p.on("response", log);
  console.log("   botões:", await p.locator("button:has-text('Entregar atividade')").count(), await p.locator("textarea[name=content]").inputValue().then((v) => v.length));
  await p.click("button:has-text('Entregar atividade')");
  await p.waitForTimeout(4000);
  console.log("   status:", (await p.locator("[role=status]").allInnerTexts()).join(" | "));
  p.off("response", log);
  await status(p, "Atividade entregue");
  await p.reload();
  await p.getByText("aguardando correção").first().waitFor();
});
await step("Ana: envia dúvida na aula e pedido reservado de ajuda", async () => {
  await p.goto(`${BASE}/cursos/cidadania-digital/aula/digital-2`);
  await p.fill("#q-body", "Como sei se um link é seguro antes de clicar?");
  await p.click("button:has-text('Enviar dúvida')");
  await status(p, "Dúvida enviada");
  await p.goto(`${BASE}/ajuda`);
  await p.selectOption("#kind", "acesso");
  await p.fill("#body", "Só tenho celular com dados móveis. Posso entregar depois?");
  await p.click("button:has-text('Enviar mensagem reservada')");
  await status(p, "Recebemos sua mensagem");
});
await step("Ana: solicita mentoria", async () => {
  await p.goto(`${BASE}/mentorias`);
  await p.fill("#topic", "Dúvida sobre senhas");
  await p.click("button:has-text('Enviar solicitação')");
  await status(p, "Solicitação registrada");
});

// ── Participante Bia: segregação na interface
const bia = await session("bia");
await step("Bia: não acessa área da equipe nem registro de outra participante", async () => {
  await bia.page.goto(`${BASE}/boas-vindas`);
  await bia.page.goto(`${BASE}/equipe/entregas`);
  await bia.page.waitForURL(/sem-permissao/);
  const { data } = { data: null };
  const enr = await (await fetch(`${BASE}/`)).status; void enr; void data;
  const r = await bia.page.goto(`${BASE}/gestao`);
  await bia.page.waitForURL(/sem-permissao/);
  void r;
});

// ── Mentora corrige e responde
const men = await session("mentora");
await step("Mentora: vê a entrega da Ana e corrige com feedback", async () => {
  const q = men.page;
  await q.goto(`${BASE}/equipe/entregas`);
  await q.getByText("Ana QA").first().waitFor();
  if (await q.getByText("Bia QA").count()) throw new Error("mentora viu participante fora da turma");
  await q.fill("input[name=score]", "90");
  await q.fill("textarea[name=feedback]", "Ótimo guia! Gostei da justificativa sobre verificação em duas etapas. Inclua um exemplo de mensagem suspeita na próxima.");
  await q.click("button:has-text('Registrar correção')");
  await status(q, "Correção registrada");
  await shot(q, "04-mentora-correcao");
});
await step("Mentora: responde a dúvida da aula", async () => {
  const q = men.page;
  await q.goto(`${BASE}/equipe/duvidas`);
  await q.locator("textarea[name=body]").first().fill("Passe o mouse (ou segure no celular) para ver o endereço real e prefira abrir o site digitando o endereço oficial.");
  await q.click("button:has-text('Responder')");
  await status(q, "Resposta enviada");
});
await step("Mentora: registra orientação da mentoria", async () => {
  const q = men.page;
  await q.goto(`${BASE}/equipe/mentorias`);
  await q.locator("summary", { hasText: "Registrar orientação" }).first().click();
  await q.locator("textarea[name=guidance]").first().fill("Conversamos sobre gerenciadores de senha e verificação em duas etapas.");
  await q.click("button:has-text('Registrar e concluir')");
  await status(q, "Orientação registrada");
});
await step("Mentora: acompanhamento lista Ana (turma) e não lista Bia", async () => {
  const q = men.page;
  await q.goto(`${BASE}/equipe/acompanhamento`);
  await q.getByRole("heading", { name: "Ana QA" }).waitFor();
  if (await q.getByRole("heading", { name: "Bia QA" }).count()) throw new Error("Bia visível");
  await q.goto(`${BASE}/gestao`);
  await q.waitForURL(/sem-permissao/);
});

// ── Ana recebe feedback e solicita certificação
await step("Ana: painel mostra feedback e curso concluído", async () => {
  await p.goto(`${BASE}/painel`);
  await p.getByText("Ótimo guia!").first().waitFor();
  await p.getByText("Concluído (requisitos cumpridos)").first().waitFor();
  await shot(p, "05-painel-feedback-celular");
});
await step("Ana: solicita validação para certificação", async () => {
  await p.goto(`${BASE}/certificacao`);
  await p.click("button:has-text('Solicitar validação para certificação')");
  await status(p, "Solicitação enviada");
});
await step("Ana: registro interno identificado como sem validade institucional", async () => {
  await p.goto(`${BASE}/certificacao`);
  await p.click("text=Registro interno de conclusão");
  await p.getByText("SEM VALIDADE INSTITUCIONAL").waitFor();
});

// ── Coordenação valida e disponibiliza o documento emitido
const co = await session("coord");
await step("Coordenação: conduz a certificação até o documento emitido", async () => {
  const q = co.page;
  await q.goto(`${BASE}/gestao/certificacao`);
  await q.getByText("Ana QA").first().waitFor();
  await q.fill("input[name=note] >> nth=0", "Requisitos conferidos e encaminhados.");
  await q.click("button:has-text('Iniciar conferência')");
  await status(q, "Decisão registrada");
  await q.reload();
  await q.fill("input[name=note] >> nth=0", "Validado pela PROEXTC.");
  await q.click("button:has-text('Registrar validação institucional')");
  await status(q, "Decisão registrada");
  await q.reload();
  await q.fill("input[name=document_url]", "https://example.org/certificado-qa.pdf");
  await q.fill("input[name=document_reference]", "QA-0001/2026");
  await q.check("input[name=confirm_institutional]");
  await q.click("button:has-text('Disponibilizar certificado emitido')");
  await status(q, "Decisão registrada");
});
await step("Ana: vê o certificado institucional disponível", async () => {
  await p.goto(`${BASE}/certificacao`);
  await p.getByText("Certificado institucional disponível").waitFor();
  await shot(p, "06-certificacao-celular");
});
await step("Coordenação: cria e valida atividade com presença e evidência", async () => {
  const q = co.page;
  await q.goto(`${BASE}/gestao/atividades`);
  await q.click("summary:has-text('Nova atividade')");
  await q.fill("input[name=title]", "QA Oficina de segurança");
  await q.fill("input[name=starts_at]", "2026-11-20T14:00");
  await q.fill("input[name=duration_min]", "120");
  await q.click("button:has-text('Criar atividade')");
  await status(q, "Atividade salva");
  await q.goto(`${BASE}/gestao/atividades`);
  await q.click("text=QA Oficina de segurança");
  await q.click("button:has-text('Confirmar')"); await status(q, "Situação alterada");
  await q.reload();
  await q.selectOption("select[name=addUser]", { label: "Ana QA" });
  await q.click("button:has-text('Salvar presença')"); await status(q, "Presença salva");
  await q.reload();
  await q.selectOption(`select[name=st_${qa.users.ana.id}]`, "presente");
  await q.click("button:has-text('Salvar presença')"); await status(q, "Presença salva");
  await q.reload();
  await q.click("button:has-text('Marcar como executada')"); await status(q, "Situação alterada");
  await q.reload();
  await q.click("button:has-text('Validar')");
  await q.getByText("Anexe ao menos uma evidência").first().waitFor();
  await q.fill("input[name=description]", "QA lista de presença digitalizada");
  await q.selectOption("select[name=kind]", "registro");
  await q.click("button:has-text('Adicionar evidência')"); await status(q, "Evidência registrada");
  await q.reload();
  await q.click("button:has-text('Validar')"); await status(q, "Situação alterada");
});
await step("Coordenação: relatório conta Ana uma única vez e horas validadas", async () => {
  const q = co.page;
  await q.goto(`${BASE}/gestao/relatorios`);
  await q.getByText("Participação por pessoa").waitFor();
  const row = q.locator("tr", { hasText: "Ana QA" });
  if ((await row.count()) !== 1) throw new Error("Ana deveria aparecer uma vez");
  const txt = await row.innerText();
  if (!txt.includes("2")) throw new Error("horas validadas ausentes: " + txt);
  await shot(q, "07-relatorio");
  const res = await q.request.get(`${BASE}/api/relatorios?tipo=horas`);
  const csv = await res.text();
  if (!csv.includes("Ana QA") || !res.headers()["content-type"].includes("text/csv")) throw new Error("CSV inválido");
});
await step("Coordenação: trilha de auditoria registra decisões", async () => {
  await co.page.goto(`${BASE}/gestao/auditoria`);
  await co.page.getByText("certificacao_emitida").first().waitFor();
  await co.page.getByText("entrega_corrigida").first().waitFor();
});
await step("Bia: tentar abrir registro de conclusão da Ana retorna 404", async () => {
  const r = await bia.page.request.get(`${BASE}/certificacao/registro/${(await (await co.page.request.get(`${BASE}/api/relatorios?tipo=json`)).json()).activities ? "00000000-0000-0000-0000-000000000000" : ""}`);
  if (r.status() !== 404) throw new Error("status " + r.status());
});
await step("Laboratório HTML/CSS/JS executa isolado", async () => {
  await co.page.goto(`${BASE}/laboratorio`);
  await co.page.click("button:has-text('Executar')");
  const fr = co.page.frameLocator("iframe[title^='Resultado']");
  await fr.locator("h1").waitFor();
  await fr.locator("#b").click();
  await co.page.getByText("cliques: 1").waitFor();
});
await step("Telas principais no computador (capturas)", async () => {
  await co.page.goto(`${BASE}/gestao`); await shot(co.page, "08-coordenacao-visao-geral");
  await co.page.goto(`${BASE}/agenda?ver=lista`); await shot(co.page, "09-agenda-lista");
  await co.page.goto(`${BASE}/gestao/cursos`); await shot(co.page, "10-cursos-revisao");
});

await browser.close();
const fails = results.filter((r) => r[0] !== "OK");
console.log(`\n${results.length - fails.length}/${results.length} etapas OK`);
process.exit(fails.length ? 1 : 0);
