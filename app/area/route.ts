import { NextResponse, type NextRequest } from "next/server";
import { getViewer, MODE_COOKIE } from "@/lib/auth";

/** Alterna a experiência exibida para administradoras. Não altera permissões nem a identidade da conta. */
export async function GET(req: NextRequest) {
  const v = await getViewer();
  const to = req.nextUrl.searchParams.get("para") === "participante" ? "participante" : "gestao";
  const dest = new URL(to === "participante" ? "/painel" : "/gestao", req.nextUrl.origin);
  if (!v) return NextResponse.redirect(new URL("/entrar", req.nextUrl.origin));
  if (v.profile.role !== "coordenacao") return NextResponse.redirect(new URL("/painel", req.nextUrl.origin));
  const res = NextResponse.redirect(dest, 303);
  res.cookies.set(MODE_COOKIE, to, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 60 * 60 * 24 * 180 });
  return res;
}
