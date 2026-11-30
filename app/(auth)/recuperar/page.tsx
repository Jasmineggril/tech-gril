import { Form } from "@/components/Form";
import { act, type ActionState } from "@/lib/action";
import { siteOrigin } from "@/lib/origin";
import { auth } from "@/lib/neon-auth";

export const metadata = { title: "Recuperar acesso" };

async function requestReset(_p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd: FormData) => {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Informe um e-mail válido.");
  // Neon Auth envia o e-mail com o link (que volta para /auth/nova-senha?token=...).
  await auth.requestPasswordReset({ email, redirectTo: `${await siteOrigin()}/auth/nova-senha` }).catch(() => {});
  // Resposta neutra: não revela se o e-mail existe.
  return "Se houver uma conta com este e-mail, enviaremos as instruções. Verifique também a caixa de spam.";
  })(_p, fd);
}

export default function Recuperar() {
  return (
    <>
      <h1 style={{ fontSize: "1.4rem" }}>Recuperar acesso</h1>
      <p className="small">Informe o e-mail da sua conta para receber um link de redefinição de senha.</p>
      <Form action={requestReset} submit="Enviar link" pending="Enviando…">
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" required autoComplete="email" /></div>
      </Form>
      <div className="alert info small" style={{ marginTop: "1rem" }}>
        <p>Não recebeu o e-mail? A coordenação também pode gerar um link de redefinição para você, entregue por um canal combinado com a equipe.</p>
      </div>
      <a href="/entrar">Voltar para a entrada</a>
    </>
  );
}
