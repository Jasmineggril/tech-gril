// Testes de permissão no BANCO (RLS do Neon) com o mesmo mecanismo do app:
// transação com papel app_user e app.user_id = pessoa. Requer: node tests/qa-fixtures.mjs up
// Rodar: NODE_USE_ENV_PROXY=1 QA_FILE=... node --test tests/rls.test.mjs
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getPool } from "../scripts/neon-pool.mjs";

const qa = JSON.parse(readFileSync(process.env.QA_FILE, "utf8"));
let pool; const ids = {};
const owner = (s, p) => pool.query(s, p);
/** Executa como a pessoa (uid) ou anônima (null), com RLS. Retorna linhas ou o erro. */
async function as(uid, sql, params = []) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('app.user_id', $1, true)", [uid || ""]);
    await c.query("set local role app_user");
    const r = await c.query(sql, params);
    await c.query("commit");
    return { rows: r.rows, rowCount: r.rowCount };
  } catch (e) { await c.query("rollback").catch(() => {}); return { error: e }; } finally { c.release(); }
}
const U = (k) => qa.users[k].id;

before(async () => {
  pool = await getPool(true);
  for (const k of ["ana", "bia"]) {
    const { rows: [e] } = await owner(`insert into enrollments (user_id, course_id, course_version, cohort_id) values ($1,'cidadania-digital',1,$2) on conflict (user_id, course_id) do update set updated_at=now() returning id`, [U(k), k === "ana" ? qa.cohort : null]);
    ids[k] = e.id;
    await owner(`insert into submissions (enrollment_id, user_id, content) values ($1,$2,$3)`, [e.id, U(k), `entrega de ${k} `.repeat(10)]);
    await owner(`insert into drafts (user_id, key, content) values ($1,'teste:rls',$2) on conflict do nothing`, [U(k), `rascunho de ${k}`]);
    await owner(`insert into diagnostics (user_id, phase, knowledge, interest, confidence, belonging, pathways, intention) values ($1,'inicial','{"logica":1}',3,3,3,3,3) on conflict do nothing`, [U(k)]);
    await owner(`insert into support_reports (user_id, kind, body) values ($1,'outro',$2)`, [U(k), `relato reservado de ${k}`]);
  }
});
after(async () => pool.end());

