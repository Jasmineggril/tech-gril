import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { buildReport } from "@/lib/reports";
import { toCsv } from "@/lib/csv";
import { audit } from "@/lib/ops";

export async function GET(req: NextRequest) {
  const v = await getViewer();
  if (!v || v.profile.status !== "aprovada" || v.profile.role !== "coordenacao") return NextResponse.json({ error: "Acesso restrito à coordenação." }, { status: 403 });
  const p = Object.fromEntries(req.nextUrl.searchParams);
  const r = await buildReport({ from: p.de, to: p.ate, cohort: p.turma, school: p.escola, course: p.curso, project: p.projeto, program: p.programa });
  const tipo = p.tipo || "json";
  await audit(v.id, "relatorio_exportado", "reports", tipo, p);
  if (tipo === "json") return new NextResponse(JSON.stringify(r, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="relatorio-techgirl.json"' } });
  const map: Record<string, Record<string, unknown>[]> = { atividades: r.activities, horas: r.hoursByPerson, cursos: r.courses, projetos: r.projects, escolas: r.schools };
  const rows = map[tipo];
  if (!rows) return NextResponse.json({ error: "Tipo inválido." }, { status: 400 });
  return new NextResponse(toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="techgirl-${tipo}.csv"` } });
}
