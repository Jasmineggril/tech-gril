import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Exporta os dados da própria usuária (leituras via RLS).
export async function GET() {
  const conn = await db();
  if (!conn.uid) return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  const id = conn.uid;
  const tables = ["profiles", "consents", "enrollments", "lesson_progress", "quiz_attempts", "submissions", "drafts", "certification_requests", "mentorship_requests", "support_reports", "portfolio_items", "event_registrations", "diagnostics", "access_conditions", "reminder_prefs", "notifications"];
  const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
  for (const t of tables) {
    const col = t === "profiles" ? "id" : "user_id";
    const { data } = await conn.from(t).select("*").eq(col, id);
    out[t] = data || [];
  }
  return new NextResponse(JSON.stringify(out, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="meus-dados-techgirl.json"' } });
}
