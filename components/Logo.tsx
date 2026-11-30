/* eslint-disable @next/next/no-img-element */
// Logo oficial TECH GIRL fornecida pela proprietária (public/brand/techgirl-logo.png, 392×214).
// O símbolo (techgirl-mark.png) é um recorte da própria logo, sem alteração de proporção.
// A marca institucional da UnDF NÃO é aplicada até haver orientação validada.

export function Mark({ size = 40 }: { size?: number }) {
  return <img src="/brand/techgirl-mark.png" alt="" aria-hidden="true" width={size} height={size} style={{ width: size, height: size, flex: "none" }} />;
}

/** Logo completa (símbolo + TECH GIRL + < códigos que incluem >) */
export function LogoFull({ width = 260 }: { width?: number }) {
  return (
    <div className="logo-full">
      <img src="/brand/techgirl-logo.png" alt="TECH GIRL — códigos que incluem" width={width} height={Math.round((width * 214) / 392)} style={{ width, height: "auto", maxWidth: "100%", mixBlendMode: "multiply" }} />
    </div>
  );
}

/** Marca compacta para navegação: “TECH GIRL UnDF” */
export function BrandNav() {
  return (
    <a className="brand" href="/painel" aria-label="TECH GIRL UnDF — ir para o painel">
      <Mark />
      <span className="brand-text" aria-hidden="true">TECH GIRL<small>UnDF</small></span>
    </a>
  );
}
