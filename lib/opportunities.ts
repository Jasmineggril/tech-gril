// Central de Oportunidades: vocabulário, regras de publicação e relação com os cursos do TECH GIRL.
// Funções puras (sem banco) para poderem ser testadas em tests/unit.test.mjs.

export const CATEGORIES: Record<string, string> = {
  comunidade: "Comunidades de mulheres na tecnologia",
  bolsa: "Bolsas de estudo",
  estagio: "Estágios",
  mentoria: "Mentorias",
  curso_externo: "Cursos externos",
  evento: "Eventos",
  hackathon: "Hackathons",
  lideranca: "Programas de liderança",
  retorno_mercado: "Retorno ao mercado de trabalho",
};
export const AREAS: Record<string, string> = {
  programacao: "Programação", web: "Desenvolvimento web", dados: "Dados e Python", ia: "Inteligência artificial",
  nuvem: "Computação em nuvem", seguranca: "Segurança digital", design: "Design e UX", git: "Git e colaboração", geral: "Tecnologia em geral",
};
export const STAGES: Record<string, string> = {
  fundamental_ii: "Ensino Fundamental II", medio: "Ensino Médio", graduacao: "Graduação", pos: "Pós-graduação",
  professora: "Professoras", profissional: "Profissionais / mulheres adultas",
};
export const EXPERIENCE: Record<string, string> = { qualquer: "Qualquer nível", iniciante: "Iniciante", intermediaria: "Intermediária", avancada: "Avançada" };
export const SCOPE: Record<string, string> = { df: "Distrito Federal", nacional: "Nacional (Brasil)", internacional: "Internacional", global: "Global", nao_informado: "Abrangência não informada" };
export const BRAZIL: Record<string, string> = { confirmada: "Aceita residentes no Brasil (confirmado)", nao_elegivel: "Não aceita residentes no Brasil", nao_confirmada: "Elegibilidade para brasileiras não confirmada" };
export const MODALITY: Record<string, string> = { online: "Online", presencial: "Presencial", hibrida: "Híbrida" };
export const LANGUAGES: Record<string, string> = { pt: "Português", en: "Inglês", es: "Espanhol", outro: "Outro idioma" };
export const COST: Record<string, string> = {
  gratuita: "Participação gratuita",
  gratuita_com_adicional: "Gratuita, com benefícios que exigem pagamento adicional",
  associacao_paga: "Associação paga",
  paga: "Paga",
  nao_confirmado: "Custo não confirmado",
};
export const EDITION: Record<string, string> = { aberta: "Inscrições abertas", recorrente: "Recorrente", aguardando_edicao: "Aguardando nova edição", encerrada: "Encerrada" };
export const CURATION: Record<string, string> = { rascunho: "Rascunho", em_revisao: "Em revisão", publicada: "Publicada", arquivada: "Arquivada" };
export const TRACK: Record<string, string> = { quero_participar: "Quero participar", preparando: "Preparando inscrição", inscrita: "Inscrita", resultado: "Resultado recebido" };

/** Competências dos cursos do TECH GIRL que uma oportunidade pode exigir (id do curso → competência). */
export const SKILLS: Record<string, string> = {
  "cidadania-digital": "Cidadania e segurança digital",
  "pensamento-computacional": "Pensamento computacional",
  "logica-programacao": "Lógica de programação",
  "primeira-pagina-web": "HTML e CSS",
  "git-github": "Git e GitHub",
  "javascript-interfaces": "JavaScript",
  "python-dados": "Python e dados",
  "ia-com-proposito": "Inteligência artificial",
  "computacao-nuvem": "Computação em nuvem",
};

export type Opportunity = {
  id: string; title: string; institution: string; description: string; benefit: string; category: string;
  tech_areas: string[]; stages: string[]; experience: string; eligible_public: string; schooling_req: string;
  age_min: number | null; age_max: number | null; age_note: string; scope: string; countries: string; brazil_eligibility: string;
  location: string; languages: string[]; modality: string; cost_type: string; cost_note: string; deadline: string | null; deadline_note: string;
  edition_status: string; official_url: string; source_note: string; unconfirmed: string; skills: string[]; requirements: string;
  external_certificate: boolean; partnership_confirmed: boolean; curation_status: string; verified_at: string | null;
};

/** Gratuita e aberta a quem mora no Brasil: o destaque da Central. */
export const isAccessible = (o: Pick<Opportunity, "cost_type" | "brazil_eligibility">) => o.cost_type === "gratuita" && o.brazil_eligibility === "confirmada";

/** Regras para publicar: fonte oficial, verificação registrada e, se "global", elegibilidade para brasileiras definida. */
export function publishProblems(o: Partial<Opportunity>): string[] {
  const p: string[] = [];
  if (!o.institution) p.push("informe a instituição responsável");
  if (!o.benefit) p.push("descreva o benefício oferecido");
  if (!o.official_url || !/^https:\/\//.test(o.official_url)) p.push("registre o link oficial (https://)");
  if (!o.verified_at) p.push("registre a data da última verificação na fonte oficial");
  if (o.scope === "global" && o.brazil_eligibility === "nao_confirmada") p.push("oportunidade global: confirme se brasileiras são elegíveis");
  if (o.edition_status === "aberta" && !o.deadline && !o.deadline_note) p.push("inscrições abertas: informe o prazo (ou explique que é contínuo)");
  return p;
}

export type SkillMatch = { have: string[]; missing: string[]; inProgress: string[] };
/** Compara as competências exigidas com os cursos da participante (finalizado/requisitos cumpridos = competência desenvolvida). */
export function matchSkills(required: string[], enrollments: { course_id: string; status: string }[]): SkillMatch {
  const done = new Set(enrollments.filter((e) => e.status !== "em_andamento").map((e) => e.course_id));
  const going = new Set(enrollments.filter((e) => e.status === "em_andamento").map((e) => e.course_id));
  const r = { have: [] as string[], missing: [] as string[], inProgress: [] as string[] };
  for (const s of required) (done.has(s) ? r.have : going.has(s) ? r.inProgress : r.missing).push(s);
  return r;
}

/** Faixa etária em texto ("a partir de 16 anos", "18 a 29 anos"). */
export function ageText(o: Pick<Opportunity, "age_min" | "age_max" | "age_note">) {
  const base = o.age_min != null && o.age_max != null ? `${o.age_min} a ${o.age_max} anos` : o.age_min != null ? `a partir de ${o.age_min} anos` : o.age_max != null ? `até ${o.age_max} anos` : "Sem requisito de idade informado";
  return o.age_note ? `${base} (${o.age_note})` : base;
}

/** Prazo vencido com inscrições marcadas como abertas: sinaliza para a curadoria rever. */
export const isStale = (o: Pick<Opportunity, "deadline" | "edition_status">, today: string) => o.edition_status === "aberta" && !!o.deadline && o.deadline < today;
