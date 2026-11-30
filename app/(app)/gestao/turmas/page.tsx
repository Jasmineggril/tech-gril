import { DeleteRecord } from "@/components/DeleteRecord";
import { revalidatePath } from "next/cache";
import { requireViewer, actor } from "@/lib/auth";
import { admin, db } from "@/lib/db";
import { act, type ActionState } from "@/lib/action";
import { audit, notify } from "@/lib/ops";
import { label, dateField } from "@/lib/format";
import { Form } from "@/components/Form";

export const metadata = { title: "Turmas" };

async function saveCohort(p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd) => {
    const v = await actor(["coordenacao"]);
    const id = String(fd.get("id") || "");
    const row = {
      name: String(fd.get("name") || "").trim().slice(0, 160), description: String(fd.get("description") || "").slice(0, 2000),
      modality: String(fd.get("modality") || "presencial"), status: String(fd.get("status") || "planejada"),
      school_id: String(fd.get("school_id") || "") || null, starts_on: dateField(fd.get("starts_on"), "Início"), ends_on: dateField(fd.get("ends_on"), "Fim"),
      rules: String(fd.get("rules") || "").slice(0, 4000),
    };
    if (row.name.length < 2) throw new Error("Informe o nome da turma.");
    const svc = admin();
    const r = id ? await svc.from("cohorts").update(row).eq("id", id).select("id").single() : await svc.from("cohorts").insert(row).select("id").single();
    if (r.error) throw new Error("Não foi possível salvar: verifique os campos.");
    await audit(v.id, id ? "turma_editada" : "turma_criada", "cohorts", r.data.id, row);
    revalidatePath("/gestao/turmas");
    return "Turma salva.";
  })(p, fd);
}

async function members(p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd) => {
    const v = await actor(["coordenacao"]);
    const cohort_id = String(fd.get("cohortId"));
    const user_id = String(fd.get("userId"));
    const svc = admin();
    if (fd.get("remove") === "1") {
      await svc.from("cohort_members").delete().eq("cohort_id", cohort_id).eq("user_id", user_id);
      await audit(v.id, "membro_removido", "cohort_members", cohort_id, { user_id });
    } else {
      const { data: prof } = await svc.from("profiles").select("role,status").eq("id", user_id).single();
      if (!prof || prof.status !== "aprovada") throw new Error("Somente pessoas aprovadas podem entrar em turmas.");
      const member_role = prof.role === "participante" ? "participante" : "mentora";
      await svc.from("cohort_members").upsert({ cohort_id, user_id, member_role });
      // Matrículas existentes passam a ser acompanhadas por esta turma
      if (member_role === "participante") await svc.from("enrollments").update({ cohort_id }).eq("user_id", user_id).is("cohort_id", null);
      await audit(v.id, "membro_adicionado", "cohort_members", cohort_id, { user_id, member_role });
      await notify([user_id], "Você foi incluída em uma turma", "", `/turma/${cohort_id}`);
    }
    revalidatePath("/gestao/turmas");
    return "Turma atualizada.";
  })(p, fd);
}

const Fields = ({ c, schools }: { c?: any; schools: any[] }) => (
  <>
    {c && <input type="hidden" name="id" value={c.id} />}
    <div className="grid g2">
      <div className="field"><label>Nome<input name="name" required defaultValue={c?.name} /></label></div>
      <div className="field"><label>Modalidade<select name="modality" defaultValue={c?.modality || "presencial"}><option value="presencial">Presencial</option><option value="online">On-line</option><option value="hibrida">Híbrida</option></select></label></div>
      <div className="field"><label>Situação<select name="status" defaultValue={c?.status || "planejada"}>{["planejada", "confirmada", "em_execucao", "encerrada", "validada"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label></div>
      <div className="field"><label>Escola (opcional)<select name="school_id" defaultValue={c?.school_id || ""}><option value="">—</option>{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div>
      <div className="field"><label>Início<input type="date" name="starts_on" defaultValue={c?.starts_on || ""} /></label></div>
      <div className="field"><label>Fim<input type="date" name="ends_on" defaultValue={c?.ends_on || ""} /></label></div>
    </div>
    <div className="field"><label>Descrição<textarea name="description" defaultValue={c?.description} style={{ minHeight: 60 }} /></label></div>
    <div className="field"><label>Combinados específicos da turma<textarea name="rules" defaultValue={c?.rules} style={{ minHeight: 60 }} /></label></div>
  </>
);

export default async function Turmas() {
  await requireViewer({ roles: ["coordenacao"] });
  const conn = await db();
  const [{ data: cohorts }, { data: people }, { data: schools }] = await Promise.all([
    conn.from("cohorts").select("*, cohort_members(user_id,member_role,profiles(full_name))").order("created_at"),
    conn.from("profiles").select("id,full_name,role").eq("status", "aprovada").order("full_name"),
    conn.from("schools").select("id,name"),
  ]);
  return (
    <div className="stack">
      <header className="page-head"><h1>Turmas</h1><p>Mentoras veem somente participantes das turmas a que estão atribuídas.</p></header>
      <section className="card"><h2>Nova turma</h2><Form action={saveCohort} submit="Criar turma" reset><Fields schools={schools || []} /></Form></section>
      {(cohorts || []).map((c: any) => (
        <section key={c.id} className="card">
          <div className="row between"><h2 style={{ margin: 0 }}>{c.name}</h2><span className="badge">{label(c.status)}</span></div>
          <ul className="list">{c.cohort_members.map((m: any) => (
            <li key={m.user_id} className="row between"><span>{m.profiles?.full_name} <span className="badge outline">{m.member_role}</span></span>
              <Form action={members} submit="Remover" secondary inline confirm="Remover da turma?"><input type="hidden" name="cohortId" value={c.id} /><input type="hidden" name="userId" value={m.user_id} /><input type="hidden" name="remove" value="1" /></Form></li>
          ))}</ul>
          <Form action={members} submit="Adicionar à turma" inline>
            <input type="hidden" name="cohortId" value={c.id} />
            <select name="userId" aria-label="Pessoa" required defaultValue="">{[<option key="" value="" disabled>Selecione uma pessoa</option>, ...(people || []).filter((p) => !c.cohort_members.some((m: any) => m.user_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({label(p.role)})</option>)]}</select>
          </Form>
          <details><summary>Editar turma</summary><Form action={saveCohort}><Fields c={c} schools={schools || []} /></Form></details>
          <DeleteRecord kind="turma" id={c.id} name={c.name} />
        </section>
      ))}
    </div>
  );
}
