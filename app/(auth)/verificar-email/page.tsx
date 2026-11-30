import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { maskEmail } from "@/lib/privacy";
import { VerifyForms } from "./VerifyForms";

export const metadata = { title: "Verificar e-mail" };

export default async function Verificar() {
  const v = await getViewer();
  if (!v) redirect("/entrar?voltar=%2Fverificar-email");
  if (v.emailVerified) redirect(v.profile.role === "coordenacao" ? "/gestao" : "/painel");
  return (
    <>
      <h1 style={{ fontSize: "1.4rem" }}>Confirme a sua identidade</h1>
      <p className="small">Enviaremos um código de 6 dígitos para <strong>{maskEmail(v.email)}</strong>, o e-mail desta conta.{v.adminPending ? " A área administrativa só é liberada depois dessa confirmação." : ""}</p>
      <VerifyForms />
      <p className="small muted" style={{ marginTop: "1rem" }}><a href="/painel">Continuar depois</a></p>
    </>
  );
}
