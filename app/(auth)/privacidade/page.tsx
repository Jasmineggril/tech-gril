import { RULES, PRIVACY_VERSION, TERMS_VERSION } from "@/lib/docs";

export const metadata = { title: "Privacidade e regras" };

export default function Privacidade() {
  return (
    <article>
      <h1 style={{ fontSize: "1.4rem" }}>Privacidade, uso de dados e regras de participação</h1>
      <p className="alert warn small">Texto de referência elaborado para o programa. Deve ser validado pela coordenação e pelas instâncias competentes da UnDF antes da abertura das inscrições. Versões: {PRIVACY_VERSION} · {TERMS_VERSION}.</p>
      <h2>Quem trata os dados</h2>
      <p>A plataforma apoia a execução do programa de extensão TECH GIRL – Códigos que Incluem (PIBEX/UnDF 2026/2027), sob responsabilidade da coordenação do programa (prof.ª Cíntia da Costa Souza).</p>
      <h2>Quais dados coletamos e por quê</h2>
      <ul>
        <li><strong>Identificação:</strong> nome, nome social e e-mail — para criar sua conta e identificar seus registros.</li>
        <li><strong>Faixa etária, vínculo e instituição</strong> — para organizar turmas e cumprir a proteção específica de menores.</li>
        <li><strong>Pessoa responsável</strong> (apenas para menores de 18 anos) — para obter e validar a autorização de participação.</li>
        <li><strong>Diagnóstico inicial e avaliação final</strong> — para planejar o apoio e medir resultados do programa de forma agregada.</li>
        <li><strong>Condições de acesso</strong> (computador e internet) — para oferecer alternativas e apoio.</li>
        <li><strong>Progresso, entregas, presenças e mensagens</strong> — para acompanhar a aprendizagem e comprovar a execução do programa.</li>
      </ul>
      <p>Não pedimos CPF, endereço, documentos ou dados sensíveis. Não use campos de texto para enviar esse tipo de informação.</p>
      <h2>Quem acessa</h2>
      <ul>
        <li>Você vê seus próprios registros.</li>
        <li>Mentoras/facilitadoras veem apenas as participantes das turmas sob sua responsabilidade.</li>
        <li>A coordenação acessa os registros necessários à gestão. Contatos de escolas e dados da pessoa responsável são restritos à coordenação.</li>
        <li>Respostas individuais do diagnóstico e da avaliação de impacto não são exibidas à equipe: os relatórios mostram apenas médias de grupos com pelo menos 5 respostas.</li>
      </ul>
      <h2>Divulgação e imagem</h2>
      <p>O site é restrito. Nenhuma produção, nome ou imagem é divulgada externamente sem autorização registrada da participante (e da pessoa responsável, quando menor) e aprovação da coordenação. Você controla a visibilidade do seu portfólio.</p>
      <h2>Comunicações</h2>
      <p>Usamos notificações dentro da plataforma. Envio por e-mail ou outros canais só ocorre se a coordenação configurar o serviço e você autorizar no seu perfil.</p>
      <h2>Seus direitos</h2>
      <p>Conforme a Lei nº 13.709/2018 (LGPD), você pode solicitar acesso, correção, portabilidade ou eliminação dos seus dados, e revogar autorizações. Use o menu <em>Perfil e privacidade</em> ou fale com a coordenação. Registros necessários à prestação de contas do programa podem ser mantidos pelo prazo exigido pelas normas institucionais.</p>
      <h2>Segurança</h2>
      <p>Senhas são armazenadas de forma protegida pelo provedor de autenticação. O acesso aos dados é controlado por papel no servidor e no banco de dados. Arquivos ficam em armazenamento privado. Alterações administrativas ficam registradas em trilha de auditoria.</p>
      <h2 id="regras">Regras de participação</h2>
      <ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
      <a className="btn secondary" href="/entrar">Voltar</a>
    </article>
  );
}
