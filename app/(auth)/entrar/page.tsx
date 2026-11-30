import { LoginForm } from "./LoginForm";
import { admin } from "@/lib/db";

export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ voltar?: string; msg?: string }> }) {
  const sp = await searchParams;
  const { data } = await admin().from("settings").select("value").eq("program_id", "techgirl").eq("key", "enrollment_mode").maybeSingle();
  const mode = (data?.value as string) || "convite";
  return (
    <>
      <h1 style={{ fontSize: "1.4rem" }}>Entrar na plataforma</h1>
      {sp.msg === "senha" && <p className="alert ok" role="status">Senha atualizada. Entre com a nova senha.</p>}
      {sp.msg === "verificado" && <p className="alert ok" role="status">E-mail confirmado. Por segurança, as sessões anteriores foram encerradas: entre novamente.</p>}
      {sp.msg === "email" && <p className="alert ok" role="status">E-mail alterado. Entre com o novo endereço e confirme o código de verificação enviado a ele.</p>}
      {sp.msg === "sessoes" && <p className="alert info" role="status">Todas as suas sessões foram encerradas. Entre novamente.</p>}
      {sp.msg === "saiu" && <p className="alert info" role="status">Você saiu da sua conta.</p>}
      <LoginForm voltar={sp.voltar || ""} />
      <hr />
      <ul className="small" style={{ paddingLeft: "1.1rem", margin: 0 }}>
        <li><a href="/recuperar">Esqueci minha senha</a></li>
        <li>Recebeu um convite? Abra o link enviado pela coordenação.</li>
        {mode !== "convite" && <li><a href="/cadastro">Solicitar participação</a> (sujeita à aprovação da coordenação)</li>}
      </ul>
    </>
  );
}
