import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { Form } from "@/components/Form";
import { Pager, pageOf } from "@/components/Pager";
import { TRASH } from "@/lib/trash";
import { restoreRecord } from "./actions";

export const metadata = { title: "Lixeira" };
const SIZE = 50;

export default async function Lixeira({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await requireViewer({ roles: ["coordenacao"] });
  const page = pageOf((await searchParams).pagina);
  const conn = await db();
  const { data, count } = await conn.from("deleted_records").select("id,entity,label,deleted_at,restored_at,deleted_by", { count: "exact" }).order("deleted_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  const ids = [...new Set((data || []).map((t) => t.deleted_by).filter(Boolean))];
  const { data: who } = ids.length ? await conn.from("profiles").select("id,full_name").in("id", ids) : { data: [] as { id: string; full_name: string }[] };
  const nameOf = (id: string) => (who || []).find((p) => p.id === id)?.full_name || "—";
  return (
    <div className="stack">
      <header className="page-head"><h1>Lixeira</h1><p>Cópias integrais dos registros excluídos pela administração, com autora e data. Registros que fazem parte do histórico (validados, com presença, membros ou entregas) não podem ser excluídos: arquive ou encerre. Além desta lixeira, o banco Neon permite restauração para um instante anterior.</p></header>
      <section className="card">
        <ul className="list">{(data || []).map((t: any) => (
          <li key={t.id} className="row between">
            <span><strong>{TRASH[t.entity]?.title || t.entity}</strong>: {t.label || "—"}<br /><span className="small muted">Excluído em {fmtDateTime(t.deleted_at)} por {nameOf(t.deleted_by)}{t.restored_at ? ` · restaurado em ${fmtDateTime(t.restored_at)}` : ""}</span></span>
            {!t.restored_at && t.entity !== "convite" && <Form action={restoreRecord} submit="Restaurar" secondary inline><input type="hidden" name="id" value={t.id} /></Form>}
          </li>
        ))}{!data?.length && <li className="muted">A lixeira está vazia.</li>}</ul>
        <Pager page={page} total={count || 0} size={SIZE} path="/gestao/lixeira" />
      </section>
    </div>
  );
}
