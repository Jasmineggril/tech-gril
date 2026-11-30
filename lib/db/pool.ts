import "server-only";
import pg from "pg";

/**
 * Pool de conexões com o Postgres do Neon.
 * - Vercel (Fluid compute): node-postgres + attachDatabasePool, como recomenda a Neon.
 * - NEON_DB_DRIVER=ws: driver serverless do Neon (mesma API de Pool) via WebSocket na porta 443,
 *   para ambientes sem saída TCP (ex.: desenvolvimento atrás de proxy HTTPS).
 */
type Queryable = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
  connect: () => Promise<{ query: Queryable["query"]; release: () => void }>;
};

// Tipos devolvidos como na API anterior: datas em ISO, numéricos como number.
pg.types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v))); // numeric
pg.types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10))); // int8 / count
pg.types.setTypeParser(1184, (v) => (v === null ? null : new Date(v).toISOString())); // timestamptz
pg.types.setTypeParser(1114, (v) => (v === null ? null : new Date(v + "Z").toISOString())); // timestamp
pg.types.setTypeParser(1082, (v) => v); // date como 'AAAA-MM-DD'

let poolPromise: Promise<Queryable> | null = null;

export function getPool(): Promise<Queryable> {
  if (poolPromise) return poolPromise;
  poolPromise = (async () => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL não configurada.");
    if (process.env.NEON_DB_DRIVER === "ws") {
      const { Pool, neonConfig, types } = await import("@neondatabase/serverless");
      const { default: WebSocket } = await import("ws");
      const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
      const agent = proxy ? new (await import("https-proxy-agent")).HttpsProxyAgent(proxy) : undefined;
      neonConfig.webSocketConstructor = class extends WebSocket {
        constructor(u: string, p?: string | string[]) { super(u, p, agent ? { agent } : {}); }
      } as unknown as typeof WebSocket;
      for (const [oid, fn] of [[1700, (v: string) => parseFloat(v)], [20, (v: string) => parseInt(v, 10)], [1184, (v: string) => new Date(v).toISOString()], [1114, (v: string) => new Date(v + "Z").toISOString()], [1082, (v: string) => v]] as const)
        types.setTypeParser(oid, fn as (v: string) => unknown);
      return new Pool({ connectionString: url, max: 5 }) as unknown as Queryable;
    }
    const pool = new pg.Pool({ connectionString: url, max: 10, idleTimeoutMillis: 5000 });
    try {
      const { attachDatabasePool } = await import("@vercel/functions");
      attachDatabasePool(pool);
    } catch { /* fora da Vercel */ }
    return pool as unknown as Queryable;
  })();
  return poolPromise;
}

/** Executa consultas numa transação. uid !== undefined → papel restrito app_user com RLS para essa pessoa. */
export async function withTx<T>(uid: string | null | undefined, fn: (q: Queryable["query"]) => Promise<T>): Promise<T> {
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (uid !== undefined) {
      await client.query("select set_config('app.user_id', $1, true)", [uid || ""]);
      await client.query("set local role app_user");
    }
    const out = await fn(client.query.bind(client));
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
