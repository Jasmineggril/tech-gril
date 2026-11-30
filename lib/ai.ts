import "server-only";

/** Neon AI Gateway (endpoint compatível com OpenAI Chat Completions). */
export const AI_MODEL = process.env.TECH_GIRL_AI_MODEL || "claude-haiku-4-5";
export const AI_DAILY_LIMIT = 15;

export class AiUnavailable extends Error {}

export async function chat(messages: { role: "system" | "user" | "assistant"; content: string }[], maxTokens = 600) {
  const base = process.env.NEON_AI_GATEWAY_BASE_URL, token = process.env.NEON_AI_GATEWAY_TOKEN;
  if (!base || !token) throw new AiUnavailable("O assistente de IA não está configurado neste ambiente.");
  const r = await fetch(`${base}/v1/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: AI_MODEL, messages, max_tokens: maxTokens, temperature: 0.3 }),
    signal: AbortSignal.timeout(45000),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 403 || j?.unavailable_reason || j?.error?.unavailable_reason)
    throw new AiUnavailable("O assistente de IA ainda não foi liberado para o programa (a coordenação precisa ativar créditos do AI Gateway no Neon).");
  if (!r.ok) throw new Error(`Falha no assistente (${r.status}).`);
  const text = j?.choices?.[0]?.message?.content;
  if (!text) throw new Error("O assistente não retornou resposta.");
  return String(text);
}
