/** Paginação simples por links (funciona sem JavaScript). */
export function Pager({ page, total, size, params = {}, path }: { page: number; total: number; size: number; params?: Record<string, string | undefined>; path: string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return <p className="small muted">{total} registro(s).</p>;
  const href = (p: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), pagina: String(p) } as Record<string, string>)}`;
  return (
    <nav className="row between small" aria-label="Paginação" style={{ marginTop: ".75rem" }}>
      <span className="muted">{total} registro(s) · página {page} de {pages}</span>
      <span className="row">
        {page > 1 ? <a className="btn ghost small" href={href(page - 1)}>← Anterior</a> : null}
        {page < pages ? <a className="btn ghost small" href={href(page + 1)}>Próxima →</a> : null}
      </span>
    </nav>
  );
}
export const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v) || 1));
