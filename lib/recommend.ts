export const TRAIL_ORDER: [string, string][] = [
  ["cidadania-digital", "seguranca"], ["pensamento-computacional", "logica"], ["logica-programacao", "logica"],
  ["primeira-pagina-web", "web"], ["git-github", "git"], ["javascript-interfaces", "javascript"],
  ["python-dados", "python"], ["ia-com-proposito", "ia"], ["computacao-nuvem", "nuvem"],
];
/** Trilha inicial: os 3 primeiros cursos disponíveis (na ordem pedagógica) em áreas com nível < 2. */
export function recommend(knowledge: Record<string, number> | null, available: string[]) {
  const pick = TRAIL_ORDER.filter(([id, area]) => available.includes(id) && (!knowledge || (knowledge[area] ?? 0) < 2)).map(([id]) => id);
  const fallback = TRAIL_ORDER.map(([id]) => id).filter((id) => available.includes(id));
  return (pick.length ? pick : fallback).slice(0, 3);
}
