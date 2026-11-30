// E2E das três contas administrativas. Requer:
//  - servidor (BASE) iniciado com EMAIL_ADMIN_JASMINE/JEY/CINTIA = qa.adm.{jasmine,jey,cintia}@techgirl.test
//  - QA_FILE de tests/qa-fixtures.mjs up (participante comum "bia" e coordenação QA)
// O código de verificação do e-mail é guardado com hash pelo Neon Auth: o teste confirma que um código ERRADO é recusado
// e simula a digitação do código correto marcando o e-mail como verificado no banco (no uso real, a titular digita o código).
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
import { readFileSync, mkdirSync } from "node:fs";
import { getPool } from "../../scripts/neon-pool.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const OUT = process.env.OUT || "e2e-out"; mkdirSync(OUT, { recursive: true });
const qa = JSON.parse(readFileSync(process.env.QA_FILE, "utf8"));
const pool = await getPool(true);
const sql = async (s, p) => (await pool.query(s, p)).rows;
const ADMINS = [
  { k: "jasmine", email: "qa.adm.jasmine@techgirl.test", name: "Jasmine de Sá Araujo" },
  { k: "jey", email: "qa.adm.jey@techgirl.test", name: "Jeysllene de Vasconcelos Brito" },
  { k: "cintia", email: "qa.adm.cintia@techgirl.test", name: "Profa. Cíntia da Costa Souza" },
];
const pw = Object.fromEntries(ADMINS.map((a, i) => [a.k, `Adm-${i}-${Math.random().toString(36).slice(2, 10)}!x`]));
const b = await chromium.launch();
let ok = 0, fail = 0;
const step = async (name, fn) => { try { const r = await fn(); console.log(`✓ ${name}${r ? " — " + r : ""}`); ok++; } catch (e) { console.log(`✗ ${name} — ${String(e.message).split("\n")[0]}`); fail++; } };
const ctx = async (mobile) => (await b.newContext(mobile ? { ...devices["Pixel 7"] } : { viewport: { width: 1366, height: 900 } })).newPage();
async function login(p, email, password) {
  await p.goto(`${BASE}/entrar`); await p.fill("#email", email); await p.fill("#password", password);
  await p.click("button[type=submit]"); await p.waitForURL((u) => !u.pathname.startsWith("/entrar"), { timeout: 20000 });
}
const flash = (p, text) => p.getByText(text).first().waitFor({ timeout: 20000 });
const ADMIN_PAGES = ["/gestao", "/gestao/pessoas", "/gestao/administradoras", "/gestao/turmas", "/gestao/cursos", "/gestao/atividades", "/gestao/projetos", "/gestao/hackathon", "/gestao/escolas", "/gestao/oportunidades", "/gestao/evidencias", "/gestao/certificacao", "/gestao/relatos", "/gestao/relatorios", "/gestao/impacto", "/gestao/configuracoes", "/gestao/auditoria", "/gestao/lixeira", "/equipe", "/equipe/entregas", "/equipe/acompanhamento", "/kit"];

