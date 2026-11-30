import "server-only";

/**
 * Administradoras do programa. Os e-mails NÃO ficam no código: são campos protegidos da configuração do servidor
 * (variáveis de ambiente sensíveis da Vercel, sem prefixo NEXT_PUBLIC_), preenchidos pela proprietária.
 * Os três postos têm os mesmos poderes; o título é só a apresentação institucional.
 */
export const ADMIN_SLOTS = [
  { key: "EMAIL_ADMIN_JASMINE", name: "Jasmine de Sá Araujo", title: "Execução e apoio tecnológico" },
  { key: "EMAIL_ADMIN_JEY", name: "Jeysllene de Vasconcelos Brito", title: "Execução e apoio tecnológico" },
  { key: "EMAIL_ADMIN_CINTIA", name: "Profa. Cíntia da Costa Souza", title: "Coordenação" },
] as const;
export type AdminSlot = (typeof ADMIN_SLOTS)[number];

const norm = (s?: string) => String(s || "").trim().toLowerCase();
const valid = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/** Postos configurados (e-mail válido presente na configuração protegida). */
export function configuredSlots() {
  return ADMIN_SLOTS.map((s) => ({ ...s, email: norm(process.env[s.key]) })).map((s) => ({ ...s, configured: valid(s.email) }));
}
/** Posto administrativo correspondente a um e-mail (comparação no servidor; nunca exposta ao navegador). */
export function slotForEmail(email?: string | null): AdminSlot | null {
  const e = norm(email ?? "");
  if (!e) return null;
  return configuredSlots().find((s) => s.configured && s.email === e) ?? null;
}
