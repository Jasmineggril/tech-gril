import { RegisterForm } from "@/components/RegisterForm";
import { admin } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Solicitar participação" };

export default async function Cadastro() {
  const { data } = await admin().from("settings").select("value").eq("program_id", "techgirl").eq("key", "enrollment_mode").maybeSingle();
  if (((data?.value as string) || "convite") === "convite")
    return (<><h1 style={{ fontSize: "1.4rem" }}>Participação por convite</h1><p>No momento, a entrada no programa acontece por convite da coordenação. Se você recebeu um convite, abra o link enviado.</p><a className="btn secondary" href="/entrar">Voltar</a></>);
  return (<><h1 style={{ fontSize: "1.4rem" }}>Solicitar participação</h1><p className="small">Sua solicitação será analisada pela coordenação do programa. Você receberá a resposta dentro da plataforma.</p><RegisterForm /></>);
}
