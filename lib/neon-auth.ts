import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

/** Neon Auth (Managed Better Auth): sessões em cookies assinados, usuários em neon_auth."user". */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  logLevel: "error",
});

export async function sessionUser(): Promise<{ id: string; email: string; name: string; token?: string } | null> {
  try {
    const { data } = await auth.getSession();
    const u = data?.user;
    return u ? { id: u.id, email: (u.email || "").toLowerCase(), name: u.name || "", token: (data?.session as { token?: string } | undefined)?.token } : null;
  } catch {
    return null;
  }
}
