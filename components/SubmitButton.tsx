"use client";
import { useFormStatus } from "react-dom";

/** Botão de envio com estado de carregamento, para formulários simples (sem mensagem de retorno). */
export function SubmitButton({ children, pending = "Aguarde…", className = "btn", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pending?: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button {...rest} type="submit" className={className} disabled={busy || rest.disabled} aria-busy={busy}>
      {busy ? <><span className="spinner" aria-hidden="true" /> {pending}</> : children}
    </button>
  );
}
