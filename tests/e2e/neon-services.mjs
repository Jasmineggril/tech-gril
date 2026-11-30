// Prova ponta a ponta de cada serviço Neon ligado ao app (rodar com o app em execução).
// Uso: BASE=http://localhost:3000 QA_FILE=... NODE_USE_ENV_PROXY=1 node tests/e2e/neon-services.mjs
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { getPool } from "../../scripts/neon-pool.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE || "http://localhost:3000";
const qa = JSON.parse(readFileSync(process.env.QA_FILE, "utf8"));
const OUT = process.env.OUT || "e2e-out"; mkdirSync(OUT, { recursive: true });
const pool = await getPool(true);
const sql = (s, p) => pool.query(s, p).then((r) => r.rows);
const results = [];
const step = async (name, fn) => {
  try { const info = await fn(); results.push(["OK", name, info || ""]); console.log("✓", name, info ? `— ${info}` : ""); }
  catch (e) { results.push(["FALHA", name, String(e.message).split("\n")[0]]); console.log("✗", name, "—", String(e.message).split("\n")[0]); }
};
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined });
const newPage = async () => { const c = await browser.newContext({ viewport: { width: 1280, height: 860 } }); const p = await c.newPage(); p.setDefaultTimeout(30000); return p; };
const login = async (p, email, pw) => { await p.goto(`${BASE}/entrar`); await p.fill("#email", email); await p.fill("#password", pw); await p.click("button[type=submit]"); };

// ── Neon Auth
const email = `qa.convidada.${Date.now()}@techgirl.test`, pw = "Convite-" + randomBytes(4).toString("hex");
const token = randomBytes(24).toString("base64url");
await sql(`insert into invitations (email, role, token_hash, expires_at) values ($1,'participante',$2, now() + interval '1 day')`, [email, createHash("sha256").update(token).digest("hex")]);
let p = await newPage();
await step("Auth: cadastro por convite cria a conta no Neon Auth e abre a sessão", async () => {
  await p.goto(`${BASE}/convite/${token}`);
  await p.fill("#full_name", "Convidada QA"); await p.fill("#email", email); await p.fill("#password", pw);
  await p.selectOption("#age_group", "18_mais"); await p.selectOption("#audience", "comunidade");
  await p.selectOption("#schooling", "outro"); await p.selectOption("#tech_level", "iniciante");
  await p.check("input[name=terms]"); await p.check("input[name=privacy]");
  await p.click("button:has-text('Criar conta')");
  await p.waitForURL(/boas-vindas/);
  const [u] = await sql(`select id from neon_auth."user" where email=$1`, [email]);
  const [pr] = await sql(`select status, role from profiles where id=$1`, [u.id]);
  if (pr.status !== "aprovada") throw new Error("perfil não aprovado");
  return `usuário ${u.id.slice(0, 8)}… em neon_auth."user", perfil ${pr.role}/${pr.status}`;
});
await step("Auth: sessão sobrevive a recarregar a página", async () => { await p.reload(); await p.waitForURL(/boas-vindas/); });
await step("Auth: sair encerra a sessão e rota protegida redireciona ao login", async () => {
  await p.locator("form[action='/auth/sair'] button").first().click();
  await p.waitForURL(/entrar\?msg=saiu/);
  await p.goto(`${BASE}/painel`); await p.waitForURL(/\/entrar/);
});
await step("Auth: senha errada mostra mensagem de credenciais inválidas", async () => {
  await login(p, email, "senha-errada-123"); await p.getByText("E-mail ou senha incorretos").waitFor();
});
await step("Auth: entrar de novo com a senha correta", async () => { await login(p, email, pw); await p.waitForURL(/boas-vindas|painel/); });
await step("Auth: recuperação de acesso envia pedido ao Neon Auth (resposta neutra)", async () => {
  const q = await newPage(); await q.goto(`${BASE}/recuperar`); await q.fill("#email", email); await q.click("button:has-text('Enviar link')");
  await q.getByText("Se houver uma conta com este e-mail").first().waitFor();
  await q.goto(`${BASE}/auth/nova-senha`); await q.waitForURL(/recuperar/);
  const [v] = await sql(`select count(*)::int n from neon_auth.verification where identifier like 'reset-password:%' and "createdAt" > now() - interval '5 minutes'`);
  return `token de redefinição registrado pelo Neon Auth: ${v.n}`;
});

