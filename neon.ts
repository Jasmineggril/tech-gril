import { defineConfig } from "@neon/config/v1";

// Infraestrutura Neon do TECH GIRL UnDF (aplicar com: neon deploy --env .env.local)
export default defineConfig({
  // Neon Realtime: contador de notificações ao vivo. Origens do navegador autorizadas.
  preview: {
    realtime: { allowedOrigins: ["http://localhost:3000", "https://tech-girl-undf.vercel.app"] },
  },
  // Neon Auth (Managed Better Auth): login por e-mail e senha.
  auth: true,
  // AI Gateway: assistente de estudos nas aulas.
  aiGateway: true,
  // Neon Functions: lembretes internos às participantes.
  functions: {
    lembretes: {
      name: "Lembretes TECH GIRL",
      source: "./functions/lembretes.ts",
      env: { REMINDERS_SECRET: { value: process.env.REMINDERS_SECRET, required: true } },
    },
  },
  triggers: {
    "lembretes-diario": { type: "schedule", function: "lembretes", cron: "13 13 * * *" }, // 10h13 em Brasília
  },
  // Object Storage: entregas e evidências (privado; leitura por URL assinada).
  buckets: {
    uploads: { access: "private" },
  },
  branch: (branch) => {
    if (branch.isDefault) return {};
    if (!branch.exists) return { ttl: "7d" };
    return {};
  },
});
