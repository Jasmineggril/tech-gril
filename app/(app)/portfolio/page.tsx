import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";
import { Form } from "@/components/Form";
import { removeItem, saveItem } from "./actions";

export const metadata = { title: "Portfólio" };

function Fields({ it }: { it?: any }) {
  const p = it?.id || "novo";
  return (
    <>
      {it && <input type="hidden" name="id" value={it.id} />}
      <div className="grid g2">
        <div className="field"><label htmlFor={`t-${p}`}>Título</label><input id={`t-${p}`} name="title" required defaultValue={it?.title} /></div>
        <div className="field"><label htmlFor={`k-${p}`}>Tipo</label><select id={`k-${p}`} name="kind" defaultValue={it?.kind || "projeto"}><option value="projeto">Projeto</option><option value="codigo">Código</option><option value="pagina">Página</option><option value="apresentacao">Apresentação</option><option value="outro">Outro</option></select></div>
      </div>
      <div className="field"><label htmlFor={`d-${p}`}>Descrição</label><textarea id={`d-${p}`} name="description" defaultValue={it?.description} style={{ minHeight: 70 }} /></div>
      <div className="field"><label htmlFor={`l-${p}`}>Link (https://)</label><input id={`l-${p}`} name="link_url" type="url" defaultValue={it?.link_url} /></div>
      <div className="field"><label htmlFor={`c-${p}`}>Código (opcional)</label><textarea id={`c-${p}`} name="code" defaultValue={it?.code} style={{ fontFamily: "monospace", minHeight: 80 }} /></div>
      <div className="field"><label htmlFor={`s-${p}`}>Competências (separadas por vírgula)</label><input id={`s-${p}`} name="competencies" defaultValue={(it?.competencies || []).join(", ")} /></div>
      <div className="field"><label htmlFor={`v-${p}`}>Quem pode ver</label>
        <select id={`v-${p}`} name="visibility" defaultValue={it?.visibility === "externo_autorizado" ? "externo_solicitado" : it?.visibility || "privado"}>
          <option value="privado">Somente eu e a equipe do programa</option><option value="equipe">Minha turma</option><option value="externo_solicitado">Solicitar divulgação externa (exige autorização e aprovação)</option>
        </select></div>
    </>
  );
}

export default async function Portfolio() {
  const v = await requireViewer();
  const conn = await db();
  const { data } = await conn.from("portfolio_items").select("*").eq("user_id", v.id).order("updated_at", { ascending: false });
  return (
    <div className="stack">
      <header className="page-head"><h1>Meu portfólio</h1><p>Projetos, códigos, páginas, apresentações e competências. Você controla quem vê cada trabalho. Nada é divulgado fora da plataforma sem sua autorização e aprovação da coordenação.</p></header>
      <section className="card"><h2>Adicionar trabalho</h2><Form action={saveItem} submit="Adicionar ao portfólio" reset><Fields /></Form></section>
      {(data || []).map((it) => (
        <section key={it.id} className="card">
          <div className="row between"><h2 style={{ margin: 0 }}>{it.title}</h2><span className={`badge ${it.visibility === "externo_autorizado" ? "ok" : "outline"}`}>{label(it.visibility)}</span></div>
          <p className="row">{it.competencies.map((c: string) => <span key={c} className="badge">{c}</span>)}</p>
          {it.feedback && <p className="alert info small"><strong>Feedback da equipe:</strong> {it.feedback}</p>}
          <details><summary>Editar</summary><Form action={saveItem}><Fields it={it} /></Form><Form action={removeItem} submit="Remover" secondary inline confirm="Remover este item?"><input type="hidden" name="id" value={it.id} /></Form></details>
        </section>
      ))}
    </div>
  );
}
