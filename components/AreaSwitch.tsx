/** Alternância entre a área administrativa e a área de participante (links: funciona sem JavaScript). */
export function AreaSwitch({ mode }: { mode: "gestao" | "participante" }) {
  return (
    <nav className="area-switch" aria-label="Escolher área">
      <a href="/area?para=gestao" aria-current={mode === "gestao" ? "page" : undefined}>Área administrativa</a>
      <a href="/area?para=participante" aria-current={mode === "participante" ? "page" : undefined}>Minha área de participante</a>
    </nav>
  );
}
