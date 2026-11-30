import { DeleteRecord } from "@/components/DeleteRecord";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";
import { Form } from "@/components/Form";
import { saveSchool, schoolContact } from "../actions";

export const metadata = { title: "Escolas" };
const ST = ["proposta", "em_contato", "confirmada", "em_execucao", "validada", "encerrada"];
const Fields = ({ s }: { s?: any }) => (
  <>
    {s && <input type="hidden" name="id" value={s.id} />}
    <div className="grid g3">
      <div className="field"><label>Nome<input name="name" required defaultValue={s?.name} /></label></div>
      <div className="field"><label>Região administrativa<input name="region" defaultValue={s?.region} /></label></div>
      <div className="field"><label>Etapa de ensino atendida<select name="education_stage" defaultValue={s?.education_stage || ""}><option value="">A definir</option><option value="fundamental_ii">Ensino Fundamental II</option><option value="medio">Ensino Médio</option><option value="fundamental_ii_medio">Fundamental II e Médio</option></select></label></div>
      <div className="field"><label>Situação da parceria<select name="status" defaultValue={s?.status || "proposta"}>{ST.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></label></div>
      <div className="field"><label>Responsável no programa<input name="responsible" defaultValue={s?.responsible} /></label></div>
      <div className="field"><label>Estudantes alcançadas (pessoas únicas)<input name="students_reached" type="number" min={0} defaultValue={s?.students_reached ?? 0} /></label></div>
    </div>
    <div className="grid g2">
      <div className="field"><label>Infraestrutura (laboratório, internet, equipamentos)<textarea name="infrastructure" defaultValue={s?.infrastructure} style={{ minHeight: 60 }} /></label></div>
      <div className="field"><label>Necessidades<textarea name="needs" defaultValue={s?.needs} style={{ minHeight: 60 }} /></label></div>
    </div>
    <div className="field"><label>Observações<textarea name="notes" defaultValue={s?.notes} style={{ minHeight: 50 }} /></label></div>
  </>
);

export default async function Escolas() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [{ data: schools }, { data: contacts }] = await Promise.all([
    conn.from("schools").select("*").order("created_at"),
    conn.from("school_contacts").select("*"), // RLS: somente coordenação
  ]);
  const ok = (schools || []).filter((s) => ["validada", "encerrada"].includes(s.status) && s.students_reached > 0).length;
  return (
    <div className="stack">
      <header className="page-head"><h1>Escolas públicas</h1><p>Meta de referência: 3 escolas. {ok} com ação validada. Cadastros iniciais são propostas, sem parcerias confirmadas. Contatos são restritos à coordenação.</p></header>
      <details className="card"><summary><strong>Nova escola</strong></summary><Form action={saveSchool} submit="Cadastrar" reset><Fields /></Form></details>
      {(schools || []).map((s) => (
        <section key={s.id} className="card">
          <div className="row between"><h2 style={{ margin: 0 }}>{s.name}</h2><span className="badge">{label(s.status)}</span></div>
          <p className="small muted">{s.region || "Região a definir"} · {({ fundamental_ii: "Fundamental II", medio: "Ensino Médio", fundamental_ii_medio: "Fundamental II e Médio" } as Record<string, string>)[s.education_stage] || "etapa a definir"} · responsável: {s.responsible || "—"} · {s.students_reached} estudantes alcançadas · <a href={`/agenda?ver=lista&escola=${s.id}`}>ações desta escola</a> · <a href={`/gestao/relatorios?escola=${s.id}`}>relatório</a></p>
          <details><summary>Contatos (restrito)</summary>
            <ul className="list small">{(contacts || []).filter((c) => c.school_id === s.id).map((c) => <li key={c.id} className="row between"><span>{c.name} ({c.role}) · {c.email} · {c.phone}</span><Form action={schoolContact} submit="Remover" secondary inline><input type="hidden" name="remove" value={c.id} /></Form></li>)}</ul>
            <Form action={schoolContact} submit="Adicionar contato" reset><input type="hidden" name="schoolId" value={s.id} />
              <div className="grid g4"><div><label>Nome<input name="name" required /></label></div><div><label>Cargo<input name="role" /></label></div><div><label>E-mail<input name="email" type="email" /></label></div><div><label>Telefone<input name="phone" /></label></div></div></Form>
          </details>
          <details><summary>Editar</summary><Form action={saveSchool}><Fields s={s} /></Form></details>
          <DeleteRecord kind="escola" id={s.id} name={s.name} />
        </section>
      ))}
    </div>
  );
}
