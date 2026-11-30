import { createNeonAuth } from "@neon/auth/next/server";

// Rotas acessíveis sem sessão: apresentação pública do programa ("/" e "/sobre", só dados agregados e a equipe),
// login, cadastro e privacidade. Todo o resto (dados de participantes, cursos, gestão) exige sessão (Neon Auth).
const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  logLevel: "error",
});

export default auth.middleware({
  loginUrl: "/entrar",
  publicRoutes: ["/", "/sobre", "/entrar", "/cadastro", "/recuperar", "/privacidade", "/convite", "/auth/nova-senha", "/aguardando", "/api/cron"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.png|brand/|robots.txt|offline.html|sw.js|manifest.webmanifest).*)"],
};
