import { requireViewer } from "@/lib/auth";
import { admin, db } from "@/lib/db";

export const metadata = { title: "Aprendizagem e impacto" };
const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 }));
const delta = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n > 0 ? "+" : ""}${fmt(n)}`);

export default async function Impacto({ searchParams }: { searchParams: Promise<{ programa?: string }> }) {
  await requireViewer({ roles: ["coordenacao"] });
  const program = (await searchParams).programa || "techgirl";
  const conn = await db(); // funções verificam is_coord() no banco
  const [{ data: summary, error }, { data: paired }, { data: ens }, { count: participants }] = await Promise.all([
    conn.rpc("impact_summary", { p_program: program }),
    conn.rpc("impact_paired", { p_program: program }),
    admin().from("enrollments").select("status"),
    admin().from("profiles").select("*", { count: "exact", head: true }).eq("role", "participante").eq("status", "aprovada").eq("program_id", program),
  ]);
  const ini = (summary || []).find((s: any) => s.phase === "inicial");
  const fin = (summary || []).find((s: any) => s.phase === "final");
  const p = paired?.[0];
  const concluded = (ens || []).filter((e) => e.status !== "em_andamento").length;
  const rows: [string, string, string][] = [
    ["Conhecimentos (média das 8 áreas, escala 0–3)", "knowledge", "knowledge_delta"],
    ["Interesse por tecnologia (1–5)", "interest", "interest_delta"],
    ["Autoconfiança (1–5)", "confidence", "confidence_delta"],
    ["Pertencimento (1–5)", "belonging", "belonging_delta"],
    ["Conhecimento de caminhos formativos (1–5)", "pathways", "pathways_delta"],
    ["Intenção de continuar estudando (1–5)", "intention", "intention_delta"],
  ];
  return (
    <div className="stack">
      <header className="page-head"><h1>Aprendizagem e impacto</h1><p>Indicadores agregados do diagnóstico inicial e da avaliação final. Respostas individuais não são exibidas.</p></header>
      {error && <p className="alert err">Não foi possível calcular: {error.message}</p>}
      <div className="grid g4">
        <div className="card stat"><b>{ini?.respondents ?? 0}</b><span>diagnósticos iniciais</span></div>
        <div className="card stat"><b>{fin?.respondents ?? 0}</b><span>avaliações finais</span></div>
        <div className="card stat"><b>{p?.pairs ?? 0}</b><span>pares inicial+final</span></div>
        <div className="card stat"><b>{(ens || []).length ? Math.round((concluded / (ens || []).length) * 100) : 0}%</b><span>matrículas concluídas ({concluded}/{(ens || []).length}) · {participants} participantes</span></div>
      </div>
      <div className="table-wrap"><table>
        <thead><tr><th>Indicador</th><th>Média inicial</th><th>Média final</th><th>Evolução média (pares)</th></tr></thead>
        <tbody>{rows.map(([l, k, d]) => <tr key={k}><td>{l}</td><td>{fmt(ini?.[k])}</td><td>{fmt(fin?.[k])}</td><td>{delta(p?.[d])}</td></tr>)}</tbody>
      </table></div>
      <section className="card">
        <h2>Como os indicadores são calculados</h2>
        <ul className="small">
          <li><strong>Conhecimentos:</strong> cada participante indica seu nível em 8 áreas (0 = nunca teve contato … 3 = pratica com segurança). Calcula-se a média por pessoa e depois a média do grupo.</li>
          <li><strong>Interesse, autoconfiança, pertencimento, caminhos formativos e intenção de continuar:</strong> afirmações respondidas em escala de 1 a 5; o indicador é a média do grupo.</li>
          <li><strong>Evolução:</strong> considera apenas quem respondeu as duas fases (pares), subtraindo o valor inicial do final de cada pessoa e tirando a média. Evita comparar grupos diferentes.</li>
          <li><strong>Participação e conclusão:</strong> matrículas com requisitos cumpridos ou finalizadas ÷ total de matrículas. A presença em atividades está em Relatórios.</li>
          <li><strong>Proteção:</strong> médias só aparecem com pelo menos 5 respostas no grupo (“—” abaixo disso), para evitar a identificação de pessoas. O cálculo ocorre no banco por função restrita à coordenação.</li>
          <li><strong>Limites:</strong> são autoavaliações; não substituem avaliação pedagógica formal. Interprete junto com notas, entregas e presença.</li>
        </ul>
      </section>
    </div>
  );
}
