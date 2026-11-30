// Testes de regras puras: node --experimental-strip-types --test tests/unit.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { gradeQuiz, requirements, certStage, attemptsLeft } from "../lib/learning.ts";
import { recommend } from "../lib/recommend.ts";
import { toCsv } from "../lib/csv.ts";

const content = { questions: [{ id: "a", prompt: "?", options: ["x", "y"] }, { id: "b", prompt: "?", options: ["x", "y", "z"] }], modules: [] };
const keys = { a: { correct: 1, explanation: "A" }, b: { correct: 2, explanation: "B" } };

test("correção no servidor: nota calculada pelo gabarito", () => {
  assert.equal(gradeQuiz(content, keys, [1, 2]).score, 100);
  assert.equal(gradeQuiz(content, keys, [0, 2]).score, 50);
  assert.equal(gradeQuiz(content, keys, [0, 0]).score, 0);
});
test("correção rejeita respostas incompletas ou fora do intervalo", () => {
  assert.throws(() => gradeQuiz(content, keys, [1]));
  assert.throws(() => gradeQuiz(content, keys, [1, 9]));
  assert.throws(() => gradeQuiz(content, keys, [1, -1]));
  assert.throws(() => gradeQuiz(content, keys, "100"));
});
test("requisitos: aula, questionário, entrega e correção são critérios distintos", () => {
  const base = { lessonsDone: 3, lessonsTotal: 3, bestScore: 80, passingScore: 70 };
  assert.equal(requirements({ ...base, practice: null }).met, false);
  assert.equal(requirements({ ...base, practice: { status: "entregue", score: null } }).met, false);
  assert.equal(requirements({ ...base, practice: { status: "refazer", score: 40 } }).met, false);
  assert.equal(requirements({ ...base, practice: { status: "corrigida", score: 60 } }).met, false);
  assert.equal(requirements({ ...base, practice: { status: "corrigida", score: 70 } }).met, true);
  assert.equal(requirements({ ...base, bestScore: 60, practice: { status: "corrigida", score: 90 } }).met, false);
  assert.equal(requirements({ ...base, lessonsDone: 2, practice: { status: "corrigida", score: 90 } }).met, false);
});
test("tentativas restantes consideram tentativas extras", () => {
  assert.equal(attemptsLeft(3, 0, 3), 0);
  assert.equal(attemptsLeft(3, 1, 3), 1);
});
test("etapas da certificação", () => {
  const b = { lessonsDone: 3, lessonsTotal: 3, practiceSent: true, quizPassed: true, practiceApproved: true };
  assert.equal(certStage({ ...b, request: null }), 4);
  assert.equal(certStage({ ...b, request: { status: "solicitada" } }), 5);
  assert.equal(certStage({ ...b, request: { status: "validada" } }), 6);
  assert.equal(certStage({ ...b, request: { status: "emitida" } }), 7);
  assert.equal(certStage({ ...b, lessonsDone: 0, practiceSent: false, quizPassed: false, practiceApproved: false, request: null }), 0);
});
test("trilha recomendada segue a ordem pedagógica e o diagnóstico", () => {
  const all = ["cidadania-digital", "logica-programacao", "primeira-pagina-web", "python-dados"];
  assert.deepEqual(recommend({ seguranca: 3, logica: 0, web: 0, python: 0 }, all), ["logica-programacao", "primeira-pagina-web", "python-dados"]);
  assert.deepEqual(recommend(null, all), ["cidadania-digital", "logica-programacao", "primeira-pagina-web"]);
});
test("CSV protege contra fórmulas e preserva acentos", () => {
  const csv = toCsv([{ nome: "=HYPERLINK(1)", obs: "Ação; \"teste\"" }]);
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes("'=HYPERLINK(1)"));
  assert.ok(csv.includes('"Ação; ""teste"""'));
});

import { isRealDate, brasiliaToIso } from "../lib/format.ts";
test("datas inexistentes são recusadas (31/02, 30/02, 29/02 em ano comum)", () => {
  for (const d of ["2026-02-31", "2026-02-30", "2027-02-29", "2026-04-31", "2026-13-01", "2026-00-10", "31/02/2026", ""]) assert.equal(isRealDate(d), false, d);
  for (const d of ["2026-02-28", "2028-02-29", "2026-12-31", "2027-01-01"]) assert.equal(isRealDate(d), true, d);
  assert.throws(() => brasiliaToIso("2026-02-31T10:00"));
});

import { publishProblems, matchSkills, isAccessible, ageText, isStale } from "../lib/opportunities.ts";
test("oportunidade: regras de publicação exigem fonte oficial, verificação e elegibilidade de globais", () => {
  const base = { institution: "X", benefit: "b", official_url: "https://x.org", verified_at: "2026-11-01", scope: "nacional", edition_status: "recorrente", deadline: null, deadline_note: "" };
  assert.deepEqual(publishProblems(base), []);
  assert.ok(publishProblems({ ...base, official_url: "" }).some((p) => p.includes("link oficial")));
  assert.ok(publishProblems({ ...base, verified_at: null }).some((p) => p.includes("verificação")));
  assert.ok(publishProblems({ ...base, scope: "global", brazil_eligibility: "nao_confirmada" }).some((p) => p.includes("brasileiras")));
  assert.deepEqual(publishProblems({ ...base, scope: "global", brazil_eligibility: "confirmada" }), []);
  assert.ok(publishProblems({ ...base, edition_status: "aberta" }).some((p) => p.includes("prazo")));
});
test("oportunidade: competências desenvolvidas, em andamento e faltantes", () => {
  const m = matchSkills(["logica-programacao", "python-dados", "git-github"], [{ course_id: "logica-programacao", status: "finalizado" }, { course_id: "python-dados", status: "em_andamento" }]);
  assert.deepEqual(m, { have: ["logica-programacao"], inProgress: ["python-dados"], missing: ["git-github"] });
  assert.equal(isAccessible({ cost_type: "gratuita", brazil_eligibility: "confirmada" }), true);
  assert.equal(isAccessible({ cost_type: "gratuita", brazil_eligibility: "nao_confirmada" }), false);
  assert.equal(isAccessible({ cost_type: "associacao_paga", brazil_eligibility: "confirmada" }), false);
  assert.equal(ageText({ age_min: 13, age_max: 18, age_note: "" }), "13 a 18 anos");
  assert.equal(isStale({ deadline: "2026-01-01", edition_status: "aberta" }, "2026-11-29"), true);
});
