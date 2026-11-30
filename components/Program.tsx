export const PROGRAM_NAME = "TECH GIRL – Códigos que Incluem: Programa de Formação Tecnológica e Protagonismo Feminino";

export function Team() {
  return (
    <div className="grid g3">
      <div className="card"><p className="eyebrow">Coordenação</p><h3>Prof.ª Cíntia da Costa Souza</h3><p className="small muted">Coordena o programa, valida conteúdos, critérios e a conclusão das participantes.</p></div>
      <div className="card"><p className="eyebrow">Execução e apoio tecnológico</p><h3>Jasmine de Sá Araujo</h3><p className="small muted">Execução do programa, desenvolvimento e suporte da plataforma.</p></div>
      <div className="card"><p className="eyebrow">Execução e apoio tecnológico</p><h3>Jeysllene de Vasconcelos Brito</h3><p className="small muted">Execução do programa, desenvolvimento e suporte da plataforma.</p></div>
    </div>
  );
}

export function ProgramIntro() {
  return (
    <>
      <p className="eyebrow">PIBEX · Universidade do Distrito Federal — UnDF · 2026/2027</p>
      <h2 style={{ fontSize: "1.25rem" }}>{PROGRAM_NAME}</h2>
      <p>O TECH GIRL é um programa de extensão que apoia meninas e mulheres a aprender tecnologia na prática, construir projetos com propósito e ocupar espaços na área com confiança. Você vai estudar em trilhas (de segurança digital a computação em nuvem), participar de oficinas, mentorias e palestras, desenvolver projetos em equipe e pode participar de um hackathon.</p>
    </>
  );
}

export const CRITERIA_TEXT = [
  "Aula concluída: você leu o conteúdo, fez o exercício e marcou a aula como concluída.",
  "Atividade entregue: você enviou a atividade prática do curso (texto, link ou arquivo).",
  "Avaliação corrigida: a equipe corrigiu sua atividade e deu feedback; se pedir ajustes, você pode reenviar.",
  "Questionário: corrigido automaticamente no servidor; é preciso alcançar a nota mínima do curso, dentro do número de tentativas.",
  "Curso concluído: todas as aulas concluídas, questionário com nota mínima e atividade prática corrigida com nota mínima.",
  "Certificação: depois de concluir, você solicita a validação. A coordenação confere os requisitos e encaminha à UnDF. Só o documento emitido pela instituição é certificado oficial.",
];
