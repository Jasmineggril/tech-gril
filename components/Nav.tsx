"use client";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: string; group?: string };

export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  // Item ativo = o de prefixo mais longo que corresponde ao caminho atual
  const best = items.map((i) => i.href).filter((h) => path === h || (h !== "/" && path.startsWith(h + "/"))).sort((a, b) => b.length - a.length)[0];
  let group = "";
  return (
    <>
      {items.map((it) => {
        const header = it.group && it.group !== group ? ((group = it.group), <div key={"g" + it.group} className="group">{it.group}</div>) : null;
        const active = it.href === best;
        return (
          <span key={it.href}>
            {header}
            <a href={it.href} aria-current={active ? "page" : undefined}>
              <span aria-hidden="true">{it.icon}</span> {it.label}
            </a>
          </span>
        );
      })}
    </>
  );
}
