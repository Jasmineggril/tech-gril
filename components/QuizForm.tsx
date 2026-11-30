"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import type { ActionState } from "@/lib/action";

type Q = { id: string; prompt: string; options: string[] };
type Fb = { id: string; correct: boolean; explanation: string; chosen?: number };

export function QuizForm({ action, questions, enrollmentId, retry, disabled }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; questions: Q[]; enrollmentId: string; retry: boolean; disabled: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const result = useRef<HTMLDivElement>(null);
  const fb = (state?.ok ? (state.data as { feedback: Fb[] })?.feedback : null) || null;
  const data = state?.ok ? (state.data as { score: number; passed: boolean }) : null;
  const answered = Object.keys(answers).length;
  const total = questions.length;

  useEffect(() => {
    if (state) { result.current?.scrollIntoView({ behavior: "smooth", block: "center" }); result.current?.focus(); }
  }, [state]);

  return (
    <form action={formAction} className="quiz">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      {retry && <input type="hidden" name="retry" value="1" />}
      <div ref={result} tabIndex={-1} role="status" aria-live="polite" style={{ outline: "none" }}>
        {state && (
          <div className={`alert ${state.ok ? (data?.passed ? "ok" : "warn") : "err"} quiz-result`}>
            {data && <p className="quiz-score"><b>{data.score}</b><span>/100</span></p>}
            <p style={{ margin: 0 }}>{state.message}</p>
            {fb && <p className="small" style={{ margin: ".35rem 0 0" }}>{fb.filter((f) => f.correct).length} de {total} corretas. Veja os comentários em cada questão abaixo.</p>}
          </div>
        )}
      </div>
      {questions.map((q, i) => {
        const f = fb?.find((x) => x.id === q.id);
        return (
          <fieldset key={q.id} className={`quiz-q${f ? (f.correct ? " is-right" : " is-wrong") : ""}`}>
            <legend><span className="quiz-n">{i + 1}</span> {q.prompt}</legend>
            <div className="quiz-opts">
              {q.options.map((o, j) => (
                <label key={j} className={`quiz-opt${answers[q.id] === j ? " picked" : ""}`}>
                  <input type="radio" name={`q${i}`} value={j} required disabled={disabled || pending} onChange={() => setAnswers((a) => ({ ...a, [q.id]: j }))} />
                  <span>{o}</span>
                </label>
              ))}
            </div>
            {f && <p className={`alert small ${f.correct ? "ok" : "warn"}`} style={{ margin: ".6rem 0 0" }}>{f.correct ? "✓ Correta. " : "✗ Ainda não. "}{f.explanation}</p>}
          </fieldset>
        );
      })}
      <div className="quiz-bar">
        <span className="small"><b>{answered}</b> de {total} respondidas</span>
        <div className="progress" style={{ flex: 1 }} aria-hidden="true"><span style={{ width: `${(answered / total) * 100}%` }} /></div>
        <button className="btn" type="submit" disabled={pending || disabled || answered < total} title={answered < total ? "Responda todas as questões" : undefined}>
          {pending ? <><span className="spinner" aria-hidden="true" /> Corrigindo…</> : "Enviar respostas"}
        </button>
      </div>
    </form>
  );
}
