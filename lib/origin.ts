import "server-only";
import { headers } from "next/headers";

/** Endereço público da requisição atual (funciona em produção, prévias e localmente). */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : process.env.APP_URL || "";
}
