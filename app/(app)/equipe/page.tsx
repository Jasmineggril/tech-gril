import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";

export const metadata = { title: "Minhas turmas" };

export default async function Equipe() {
  const v = await requireViewer({ roles: ["mentora", "coordenacao"] });
  const conn = await db();
  const { data: mine } = await conn.from("cohort_members").select("cohort_id").eq("user_id", v.id).eq("member_role", "mentora");
  const ids = (mine || []).map((m) => m.cohort_id);
  let q = conn.from("cohorts").select("*, cohort_members(member_role)").order("created_at");
  if (v.profile.role === "mentora") q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const [{ data: cohorts }, { count: subs }, { count: qs }] = await Promise.all([
    q,
    conn.from("submissions").select("*", { count: "exact", head: true }).in("status", ["entregue", "em_correcao"]),
    conn.from("lesson_questions").select("*", { count: "exact", head: true }).eq("status", "aberta"),
  ]);
  return (
    <div className="stack">
      <header className="page-head"><h1>{v.profile.role === "mentora" ? "Minhas turmas" : "Turmas (visão da equipe)"}</h1><p>Você acompanha somente as participantes das turmas sob sua responsabilidade.</p></header>
      <div className="grid g3">
        <a className="card stat" href="/equipe/entregas"><b>{subs || 0}</b><span>entregas aguardando correção</span></a>
        <a className="card stat" href="/equipe/duvidas"><b>{qs || 0}</b><span>dúvidas abertas</span></a>
        <a className="card stat" href="/equipe/acompanhamento"><b>→</b><span>acompanhamento e apoio</span></a>
      </div>
      <div className="grid g2">{(cohorts || []).map((c: any) => (
        <a key={c.id} className="card" href={`/turma/${c.id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <h2 style={{ fontSize: "1.1rem" }}>{c.name}</h2>
          <p className="row"><span className="badge">{label(c.status)}</span><span className="badge outline">{label(c.modality)}</span><span className="badge outline">{c.cohort_members.filter((m: any) => m.member_role === "participante").length} participantes</span></p>
        </a>
      ))}</div>
      {!cohorts?.length && <p className="alert info">Nenhuma turma atribuída a você ainda. A coordenação faz essa atribuição em Turmas.</p>}
    </div>
  );
}
