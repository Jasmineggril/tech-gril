// Contas de QA temporárias (domínio .test) no Neon. Uso: node tests/qa-fixtures.mjs up|down
// Cria as pessoas pela API do Neon Auth (sign-up) e os perfis por SQL. "down" remove tudo em cascata.
import { writeFileSync } from "node:fs";
import { getPool, loadEnv } from "../scripts/neon-pool.mjs";
loadEnv();
const FILE = process.env.QA_FILE || "qa-accounts.json";
export const USERS = [
  ["coord", "qa.coord@techgirl.test", "Coordenação QA", "coordenacao", "18_mais", "universitaria"],
  ["mentora", "qa.mentora@techgirl.test", "Mentora QA", "mentora", "18_mais", "universitaria"],
  ["ana", "qa.ana@techgirl.test", "Ana QA", "participante", "18_mais", "universitaria"],
  ["bia", "qa.bia@techgirl.test", "Bia QA", "participante", "14_17", "educacao_basica"],
];
const pool = await getPool(true);
const q = (s, p) => pool.query(s, p);

async function down() {
  const { rows: files } = await q(`select file_path from public.submissions s join neon_auth."user" u on u.id = s.user_id where u.email like '%@techgirl.test' and file_path <> ''`);
  if (files.length) {
    const { removeObjects } = await import("./storage-node.mjs");
    await removeObjects(files.map((f) => f.file_path));
  }
  await q(`delete from public.audit_log where actor_id in (select id from neon_auth."user" where email like '%@techgirl.test')`);
  await q(`delete from public.mentorship_requests where mentor_id in (select id from neon_auth."user" where email like '%@techgirl.test')`);
  await q(`delete from public.evidences where description ilike 'QA %'`);
  await q(`delete from public.cohorts where name ilike 'QA %'`);
  await q(`delete from public.events where title ilike 'QA %'`);
  await q(`delete from public.projects where title ilike 'QA %'`);
  await q(`delete from public.invitations where email like '%@techgirl.test'`);
  await q(`delete from public.deleted_records where label ilike 'QA %'`);
  // Contas de teste podem ser as únicas administradoras: libera a trava da última administradora só nesta transação.
  const c = await pool.connect();
  let rowCount = 0;
  try {
    await c.query("begin"); await c.query("select set_config('app.allow_no_admin','on',true)");
    ({ rowCount } = await c.query(`delete from neon_auth."user" where email like '%@techgirl.test'`)); // perfis e dados em cascata
    await c.query("commit");
  } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
  console.log(`QA removido: ${rowCount} conta(s).`);
}

async function up() {
  await down();
  const pw = "Qa-" + Math.random().toString(36).slice(2, 12) + "!9";
  const out = { password: pw, users: {} };
  const { rows: [cohort] } = await q(`insert into public.cohorts (name, status, modality) values ('QA Turma A','em_execucao','online') returning id`);
  for (const [k, email, name, role, age, audience] of USERS) {
    const r = await fetch(`${process.env.NEON_AUTH_BASE_URL}/sign-up/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" }, body: JSON.stringify({ email, password: pw, name }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.user?.id) throw new Error(`sign-up ${email}: ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
    const id = j.user.id;
    const done = k === "ana" ? null : new Date().toISOString();
    await q(`insert into public.profiles (id, full_name, role, status, audience, onboarding_done_at, rules_accepted_at, can_validate) values ($1,$2,$3,'aprovada',$4,$5,$5,$6)`, [id, name, role, audience, done, role === "coordenacao"]);
    await q(`insert into public.participant_records (user_id, age_group, guardian_name, guardian_contact, guardian_consent_status, guardian_consent_ref) values ($1,$2,$3,$4,$5,$6)`,
      [id, age, age === "14_17" ? "Responsável QA" : "", age === "14_17" ? "(61) 0000-0000" : "", age === "14_17" ? "validada" : "nao_aplicavel", age === "14_17" ? "QA-TERMO" : ""]);
    await q(`insert into public.reminder_prefs (user_id) values ($1)`, [id]);
    // Administradoras de teste: identidade verificada (no uso real, pela confirmação do código enviado por e-mail).
    if (role === "coordenacao") await q(`update neon_auth."user" set "emailVerified" = true where id = $1`, [id]);
    if (k === "mentora" || k === "ana") await q(`insert into public.cohort_members (cohort_id, user_id, member_role) values ($1,$2,$3)`, [cohort.id, id, k === "mentora" ? "mentora" : "participante"]);
    out.users[k] = { id, email };
  }
  out.cohort = cohort.id;
  writeFileSync(FILE, JSON.stringify(out, null, 2), { mode: 0o600 });
  console.log("QA criado:", Object.keys(out.users).join(", "), "→", FILE);
}

try {
  if (process.argv[2] === "up") await up();
  else if (process.argv[2] === "down") await down();
  else console.log("uso: node tests/qa-fixtures.mjs up|down");
} finally { await pool.end(); }
