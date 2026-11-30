import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";
import { TRAIL_ORDER } from "@/lib/recommend";
import { enroll } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";
import { learningState } from "@/lib/dashboard";
import { recommend } from "@/lib/recommend";

export const metadata = { title: "Cursos e trilhas" };

const AUD: Record<string, string> = { fundamental_ii: "Ensino Fundamental II", medio: "Ensino Médio", universitaria: "Graduação", comunidade: "Professoras e comunidade" };

export default async function Cursos({ searchParams }: { searchParams: Promise<{ etapa?: string }> }) {
  const etapa = (await searchParams).etapa || "";
  const v = await requireViewer();
  const conn = await db();
  const [{ data: courses }, { data: versions }, { data: mine }] = await Promise.all([
    conn.from("courses").select("*").order("sort"),
    conn.from("course_versions").select("course_id,version,status,hours,hours_status,content"),
    conn.from("enrollments").select("*").eq("user_id", v.id),
  ]);
  const byCourse = new Map((mine || []).map((e) => [e.course_id, e]));
  const [states, { data: diag }] = await Promise.all([learningState(v.id), conn.from("diagnostics").select("knowledge").eq("user_id", v.id).eq("phase", "inicial").maybeSingle()]);
  const pct = new Map(states.map((s) => [s.id, s.pct]));
  const rec = new Set(recommend((diag?.knowledge as Record<string, number>) || null, (courses || []).filter((c) => c.published_version && !byCourse.has(c.id)).map((c) => c.id)));
  const order = TRAIL_ORDER.map(([id]) => id);
  const list = (courses || [])
    .map((c) => {
      const e = byCourse.get(c.id);
      const ver = (versions || []).find((x) => x.course_id === c.id && x.version === (e?.course_version ?? c.published_version));
      return { c, e, ver };
    })
    .filter((x) => x.ver && (x.e || x.c.published_version))
    .filter((x) => !etapa || (x.c.audiences || []).includes(etapa))
    .sort((a, b) => order.indexOf(a.c.id) - order.indexOf(b.c.id));
  const staffOnly = (courses || []).filter((c) => !c.published_version).length;
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Cursos e trilhas</h1>
        <p>Trilhas de cidadania e segurança digital, pensamento computacional, lógica, HTML/CSS, JavaScript, Python, Git/GitHub, inteligência artificial e computação em nuvem.</p>
      </header>
      {v.profile.role !== "participante" && staffOnly > 0 && (
        <p className="alert info">{staffOnly} curso(s) aguardam revisão pedagógica e não aparecem para as participantes. Veja em <a href="/gestao/cursos">Cursos e revisão</a>.</p>
      )}
      <nav className="tabs" aria-label="Filtrar por etapa de ensino">
        <a href="/cursos" aria-current={!etapa ? "page" : undefined}>Todas as etapas</a>
        {Object.entries(AUD).map(([k, l]) => <a key={k} href={`/cursos?etapa=${k}`} aria-current={etapa === k ? "page" : undefined}>{l}</a>)}
      </nav>
      <div className="grid g2">
        {list.map(({ c, e, ver }) => (
          <article key={c.id} className="card">
            <p className="eyebrow">{c.track}</p>
            <h2 style={{ fontSize: "1.15rem" }}><a href={`/cursos/${c.id}`}>{c.title}</a></h2>
            <p className="small">{ver!.content.summary}</p>
            <p className="row small">
              <span className="badge outline">{ver!.content.level}</span>
              {(c.audiences || []).length > 0 && <span className="badge outline">Para: {(c.audiences || []).map((a: string) => AUD[a]?.replace("Ensino ", "")).join(", ")}</span>}
              <span className="badge outline">{Number(ver!.hours)} h {ver!.hours_status === "proposta" ? "(proposta)" : ""}</span>
              {e ? <span className={`badge ${e.status === "em_andamento" ? "info" : "ok"}`}>{label(e.status)}</span> : null}
              {!e && rec.has(c.id) && <span className="badge warn">★ Recomendado para você</span>}
            </p>
            {e && <div className="progress" role="progressbar" aria-valuenow={pct.get(c.id) || 0} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso em ${c.title}`} style={{ margin: "0 0 .75rem" }}><span style={{ width: `${pct.get(c.id) || 0}%` }} /></div>}
            {e ? (
              <a className="btn secondary small" href={`/cursos/${c.id}${e.last_lesson_id ? `/aula/${e.last_lesson_id}` : ""}`}>{e.last_lesson_id ? "Continuar de onde parei" : "Abrir curso"}</a>
            ) : (
              <form action={enroll as unknown as (fd: FormData) => void}>
                <input type="hidden" name="courseId" value={c.id} />
                <SubmitButton className="btn small" pending="Matriculando…">Matricular-me</SubmitButton>
              </form>
            )}
          </article>
        ))}
      </div>
      {!list.length && <p className="alert info">Ainda não há cursos publicados. A coordenação está preparando os conteúdos.</p>}
    </div>
  );
}
