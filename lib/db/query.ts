import "server-only";
import { getPool, withTx } from "./pool";

/**
 * Construtor de consultas compatível com o subconjunto da API PostgREST/Supabase usado pelo app
 * (from/select com relacionamentos aninhados, filtros, ordenação, insert/update/upsert/delete, rpc),
 * executado diretamente no Postgres do Neon. Todo SQL usa parâmetros; nomes de tabelas e colunas são
 * validados contra o catálogo antes de entrar na consulta.
 */
export type Result<T = any> = { data: T; error: null | { message: string; code?: string }; count: number | null };

type Fk = { name: string; table: string; cols: string[]; refTable: string; refCols: string[] };
type Meta = { tables: Map<string, Set<string>>; pk: Map<string, string[]>; fks: Fk[] };
let metaPromise: Promise<Meta> | null = null;

async function meta(): Promise<Meta> {
  if (metaPromise) return metaPromise;
  metaPromise = (async () => {
    const pool = await getPool();
    const cols = await pool.query(`select table_name, column_name from information_schema.columns where table_schema='public'`);
    const fks = await pool.query(`
      select c.conname as name, t.relname as table, r.relname as ref_table,
        (select array_agg(a.attname order by k.n) from unnest(c.conkey) with ordinality k(attnum,n) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum) as cols,
        (select array_agg(a.attname order by k.n) from unnest(c.confkey) with ordinality k(attnum,n) join pg_attribute a on a.attrelid=c.confrelid and a.attnum=k.attnum) as ref_cols,
        c.contype
      from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace ns on ns.oid=t.relnamespace
      left join pg_class r on r.oid=c.confrelid
      where ns.nspname='public' and c.contype in ('f','p')`);
    const m: Meta = { tables: new Map(), pk: new Map(), fks: [] };
    for (const r of cols.rows) {
      const t = r.table_name as string;
      if (!m.tables.has(t)) m.tables.set(t, new Set());
      m.tables.get(t)!.add(r.column_name as string);
    }
    for (const r of fks.rows) {
      const arr = (v: unknown) => (Array.isArray(v) ? v : String(v).replace(/[{}]/g, "").split(",")) as string[];
      if (r.contype === "p") m.pk.set(r.table as string, arr(r.cols));
      else m.fks.push({ name: r.name as string, table: r.table as string, cols: arr(r.cols), refTable: r.ref_table as string, refCols: arr(r.ref_cols) });
    }
    return m;
  })();
  metaPromise.catch(() => { metaPromise = null; });
  return metaPromise;
}

const qi = (s: string) => `"${s.replace(/"/g, '""')}"`;

