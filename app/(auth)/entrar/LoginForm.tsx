"use client";
import { useActionState } from "react";
import { signIn } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export function LoginForm({ voltar }: { voltar: string }) {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action}>
      <input type="hidden" name="voltar" value={voltar} />
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="password">Senha</label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      {state && !state.ok && <p className="alert err" role="alert">{state.message}</p>}
      <button className="btn" type="submit" disabled={pending} style={{ width: "100%" }}>{pending ? <><span className="spinner" aria-hidden="true" /> Entrando…</> : "Entrar"}</button>
    </form>
  );
}
