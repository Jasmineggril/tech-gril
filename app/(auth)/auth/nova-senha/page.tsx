import { redirect } from "next/navigation";
import { Form } from "@/components/Form";
import { act, type ActionState } from "@/lib/action";
import { auth } from "@/lib/neon-auth";
import { PasswordInput } from "@/components/PasswordInput";

export const metadata = { title: "Nova senha" };

async function setPassword(_p: ActionState, fd: FormData): Promise<ActionState> {
  "use server";
  return act(async (fd: FormData) => {
    const token = String(fd.get("token") || "");
    const p = String(fd.get("password") || "");
    if (!token) throw new Error("O link de redefinição está incompleto. Solicite um novo.");
    if (p.length < 8) throw new Error("A senha deve ter pelo menos 8 caracteres.");
    if (p !== String(fd.get("confirm") || "")) throw new Error("As senhas não conferem.");
    const { error } = await auth.resetPassword({ newPassword: p, token });
    if (error) throw new Error("O link expirou ou já foi usado. Solicite um novo em “Esqueci minha senha”.");
    redirect("/entrar?msg=senha");
  })(_p, fd);
}

export default async function NovaSenha({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const sp = await searchParams;
  if (!sp.token || sp.error) redirect("/recuperar?erro=link");
  return (
    <>
      <h1 style={{ fontSize: "1.4rem" }}>Defina uma nova senha</h1>
      <Form action={setPassword} submit="Salvar nova senha">
        <input type="hidden" name="token" value={sp.token} />
        <div className="field"><label htmlFor="password">Nova senha</label><PasswordInput id="password" name="password" minLength={8} required autoComplete="new-password" /></div>
        <div className="field"><label htmlFor="confirm">Repita a nova senha</label><PasswordInput id="confirm" name="confirm" minLength={8} required autoComplete="new-password" /></div>
      </Form>
    </>
  );
}