function splitTop(s: string) {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { if (cur.trim()) out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

type Item = { kind: "star" } | { kind: "col"; name: string } | { kind: "embed"; alias: string; table: string; fk?: string; sub: Item[] };
function parseSelect(s: string): Item[] {
  return splitTop(s.replace(/\s+/g, " ")).map((part): Item => {
    if (part === "*") return { kind: "star" };
    const m = part.match(/^(?:([\w]+)\s*:\s*)?([\w]+)(?:!([\w]+))?\s*\((.*)\)$/);
    if (m) return { kind: "embed", alias: m[1] || m[2], table: m[2], fk: m[3], sub: parseSelect(m[4]) };
    if (!/^[\w]+$/.test(part)) throw new Error(`Seleção inválida: ${part}`);
    return { kind: "col", name: part };
  });
}

class Ctx { params: unknown[] = []; n = 0; add(v: unknown) { this.params.push(v); return `$${this.params.length}`; } alias() { return `t${++this.n}`; } }

function assertTable(m: Meta, t: string) { if (!m.tables.has(t)) throw new Error(`Tabela desconhecida: ${t}`); }
function assertCol(m: Meta, t: string, c: string) { if (!m.tables.get(t)?.has(c)) throw new Error(`Coluna desconhecida: ${t}.${c}`); }

/** Expressão jsonb de uma linha (alias a) da tabela t, com as colunas/relacionamentos pedidos. */
function rowJson(m: Meta, t: string, a: string, items: Item[], ctx: Ctx): string {
  const star = items.some((i) => i.kind === "star");
  const parts: string[] = [];
  for (const it of items) {
    if (it.kind === "col") { assertCol(m, t, it.name); parts.push(`'${it.name}', ${a}.${qi(it.name)}`); }
    if (it.kind === "embed") parts.push(`'${it.alias}', ${embedSql(m, t, a, it, ctx)}`);
  }
  const obj = parts.length ? `jsonb_build_object(${parts.join(", ")})` : `'{}'::jsonb`;
  return star ? `(to_jsonb(${a}) || ${obj})` : obj;
}

function embedSql(m: Meta, parent: string, pa: string, e: Extract<Item, { kind: "embed" }>, ctx: Ctx): string {
  assertTable(m, e.table);
  let fk = e.fk ? m.fks.find((f) => f.name === e.fk) : undefined;
  let toOne: boolean;
  if (fk) toOne = fk.table === parent && fk.refTable === e.table;
  else {
    const down = m.fks.filter((f) => f.table === parent && f.refTable === e.table);
    const up = m.fks.filter((f) => f.table === e.table && f.refTable === parent);
    if (down.length === 1) { fk = down[0]; toOne = true; }
    else if (up.length === 1 && !down.length) { fk = up[0]; toOne = false; }
    else throw new Error(`Relacionamento ambíguo ou inexistente: ${parent} → ${e.table}`);
  }
  if (!fk) throw new Error(`Relacionamento não encontrado: ${e.fk}`);
  const a = ctx.alias();
  const json = rowJson(m, e.table, a, e.sub, ctx);
  if (toOne) {
    const on = fk.cols.map((c, i) => `${a}.${qi(fk!.refCols[i])} = ${pa}.${qi(c)}`).join(" and ");
    return `(select ${json} from public.${qi(e.table)} ${a} where ${on} limit 1)`;
  }
  const on = fk.cols.map((c, i) => `${a}.${qi(c)} = ${pa}.${qi(fk!.refCols[i])}`).join(" and ");
  return `(select coalesce(jsonb_agg(${json}), '[]'::jsonb) from public.${qi(e.table)} ${a} where ${on})`;
}

type Filter = (m: Meta, t: string, a: string, ctx: Ctx) => string;
const op = (col: string, sql: (c: string, ctx: Ctx) => string): Filter => (m, t, a, ctx) => { assertCol(m, t, col); return sql(`${a}.${qi(col)}`, ctx); };

export class Query<T = any[]> implements PromiseLike<Result<T>> {
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean; nullsFirst?: boolean }[] = [];
  private lim?: number; private off?: number;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private cols = "*"; private countHead = false; private returning?: string;
  private payload: Record<string, unknown>[] = []; private conflict?: string; private ignoreDup = false;
  private one: "single" | "maybe" | null = null;

  constructor(private table: string, private uid: string | null | undefined) {}

  select(cols = "*", opts?: { count?: "exact"; head?: boolean }) {
    if (this.mode === "select") { this.cols = cols; this.countHead = !!opts?.head; } else this.returning = cols;
    return this;
  }
  insert(rows: Record<string, unknown> | Record<string, unknown>[]) { this.mode = "insert"; this.payload = ([] as Record<string, unknown>[]).concat(rows); return this; }
  upsert(rows: Record<string, unknown> | Record<string, unknown>[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.mode = "upsert"; this.payload = ([] as Record<string, unknown>[]).concat(rows); this.conflict = o?.onConflict; this.ignoreDup = !!o?.ignoreDuplicates; return this;
  }
  update(values: Record<string, unknown>) { this.mode = "update"; this.payload = [values]; return this; }
  delete() { this.mode = "delete"; return this; }

  eq(c: string, v: unknown) { this.filters.push(op(c, (x, ctx) => (v === null ? `${x} is null` : `${x} = ${ctx.add(v)}`))); return this; }
  neq(c: string, v: unknown) { this.filters.push(op(c, (x, ctx) => `${x} is distinct from ${ctx.add(v)}`)); return this; }
  gt(c: string, v: unknown) { this.filters.push(op(c, (x, ctx) => `${x} > ${ctx.add(v)}`)); return this; }
  gte(c: string, v: unknown) { this.filters.push(op(c, (x, ctx) => `${x} >= ${ctx.add(v)}`)); return this; }
  lt(c: string, v: unknown) { this.filters.push(op(c, (x, ctx) => `${x} < ${ctx.add(v)}`)); return this; }
  lte(c: string, v: unknown) { this.filters.push(op(c, (x, ctx) => `${x} <= ${ctx.add(v)}`)); return this; }
  like(c: string, v: string) { this.filters.push(op(c, (x, ctx) => `${x} like ${ctx.add(v)}`)); return this; }
  ilike(c: string, v: string) { this.filters.push(op(c, (x, ctx) => `${x} ilike ${ctx.add(v)}`)); return this; }
  in(c: string, vs: unknown[]) { this.filters.push(op(c, (x, ctx) => (vs.length ? `${x} = any(${ctx.add(vs)})` : "false"))); return this; }
  is(c: string, v: null | boolean) { this.filters.push(op(c, (x) => `${x} is ${v === null ? "null" : v ? "true" : "false"}`)); return this; }
  not(c: string, operator: "is", v: null) { void operator; void v; this.filters.push(op(c, (x) => `${x} is not null`)); return this; }
  /** Somente a forma "col.op.valor,col.op.valor" (op: eq, ilike, like). */
  or(expr: string) {
    const parts = expr.split(",").map((p) => p.match(/^(\w+)\.(eq|ilike|like)\.(.*)$/));
    if (parts.some((p) => !p)) throw new Error("Filtro 'or' não suportado.");
    this.filters.push((m, t, a, ctx) => "(" + parts.map((p) => { assertCol(m, t, p![1]); return `${a}.${qi(p![1])} ${p![2] === "eq" ? "=" : p![2]} ${ctx.add(p![3])}`; }).join(" or ") + ")");
    return this;
  }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false, nullsFirst: o?.nullsFirst }); return this; }
  limit(n: number) { this.lim = n; return this; }
  range(from: number, to: number) { this.off = from; this.lim = to - from + 1; return this; }
  single<R = any>() { this.one = "single"; return this as unknown as Query<R>; }
  maybeSingle<R = any>() { this.one = "maybe"; return this as unknown as Query<R>; }

  private where(m: Meta, a: string, ctx: Ctx) {
    const w = this.filters.map((f) => f(m, this.table, a, ctx));
    return w.length ? ` where ${w.join(" and ")}` : "";
  }

  private async build(): Promise<{ sql: string; params: unknown[]; kind: "rows" | "count" | "none" }> {
    const m = await meta();
    assertTable(m, this.table);
    const ctx = new Ctx();
    const t = qi(this.table), a = "t0";
    const cleanRows = this.payload.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)));
    const keys = [...new Set(cleanRows.flatMap((r) => Object.keys(r)))];
    keys.forEach((k) => assertCol(m, this.table, k));
    const ret = () => {
      if (!this.returning) return { sql: "", kind: "none" as const };
      const items = parseSelect(this.returning);
      return { sql: ` returning ${items.map((i) => (i.kind === "star" ? "*" : i.kind === "col" ? qi(i.name) : "")).filter(Boolean).join(", ")}`, kind: "rows" as const };
    };
    if (this.mode === "select") {
      if (this.countHead) return { sql: `select count(*)::int as count from public.${t} ${a}${this.where(m, a, ctx)}`, params: ctx.params, kind: "count" };
      const json = rowJson(m, this.table, a, parseSelect(this.cols), ctx);
      let sql = `select ${json} as r from public.${t} ${a}${this.where(m, a, ctx)}`;
      if (this.orders.length) sql += " order by " + this.orders.map((o) => { assertCol(m, this.table, o.col); const nf = o.nullsFirst ?? !o.asc; return `${a}.${qi(o.col)} ${o.asc ? "asc" : "desc"} nulls ${nf ? "first" : "last"}`; }).join(", ");
      if (this.lim !== undefined) sql += ` limit ${Math.max(0, Math.floor(this.lim))}`;
      if (this.off !== undefined) sql += ` offset ${Math.max(0, Math.floor(this.off))}`;
      return { sql, params: ctx.params, kind: "rows" };
    }
    if (this.mode === "insert" || this.mode === "upsert") {
      if (!keys.length) throw new Error("Nada para inserir.");
      const p = ctx.add(JSON.stringify(cleanRows));
      const colList = keys.map(qi).join(", ");
      let sql = `insert into public.${t} (${colList}) select ${colList} from jsonb_populate_recordset(null::public.${t}, ${p}::jsonb)`;
      if (this.mode === "upsert") {
        const target = this.conflict ? this.conflict.split(",").map((c) => c.trim()) : m.pk.get(this.table) || [];
        target.forEach((c) => assertCol(m, this.table, c));
        const upd = keys.filter((k) => !target.includes(k));
        sql += ` on conflict (${target.map(qi).join(", ")}) ` + (this.ignoreDup || !upd.length ? "do nothing" : `do update set ${upd.map((k) => `${qi(k)} = excluded.${qi(k)}`).join(", ")}`);
      }
      const r = ret();
      return { sql: sql + r.sql, params: ctx.params, kind: r.kind };
    }
    if (this.mode === "update") {
      if (!keys.length) throw new Error("Nada para atualizar.");
      const p = ctx.add(JSON.stringify(cleanRows[0]));
      const sql = `update public.${t} ${a} set (${keys.map(qi).join(", ")}) = (select ${keys.map(qi).join(", ")} from jsonb_populate_record(null::public.${t}, ${p}::jsonb))${this.where(m, a, ctx)}`;
      const r = ret();
      return { sql: sql + r.sql, params: ctx.params, kind: r.kind };
    }
    const r = ret();
    return { sql: `delete from public.${t} ${a}${this.where(m, a, ctx)}${r.sql}`, params: ctx.params, kind: r.kind };
  }

  async run(): Promise<Result<T>> {
    try {
      const { sql, params, kind } = await this.build();
      const res = await withTx(this.uid, (q) => q(sql, params));
      if (kind === "count") return { data: null as T, error: null, count: Number(res.rows[0]?.count ?? 0) };
      let rows = kind === "rows" ? res.rows.map((r) => ("r" in r && Object.keys(r).length === 1 ? r.r : r)) : [];
      if (this.mode !== "select" && this.returning === undefined) rows = [];
      if (this.one) {
        if (rows.length > 1) return { data: null as T, error: { message: "Mais de uma linha retornada.", code: "PGRST116" }, count: null };
        if (!rows.length) return this.one === "maybe" ? { data: null as T, error: null, count: null } : { data: null as T, error: { message: "Nenhuma linha encontrada.", code: "PGRST116" }, count: null };
        return { data: rows[0] as T, error: null, count: null };
      }
      return { data: (this.mode === "select" || this.returning !== undefined ? rows : null) as T, error: null, count: null };
    } catch (e) {
      const err = e as { message?: string; code?: string };
      if (process.env.NODE_ENV !== "production") console.error(`[db] ${this.table}:`, err.message);
      return { data: null as T, error: { message: err.message || "Erro no banco de dados.", code: err.code }, count: null };
    }
  }

  then<R1 = Result<T>, R2 = never>(ok?: ((v: Result<T>) => R1 | PromiseLike<R1>) | null, fail?: ((e: unknown) => R2 | PromiseLike<R2>) | null): PromiseLike<R1 | R2> {
    return this.run().then(ok, fail);
  }
}

/** Chama uma função SQL pública com argumentos nomeados. */
export async function rpc(uid: string | null | undefined, fn: string, args: Record<string, unknown>): Promise<Result> {
  if (!/^\w+$/.test(fn) || Object.keys(args).some((k) => !/^\w+$/.test(k))) return { data: null, error: { message: "Função inválida." }, count: null };
  const keys = Object.keys(args);
  try {
    const res = await withTx(uid, (q) => q(`select * from public.${qi(fn)}(${keys.map((k, i) => `${qi(k)} => $${i + 1}`).join(", ")})`, keys.map((k) => args[k])));
    return { data: res.rows, error: null, count: null };
  } catch (e) {
    return { data: null, error: { message: (e as Error).message, code: (e as { code?: string }).code }, count: null };
  }
}
