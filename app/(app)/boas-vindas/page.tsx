import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { ProgramIntro, Team, CRITERIA_TEXT } from "@/components/Program";
import { DiagnosticFields } from "@/components/DiagnosticForm";
import { Form } from "@/components/Form";
import { SubmitButton } from "@/components/SubmitButton";
import { RULES } from "@/lib/docs";
import { recommend } from "@/lib/recommend";
import { acceptRules, finishOnboarding, saveDiagnostic } from "./actions";

export const metadata = { title: "Boas-vindas" };
const STEPS = ["O programa e as regras", "Diagnóstico inicial", "Como navegar e sua trilha", "Tudo pronto"];

export default async function BoasVindas({ searchParams }: { searchParams: Promise<{ etapa?: string }> }) {
  const v = await requireViewer({ allowOnboarding: true });
  const conn = await db();
  const { data: diag } = await conn.from("diagnostics").select("knowledge").eq("user_id", v.id).eq("phase", "inicial").maybeSingle();
  const want = Number((await searchParams).etapa || 0);
  const maxStep = !v.profile.rules_accepted_at ? 1 : !diag ? 2 : 4;
  const step = Math.min(Math.max(want || maxStep, 1), maxStep);
  const { data: courses } = await conn.from("courses").select("id,title,published_version").not("published_version", "is", null);
  const rec = recommend((diag?.knowledge as Record<string, number>) || null, (courses || []).map((c) => c.id));
  const titles = Object.fromEntries((courses || []).map((c) => [c.id, c.title]));

  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <header className="page-head">
        <p className="eyebrow">Jornada de boas-vindas</p>
        <h1>Que bom ter você aqui, {v.name.split(" ")[0]}!</h1>
      </header>
      <ol className="steps" aria-label="Etapas do acolhimento">
        {STEPS.map((s, i) => (
          <li key={s} className={i + 1 < step ? "done" : i + 1 === step ? "current" : ""} aria-current={i + 1 === step ? "step" : undefined}>
            <span className="dot">{i + 1 < step ? "✓" : i + 1}</span> {s}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className="card stack">
          <ProgramIntro />
          <h2>Quem faz o programa</h2>
          <Team />
          <h2>Regras de participação</h2>
          <ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
          <form action={acceptRules}><SubmitButton pending="Salvando…">Li e concordo com as regras — continuar</SubmitButton></form>
        </section>
      )}

      {step === 2 && (
        <section className="card">
          <h2>Diagnóstico inicial</h2>
          <p>Leva uns 5 minutos. Suas respostas individuais ficam visíveis só para você; a equipe vê apenas resultados agregados. As condições de acesso ajudam a equipe a oferecer apoio.</p>
          <Form action={saveDiagnostic} submit="Salvar e continuar">
            <DiagnosticFields phase="inicial" />
          </Form>
        </section>
      )}

      {step >= 3 && (
        <>
          <section className="card">
            <h2>Como navegar</h2>
            <ul>
              <li><strong>O que fazer agora</strong> (painel): mostra a próxima aula, as entregas pendentes, os feedbacks e os encontros.</li>
              <li><strong>Cursos e trilhas</strong>: suas aulas, exercícios, questionários e atividades práticas. O progresso fica salvo automaticamente — continue de onde parou, em qualquer dispositivo.</li>
              <li><strong>Agenda</strong>: oficinas, mentorias e palestras, com inscrição.</li>
              <li><strong>Mentorias</strong> e <strong>Minha turma</strong>: tire dúvidas e converse com a turma.</li>
              <li><strong>Laboratório</strong>: teste HTML, CSS, JavaScript e Python com segurança no navegador.</li>
              <li><strong>Portfólio</strong>: guarde seus projetos; você decide quem vê.</li>
            </ul>
            <p className="small muted">Pouca internet? As aulas são leves e podem ser impressas (Ctrl+P). Você pode fazer as atividades no papel ou offline e enviar depois — o rascunho fica salvo.</p>
          </section>
          <section className="card">
            <h2>Sua trilha inicial recomendada</h2>
            {rec.length ? (
              <ol>{rec.map((id) => <li key={id}><a href={`/cursos/${id}`}>{titles[id]}</a></li>)}</ol>
            ) : <p>Os cursos estão sendo preparados pela coordenação. Você será avisada quando estiverem disponíveis.</p>}
          </section>
          <section className="card">
            <h2>Critérios de conclusão</h2>
            <ul>{CRITERIA_TEXT.map((c) => <li key={c}>{c}</li>)}</ul>
          </section>
          <section className="card">
            <h2>Precisa de ajuda?</h2>
            <p>Use <a href="/ajuda">Pedir ajuda</a> para falar com a equipe ou comunicar, de forma reservada, dificuldades ou situações de desrespeito. Para dúvidas de conteúdo, pergunte na própria aula ou solicite uma <a href="/mentorias">mentoria</a>.</p>
            <form action={finishOnboarding}><SubmitButton pending="Preparando seu painel…">Começar minha jornada</SubmitButton></form>
          </section>
        </>
      )}
    </div>
  );
}
