// Regras de aprendizagem — funções puras, testadas em tests/learning.test.mjs
export type Lesson = { id: string; title: string; body: string; exercise: string };
export type Module = { id: string; title: string; lessons: Lesson[] };
export type Question = { id: string; prompt: string; options: string[] };
export type CourseContent = {
  summary: string;
  intro: string;
  level: string;
  prerequisites: string;
  objectives: string[];
  competencies: string[];
  modules: Module[];
  practicePrompt: string;
  criteria: string[];
  questions: Question[];
};
export type CourseVersion = {
  course_id: string;
  version: number;
  status: "rascunho" | "em_revisao" | "aprovada" | "publicada" | "arquivada";
  content: CourseContent;
  hours: number;
  hours_status: "proposta" | "aprovada";
  passing_score: number;
  max_attempts: number;
  owner_name: string;
  review_note: string;
  change_note: string;
  created_at: string;
  approved_at: string | null;
};
export type AnswerKeys = Record<string, { correct: number; explanation: string }>;

export const allLessons = (c: CourseContent) => c.modules.flatMap((m) => m.lessons);

/** Correção no servidor. Nunca aceita nota enviada pelo navegador. */
export function gradeQuiz(content: CourseContent, keys: AnswerKeys, answers: unknown) {
  if (!Array.isArray(answers) || answers.length !== content.questions.length)
    throw new Error("Responda todas as questões.");
  const feedback = content.questions.map((q, i) => {
    const a = answers[i];
    if (!Number.isInteger(a) || (a as number) < 0 || (a as number) >= q.options.length)
      throw new Error("Há respostas inválidas. Revise e envie novamente.");
    const key = keys[q.id];
    if (!key) throw new Error("Gabarito indisponível para esta versão. Avise a coordenação.");
    return { id: q.id, chosen: a as number, correct: key.correct === a, explanation: key.explanation };
  });
  const hits = feedback.filter((f) => f.correct).length;
  return { score: Math.round((hits / content.questions.length) * 100), feedback };
}

export type Progress = {
  lessonsDone: number;
  lessonsTotal: number;
  bestScore: number;
  passingScore: number;
  practice: null | { status: string; score: number | null };
};

/** Critérios de conclusão (todos obrigatórios). */
export function requirements(p: Progress) {
  const practiceApproved = !!p.practice && p.practice.status === "corrigida" && (p.practice.score ?? 0) >= p.passingScore;
  const items = [
    { key: "aulas", label: `Concluir todas as aulas (${p.lessonsDone}/${p.lessonsTotal})`, ok: p.lessonsTotal > 0 && p.lessonsDone >= p.lessonsTotal },
    { key: "questionario", label: `Questionário com nota mínima ${p.passingScore} (melhor nota: ${p.bestScore})`, ok: p.bestScore >= p.passingScore },
    { key: "entrega", label: "Entregar a atividade prática", ok: !!p.practice },
    {
      key: "correcao",
      label: p.practice?.status === "refazer" ? "Atividade prática devolvida para ajustes" : `Atividade prática corrigida com nota mínima ${p.passingScore}`,
      ok: practiceApproved,
    },
  ];
  return { items, met: items.every((i) => i.ok) };
}

export function attemptsLeft(maxAttempts: number, extra: number, used: number) {
  return Math.max(0, maxAttempts + extra - used);
}

export const CERT_FLOW = [
  ["matricula", "Matrícula"],
  ["aulas", "Aulas"],
  ["atividades", "Atividades"],
  ["avaliacao", "Avaliação"],
  ["requisitos", "Conferência dos requisitos"],
  ["solicitada", "Solicitação"],
  ["validada", "Validação institucional"],
  ["emitida", "Certificado emitido disponível"],
] as const;

/** Etapa atual do fluxo de certificação, para exibição à participante. */
export function certStage(x: {
  lessonsDone: number;
  lessonsTotal: number;
  practiceSent: boolean;
  quizPassed: boolean;
  practiceApproved: boolean;
  request: null | { status: string };
}) {
  if (x.request?.status === "emitida") return 7;
  if (x.request?.status === "validada") return 6;
  if (x.request) return 5;
  if (x.lessonsDone >= x.lessonsTotal && x.quizPassed && x.practiceApproved) return 4;
  if (x.practiceSent && x.lessonsDone >= x.lessonsTotal) return 3;
  if (x.lessonsDone >= x.lessonsTotal) return 2;
  if (x.lessonsDone > 0) return 1;
  return 0;
}