test("participante vê somente a própria matrícula", async () => {
  const r = await as(U("ana"), "select user_id from enrollments");
  assert.ok(r.rows.length >= 1 && r.rows.every((x) => x.user_id === U("ana")));
  assert.equal((await as(U("ana"), "select id from enrollments where id=$1", [ids.bia])).rows.length, 0);
});
test("participante não lê entregas, rascunhos, diagnósticos nem relatos de outra", async () => {
  for (const t of ["submissions", "drafts", "diagnostics", "support_reports"])
    assert.equal((await as(U("ana"), `select user_id from ${t} where user_id=$1`, [U("bia")])).rows.length, 0, t);
});
test("participante não lê gabaritos nem dados administrativos", async () => {
  for (const t of ["course_answer_keys", "participant_records", "school_contacts", "audit_log"])
    assert.equal((await as(U("ana"), `select * from ${t}`)).rows.length, 0, t);
});
test("participante não forja nota, tentativa, correção ou papel", async () => {
  const ins = await as(U("ana"), `insert into quiz_attempts (enrollment_id, user_id, course_version, answers, score, passed, feedback) values ($1,$2,1,'[]',100,true,'[]')`, [ids.ana, U("ana")]);
  assert.ok(ins.error, "insert em quiz_attempts deveria falhar");
  await as(U("ana"), `update enrollments set best_score=100, status='finalizado' where id=$1`, [ids.ana]);
  const { rows: [e] } = await owner("select best_score, status from enrollments where id=$1", [ids.ana]);
  assert.equal(e.best_score, 0); assert.equal(e.status, "em_andamento");
  await as(U("ana"), `update submissions set status='corrigida', score=100 where user_id=$1`, [U("ana")]);
  const { rows: s } = await owner("select status, score from submissions where user_id=$1", [U("ana")]);
  assert.ok(s.every((x) => x.status === "entregue" && x.score === null));
  const up = await as(U("ana"), `update profiles set role='coordenacao' where id=$1`, [U("ana")]);
  assert.ok(up.error, "troca de papel deveria ser bloqueada");
  const { rows: [p] } = await owner("select role from profiles where id=$1", [U("ana")]);
  assert.equal(p.role, "participante");
});
test("participante não vê cursos em revisão (somente publicados)", async () => {
  const { rows } = await as(U("ana"), "select course_id, status from course_versions");
  assert.ok(rows.length > 0 && rows.every((v) => v.status === "publicada" || v.course_id === "cidadania-digital"));
  assert.ok(!rows.some((v) => v.course_id === "python-dados"));
});
test("mentora vê apenas participantes da sua turma", async () => {
  const en = (await as(U("mentora"), "select user_id from enrollments")).rows;
  assert.ok(en.some((r) => r.user_id === U("ana")) && !en.some((r) => r.user_id === U("bia")));
  const subs = (await as(U("mentora"), "select user_id from submissions")).rows;
  assert.ok(subs.some((r) => r.user_id === U("ana")) && !subs.some((r) => r.user_id === U("bia")));
  assert.equal((await as(U("mentora"), "select id from profiles where id=$1", [U("bia")])).rows.length, 0);
});
test("mentora não acessa respostas individuais, relatos reservados nem dados restritos", async () => {
  assert.equal((await as(U("mentora"), "select * from diagnostics where user_id=$1", [U("ana")])).rows.length, 0);
  for (const t of ["support_reports", "participant_records", "course_answer_keys"])
    assert.equal((await as(U("mentora"), `select * from ${t}`)).rows.length, 0, t);
});
test("indicadores agregados só para a coordenação e sem expor grupos pequenos", async () => {
  const r = await as(U("coord"), "select * from impact_summary('techgirl')");
  assert.ifError(r.error);
  const ini = r.rows.find((x) => x.phase === "inicial");
  if (ini && Number(ini.respondents) < 5) assert.equal(ini.confidence, null);
  assert.ok((await as(U("ana"), "select * from impact_summary('techgirl')")).error);
});
test("coordenação vê todas as matrículas e relatos", async () => {
  assert.equal((await as(U("coord"), "select user_id from enrollments where id = any($1)", [[ids.ana, ids.bia]])).rows.length, 2);
  assert.equal((await as(U("coord"), "select id from support_reports where user_id = any($1)", [[U("ana"), U("bia")]])).rows.length, 2);
});
test("visitante sem sessão não lê nada", async () => {
  for (const t of ["profiles", "enrollments", "courses", "events", "submissions", "programs"])
    assert.equal((await as(null, `select * from ${t} limit 1`)).rows.length, 0, t);
});
test("conta do Neon Auth sem perfil aprovado não lê nada", async () => {
  const r = await fetch(`${process.env.NEON_AUTH_BASE_URL}/sign-up/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" }, body: JSON.stringify({ email: `qa.intrusa.${Date.now()}@techgirl.test`, password: "Qualquer-1234", name: "Intrusa" }) });
  const id = (await r.json()).user?.id;
  assert.ok(id, "sign-up de teste");
  for (const t of ["courses", "events", "programs", "enrollments"])
    assert.equal((await as(id, `select * from ${t} limit 1`)).rows.length, 0, t);
});

test("Central de Oportunidades: rascunhos invisíveis a participantes; acompanhamento é privado (nem a coordenação lê)", async () => {
  const { rows: [pub] } = await owner(`insert into opportunities (title, institution, category, benefit, curation_status, official_url, verified_at) values ('QA publicada','Inst QA','evento','b','publicada','https://example.org', current_date) returning id`);
  const { rows: [draft] } = await owner(`insert into opportunities (title, category, curation_status) values ('QA rascunho','evento','rascunho') returning id`);
  try {
    const seen = (await as(U("ana"), "select id from opportunities where id = any($1)", [[pub.id, draft.id]])).rows.map((r) => r.id);
    assert.deepEqual(seen, [pub.id]);
    assert.equal((await as(U("coord"), "select id from opportunities where id=$1", [draft.id])).rows.length, 1);
    assert.equal((await as(null, "select id from opportunities")).rows.length, 0, "anônima não lê o catálogo");
    assert.ok(!(await as(U("ana"), "insert into opportunity_tracking (user_id, opportunity_id, status) values ($1,$2,'inscrita')", [U("ana"), pub.id])).error);
    assert.ok((await as(U("bia"), "insert into opportunity_tracking (user_id, opportunity_id, status) values ($1,$2,'inscrita')", [U("ana"), pub.id])).error, "não grava em nome de outra");
    assert.equal((await as(U("bia"), "select * from opportunity_tracking where user_id=$1", [U("ana")])).rows.length, 0);
    assert.equal((await as(U("coord"), "select * from opportunity_tracking where user_id=$1", [U("ana")])).rows.length, 0);
    assert.equal((await as(U("ana"), "select status from opportunity_tracking where opportunity_id=$1", [pub.id])).rows[0].status, "inscrita");
    const upd = await as(U("ana"), "update opportunities set curation_status='publicada' where id=$1", [draft.id]);
    assert.equal(upd.rowCount ?? 0, 0, "participante não publica");
  } finally { await owner("delete from opportunities where id = any($1)", [[pub.id, draft.id]]); }
});
