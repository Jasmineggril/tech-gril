import { BrandNav } from "@/components/Logo";
import { FlashHost } from "@/components/Flash";
import { MobileNav } from "@/components/MobileNav";
import { NavProgress } from "@/components/NavProgress";
import { Suspense } from "react";
import { LiveBell } from "@/components/LiveBell";
import { realtimeConfigured, sealUnread } from "@/lib/realtime";
import { NavLinks, type NavItem } from "@/components/Nav";
import { getViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { label } from "@/lib/format";
import { redirect } from "next/navigation";
import { AreaSwitch } from "@/components/AreaSwitch";

const PARTICIPANT: NavItem[] = [
  { href: "/painel", label: "O que fazer agora", icon: "🏠" },
  { href: "/sobre", label: "Sobre o programa", icon: "🎗️" },
  { href: "/cursos", label: "Cursos e trilhas", icon: "📚" },
  { href: "/agenda", label: "Agenda", icon: "🗓️" },
  { href: "/mentorias", label: "Mentorias", icon: "🤝" },
  { href: "/turma", label: "Minha turma", icon: "💬" },
  { href: "/projetos", label: "Projetos", icon: "🧩" },
  { href: "/hackathon", label: "Hackathon", icon: "🚀" },
  { href: "/portfolio", label: "Portfólio", icon: "🗂️" },
  { href: "/certificacao", label: "Certificação", icon: "🎓" },
  { href: "/laboratorio", label: "Laboratório", icon: "🧪" },
  { href: "/oportunidades", label: "Oportunidades", icon: "🌍" },
  { href: "/caminhos", label: "Referências e caminhos", icon: "🌟" },
  { href: "/ajuda", label: "Pedir ajuda", icon: "🆘" },
];
const STAFF: NavItem[] = [
  { href: "/equipe", label: "Minhas turmas", icon: "👩‍🏫", group: "Mentoria" },
  { href: "/equipe/entregas", label: "Entregas a corrigir", icon: "✅", group: "Mentoria" },
  { href: "/equipe/duvidas", label: "Dúvidas", icon: "❓", group: "Mentoria" },
  { href: "/equipe/acompanhamento", label: "Acompanhamento", icon: "📈", group: "Mentoria" },
  { href: "/equipe/mentorias", label: "Agenda de mentorias", icon: "⏰", group: "Mentoria" },
  { href: "/kit", label: "Kit da facilitadora", icon: "🧰", group: "Mentoria" },
];
const COORD: NavItem[] = [
  { href: "/gestao", label: "Visão geral", icon: "📊", group: "Administração" },
  { href: "/gestao/pessoas", label: "Participantes e acessos", icon: "👥", group: "Administração" },
  { href: "/gestao/administradoras", label: "Administradoras", icon: "🛡️", group: "Administração" },
  { href: "/gestao/turmas", label: "Turmas", icon: "🏫", group: "Administração" },
  { href: "/gestao/cursos", label: "Cursos e revisão", icon: "📝", group: "Administração" },
  { href: "/gestao/atividades", label: "Atividades", icon: "📅", group: "Administração" },
  { href: "/gestao/projetos", label: "Projetos", icon: "🧩", group: "Administração" },
  { href: "/gestao/hackathon", label: "Hackathon", icon: "🏁", group: "Administração" },
  { href: "/gestao/escolas", label: "Escolas", icon: "🏛️", group: "Administração" },
  { href: "/gestao/oportunidades", label: "Curadoria de oportunidades", icon: "🌍", group: "Administração" },
  { href: "/gestao/evidencias", label: "Evidências", icon: "📎", group: "Administração" },
  { href: "/gestao/certificacao", label: "Certificação", icon: "🎓", group: "Administração" },
  { href: "/gestao/relatos", label: "Canal reservado", icon: "🔒", group: "Administração" },
  { href: "/gestao/relatorios", label: "Relatórios", icon: "📑", group: "Administração" },
  { href: "/gestao/impacto", label: "Aprendizagem e impacto", icon: "🌱", group: "Administração" },
  { href: "/gestao/configuracoes", label: "Metas e configurações", icon: "⚙️", group: "Administração" },
  { href: "/gestao/auditoria", label: "Auditoria", icon: "🧾", group: "Administração" },
  { href: "/gestao/lixeira", label: "Lixeira", icon: "🗑️", group: "Administração" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  if (!v) redirect("/entrar");
  const role = v.profile.role;
  const approved = v.profile.status === "aprovada";
  const isAdmin = role === "coordenacao";
  const asParticipant = isAdmin && v.mode === "participante";
  // Administradoras: a área administrativa mostra a gestão; "Minha área de participante" mostra só a experiência de estudante.
  const items = !approved ? [] : role === "participante" || asParticipant ? PARTICIPANT : role === "mentora" ? [...PARTICIPANT.slice(0, 4), ...STAFF] : [...COORD, ...STAFF, { href: "/sobre", label: "Sobre o programa", icon: "🎗️", group: "Programa" }, { href: "/agenda", label: "Agenda", icon: "🗓️", group: "Programa" }];
  const conn = await db();
  const { count } = await conn.from("notifications").select("*", { count: "exact", head: true }).is("read_at", null);
  const extra: NavItem[] = [
    { href: "/novidades", label: "Novidades", icon: "📰", group: "Programa" },
    { href: "/biblioteca", label: "Biblioteca", icon: "📖", group: "Programa" },
    { href: "/notificacoes", label: `Notificações${count ? ` (${count})` : ""}`, icon: "🔔", group: "Conta" },
    { href: "/perfil", label: "Perfil e privacidade", icon: "👤", group: "Conta" },
  ];
  const all = approved ? [...items, ...extra] : [];
  const sealed = approved && realtimeConfigured() ? await sealUnread(v.id).catch(() => null) : null;
  const home = isAdmin && !asParticipant ? "/gestao" : role === "mentora" ? "/equipe" : "/painel";
  const tabs = role === "participante" || asParticipant
    ? [{ href: "/painel", label: "Início", icon: "🏠" }, { href: "/cursos", label: "Cursos", icon: "📚" }, { href: "/agenda", label: "Agenda", icon: "🗓️" }, { href: "/ajuda", label: "Ajuda", icon: "🆘" }]
    : [{ href: home, label: "Início", icon: "🏠" }, { href: "/equipe/entregas", label: "Entregas", icon: "✅" }, { href: "/agenda", label: "Agenda", icon: "🗓️" }, { href: "/equipe/duvidas", label: "Dúvidas", icon: "❓" }];
  return (
    <div className="shell">
      <Suspense fallback={null}><NavProgress /></Suspense>
      <aside className="side" aria-label="Menu principal">
        <BrandNav />
        <p className="small muted" style={{ margin: ".6rem .2rem 0" }}>
          {v.name}
          <br />
          <span className="badge outline">{isAdmin ? "Administradora" : v.adminPending ? "Administradora (verificação pendente)" : label(role)}</span>
        </p>
        {isAdmin && <AreaSwitch mode={v.mode} />}
        {approved && <div className="side-bell"><LiveBell url={sealed ? process.env.NEON_REALTIME_URL : undefined} sealed={sealed} initial={count || 0} /></div>}
        <nav>
          <NavLinks items={all} />
        </nav>
        <form action="/auth/sair" method="post" style={{ marginTop: "1rem" }}>
          <button className="btn secondary small" type="submit">Sair</button>
        </form>
      </aside>
      <header className="topbar">
        <BrandNav />
        <LiveBell url={sealed ? process.env.NEON_REALTIME_URL : undefined} sealed={sealed} initial={count || 0} />
      </header>
      {approved && <MobileNav items={all} unread={count || 0} tabs={tabs} />}
      <main id="conteudo" className="main" tabIndex={-1}>
        {isAdmin && <div className="area-top"><AreaSwitch mode={v.mode} /></div>}
        {asParticipant && <p className="alert info small area-note" role="note">Você está na <strong>sua área de participante</strong>: matrículas, notas, entregas e progresso aqui são só seus. Suas permissões administrativas continuam ativas.</p>}
        {v.adminPending && <p className="alert warn small" role="note">Sua conta de administradora aguarda a confirmação do e-mail. <a href="/verificar-email">Confirmar agora</a>.</p>}
        {children}
      </main>
      <FlashHost />
    </div>
  );
}
