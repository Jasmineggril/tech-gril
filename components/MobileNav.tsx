"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { NavLinks, type NavItem } from "./Nav";

type Tab = { href: string; label: string; icon: string };

/** Navegação no celular: barra inferior fixa + gaveta com o menu completo. */
export function MobileNav({ items, tabs, unread }: { items: NavItem[]; tabs: Tab[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open]);

  const best = tabs.map((t) => t.href).filter((h) => path === h || path.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  return (
    <>
      <nav className="tabbar" aria-label="Atalhos">
        {tabs.map((t) => (
          <a key={t.href} href={t.href} aria-current={!open && best === t.href ? "page" : undefined}>
            <span aria-hidden="true">{t.icon}</span>{t.label}
          </a>
        ))}
        <button ref={btn} type="button" aria-expanded={open} aria-controls="gaveta-menu" onClick={() => setOpen((o) => !o)} aria-current={open ? "page" : undefined}>
          <span aria-hidden="true">{open ? "✕" : "☰"}</span>{open ? "Fechar" : "Menu"}
          {unread > 0 && !open && <span className="dot-count" aria-label={`${unread} notificações não lidas`}>{unread > 9 ? "9+" : unread}</span>}
        </button>
      </nav>
      {open && <div className="drawer-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div id="gaveta-menu" ref={panel} className={`drawer${open ? " open" : ""}`} role="dialog" aria-modal="true" aria-label="Menu completo" hidden={!open}>
        <nav aria-label="Menu principal"><NavLinks items={items} /></nav>
        <form action="/auth/sair" method="post" style={{ margin: "1rem .75rem 0" }}>
          <button className="btn secondary small" type="submit">Sair</button>
        </form>
      </div>
    </>
  );
}
