import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";

export const metadata = { title: "Minha turma" };

export default async function Turmas() {
  const v = await requireViewer();
  const conn = await db();
  const { data } = await conn.from("cohort_members").select("member_role, cohorts(id,name,modality,status,description)").eq("user_id", v.id);
  const list = (data || []).map((d: any) => d.cohorts).filter(Boolean);
  if (list.length === 1) redirect(`/turma/${list[0].id}`);
  return (
    <div className="stack">
      <header className="page-head"><h1>Minha turma</h1></header>
      {list.length ? <div className="grid g2">{list.map((c: any) => <a key={c.id} className="card" href={`/turma/${c.id}`}><h2>{c.name}</h2><p className="small">{c.description}</p><span className="badge outline">{label(c.modality)}</span></a>)}</div>
        : <p className="alert info">Você ainda não foi incluída em uma turma. A coordenação fará isso em breve.</p>}
    </div>
  );
}
