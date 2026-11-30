"use client";
import { useActionState, useState } from "react";
import type { ActionState } from "@/lib/action";
import { PasswordInput } from "./PasswordInput";

/** Mostra o e-mail mascarado; o endereço completo só vem do servidor após confirmar a senha (autenticação recente). */
export function RevealEmail({ masked, action, targetId }: { masked: string; action: (p: ActionState, fd: FormData) => Promise<ActionState>; targetId?: string }) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState(action, null);
  const full = state?.ok ? (state.data as { email?: string })?.email : undefined;
  return (
    <span className="reveal-email">
      <span aria-live="polite">{full || masked}</span>{" "}
      {!full && !open && <button type="button" className="btn ghost small" onClick={() => setOpen(true)}>Revelar</button>}
      {!full && open && (
        <form action={run} className="row" style={{ marginTop: ".4rem" }}>
          {targetId && <input type="hidden" name="id" value={targetId} />}
          <label className="sr-only" htmlFor={`rv-${targetId || "me"}`}>Confirme a sua senha para revelar</label>
          <PasswordInput id={`rv-${targetId || "me"}`} name="password" autoComplete="current-password" placeholder="Sua senha" required />
          <button className="btn small" disabled={pending}>{pending ? "Conferindo…" : "Confirmar"}</button>
          {state && !state.ok && <span className="small" role="alert" style={{ color: "var(--err)" }}>{state.message}</span>}
        </form>
      )}
    </span>
  );
}
