"use client";
export function PrintButton({ label = "Imprimir / salvar em PDF" }: { label?: string }) {
  return <button type="button" className="btn ghost small no-print" onClick={() => window.print()}>🖨️ {label}</button>;
}
