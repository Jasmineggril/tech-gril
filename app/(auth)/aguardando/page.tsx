import { getViewer } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata = { title: "Acesso em análise" };

export default async function Aguardando() {
  const v = await getViewer();
  if (!v) redirect("/entrar");
  if (v.profile.status === "aprovada") redirect("/painel");
  return (
    <>
      <h1 style={{ fontSize: "1.4rem" }}>{v.profile.status === "suspensa" ? "Acesso suspenso" : "Seu acesso está em análise"}</h1>
      {v.profile.status === "suspensa" ? (
        <p>Seu acesso foi suspenso pela coordenação. Se acredita que houve um engano, procure a equipe do programa.</p>
      ) : (
        <>
          <p>Olá, {v.name}! Recebemos seu cadastro. A coordenação do programa vai analisar sua participação.</p>
          <p className="small">Se você tem menos de 18 anos, a coordenação também precisa validar a autorização da sua pessoa responsável. Assim que o acesso for liberado, você poderá entrar e começar a jornada de boas-vindas.</p>
        </>
      )}
      <form action="/auth/sair" method="post"><button className="btn secondary" type="submit">Sair</button></form>
    </>
  );
}