try {
  await step("Ativação pública não cria conta para e-mail fora da configuração protegida (resposta neutra)", async () => {
    const p = await ctx();
    await p.goto(`${BASE}/cadastro/administradora`);
    await p.fill("#email", "qa.intrusa@techgirl.test"); await p.fill("#password", "Senha-Intrusa-123"); await p.fill("#confirm", "Senha-Intrusa-123");
    await p.check("input[name=terms]"); await p.check("input[name=privacy]"); await p.click("button[type=submit]");
    await p.waitForURL(/enviado=1/); await p.getByRole("heading", { name: "Confira o seu e-mail" }).waitFor();
    const r = await sql(`select 1 from neon_auth."user" where email = 'qa.intrusa@techgirl.test'`);
    if (r.length) throw new Error("conta criada para e-mail não autorizado");
    await p.context().close();
  });

  for (const a of ADMINS) {
    await step(`${a.k}: ativa a conta com senha própria (mesma resposta neutra)`, async () => {
      const p = await ctx();
      await p.goto(`${BASE}/cadastro/administradora`);
      await p.fill("#email", a.email); await p.fill("#password", pw[a.k]); await p.fill("#confirm", pw[a.k]);
      await p.check("input[name=terms]"); await p.check("input[name=privacy]"); await p.click("button[type=submit]");
      await p.waitForURL(/enviado=1/); await p.getByRole("heading", { name: "Confira o seu e-mail" }).waitFor();
      const [u] = await sql(`select u.id, u."emailVerified" v, pr.role, pr.full_name from neon_auth."user" u join profiles pr on pr.id = u.id where u.email = $1`, [a.email]);
      if (!u || u.v || u.role !== "coordenacao" || u.full_name !== a.name) throw new Error(JSON.stringify(u));
      const acc = await sql(`select password from neon_auth.account where "userId" = $1`, [u.id]);
      if (!acc[0]?.password || acc[0].password.includes(pw[a.k])) throw new Error("senha não está com hash");
      a.id = u.id; await p.context().close();
      return "conta no Neon Auth, senha com hash, e-mail ainda não verificado";
    });
    await step(`${a.k}: sem verificar o e-mail, NÃO acessa a gestão (banco e servidor)`, async () => {
      const p = await ctx(); await login(p, a.email, pw[a.k]);
      await p.goto(`${BASE}/gestao/pessoas`); await p.waitForURL(/verificar-email/);
      await p.fill("#otp", "000000"); await p.click("button:has-text('Confirmar e-mail')");
      await p.getByText("Código incorreto ou expirado").waitFor();
      const [r] = await sql(`select set_config('app.user_id', $1, false), public.my_role() as role`, [a.id]);
      if (r.role !== "participante") throw new Error(`my_role=${r.role}`);
      await p.context().close();
      return "código errado recusado; papel efetivo no banco = participante";
    });
    // Simula a digitação do código correto (o Neon Auth guarda o código com hash).
    await sql(`update neon_auth."user" set "emailVerified" = true where id = $1`, [a.id]);
  }

  for (const a of ADMINS) {
    await step(`${a.k}: entra com credencial individual e acessa as ${ADMIN_PAGES.length} telas administrativas`, async () => {
      const p = await ctx(); await login(p, a.email, pw[a.k]);
      const bad = [];
      for (const path of ADMIN_PAGES) { const r = await p.goto(`${BASE}${path}`); if (r.status() !== 200 || /sem-permissao|verificar-email|entrar/.test(p.url())) bad.push(path); }
      if (bad.length) throw new Error(`sem acesso: ${bad.join(", ")}`);
      const audit = await sql(`select 1 from audit_log where actor_id = $1 and action = 'administradora_conta_criada'`, [a.id]);
      if (!audit.length) throw new Error("ativação não auditada");
      a.page = p;
      return "todas 200";
    });
  }

  await step("As três têm poderes equivalentes: cada uma cria e exclui uma escola (vai para a lixeira) e restaura", async () => {
    for (const a of ADMINS) {
      const p = a.page; const name = `QA Escola ${a.k}`;
      await p.goto(`${BASE}/gestao/escolas`);
      await p.getByText("Nova escola").click();
      await p.locator("details", { hasText: "Nova escola" }).locator("input[name=name]").fill(name);
      await p.locator("details", { hasText: "Nova escola" }).getByRole("button", { name: "Cadastrar" }).click();
      await flash(p, "Escola salva");
      await p.reload();
      const card = p.locator("section.card", { hasText: name });
      await card.locator("summary", { hasText: "Excluir" }).click();
      await card.locator("input[name=confirmacao]").fill("EXCLUIR");
      p.once("dialog", (d) => d.accept());
      await card.getByRole("button", { name: "Excluir definitivamente" }).click();
      await flash(p, "guardado(a) na lixeira");
    }
    const t = await sql(`select label, deleted_by from deleted_records where label like 'QA Escola %'`);
    if (t.length !== 3 || new Set(t.map((x) => x.deleted_by)).size !== 3) throw new Error(JSON.stringify(t));
    const p = ADMINS[2].page; await p.goto(`${BASE}/gestao/lixeira`);
    await p.locator("li", { hasText: "QA Escola jasmine" }).getByRole("button", { name: "Restaurar" }).click();
    await flash(p, "restaurado");
    if (!(await sql(`select 1 from schools where name = 'QA Escola jasmine'`)).length) throw new Error("não restaurou");
    await sql(`delete from schools where name like 'QA Escola %'`);
    return "3 exclusões com autora registrada; restauração ok";
  });

  await step("E-mail das contas aparece mascarado; revelar exige a senha e fica na auditoria", async () => {
    const p = ADMINS[0].page; const target = ADMINS[1];
    const r = await p.goto(`${BASE}/gestao/pessoas/${target.id}`);
    const html = await r.text();
    if (html.includes(target.email)) throw new Error("e-mail completo no HTML/RSC");
    await p.getByRole("button", { name: "Revelar" }).click();
    await p.locator("input[name=password]").first().fill("senha-errada");
    await p.getByRole("button", { name: "Confirmar" }).click(); await p.getByText("Senha incorreta").first().waitFor();
    await p.locator("input[name=password]").first().fill(pw.jasmine);
    await p.getByRole("button", { name: "Confirmar" }).click(); await p.getByText(target.email).first().waitFor();
    const a = await sql(`select 1 from audit_log where actor_id = $1 and action = 'email_revelado' and entity_id = $2`, [ADMINS[0].id, target.id]);
    if (!a.length) throw new Error("revelação não auditada");
    const leaks = await sql(`select count(*)::int n from audit_log where details::text ilike '%@techgirl.test%' and actor_id = any($1)`, [ADMINS.map((x) => x.id)]);
    if (leaks[0].n) throw new Error("e-mail completo na auditoria");
  });

  await step("Alternância: cada uma vai para 'Minha área de participante' e volta", async () => {
    for (const a of ADMINS) {
      const p = a.page; await p.goto(`${BASE}/gestao`);
      await p.locator(".side .area-switch").getByRole("link", { name: "Minha área de participante" }).click();
      await p.waitForURL(/\/painel/); await p.getByText("sua área de participante").first().waitFor();
      if (await p.locator(".side nav").getByRole("link", { name: "Visão geral" }).count()) throw new Error("menu de gestão visível na área de participante");
      const r = await p.goto(`${BASE}/gestao/pessoas`); if (r.status() !== 200 || /sem-permissao/.test(p.url())) throw new Error("perdeu permissão ao alternar");
      await p.goto(`${BASE}/painel`);
    }
  });

  await step("Progresso individual: Jasmine e Jeysllene se matriculam; só a Jasmine conclui a aula 1", async () => {
    for (const a of ADMINS.slice(0, 2)) {
      const p = a.page; await p.goto(`${BASE}/cursos`);
      await p.locator("article", { hasText: "Cidadania e segurança digital" }).getByRole("button", { name: "Matricular-me" }).click();
      await p.waitForURL(/cursos\/cidadania-digital$/);
    }
    const p = ADMINS[0].page; await p.goto(`${BASE}/cursos/cidadania-digital/aula/digital-1`);
    await p.click("button:has-text('Concluir aula')"); await flash(p, "Aula concluída e salva");
    const rows = await sql(`select user_id from lesson_progress where user_id = any($1) and status = 'concluida'`, [ADMINS.map((x) => x.id)]);
    if (rows.length !== 1 || rows[0].user_id !== ADMINS[0].id) throw new Error(JSON.stringify(rows));
    const en = await sql(`select user_id from enrollments where user_id = any($1)`, [ADMINS.map((x) => x.id)]);
    if (en.length !== 2) throw new Error(`matrículas ${en.length}`);
    return "1 aula concluída só para a Jasmine; Cíntia sem matrícula";
  });

  await step("Persistência: Jasmine sai, entra no celular (outro dispositivo) e vê a aula concluída", async () => {
    const p = ADMINS[0].page;
    await p.locator(".side form[action='/auth/sair'] button").click(); await p.waitForURL(/entrar/);
    const m = await ctx(true); await login(m, ADMINS[0].email, pw.jasmine);
    await m.goto(`${BASE}/cursos/cidadania-digital`);
    await m.getByText("Aula concluída", { exact: true }).first().waitFor();
    await m.screenshot({ path: `${OUT}/admin-celular-curso.png` });
    await m.goto(`${BASE}/gestao`); await m.locator(".area-top .area-switch").waitFor();
    await m.screenshot({ path: `${OUT}/admin-celular-gestao.png` });
    ADMINS[0].page = m;
  });

  await step("Ninguém corrige a própria entrega nem decide a própria certificação (trava no servidor)", async () => {
    const a = ADMINS[1];
    const [e] = await sql(`select id from enrollments where user_id = $1`, [a.id]);
    const [s] = await sql(`insert into submissions (enrollment_id, user_id, content, status) values ($1,$2,$3,'entregue') returning id`, [e.id, a.id, "entrega da própria administradora ".repeat(4)]);
    const p = a.page; await p.goto(`${BASE}/equipe/entregas`);
    const card = p.locator("article, section, li", { hasText: "entrega da própria administradora" }).first();
    if (await card.count()) {
      await card.locator("textarea").first().fill("Tentativa de autoavaliação.");
      const score = card.locator("input[name=score]"); if (await score.count()) await score.fill("100");
      const corr = card.locator("select[name=decision]"); if (await corr.count()) await corr.selectOption("corrigida");
      await card.getByRole("button").filter({ hasText: /Registrar|Salvar|Enviar/ }).first().click();
      await flash(p, "sobre os seus próprios registros");
    }
    const [after] = await sql(`select status from submissions where id = $1`, [s.id]);
    if (after.status !== "entregue") throw new Error("autoavaliação aplicada");
    return (await card.count()) ? "bloqueado pela interface e pelo servidor" : "entrega própria nem aparece para correção";
  });

  await step("Alteração de senha (Jeysllene): a antiga deixa de funcionar e a nova funciona", async () => {
    const a = ADMINS[1]; const p = a.page; const novo = pw.jey + "N2";
    const other = await ctx(true); await login(other, a.email, pw.jey); // outro dispositivo
    await p.goto(`${BASE}/perfil`); await p.locator("summary", { hasText: "Alterar senha" }).click();
    await p.fill("#pw-cur", pw.jey); await p.fill("#pw-new", novo); await p.fill("#pw-again", novo);
    await p.getByRole("button", { name: "Alterar senha" }).click(); await flash(p, "Senha alterada");
    await p.goto(`${BASE}/gestao`); if (/entrar/.test(p.url())) throw new Error("sessão atual foi perdida");
    await other.goto(`${BASE}/gestao`); if (!/entrar/.test(other.url())) throw new Error("sessão do outro dispositivo continuou ativa");
    await other.context().close();
    const q = await ctx(); await q.goto(`${BASE}/entrar`); await q.fill("#email", a.email); await q.fill("#password", pw.jey); await q.click("button[type=submit]");
    await q.getByText("E-mail ou senha incorretos").waitFor();
    await login(q, a.email, novo); pw.jey = novo; await q.context().close();
  });

  await step("Recuperação de senha (Cíntia): mensagem neutra, token individual de uso único", async () => {
    const a = ADMINS[2]; const p = await ctx();
    for (const e of [a.email, "ninguem.cadastrada@techgirl.test"]) {
      await p.goto(`${BASE}/recuperar`); await p.fill("#email", e); await p.click("button:has-text('Enviar link')");
      await flash(p, "Se houver uma conta com este e-mail");
    }
    const [t] = await sql(`select identifier, "expiresAt" from neon_auth.verification where identifier like 'reset-password:%' and value = $1 order by "createdAt" desc limit 1`, [a.id]);
    if (!t) throw new Error("token não registrado");
    const token = t.identifier.split(":")[1];
    const mins = Math.round((new Date(t.expiresAt) - Date.now()) / 60000);
    const novo = pw.cintia + "R3";
    await p.goto(`${BASE}/auth/nova-senha?token=${token}`);
    await p.fill("#password", novo); await p.fill("#confirm", novo); await p.click("button:has-text('Salvar nova senha')");
    await p.waitForURL(/msg=senha/);
    await p.goto(`${BASE}/auth/nova-senha?token=${token}`);
    await p.fill("#password", novo + "x"); await p.fill("#confirm", novo + "x"); await p.click("button:has-text('Salvar nova senha')");
    await flash(p, "expirou ou já foi usado");
    await login(p, a.email, novo); pw.cintia = novo; await p.context().close();
    return `token válido por ~${mins} min; reutilização recusada`;
  });

  await step("Participante comum (Bia) não acessa nenhuma tela administrativa", async () => {
    const p = await ctx(); await login(p, qa.users.bia.email, qa.password);
    const leaked = [];
    for (const path of ADMIN_PAGES) { await p.goto(`${BASE}${path}`); if (!/sem-permissao/.test(p.url())) leaked.push(path); }
    const r = await p.goto(`${BASE}/area?para=gestao`); if (/\/gestao/.test(p.url())) leaked.push("/area");
    if (leaked.length) throw new Error(leaked.join(", "));
    await p.context().close();
  });

  await step("Trava da última administradora (banco): não é possível desativar todas", async () => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      let blocked = false;
      try { await c.query(`update profiles set status = 'suspensa' where role = 'coordenacao'`); } catch (e) { blocked = /última conta administrativa/.test(e.message); }
      await c.query("rollback");
      if (!blocked) throw new Error("não bloqueou");
    } finally { c.release(); }
  });

  await step("Desativar conta encerra as sessões e bloqueia o acesso; reativar restaura", async () => {
    const a = ADMINS[0]; const admin2 = ADMINS[2];
    const p2 = await ctx(); await login(p2, admin2.email, pw.cintia);
    await p2.goto(`${BASE}/gestao/pessoas/${a.id}`);
    await p2.selectOption("#status", "suspensa"); await p2.getByRole("button", { name: "Salvar" }).first().click(); await flash(p2, "Dados atualizados");
    const [s] = await sql(`select count(*)::int n from neon_auth.session where "userId" = $1`, [a.id]);
    if (s.n) throw new Error("sessões não encerradas");
    await a.page.goto(`${BASE}/gestao`); if (!/entrar|aguardando/.test(a.page.url())) throw new Error("conta desativada ainda acessa");
    await p2.selectOption("#status", "aprovada"); await p2.getByRole("button", { name: "Salvar" }).first().click(); await flash(p2, "Dados atualizados");
    await p2.context().close();
  });
} finally {
  await sql(`delete from schools where name like 'QA Escola %'`).catch(() => {});
  for (const a of ADMINS) await a.page?.context().close().catch(() => {});
  await b.close(); await pool.end();
  console.log(`\n${ok}/${ok + fail} etapas OK`);
}
