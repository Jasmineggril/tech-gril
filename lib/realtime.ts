import "server-only";
import { createRealtime, rawSql } from "@neon/realtime/server";

/** Neon Realtime: consultas ao vivo seladas no servidor (o navegador não lê nem altera o SQL). */
let rt: ReturnType<typeof createRealtime> | null = null;
function server() {
  if (rt) return rt;
  const dbName = new URL(process.env.DATABASE_URL || "postgres://x/neondb").pathname.replace(/^\//, "") || "neondb";
  rt = createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: dbName });
  return rt;
}
export type UnreadRow = { unread: number };
/** Contador de notificações não lidas da própria pessoa (autorizado pelo user_id da sessão). */
export function sealUnread(userId: string) {
  return server().seal({ query: rawSql<UnreadRow>("SELECT unread FROM public.notification_counters WHERE user_id = $1", [userId]) });
}
export const realtimeConfigured = () => !!(process.env.NEON_REALTIME_SECRET && process.env.NEON_REALTIME_URL);
