import "server-only";
import { admin } from "./db";

export type Filters = { from?: string; to?: string; cohort?: string; school?: string; course?: string; project?: string; program?: string };

const inRange = (iso: string | null | undefined, f: Filters) => {
  if (!iso) return !f.from && !f.to;
  const d = iso.slice(0, 10);
  return (!f.from || d >= f.from) && (!f.to || d <= f.to);
};

/** Relatório consolidado. Chamar somente após verificar papel de coordenação. */
export async function buildReport(f: Filters) {
  const svc = admin();
  const program = f.program || "techgirl";
  const [{ data: events }, { data: regs }, { data: profiles }, { data: ens }, { data: members }, { data: projects }, { data: pm }, { data: schools }, { data: certs }, { data: subs }, { data: goals }] = await Promise.all([
    svc.from("events").select("*").eq("program_id", program),
    svc.from("event_registrations").select("*"),
    svc.from("profiles").select("id,full_name,audience,role,status,program_id").eq("program_id", program),
    svc.from("enrollments").select("*"),
    svc.from("cohort_members").select("*"),
    svc.from("projects").select("*").eq("program_id", program),
    svc.from("project_members").select("*"),
    svc.from("schools").select("*").eq("program_id", program),
    svc.from("certification_requests").select("*"),
    svc.from("submissions").select("id,user_id,enrollment_id,project_id,status,created_at,reviewed_at"),
    svc.from("program_goals").select("*").eq("program_id", program).order("sort"),
  ]);
  const progIds = new Set((profiles || []).map((p) => p.id));
  const cohortUsers = f.cohort ? new Set((members || []).filter((m) => m.cohort_id === f.cohort).map((m) => m.user_id)) : null;
  const projectUsers = f.project ? new Set((pm || []).filter((m) => m.project_id === f.project).map((m) => m.user_id)) : null;
  const userOk = (u: string) => progIds.has(u) && (!cohortUsers || cohortUsers.has(u)) && (!projectUsers || projectUsers.has(u));

  const evs = (events || []).filter((e) => inRange(e.starts_at, f) || (!e.starts_at && !f.from && !f.to))
    .filter((e) => (!f.cohort || e.cohort_id === f.cohort) && (!f.school || e.school_id === f.school));
  const evIds = new Set(evs.map((e) => e.id));
  const evRegs = (regs || []).filter((r) => evIds.has(r.event_id) && userOk(r.user_id));
  const activities = evs.map((e) => {
    const rs = evRegs.filter((r) => r.event_id === e.id);
    const present = rs.filter((r) => r.status === "presente");
    return {
      atividade: e.title, tipo: e.type, situacao: e.status, data: e.starts_at || "", conta_meta: e.counts_for_goal ? "sim" : "não",
      inscritas: rs.filter((r) => r.status !== "cancelada").length, presentes: present.length,
      horas_previstas: +(e.duration_min / 60).toFixed(1),
      horas_registradas: +(present.reduce((a, r) => a + r.attended_minutes, 0) / 60).toFixed(1),
      horas_validadas: +(present.filter((r) => r.validated_at).reduce((a, r) => a + r.attended_minutes, 0) / 60).toFixed(1),
    };
  });
  const goalEvs = evs.filter((e) => e.counts_for_goal && ["oficina", "mentoria", "palestra"].includes(e.type));
  const ens2 = (ens || []).filter((e) => userOk(e.user_id) && (!f.course || e.course_id === f.course) && inRange(e.created_at, { from: undefined, to: f.to }));
  // Pessoas únicas: presença em atividade OU matrícula em curso OU integrante de projeto (contadas uma única vez)
  const people = new Set<string>();
  evRegs.filter((r) => r.status === "presente").forEach((r) => people.add(r.user_id));
  ens2.forEach((e) => people.add(e.user_id));
  (pm || []).filter((m) => userOk(m.user_id) && (!f.project || m.project_id === f.project)).forEach((m) => people.add(m.user_id));
  const audienceOf = new Map((profiles || []).map((p) => [p.id, p.audience]));
  const participants = [...people].filter((u) => (profiles || []).find((p) => p.id === u)?.role === "participante");
  const uniq = {
    total: participants.length,
    universitaria: participants.filter((u) => audienceOf.get(u) === "universitaria").length,
    educacao_basica: participants.filter((u) => audienceOf.get(u) === "educacao_basica").length,
    comunidade: participants.filter((u) => audienceOf.get(u) === "comunidade").length,
  };
  const hoursByPerson = participants.map((u) => {
    const rs = evRegs.filter((r) => r.user_id === u && r.status === "presente");
    return {
      participante: (profiles || []).find((p) => p.id === u)?.full_name || u, vinculo: audienceOf.get(u) || "",
      atividades_presentes: rs.length,
      horas_previstas: +(rs.reduce((a, r) => a + (evs.find((e) => e.id === r.event_id)?.duration_min || 0), 0) / 60).toFixed(1),
      horas_registradas: +(rs.reduce((a, r) => a + r.attended_minutes, 0) / 60).toFixed(1),
      horas_validadas: +(rs.filter((r) => r.validated_at).reduce((a, r) => a + r.attended_minutes, 0) / 60).toFixed(1),
      cursos_concluidos: ens2.filter((e) => e.user_id === u && e.status !== "em_andamento").length,
    };
  });
  const courses = Object.values(ens2.reduce((acc: Record<string, any>, e) => {
    const a = (acc[e.course_id] ||= { curso: e.course_id, matriculas: 0, em_andamento: 0, requisitos_cumpridos: 0, finalizados: 0, media_melhor_nota: 0 });
    a.matriculas++; a[e.status]++; a.media_melhor_nota += e.best_score; return acc;
  }, {})).map((a: any) => ({ ...a, media_melhor_nota: a.matriculas ? Math.round(a.media_melhor_nota / a.matriculas) : 0 }));
  const prj = (projects || []).filter((p) => (!f.project || p.id === f.project) && (!f.cohort || p.cohort_id === f.cohort));
  const enIds = new Set(ens2.map((e) => e.id));
  const certList = (certs || []).filter((c) => enIds.has(c.enrollment_id));
  const subsList = (subs || []).filter((s) => userOk(s.user_id) && inRange(s.created_at, f));
  const sch = (schools || []).filter((s) => !f.school || s.id === f.school);
  const count = <T,>(xs: T[], k: (x: T) => string) => xs.reduce((a: Record<string, number>, x) => ((a[k(x)] = (a[k(x)] || 0) + 1), a), {});
  return {
    filters: f, generatedAt: new Date().toISOString(), goals: goals || [], uniq, activities, hoursByPerson, courses,
    activityStatus: count(goalEvs, (e) => e.status),
    projects: prj.map((p) => ({ projeto: p.title, etapa: p.stage, situacao: p.status, integrantes: (pm || []).filter((m) => m.project_id === p.id).length, apresentacao: p.final_presentation_url ? "sim" : "não" })),
    projectStatus: count(prj, (p) => p.status),
    schools: sch.map((s) => ({ escola: s.name, regiao: s.region, situacao: s.status, estudantes_alcancadas: s.students_reached, responsavel: s.responsible })),
    certStatus: count(certList, (c) => c.status),
    deliveries: { entregues: subsList.length, corrigidas: subsList.filter((s) => s.status === "corrigida").length, refazer: subsList.filter((s) => s.status === "refazer").length, aguardando: subsList.filter((s) => ["entregue", "em_correcao"].includes(s.status)).length },
    hackathon: evs.filter((e) => e.type === "hackathon").length,
  };
}
