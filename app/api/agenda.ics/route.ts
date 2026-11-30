import { db } from "@/lib/db";

// Exporta as atividades visíveis à usuária em formato iCalendar (RFC 5545).
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Dobra linhas longas em 75 octetos (RFC 5545), preservando caracteres UTF-8 — portado da versão anterior.
function fold(line: string) {
  const lines: string[] = [];
  let part = "", bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > 75) { lines.push(part); part = " "; bytes = 1; }
    part += ch; bytes += n;
  }
  lines.push(part);
  return lines.join("\r\n");
}

export async function GET() {
  const conn = await db();
  if (!conn.uid) return new Response("Sessão expirada", { status: 401 });
  const { data } = await conn.from("events").select("*").not("starts_at", "is", null).order("starts_at");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TECH GIRL UnDF//Agenda//PT-BR", "CALSCALE:GREGORIAN", "X-WR-CALNAME:TECH GIRL UnDF", "X-WR-TIMEZONE:America/Sao_Paulo"];
  for (const e of data || []) {
    const start = new Date(e.starts_at);
    const end = new Date(start.getTime() + Math.max(e.duration_min || 60, 15) * 60000);
    lines.push("BEGIN:VEVENT", `UID:${e.id}@techgirl-undf`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.description || "")}`, `LOCATION:${esc(e.location || (e.modality === "online" ? "On-line" : ""))}`, `STATUS:${e.status === "cancelada" ? "CANCELLED" : e.status === "planejada" ? "TENTATIVE" : "CONFIRMED"}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.map(fold).join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="techgirl-undf.ics"' } });
}
