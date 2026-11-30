import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

// Rascunhos: gravados com a sessão da usuária (RLS: somente a dona lê e escreve).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const key = String(body?.key || "");
  const content = String(body?.content ?? "");
  if (!/^[\w:.\-]{3,200}$/.test(key) || content.length > 60000) return NextResponse.json({ error: "Rascunho inválido." }, { status: 400 });
  const conn = await db();
  if (!conn.uid) return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  const updated_at = new Date().toISOString();
  const { error } = await conn.from("drafts").upsert({ user_id: conn.uid, key, content, updated_at });
  if (error) return NextResponse.json({ error: "Não foi possível salvar." }, { status: 403 });
  return NextResponse.json({ ok: true, updated_at });
}
