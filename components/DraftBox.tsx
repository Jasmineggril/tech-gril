"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Props = { draftKey: string; name: string; initial: string; initialSavedAt?: string | null; label: string; rows?: number; hint?: string; mono?: boolean; minChars?: number };

/**
 * Campo com salvamento automático do rascunho no banco (confirmação visual).
 * Sem conexão, guarda uma cópia local neste dispositivo e reenvia quando a conexão volta.
 */
export function DraftBox({ draftKey, name, initial, initialSavedAt, label, rows = 10, hint, mono, minChars }: Props) {
  const local = `draft:${draftKey}`;
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<string>(initialSavedAt ? `Rascunho salvo em ${new Date(initialSavedAt).toLocaleString("pt-BR")}` : "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(initial);

  const save = useCallback(async (content: string) => {
    if (content === last.current) return;
    setStatus("Salvando…");
    try {
      const r = await fetch("/api/rascunho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: draftKey, content }) });
      if (!r.ok) throw new Error();
      const j = await r.json();
      last.current = content;
      try { localStorage.removeItem(local); } catch {}
      setStatus(`✓ Rascunho salvo às ${new Date(j.updated_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`);
    } catch {
      try { localStorage.setItem(local, JSON.stringify({ content, at: Date.now() })); } catch {}
      setStatus("Sem conexão: rascunho guardado neste dispositivo. Será enviado quando a conexão voltar.");
    }
  }, [draftKey, local]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(local);
      if (raw) {
        const { content } = JSON.parse(raw);
        if (content && content !== initial) { setValue(content); save(content); }
      }
    } catch {}
    const online = () => { try { const raw = localStorage.getItem(local); if (raw) save(JSON.parse(raw).content); } catch {} };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [local, initial, save]);

  return (
    <div className="field">
      <label htmlFor={`d-${draftKey}`}>{label}</label>
      {hint && <p className="hint" id={`h-${draftKey}`}>{hint}</p>}
      <textarea
        id={`d-${draftKey}`}
        name={name}
        rows={rows}
        value={value}
        aria-describedby={`s-${draftKey}${hint ? ` h-${draftKey}` : ""}`}
        style={mono ? { fontFamily: "ui-monospace, monospace" } : undefined}
        onChange={(e) => {
          setValue(e.target.value);
          if (timer.current) clearTimeout(timer.current);
          const v = e.target.value;
          timer.current = setTimeout(() => save(v), 1500);
        }}
        onBlur={() => save(value)}
      />
      {minChars ? <p className="hint" style={{ margin: ".2rem 0 0", textAlign: "right" }}>{value.trim().length < minChars ? `${value.trim().length}/${minChars} caracteres mínimos (ou anexe link/arquivo)` : `✓ ${value.trim().length} caracteres`}</p> : null}
      <p className="hint draft-status" id={`s-${draftKey}`} role="status" aria-live="polite">{status}</p>
    </div>
  );
}