// ── Object Storage (via entrega com arquivo)
const bia = qa.users.bia;
// Matrículas necessárias (independe da ordem de execução dos outros testes)
for (const [uid, course] of [[bia.id, "logica-programacao"], [qa.users.ana.id, "cidadania-digital"]]) {
  await sql(`insert into enrollments (user_id, course_id, course_version) select $1, id, published_version from courses where id=$2 and not exists (select 1 from enrollments where user_id=$1 and course_id=$2)`, [uid, course]);
}
await step("Object Storage: participante envia arquivo na atividade prática", async () => {
  const b = await newPage(); await login(b, bia.email, qa.password); await b.waitForURL((u) => !u.pathname.startsWith("/entrar"));
  await b.goto(`${BASE}/cursos/logica-programacao/pratica`); await b.waitForLoadState("networkidle");
  await b.fill("textarea[name=content]", "Algoritmo de inscrições: recebo nome e interesse, verifico vagas, confirmo ou coloco em espera; testei 3 cenários.");
  writeFileSync(`${OUT}/entrega-qa.txt`, "conteudo de teste do arquivo QA 123");
  await b.setInputFiles("input[name=file]", `${OUT}/entrega-qa.txt`);
  await b.click("button:has-text('Entregar atividade')");
  await b.getByText("Atividade entregue").first().waitFor();
  const [s] = await sql(`select file_path, file_name from submissions where user_id=$1 and file_path<>'' order by created_at desc limit 1`, [bia.id]);
  if (!s) throw new Error("submissão sem arquivo");
  return `objeto ${s.file_path}`;
});
await step("Object Storage: coordenação abre o arquivo por URL assinada e o conteúdo confere", async () => {
  const c = await newPage(); await login(c, qa.users.coord.email, qa.password); await c.waitForURL(/gestao/);
  await c.goto(`${BASE}/equipe/entregas`);
  const href = await c.locator("a", { hasText: "entrega-qa.txt" }).first().getAttribute("href");
  if (!href || !/X-Amz-Signature/.test(href)) throw new Error("link sem assinatura");
  const r = await fetch(href); const body = await r.text();
  if (r.status !== 200 || !body.includes("QA 123")) throw new Error(`download ${r.status}`);
  const anon = await fetch(href.split("?")[0]);
  return `GET assinado 200 (${body.length} bytes); sem assinatura ${anon.status}`;
});

// ── Realtime
await step("Realtime: contador de notificações atualiza ao vivo, sem recarregar", async () => {
  const a = await newPage(); await login(a, qa.users.ana.email, qa.password); await a.waitForURL((u) => !u.pathname.startsWith("/entrar"));
  await a.goto(`${BASE}/perfil`);
  const bell = a.locator(".side-bell .topbar-bell");
  await a.waitForFunction(() => document.querySelector(".side-bell .topbar-bell")?.getAttribute("data-live") === "1", null, { timeout: 30000 });
  const before = Number(await bell.getAttribute("data-unread"));
  await sql(`insert into notifications (user_id, title, body) values ($1, 'Teste ao vivo', 'Realtime')`, [qa.users.ana.id]);
  await a.waitForFunction((n) => Number(document.querySelector(".side-bell .topbar-bell")?.getAttribute("data-unread")) === n + 1, before, { timeout: 30000 });
  await a.screenshot({ path: `${OUT}/realtime-sino.png` });
  return `não lidas ${before} → ${before + 1} sem recarregar`;
});

// ── AI Gateway
await step("AI Gateway: assistente da aula chama o gateway pelo servidor", async () => {
  const a = await newPage(); await login(a, qa.users.ana.email, qa.password); await a.waitForURL((u) => !u.pathname.startsWith("/entrar"));
  await a.goto(`${BASE}/cursos/cidadania-digital/aula/digital-1`); await a.waitForLoadState("networkidle");
  await a.fill("#ai-q", "Pode explicar de outro jeito por que não devo reutilizar senhas?");
  await a.click("button:has-text('Perguntar à assistente')");
  const box = a.locator(".ai-box [role=status]");
  await a.waitForFunction(() => { const t = document.querySelector(".ai-box [role=status]")?.textContent || ""; return t.length > 20; }, null, { timeout: 60000 });
  const txt = (await box.innerText()).trim();
  const [u] = await sql(`select ok, model from ai_usage where user_id=$1 order by created_at desc limit 1`, [qa.users.ana.id]);
  await a.screenshot({ path: `${OUT}/assistente-ia.png` });
  if (u?.ok) return `resposta do modelo ${u.model}: "${txt.slice(0, 90)}…"`;
  if (/ainda não foi liberado/.test(txt)) throw new Error(`gateway respondeu 403 paid_plan_required (sem créditos); app mostrou: "${txt.slice(0, 110)}"`);
  throw new Error(txt.slice(0, 160));
});

await browser.close();
await sql(`delete from neon_auth."user" where email=$1`, [email]);
await pool.end();
const ok = results.filter((r) => r[0] === "OK").length;
console.log(`\n${ok}/${results.length} verificações OK`);
writeFileSync(`${OUT}/neon-services-resultado.txt`, results.map((r) => r.join(" | ")).join("\n") + `\n${ok}/${results.length} OK\n`);
