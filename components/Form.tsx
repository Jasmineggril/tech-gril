"use client";
import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";
import { flash } from "./Flash";

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submit?: string;
  pending?: string;
  className?: string;
  reset?: boolean;
  confirm?: string;
  secondary?: boolean;
  inline?: boolean;
};

/** Formulário com confirmação visual (aria-live) do resultado salvo no servidor. */
export function Form({ action, children, submit = "Salvar", pending = "Salvando…", className, reset, confirm, secondary, inline }: Props) {
  const [state, formAction, isPending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const r = await action(prev, fd);
    if (r) flash(r.message, r.ok);
    return r;
  }, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && reset) ref.current?.reset();
  }, [state, reset]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <div className={inline ? "row" : "row"} style={{ marginTop: inline ? 0 : ".5rem" }}>
        <button className={`btn${secondary ? " secondary" : ""}${inline ? " small" : ""}`} type="submit" disabled={isPending}>
          {isPending ? <><span className="spinner" aria-hidden="true" /> {pending}</> : submit}
        </button>
        <span role="status" aria-live="polite" className="small">
          {state && (
            <span className={`badge ${state.ok ? "ok" : "err"}`} style={{ whiteSpace: "normal" }}>
              {state.ok ? "✓ " : "⚠ "}
              {state.message}
            </span>
          )}
        </span>
      </div>
      {state?.ok && (state.data as { link?: string } | undefined)?.link && (
        <div className="field" style={{ marginTop: ".5rem" }}>
          <label htmlFor="gen-link">Link gerado</label>
          <div className="row">
            <input id="gen-link" readOnly value={(state.data as { link: string }).link} onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 0 }} />
            <button type="button" className="btn secondary small" onClick={() => navigator.clipboard?.writeText((state.data as { link: string }).link)}>Copiar</button>
          </div>
        </div>
      )}
    </form>
  );
}
