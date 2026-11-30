#!/usr/bin/env node
// Teste de recuperação: carrega um backup em um schema temporário ("restore_check") do banco Neon,
// confere a contagem de linhas de cada tabela e remove o schema. Não altera os dados reais.
// Uso: node scripts/restore-check.mjs backup.json
import { readFileSync } from "node:fs";
import { getPool } from "./neon-pool.mjs";
const file = process.argv[2];
if (!file) throw new Error("Informe o arquivo de backup.");
const b = JSON.parse(readFileSync(file, "utf8"));
const pool = await getPool(true);
await pool.query("drop schema if exists restore_check cascade; create schema restore_check;");
const report = [];
try {
  for (const [t, rows] of Object.entries(b.tables)) {
    await pool.query(`create table restore_check.${t} (like public.${t})`);
    if (rows.length) await pool.query(`insert into restore_check.${t} select * from jsonb_populate_recordset(null::restore_check.${t}, $1::jsonb)`, [JSON.stringify(rows)]);
    const { rows: [{ n }] } = await pool.query(`select count(*)::int n from restore_check.${t}`);
    report.push({ tabela: t, no_backup: rows.length, restauradas: n, situacao: rows.length === n ? "OK" : "DIVERGENTE" });
  }
} finally {
  await pool.query("drop schema if exists restore_check cascade");
  await pool.end();
}
console.table(report.filter((r) => r.no_backup));
const bad = report.filter((r) => r.situacao !== "OK");
console.log(bad.length ? `FALHA: ${bad.length} tabela(s) divergentes.` : `Recuperação verificada: ${report.length} tabelas restauradas com contagens idênticas.`);
process.exit(bad.length ? 1 : 0);
