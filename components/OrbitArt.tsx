/** Ilustração decorativa do TECH GIRL (órbitas e bloco de código), herdada do visual da versão 5. */
export function OrbitArt() {
  return (
    <div className="orbit-art" aria-hidden="true">
      <div className="orbit o1" /><div className="orbit o2" /><div className="orbit o3" />
      <span className="orbit-dot d1" /><span className="orbit-dot d2" />
      <div className="code-tile">&lt;/&gt;</div>
      <span className="float-tag tag1">✦ ideias em movimento</span>
      <span className="float-tag tag2">&lt;futuro&gt;</span>
      <span className="star star1">✦</span><span className="star star2">✦</span>
    </div>
  );
}

export const JOURNEY = [
  { n: "01", t: "Conectar", d: "Mobilização e acolhimento", s: "Fase de implantação" },
  { n: "02", t: "Aprender", d: "Oficinas e mentorias", s: "Trilha formativa" },
  { n: "03", t: "Criar", d: "Projetos e hackathon", s: "Ideias em construção" },
  { n: "04", t: "Transformar", d: "Escolas e comunidade", s: "Impacto e partilha" },
];

export function Journey({ current = 0 }: { current?: number }) {
  return (
    <ol className="journey-track">
      {JOURNEY.map((s, i) => (
        <li key={s.n} className={`journey-step${i === current ? " current" : ""}`} aria-current={i === current ? "step" : undefined}>
          <span className="step-n">{s.n}</span>
          <h3>{s.t}</h3>
          <p>{s.d}</p>
          <small>{s.s}</small>
        </li>
      ))}
    </ol>
  );
}
