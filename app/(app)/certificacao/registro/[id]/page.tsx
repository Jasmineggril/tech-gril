import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { LogoFull } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { PROGRAM_NAME } from "@/components/Program";

export const metadata = { title: "Registro interno" };

export default async function Registro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireViewer();
  const conn = await db(); // RLS: própria participante, mentora da turma ou coordenação
  const { data: e } = await conn.from("enrollments").select("*, courses(title), profiles(full_name,social_name)").eq("id", id).maybeSingle();
  // Como na versão anterior: o registro só existe depois da conclusão dos requisitos.
  if (!e || e.status === "em_andamento") notFound();
  const { data: ver } = await conn.from("course_versions").select("hours,hours_status,passing_score,content").eq("course_id", e.course_id).eq("version", e.course_version).single();
  const { count: lessonsDone } = await conn.from("lesson_progress").select("*", { count: "exact", head: true }).eq("enrollment_id", id).eq("status", "concluida");
  const lessonsTotal = ((ver?.content as any)?.modules || []).reduce((a: number, m: any) => a + m.lessons.length, 0);
  const { data: req } = await conn.from("certification_requests").select("status").eq("enrollment_id", id).maybeSingle();
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="no-print row between"><a href="/certificacao">← Certificação</a><PrintButton /></div>
      <section className="internal-record">
        <p className="alert warn"><strong>REGISTRO INTERNO DA PLATAFORMA — SEM VALIDADE INSTITUCIONAL.</strong> Este documento não é certificado, não possui assinatura institucional e não reconhece carga horária. O certificado oficial é emitido somente pela UnDF, conforme o fluxo institucional.</p>
        <div style={{ margin: "1rem 0" }}><LogoFull /></div>
        <p className="small muted" style={{ textAlign: "center" }}>{PROGRAM_NAME}</p>
        <h1 style={{ textAlign: "center", fontSize: "1.3rem" }}>Registro de conclusão de requisitos</h1>
        <dl>
          <dt><strong>Participante</strong></dt><dd>{(e as any).profiles?.full_name}</dd>
          <dt><strong>Curso</strong></dt><dd>{(e as any).courses?.title} (versão {e.course_version})</dd>
          <dt><strong>Situação</strong></dt><dd>{label(e.status)} · requisitos cumpridos em {fmtDateTime(e.requirements_met_at)}</dd>
          <dt><strong>Carga horária</strong></dt><dd>{Number(ver?.hours)} h — {ver?.hours_status === "proposta" ? "PROPOSTA, não validada" : "aprovada pela coordenação do programa"} (não equivale a reconhecimento institucional)</dd>
          <dt><strong>Aulas registradas</strong></dt><dd>{lessonsDone ?? 0} de {lessonsTotal} (registro autodeclarado pela participante)</dd>
          <dt><strong>Melhor nota no questionário</strong></dt><dd>{e.best_score} (mínimo {ver?.passing_score})</dd>
          <dt><strong>Solicitação de certificação</strong></dt><dd>{req ? label(req.status) : "Não solicitada"}</dd>
        </dl>
        <p className="small">A conclusão técnica e este registro não representam atestado institucional de frequência nem concessão de carga horária. A certificação oficial das atividades de extensão depende dos procedimentos da universidade e é emitida pela PROEXTC/UnDF.</p>
        <p className="small muted">Gerado em {fmtDateTime(new Date().toISOString())} · registro interno {e.id} · consulta restrita à participante e à equipe autorizada do programa.</p>
      </section>
    </div>
  );
}
