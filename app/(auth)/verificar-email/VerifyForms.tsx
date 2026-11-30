"use client";
import { useActionState } from "react";
import { confirmCode, sendCode } from "./actions";

export function VerifyForms() {
  const [sent, send, sending] = useActionState(sendCode, null);
  const [state, confirm, confirming] = useActionState(confirmCode, null);
  return (
    <div className="stack">
      <form action={send}>
        <button className="btn secondary" type="submit" disabled={sending}>{sending ? "Enviando…" : "Enviar código para o meu e-mail"}</button>
        {sent && <p className={`alert ${sent.ok ? "ok" : "err"}`} role={sent.ok ? "status" : "alert"}>{sent.message}</p>}
      </form>
      <form action={confirm}>
        <div className="field"><label htmlFor="otp">Código de verificação</label>
          <input id="otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={8} required style={{ letterSpacing: ".3em", fontSize: "1.2rem" }} /></div>
        {state && !state.ok && <p className="alert err" role="alert">{state.message}</p>}
        <button className="btn" type="submit" disabled={confirming} style={{ width: "100%" }}>{confirming ? "Confirmando…" : "Confirmar e-mail"}</button>
      </form>
    </div>
  );
}
