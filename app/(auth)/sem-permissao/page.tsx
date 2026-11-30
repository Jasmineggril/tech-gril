export const metadata = { title: "Sem permissão" };
export default function SemPermissao() {
  return (<><h1 style={{ fontSize: "1.4rem" }}>Esta área não está disponível para o seu perfil</h1><p>Se você precisa deste acesso, fale com a coordenação do programa.</p><a className="btn" href="/painel">Voltar ao painel</a></>);
}
