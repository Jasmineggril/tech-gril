export function Requirements({ items }: { items: { key: string; label: string; ok: boolean }[] }) {
  const done = items.filter((i) => i.ok).length;
  return (
    <>
      <p className="small muted" style={{ margin: "0 0 .4rem" }}>{done} de {items.length} critérios cumpridos</p>
      <ul className="req-list" aria-label="Critérios de conclusão">
        {items.map((i) => (
          <li key={i.key} className={i.ok ? "ok" : ""}>
            <span className="req-ico" aria-hidden="true">{i.ok ? "✓" : ""}</span>
            <span>{i.label}<span className="sr-only">{i.ok ? " (cumprido)" : " (pendente)"}</span></span>
          </li>
        ))}
      </ul>
    </>
  );
}
