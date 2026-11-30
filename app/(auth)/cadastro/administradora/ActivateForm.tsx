"use client";
import { useActionState } from "react";
import { activate } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export function ActivateForm() {
  const [state, action, pending] = useActionState(activate, null);
  return (
    <form action={action}>
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}><label>Não preencha<input name="site" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="field"><label htmlFor="email">Seu e-mail institucional ou pessoal autorizado</label><input id="email" name="email" type="email" autoComplete="email" inputMode="email" required /></div>
      <div className="field"><label htmlFor="password">Crie sua senha (mínimo de 10 caracteres)</label><PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required /></div>
      <div className="field"><label htmlFor="confirm">Repita a senha</label><PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={10} required /></div>
      <label className="check"><input type="checkbox" name="terms" required /> Li e aceito as <a href="/privacidade#regras">regras de participação</a></label>
      <label className="check"><input type="checkbox" name="privacy" required /> Li o <a href="/privacidade">aviso de privacidade</a></label>
      {state && !state.ok && <p className="alert err" role="alert">{state.message}</p>}
      <button className="btn" type="submit" disabled={pending} style={{ width: "100%", marginTop: ".75rem" }}>{pending ? "Enviando…" : "Ativar minha conta"}</button>
    </form>
  );
}
