// Pool para scripts de manutenção. Em ambientes sem saída TCP (só HTTPS por proxy), usa o driver
// serverless do Neon via WebSocket; caso contrário usa node-postgres.
import { readFileSync, existsSync } from "node:fs";
export function loadEnv() {
  if (!existsSync(".env.local")) return;
  for (const l of readFileSync(".env.local", "utf8").split("\n")) {
    const i = l.indexOf("="); if (i < 1) continue;
    const k = l.slice(0, i), v = l.slice(i + 1).replace(/^"|"$/g, "");
    // Valores do arquivo valem quando a variável não existe ou é só um marcador do ambiente (ex.: "proxy-injected").
    if (!(k in process.env) || process.env[k] === "proxy-injected") process.env[k] = v;
  }
}
export function getPool(direct = false) {
  loadEnv();
  const url = direct ? process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL : process.env.DATABASE_URL;
  if (process.env.HTTPS_PROXY || process.env.NEON_DB_DRIVER === "ws") {
    return (async () => {
      const { Pool, neonConfig } = await import("@neondatabase/serverless");
      const { default: WebSocket } = await import("ws");
      const { HttpsProxyAgent } = await import("https-proxy-agent");
      const agent = process.env.HTTPS_PROXY ? new HttpsProxyAgent(process.env.HTTPS_PROXY) : undefined;
      neonConfig.webSocketConstructor = class extends WebSocket { constructor(u, p) { super(u, p, agent ? { agent } : {}); } };
      return new Pool({ connectionString: url });
    })();
  }
  return import("pg").then(({ default: pg }) => new pg.Pool({ connectionString: url }));
}
