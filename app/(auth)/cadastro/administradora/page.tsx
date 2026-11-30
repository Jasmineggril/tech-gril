import { ActivateForm } from "./ActivateForm";

export const metadata = { title: "Ativação de administradora" };

export default async function Ativacao({ searchParams }: { searchParams: Promise<{ enviado?: string }> }) {
  const { enviado } = await searchParams;
  if (enviado)
    return (
      <>
        <h1 style={{ fontSize: "1.4rem" }}>Confira o seu e-mail</h1>
        <p role="status">Se o endereço informado estiver autorizado pela proprietária do programa e ainda não tiver conta, a conta foi preparada e enviamos um <strong>código de verificação</strong> para ele.</p>
        <ol className="small">
          <li>Entre com o seu e-mail e a senha que você acabou de criar.</li>
          <li>Digite o código recebido para confirmar a sua identidade.</li>
          <li>Só então a área administrativa é liberada.</li>
        </ol>
        <a className="btn" href="/entrar">Ir para a entrada</a>
      </>
    );
  return (
    <>
      <h1 style={{ fontSize: "1.4rem" }}>Ativação de administradora</h1>
      <p className="small">Uso exclusivo das integrantes da equipe cujo e-mail foi registrado pela proprietária na configuração protegida da plataforma. Não há cadastro público de administradoras: outros endereços não recebem acesso.</p>
      <ActivateForm />
      <p className="small muted" style={{ marginTop: "1rem" }}>Já ativou? <a href="/entrar">Entrar</a> · Esqueceu a senha? <a href="/recuperar">Recuperar acesso</a></p>
    </>
  );
}
