import { z } from "zod";

const short = z.string().trim().min(1).max(200);
export const editableSchema = z.object({
  content: z.object({
    summary: z.string().trim().min(10).max(600),
    intro: z.string().max(6000),
    level: short,
    prerequisites: z.string().max(600),
    objectives: z.array(short).min(1).max(12),
    competencies: z.array(short).min(1).max(12),
    modules: z.array(z.object({
      id: short, title: short,
      lessons: z.array(z.object({ id: short, title: short, body: z.string().trim().min(30).max(20000), exercise: z.string().max(5000) }).strict()).min(1).max(20),
    }).strict()).min(1).max(12),
    practicePrompt: z.string().trim().min(30).max(6000),
    criteria: z.array(short).min(1).max(12),
    questions: z.array(z.object({
      id: short, prompt: z.string().trim().min(3).max(600), options: z.array(short).min(2).max(6),
      correct: z.number().int().min(0).max(5), explanation: z.string().max(1000),
    }).strict()).min(1).max(30),
  }).strict(),
}).strict().superRefine((v, ctx) => {
  const lessonIds = v.content.modules.flatMap((m) => m.lessons.map((l) => l.id));
  if (new Set(lessonIds).size !== lessonIds.length) ctx.addIssue({ code: "custom", message: "IDs de aulas repetidos." });
  const qIds = v.content.questions.map((q) => q.id);
  if (new Set(qIds).size !== qIds.length) ctx.addIssue({ code: "custom", message: "IDs de questões repetidos." });
  v.content.questions.forEach((q) => { if (q.correct >= q.options.length) ctx.addIssue({ code: "custom", message: `Gabarito inválido na questão ${q.id}.` }); });
});
