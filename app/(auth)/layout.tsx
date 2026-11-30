import { LogoFull } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="conteudo" className="auth-wrap">
      <div className="auth-card">
        <div style={{ marginBottom: "1.25rem" }}><LogoFull /></div>
        <div className="card">{children}</div>
        <p className="footer-note">
          TECH GIRL – Códigos que Incluem: Programa de Formação Tecnológica e Protagonismo Feminino
          <br />PIBEX · Universidade do Distrito Federal — UnDF · edição 2026/2027 · ambiente restrito
          <br /><a href="/privacidade">Privacidade e uso de dados</a>
        </p>
      </div>
    </main>
  );
}
