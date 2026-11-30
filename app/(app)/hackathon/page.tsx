import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/auth";
import { admin, db } from "@/lib/db";
import { act, type ActionState } from "@/lib/action";
import { fmtLong, label } from "@/lib/format";
import { Form } from "@/components/Form";

export const metadata = { title: "Hackathon" };

async function registerHack(p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd) => {
    const v = await requireViewer();
    const hid = String(fd.get("hackathonId"));
    const { data: h } = await admin().from("hackathons").select("registration_open,status").eq("id", hid).single();
    if (!h?.registration_open) throw new Error("As inscrições não estão abertas.");
    if (fd.get("cancel") === "1") { await admin().from("hackathon_registrations").delete().eq("hackathon_id", hid).eq("user_id", v.id); revalidatePath("/hackathon"); return "Inscrição cancelada."; }
    await admin().from("hackathon_registrations").upsert({ hackathon_id: hid, user_id: v.id, interests: String(fd.get("interests") || "").slice(0, 500) });
    revalidatePath("/hackathon");
    return "Inscrição registrada! A coordenação vai apoiar a formação das equipes.";
  })(p, fd);
}

export default async function Hackathon() {
  const v = await requireViewer();
  const conn = await db();
  const { data: h } = await conn.from("hackathons").select("*").order("created_at").limit(1).maybeSingle();
  if (!h) return <p className="alert info">O hackathon ainda não foi cadastrado.</p>;
  const [{ data: reg }, { data: teams }] = await Promise.all([
    conn.from("hackathon_registrations").select("*").eq("hackathon_id", h.id).eq("user_id", v.id).maybeSingle(),
    conn.from("projects").select("id,title,stage, project_members(user_id)").eq("hackathon_id", h.id),
  ]);
  const myTeam = (teams || []).find((t: any) => t.project_members.some((m: any) => m.user_id === v.id));
  return (
    <div className="stack">
      <header className="page-head"><p className="eyebrow">Hackathon</p><h1>{h.title}</h1><p className="row"><span className="badge">{label(h.status)}</span><span className="small">{h.starts_at ? fmtLong(h.starts_at) : "Data a definir"} · {h.location || "Local a definir"}</span></p></header>
      <div className="grid g2">
        <section className="card">
          <h2>Regulamento</h2>
          {h.regulation_status !== "aprovado" && <p className="alert warn small">Minuta em elaboração — aguardando aprovação da coordenação.</p>}
          <p style={{ whiteSpace: "pre-wrap" }} className="small">{h.regulation}</p>
        </section>
        <div className="stack">
          <section className="card"><h2>Cronograma</h2><ol>{(h.schedule as any[]).map((s, i) => <li key={i}>{s.title} <span className="small muted">— {s.when}</span></li>)}</ol></section>
          <section className="card"><h2>Infraestrutura e mentorias</h2><p className="small" style={{ whiteSpace: "pre-wrap" }}>{h.infrastructure || "Infraestrutura a definir pela coordenação."}</p><p className="small" style={{ whiteSpace: "pre-wrap" }}>{h.mentoring || "Mentorias a definir."}</p></section>
          <section className="card"><h2>Critérios de avaliação</h2><table><thead><tr><th>Critério</th><th>Peso</th></tr></thead><tbody>{(h.criteria as any[]).map((c) => <tr key={c.id}><td>{c.label}</td><td>{c.weight}%</td></tr>)}</tbody></table></section>
          <section className="card">
            <h2>Inscrição e equipe</h2>
            {myTeam ? <p>Sua equipe: <a href={`/projetos/${myTeam.id}`}>{myTeam.title}</a></p> : reg ? <p className="alert ok small">Você está inscrita. A formação de equipes será informada aqui.</p> : null}
            {v.profile.role === "participante" && h.registration_open && (reg ? (
              <Form action={registerHack} submit="Cancelar inscrição" secondary confirm="Cancelar?"><input type="hidden" name="hackathonId" value={h.id} /><input type="hidden" name="cancel" value="1" /></Form>
            ) : (
              <Form action={registerHack} submit="Inscrever-me"><input type="hidden" name="hackathonId" value={h.id} /><div className="field"><label htmlFor="interests">Interesses e habilidades (ajuda na formação das equipes)</label><input id="interests" name="interests" maxLength={500} /></div></Form>
            ))}
            {!h.registration_open && !reg && <p className="muted">As inscrições ainda não estão abertas.</p>}
          </section>
        </div>
      </div>
      {h.results && <section className="card"><h2>Resultados</h2><p style={{ whiteSpace: "pre-wrap" }}>{h.results}</p></section>}
    </div>
  );
}
