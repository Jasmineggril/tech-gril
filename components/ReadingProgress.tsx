"use client";
import { useEffect, useState } from "react";

/** Indica quanto da aula já foi lido (decorativo; o progresso oficial é "Marcar aula como concluída"). */
export function ReadingProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const on = () => { const h = document.documentElement; const max = h.scrollHeight - h.clientHeight; setPct(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 100); };
    on(); window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return <div className="reading-progress" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>;
}
