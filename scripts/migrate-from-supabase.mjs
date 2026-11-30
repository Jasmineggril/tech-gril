#!/usr/bin/env node
// Migração única Supabase → Neon: copia todas as tabelas públicas preservando IDs e conferindo contagens.
// Requer no ambiente/.env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (origem) e DATABASE_URL_UNPOOLED (destino).
import { createClient } from "@supabase/supabase-js";
import { getPool, loadEnv } from "./neon-pool.mjs";
import { TABLES } from "./backup.mjs";
loadEnv();
const src = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pool = await getPool(true);
const report = [];
for (const t of TABLES) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await src.from(t).select("*").range(from, from + 999);
    if (error) throw new Error(`${t}: ${error.message}`);
    rows.push(...data); if (data.length < 1000) break;
  }
  if (rows.length) {
    const over = t === "audit_log" ? "overriding system value" : "";
    await pool.query(`insert into public.${t} ${over} select * from jsonb_populate_recordset(null::public.${t}, $1::jsonb) on conflict do nothing`, [JSON.stringify(rows)]);
  }
  const { rows: [{ n }] } = await pool.query(`select count(*)::int n from public.${t}`);
  report.push({ tabela: t, supabase: rows.length, neon: n, ok: n >= rows.length ? "OK" : "DIVERGENTE" });
}
if (report.some((r) => r.tabela === "audit_log")) await pool.query("select setval(pg_get_serial_sequence('public.audit_log','id'), greatest((select coalesce(max(id),0) from public.audit_log),1))");
console.table(report.filter((r) => r.supabase || r.neon));
console.log(report.every((r) => r.ok === "OK") ? `Migração conferida: ${report.length} tabelas.` : "HÁ DIVERGÊNCIAS");
await pool.end();
