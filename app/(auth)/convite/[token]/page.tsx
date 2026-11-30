import { RegisterForm } from "@/components/RegisterForm";
import { admin } from "@/lib/db";
import { hashToken } from "@/lib/invite";
import { label } from "@/lib/format";
import { maskEmail } from "@/lib/privacy";
import { redirect } from "next/navigation";

export const metadata = { title: "Convite" };

export default async function Convite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Endereço antigo da ativação de administradora.
  if (token === "administradora") redirect("/cadastro/administradora");
  const { data } = await admin().from("invitations").select("email,role,expires_at,used_at,revoked_at").eq("token_hash", hashToken(token)).maybeSingle();
  if (!data || data.used_at || data.revoked_at || new Date(data.expires_at) < new Date())
    return (<><h1 style={{ fontSize: "1.4rem" }}>Convite indisponível</h1><p>Este convite expirou, foi cancelado ou já foi usado. Peça um novo link à coordenação do programa.</p><a className="btn secondary" href="/entrar">Ir para a entrada</a></>);
  return (<><h1 style={{ fontSize: "1.4rem" }}>Boas-vindas ao TECH GIRL UnDF!</h1><p className="small">Você foi convidada como <strong>{label(data.role)}</strong>. Crie sua conta para começar.</p><RegisterForm token={token} emailHint={data.email ? maskEmail(data.email) : null} /></>);
}
