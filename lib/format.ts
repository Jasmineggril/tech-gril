const TZ = "America/Sao_Paulo";
export const fmtDate = (v?: string | null) =>
  v ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: TZ }).format(new Date(v.length === 10 ? v + "T12:00:00" : v)) : "—";
export const fmtDateTime = (v?: string | null) =>
  v ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: TZ }).format(new Date(v)) : "—";
export const fmtLong = (v?: string | null) =>
  v ? new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(v)) : "Data a definir";
export const hours = (min: number) => `${(Math.round((min / 60) * 10) / 10).toLocaleString("pt-BR")} h`;

/** Converte "AAAA-MM-DDTHH:MM" digitado no fuso de Brasília em ISO UTC. */
/** Data AAAA-MM-DD existente no calendário (recusa 31/02, 30/02, 29/02 fora de ano bissexto etc.). */
export function isRealDate(ymd: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

/** Campo de data opcional: null se vazio; erro claro se a data não existir. */
export function dateField(value: FormDataEntryValue | null, label = "Data") {
  const s = String(value ?? "").trim();
  if (!s) return null;
  if (!isRealDate(s)) throw new Error(`${label} inválida: ${s.split("-").reverse().join("/")} não existe no calendário.`);
  return s;
}

/** Converte "AAAA-MM-DDTHH:MM" digitado no fuso de Brasília em ISO UTC, validando a data. */
export function brasiliaToIso(local: string) {
  if (!local) return null;
  const m = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(local);
  if (!m || !isRealDate(m[1])) throw new Error(`Data e hora inválidas${m ? `: ${m[1].split("-").reverse().join("/")} não existe no calendário` : ""}.`);
  return new Date(local + ":00-03:00").toISOString();
}
export function isoToBrasiliaInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - 3 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}

export const LABELS: Record<string, string> = {
  participante: "Participante", mentora: "Mentora/facilitadora", coordenacao: "Coordenação",
  pendente: "Aguardando aprovação", aprovada: "Aprovada", suspensa: "Suspensa",
  planejada: "Planejamento", confirmada: "Confirmada", executada: "Executada", validada: "Validada", cancelada: "Cancelada",
  em_execucao: "Em execução", encerrada: "Encerrada", proposta: "Proposta", em_contato: "Em contato",
  planejado: "Planejamento", confirmado: "Confirmado", executado: "Executado", validado: "Validado", cancelado: "Cancelado",
  ideacao: "Ideação", desenvolvimento: "Desenvolvimento", validacao: "Validação", apresentado: "Apresentado",
  oficina: "Oficina", mentoria: "Mentoria", palestra: "Palestra", encontro: "Encontro", hackathon: "Hackathon", escola: "Ação na escola",
  presencial: "Presencial", online: "On-line", hibrida: "Híbrida",
  entregue: "Entregue — aguardando correção", em_correcao: "Em correção", corrigida: "Corrigida", refazer: "Devolvida para ajustes",
  em_andamento: "Em andamento", requisitos_cumpridos: "Concluído (requisitos cumpridos)", finalizado: "Finalizado (validado)",
  solicitada: "Solicitada", em_validacao: "Em validação", pendencias: "Com pendências", emitida: "Certificado emitido",
  rascunho: "Rascunho", em_revisao: "Em revisão pedagógica", publicada: "Publicada", arquivada: "Arquivada", aprovado: "Aprovado",
  agendada: "Agendada", realizada: "Realizada",
  recebido: "Recebido", em_acompanhamento: "Em acompanhamento", encerrado: "Encerrado",
  privado: "Somente eu e a equipe", equipe: "Minha turma", externo_solicitado: "Divulgação externa solicitada", externo_autorizado: "Divulgação externa autorizada",
  a_iniciar: "A iniciar", concluido: "Concluído",
  inscrita: "Inscrita", presente: "Presente", ausente: "Ausente",
};
export const label = (k?: string | null) => (k ? LABELS[k] || k : "—");
