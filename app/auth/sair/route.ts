import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/neon-auth";

export async function POST(req: NextRequest) {
  await auth.signOut().catch(() => {});
  const to = req.nextUrl.clone();
  to.pathname = "/entrar";
  to.search = "?msg=saiu";
  return NextResponse.redirect(to, { status: 303 });
}
