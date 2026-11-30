"use client";
import { useActionState } from "react";
import type { ActionState } from "@/lib/action";

export function StudyAssistant({ action, enrollmentId, lessonId }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; enrollmentId: string; lessonId: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const answer = state?.ok ? (state.data as { answer?: string })?.answer : null;
  return (
    <form action={formAction} className="ai-box">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <input type="hidden" name="lessonId" value={lessonId} />
      <p style={{ margin: "0 0 .5rem" }}><strong>✨ Assistente de estudos (IA)</strong> <span className="small muted">— explica o conteúdo desta aula, sem dar respostas prontas.</span></p>
      <label className="sr-only" htmlFor="ai-q">Pergunta para a assistente</label>
      <textarea id="ai-q" name="question" required minLength={5} maxLength={1200} style={{ minHeight: 70 }} placeholder="Ex.: Não entendi a diferença entre entrada e saída. Pode explicar com outro exemplo?" />
      <div className="row" style={{ marginTop: ".5rem" }}>
        <button className="btn secondary small" type="submit" disabled={pending}>{pending ? <><span className="spinner" aria-hidden="true" /> Pensando…</> : "Perguntar à assistente"}</button>
      </div>
      <div role="status" aria-live="polite">
        {state && !state.ok && <p className="alert warn small" style={{ marginTop: ".75rem" }}>{state.message}</p>}
        {answer && <div className="ai-answer">{answer}</div>}
        {answer && <p className="small muted" style={{ margin: ".4rem 0 0" }}>Resposta gerada por inteligência artificial: pode conter erros. Confira com o material da aula e com a equipe.</p>}
      </div>
    </form>
  );
}
