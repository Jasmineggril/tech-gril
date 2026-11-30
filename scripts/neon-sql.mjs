#!/usr/bin/env node
// Executa um arquivo SQL no Postgres do Neon (DATABASE_URL_UNPOOLED, conexão direta, como recomenda a Neon para migrações).
// Uso: node scripts/neon-sql.mjs arquivo.sql   (lê .env.local se as variáveis não estiverem no ambiente)
import { readFileSync, existsSync } from "node:fs";
import { getPool } from "./neon-pool.mjs";
const file = process.argv[2];
if (!file) throw new Error("Informe o arquivo SQL.");
const pool = await getPool(true);
const r = await pool.query(readFileSync(file, "utf8"));
const last = Array.isArray(r) ? r.at(-1) : r;
console.log(`OK: ${file}`, last?.rows?.length ? JSON.stringify(last.rows).slice(0, 500) : "");
await pool.end();
