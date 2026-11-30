import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Notificações" };

async function markAll() {
  "use server";
  const conn = await db();
  if (!conn.uid) return;
  await conn.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", conn.uid).is("read_at", null);
  revalidatePath("/", "layout");
}

export default async function Notificacoes() {
  const v = await requireViewer();
  const conn = await db();
  const { data } = await conn.from("notifications").select("*").eq("user_id", v.id).order("created_at", { ascending: false }).limit(500);
  return (
    <div className="stack" style={{ maxWidth: 820 }}>
      <header className="page-head row between"><h1>Notificações</h1><form action={markAll}><SubmitButton className="btn secondary small" pending="Marcando…">Marcar todas como lidas</SubmitButton></form></header>
      <p className="small muted">Avisos internos da plataforma. Envio por e-mail depende de configuração da coordenação e da sua autorização no perfil.</p>
      <ul className="list card">
        {(data || []).map((n) => (
          <li key={n.id}>
            <div className="row between"><a href={n.link || "#"}><strong>{n.title}</strong></a>{!n.read_at && <span className="badge info">Nova</span>}</div>
            {n.body && <p className="small" style={{ margin: 0 }}>{n.body}</p>}
            <span className="small muted">{fmtDateTime(n.created_at)}</span>
          </li>
        ))}
        {!data?.length && <li className="muted">Nenhuma notificação.</li>}
      </ul>
    </div>
  );
}
