// Neon Function: lembretes internos gentis, conforme a preferência de cada participante.
// Disparada pelo gatilho "lembretes-diario" (cron em neon.ts). Também aceita execução manual
// autenticada por X-Reminders-Secret (para testes e reprocessamento). Usa o DATABASE_URL injetado.
import pg from "pg";
import { parseTriggerDelivery } from "@neon/functions/triggers";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function run(now = new Date()) {
  const dow = DAYS.indexOf(new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(now));
  const { rows } = await pool.query(`
    select p.user_id,
      (select count(*)::int from public.enrollments e where e.user_id = p.user_id and e.status = 'em_andamento') as cursos,
      (select count(*)::int from public.submissions s where s.user_id = p.user_id and s.status = 'refazer') as ajustes
    from public.reminder_prefs p join public.profiles pr on pr.id = p.user_id
    where p.enabled and p.frequency <> 'nunca' and pr.status = 'aprovada' and pr.role = 'participante'
      and (p.frequency = 'diaria' or p.weekday = $1)
      and (p.last_sent_at is null or p.last_sent_at < now() - interval '20 hours')`, [dow]);
  let sent = 0;
  for (const r of rows) {
    if (!r.cursos && !r.ajustes) continue;
    const parts = [r.cursos ? `${r.cursos} curso(s) em andamento` : "", r.ajustes ? `${r.ajustes} atividade(s) com ajustes solicitados` : ""].filter(Boolean).join(" e ");
    await pool.query(`insert into public.notifications (user_id, title, body, link) values ($1, $2, $3, '/painel')`,
      [r.user_id, "Lembrete: sua jornada TECH GIRL continua 💜", `Você tem ${parts}. Que tal reservar um tempinho hoje? Se precisar, peça ajuda à equipe.`]);
    await pool.query(`update public.reminder_prefs set last_sent_at = now() where user_id = $1`, [r.user_id]);
    sent++;
  }
  return { checked: rows.length, sent };
}

export default {
  async fetch(request: Request): Promise<Response> {
    const secret = process.env.REMINDERS_SECRET;
    if (secret && request.headers.get("x-reminders-secret") === secret) return Response.json({ ok: true, via: "manual", ...(await run()) });
    const parsed = await parseTriggerDelivery(request);
    if (!parsed.ok) return new Response(parsed.error, { status: parsed.error === "invalid_body" ? 400 : 401 });
    if (parsed.invocation.type !== "schedule") return new Response("ignored", { status: 202 });
    return Response.json({ ok: true, via: "schedule", ...(await run(new Date(parsed.invocation.data.scheduledAt))) });
  },
};
