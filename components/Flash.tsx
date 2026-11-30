"use client";
import { useEffect, useState } from "react";

/** Aviso global (sobrevive à revalidação da página, quando o formulário de origem deixa de existir). */
export function flash(message: string, ok = true) {
  try { sessionStorage.setItem("tg-flash", JSON.stringify({ message, ok, at: Date.now() })); } catch {}
  window.dispatchEvent(new CustomEvent("tg-flash", { detail: { message, ok } }));
}

export function FlashHost() {
  const [msg, setMsg] = useState<{ message: string; ok: boolean } | null>(null);
  useEffect(() => {
    const show = (m: { message: string; ok: boolean }) => { setMsg(m); setTimeout(() => setMsg(null), 7000); };
    try {
      const raw = sessionStorage.getItem("tg-flash");
      if (raw) { const m = JSON.parse(raw); if (Date.now() - m.at < 8000) show(m); sessionStorage.removeItem("tg-flash"); }
    } catch {}
    const on = (e: Event) => { show((e as CustomEvent).detail); try { sessionStorage.removeItem("tg-flash"); } catch {} };
    window.addEventListener("tg-flash", on);
    return () => window.removeEventListener("tg-flash", on);
  }, []);
  return (
    <div role="status" aria-live="polite" className="flash-host">
      {msg && (
        <p className={`alert ${msg.ok ? "ok" : "err"}`} style={{ margin: 0, boxShadow: "var(--shadow)", display: "flex", gap: ".5rem", alignItems: "flex-start" }}>
          <span style={{ flex: 1 }}>{msg.ok ? "✓ " : "⚠ "}{msg.message}</span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Fechar aviso" style={{ border: 0, background: "none", font: "inherit", fontWeight: 800, cursor: "pointer", color: "inherit", minWidth: 28, minHeight: 28 }}>✕</button>
        </p>
      )}
    </div>
  );
}
