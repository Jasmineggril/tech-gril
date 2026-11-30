// Cursos novos (versão 1) — status "em_revisao": dependem de aprovação pedagógica
// da coordenação antes de serem publicados. Cargas horárias são PROPOSTAS.
const L = (id, title, body, exercise) => ({ id, title, body, exercise });
const Q = (id, prompt, options, correct, explanation) => ({ id, prompt, options, correct, explanation });

export const newCourses = [
  {
    id: 'pensamento-computacional', track: 'Pensamento computacional', title: 'Pensamento computacional', sort: 20,
    level: 'Iniciante', hours: 8, prerequisites: 'Nenhum. Pode ser feito sem computador.',
    summary: 'Decomponha problemas, reconheça padrões e crie passos claros antes de programar.',
    objectives: ['Decompor um problema em partes menores', 'Identificar padrões e generalizar soluções', 'Separar o essencial do acessório (abstração)', 'Descrever um algoritmo verificável'],
    competencies: ['Resolução de problemas', 'Comunicação de soluções', 'Raciocínio lógico'],
    intro: 'Curso desplugado: todas as atividades podem ser feitas com papel e lápis e entregues depois. Proposta de 2 horas por aula e 2 horas para a atividade prática.',
    modules: [
      { id: 'pc-m1', title: 'Olhar para o problema', lessons: [
        L('pc-1', 'Decomposição: dividir para entender',
`Pensamento computacional é um jeito de organizar o raciocínio para resolver problemas de forma que uma pessoa ou um computador consiga executar a solução. Ele não depende de saber programar: começa quando você olha para uma situação e se pergunta quais são as partes envolvidas.

Decompor é dividir um problema grande em problemas menores. Organizar uma feira de ciências na escola parece difícil quando visto de uma vez. Separado em partes, fica mais fácil: definir data e local, convidar participantes, organizar as mesas, preparar a divulgação e registrar o que aconteceu. Cada parte pode ter uma responsável e um prazo.

Uma boa decomposição gera partes que podem ser resolvidas de forma relativamente independente. Se duas partes dependem muito uma da outra, registre essa dependência: a divulgação, por exemplo, só pode começar depois que a data estiver confirmada.

Exemplo: "preparar um lanche coletivo" pode ser dividido em: (1) saber quantas pessoas virão; (2) escolher o cardápio considerando restrições alimentares; (3) dividir quem traz cada item; (4) organizar a limpeza. Perceba que o passo 1 influencia todos os outros.`,
          'Escolha um desafio real da sua escola ou comunidade (sem dados pessoais). Faça um mapa com pelo menos cinco partes, indique quais dependem de outras e qual você faria primeiro.'),
        L('pc-2', 'Padrões e abstração',
`Reconhecer padrões é perceber semelhanças entre situações. Se você já organizou uma oficina, muitas etapas se repetem ao organizar uma palestra: escolher data, reservar espaço, fazer inscrições. Quando um padrão aparece, é possível reaproveitar a solução em vez de começar do zero.

Abstração é decidir quais detalhes importam para o objetivo. Um mapa de ônibus não mostra cada árvore da cidade: mostra as linhas, as paradas e as conexões, porque é isso que importa para quem vai se deslocar. Ao criar uma solução, pergunte: que informações eu realmente preciso?

Padrões e abstração juntos permitem generalizar. Em vez de escrever "inscrever a Ana, inscrever a Bia, inscrever a Carla", escrevemos "para cada pessoa da lista, registrar a inscrição". A regra geral funciona para três ou trezentas pessoas.

Exemplo: as receitas de bolo seguem um padrão — separar ingredientes, misturar, assar por um tempo, verificar. Os detalhes (sabor, tempo exato) mudam, mas a estrutura se mantém. Uma "receita geral" é uma abstração.`,
          'Compare três rotinas parecidas (por exemplo: ir à escola, ir ao curso, ir ao trabalho). Liste o que se repete, o que muda e escreva uma versão geral que sirva para as três.'),
      ]},
      { id: 'pc-m2', title: 'Da ideia ao algoritmo', lessons: [
        L('pc-3', 'Algoritmos e testes desplugados',
`Um algoritmo é uma sequência finita de passos claros que leva de uma situação inicial a um resultado. Para ser útil, cada passo precisa ser entendido da mesma forma por quem executa. "Coloque um pouco de sal" é ambíguo; "coloque uma colher de chá de sal" é mais preciso.

Uma forma divertida de testar algoritmos é a "robô humana": uma pessoa lê as instruções e outra executa exatamente o que foi escrito, sem completar lacunas. Os erros aparecem rapidamente e mostram onde a descrição precisa melhorar.

Também é importante pensar nos casos diferentes. O que acontece se faltar um ingrediente? E se a sala estiver ocupada? Incluir decisões ("se... então... senão...") torna o algoritmo mais robusto.

Ao final, registre o que você testou e o que mudou. Essa documentação simples ajuda outras pessoas a usar e melhorar a sua solução — e é exatamente o que equipes de tecnologia fazem todos os dias.`,
          'Escreva um algoritmo para desenhar uma figura simples em papel quadriculado. Peça a alguém para executá-lo sem ver o desenho original. Compare os resultados e registre duas correções.'),
      ]},
    ],
    practicePrompt: 'Escolha um problema da sua escola, curso ou comunidade. Apresente: (1) a decomposição em partes; (2) um padrão identificado; (3) uma abstração — o que você deixou de fora e por quê; (4) um algoritmo com pelo menos uma decisão; (5) como você testou. Pode ser feito no papel e fotografado (sem rostos ou dados pessoais).',
    criteria: ['Decomposição coerente em partes', 'Padrão e abstração justificados', 'Algoritmo claro com ao menos uma decisão', 'Registro de teste e melhoria'],
    questions: [
      Q('pc-q1', 'Dividir "organizar uma feira" em data, convites, mesas e divulgação é um exemplo de:', ['Abstração', 'Decomposição', 'Criptografia', 'Depuração'], 1, 'Decompor é separar um problema grande em partes menores.'),
      Q('pc-q2', 'Um mapa de ônibus que mostra só linhas e paradas usa principalmente:', ['Abstração', 'Repetição infinita', 'Decomposição', 'Compilação'], 0, 'A abstração mantém apenas os detalhes relevantes para o objetivo.'),
      Q('pc-q3', '"Para cada pessoa da lista, registrar a inscrição" é uma generalização baseada em:', ['Sorte', 'Reconhecimento de padrão', 'Hardware', 'Senha'], 1, 'Perceber que a mesma ação se repete permite escrever uma regra geral.'),
      Q('pc-q4', 'Qual instrução é mais adequada para um algoritmo?', ['Coloque um pouco de água', 'Faça do jeito certo', 'Coloque 200 ml de água', 'Use o bom senso'], 2, 'Passos precisos podem ser executados da mesma forma por qualquer pessoa.'),
      Q('pc-q5', 'Na atividade "robô humana", o objetivo é:', ['Executar exatamente o que está escrito para revelar lacunas', 'Adivinhar a intenção da autora', 'Terminar o mais rápido possível', 'Evitar testar o algoritmo'], 0, 'Executar literalmente expõe instruções ambíguas ou incompletas.'),
    ],
  },
  {
    id: 'javascript-interfaces', track: 'JavaScript', title: 'JavaScript e interfaces interativas', sort: 50,
    level: 'Iniciante', hours: 10, prerequisites: 'Sua primeira página na web (HTML e CSS básicos).',
    summary: 'Dê vida às páginas: variáveis, funções, eventos e mudanças na tela com JavaScript.',
    objectives: ['Declarar variáveis e usar tipos básicos', 'Escrever funções e condicionais', 'Responder a eventos de clique e formulário', 'Atualizar o conteúdo da página com acessibilidade'],
    competencies: ['Programação básica', 'Interatividade web', 'Depuração no navegador'],
    intro: 'Os exemplos podem ser executados no Laboratório da plataforma, que roda o código em uma área isolada do navegador. Proposta de 2,5 horas por aula e 2,5 horas para a prática.',
    modules: [
      { id: 'js-m1', title: 'Fundamentos da linguagem', lessons: [
        L('js-1', 'Variáveis, tipos e operações',
`JavaScript é a linguagem que os navegadores executam para tornar as páginas interativas. Você pode experimentar no Laboratório da plataforma ou no console do navegador (tecla F12, aba Console).

Variáveis guardam valores. Use const quando o valor não será reatribuído e let quando precisar mudar:

const nome = "Ana";
let vagas = 10;
vagas = vagas - 1;
console.log(nome, vagas); // Ana 9

Os tipos mais comuns são texto (string), número (number) e verdadeiro/falso (boolean). Textos podem ser combinados com crase: \`Olá, \${nome}!\`. Cuidado: "2" + 2 resulta em "22", porque o número é convertido em texto. Para converter, use Number("2").

Listas (arrays) guardam vários valores: const linguagens = ["HTML", "CSS", "JS"]; linguagens.length é 3 e linguagens[0] é "HTML" — a contagem começa em zero.`,
          'No Laboratório, crie variáveis para o nome de um projeto, o número de participantes e se ele está ativo. Mostre uma frase com console.log combinando os três valores.'),
        L('js-2', 'Funções e decisões',
`Funções agrupam instruções que podem ser reutilizadas. Elas recebem entradas (parâmetros) e podem devolver um resultado com return:

function situacaoVaga(inscritas, capacidade) {
  if (inscritas < capacidade) {
    return "Há vagas";
  } else {
    return "Lista de espera";
  }
}
console.log(situacaoVaga(8, 10)); // Há vagas

Comparações usam === (igual), !== (diferente), <, >, <= e >=. Prefira === a ==, que faz conversões automáticas e pode causar surpresas.

Para repetir ações em listas, use for...of:

for (const linguagem of ["HTML", "CSS", "JS"]) {
  console.log("Estudar " + linguagem);
}

Quando algo não funciona, leia a mensagem de erro com calma: ela costuma indicar a linha e o tipo do problema. Adicionar console.log em pontos diferentes mostra o caminho que o programa percorreu.`,
          'Escreva uma função que receba uma nota de 0 a 100 e devolva "Revisar", "Bom" ou "Excelente". Teste com 40, 70, 100 e com o limite exato de cada faixa.'),
      ]},
      { id: 'js-m2', title: 'JavaScript na página', lessons: [
        L('js-3', 'Eventos e mudanças acessíveis na tela',
`O DOM é a representação da página que o JavaScript consegue ler e modificar. Para selecionar um elemento, use document.querySelector:

<button id="contar" type="button">Contar</button>
<p id="saida" aria-live="polite">0 cliques</p>
<script>
  let cliques = 0;
  const botao = document.querySelector("#contar");
  const saida = document.querySelector("#saida");
  botao.addEventListener("click", () => {
    cliques++;
    saida.textContent = cliques + " cliques";
  });
</script>

Use elementos nativos (button, a, input, label) sempre que possível: eles já funcionam com teclado e leitores de tela. O atributo aria-live="polite" avisa tecnologias assistivas que um texto mudou.

Prefira textContent a innerHTML quando estiver exibindo texto digitado por alguém: innerHTML interpreta HTML e pode abrir brechas de segurança.

Em formulários, ouça o evento "submit", chame event.preventDefault() para tratar os dados na própria página e mostre mensagens de erro próximas ao campo, em texto, não apenas com cor.`,
          'No Laboratório, crie um botão que alterna entre tema claro e escuro e anuncia a mudança em um parágrafo com aria-live. Teste usando apenas o teclado (Tab e Enter).'),
      ]},
    ],
    practicePrompt: 'Crie uma mini aplicação: uma lista de tarefas de estudo em que é possível adicionar itens por um formulário e marcar como concluídos. Use pelo menos uma função, um evento e uma condicional. Explique como garantiu o uso por teclado e as mensagens acessíveis. Cole o código ou um link e descreva os testes.',
    criteria: ['Funcionamento: adicionar e concluir tarefas', 'Uso correto de função, evento e condição', 'Acessibilidade: teclado, rótulos e mensagens', 'Explicação dos testes realizados'],
    questions: [
      Q('js-q1', 'Qual declaração é indicada para um valor que não será reatribuído?', ['var', 'let', 'const', 'function'], 2, 'const impede reatribuição e deixa a intenção clara.'),
      Q('js-q2', 'Qual é o resultado de "2" + 2 em JavaScript?', ['4', '"22"', 'Erro', 'undefined'], 1, 'O operador + com texto concatena e converte o número em texto.'),
      Q('js-q3', 'Em ["HTML","CSS","JS"], qual índice acessa "HTML"?', ['0', '1', '3', '-1'], 0, 'Arrays começam a contagem no índice zero.'),
      Q('js-q4', 'Para exibir com segurança um texto digitado pela usuária, prefira:', ['innerHTML', 'textContent', 'eval', 'document.write'], 1, 'textContent trata o valor como texto, sem interpretar HTML.'),
      Q('js-q5', 'Por que usar <button> em vez de uma <div> clicável?', ['Porque é mais colorido', 'Porque já funciona com teclado e leitores de tela', 'Porque não precisa de JavaScript nunca', 'Porque carrega mais rápido sempre'], 1, 'Elementos nativos trazem acessibilidade embutida.'),
    ],
  },
  {
    id: 'python-dados', track: 'Python', title: 'Python para resolver problemas', sort: 60,
    level: 'Iniciante', hours: 10, prerequisites: 'Lógica de programação para começar.',
    summary: 'Escreva seus primeiros programas em Python para calcular, decidir e organizar dados.',
    objectives: ['Usar variáveis, entrada e saída em Python', 'Aplicar condicionais e laços', 'Organizar dados em listas e dicionários', 'Escrever funções testáveis'],
    competencies: ['Programação em Python', 'Manipulação de dados', 'Testes simples'],
    intro: 'Os exemplos podem ser executados no Laboratório Python da plataforma, que roda o código isolado no seu navegador (o primeiro carregamento pode demorar em conexões lentas). Proposta de 2,5 horas por aula e 2,5 horas para a prática.',
    modules: [
      { id: 'py-m1', title: 'Primeiros programas', lessons: [
        L('py-1', 'Variáveis, tipos e mensagens',
`Python é uma linguagem conhecida pela leitura clara. Um programa é executado de cima para baixo, linha a linha.

nome = "Maria"
idade = 16
print(f"Olá, {nome}! Você tem {idade} anos.")

Os tipos básicos são str (texto), int (inteiro), float (decimal) e bool (True/False). A função type(valor) mostra o tipo. Para converter texto em número, use int("10") ou float("2.5").

Em Python, a indentação (o recuo no início da linha) faz parte da linguagem: ela indica quais instruções pertencem a um bloco. Use 4 espaços de forma consistente.

Operações: + soma, - subtrai, * multiplica, / divide (resultado decimal), // divisão inteira, % resto. Exemplo: 17 // 5 é 3 e 17 % 5 é 2 — útil para saber, por exemplo, quantos grupos completos de 5 pessoas cabem em 17 inscrições e quantas sobram.`,
          'No Laboratório Python, calcule quantas equipes de 4 pessoas podem ser formadas com 23 participantes e quantas pessoas ficam sem equipe completa. Mostre o resultado com uma frase.'),
        L('py-2', 'Decisões e repetições',
`Condicionais escolhem caminhos:

nota = 75
if nota >= 90:
    print("Excelente")
elif nota >= 70:
    print("Aprovada")
else:
    print("Vamos revisar juntas")

Repetições executam um bloco várias vezes. O for percorre sequências:

for numero in range(1, 6):
    print(numero)   # 1, 2, 3, 4, 5

O while repete enquanto uma condição for verdadeira. Garanta que algo mude a cada rodada, senão o laço nunca termina:

vagas = 3
while vagas > 0:
    print("Vaga disponível:", vagas)
    vagas -= 1

Teste sempre os limites: o que acontece com nota 70 exata? E com 69? Esses casos revelam se a comparação (>= ou >) está correta.`,
          'Escreva um programa que percorra as notas [55, 70, 89, 90, 100] e mostre a situação de cada uma. Depois conte quantas foram aprovadas.'),
      ]},
      { id: 'py-m2', title: 'Organizando dados', lessons: [
        L('py-3', 'Listas, dicionários e funções',
`Listas guardam sequências; dicionários guardam pares chave-valor:

oficinas = ["Lógica", "Web", "Python"]
oficinas.append("IA")
inscricoes = {"Lógica": 12, "Web": 18, "Python": 9}
print(inscricoes["Web"])  # 18

Para percorrer um dicionário: for nome, total in inscricoes.items(): print(nome, total).

Funções organizam o código e permitem testar partes isoladas:

def taxa_ocupacao(inscritas, capacidade):
    if capacidade == 0:
        return 0
    return round(inscritas / capacidade * 100)

assert taxa_ocupacao(10, 20) == 50
assert taxa_ocupacao(0, 0) == 0

O assert interrompe o programa se a condição for falsa — uma forma simples de testar. Trate casos especiais (como divisão por zero) antes que causem erro.

Ao trabalhar com dados de pessoas, use dados fictícios ou agregados. Não exponha nomes, contatos ou informações sensíveis em exercícios.`,
          'Crie um dicionário com a capacidade e o número de inscritas de três oficinas fictícias. Escreva uma função que devolva as oficinas com mais de 80% de ocupação e teste-a com assert.'),
      ]},
    ],
    practicePrompt: 'Desenvolva um programa em Python que organize dados fictícios de uma atividade (por exemplo, presença em encontros). Ele deve usar lista ou dicionário, pelo menos uma função com teste (assert), uma condição e um laço, e mostrar um resumo final. Cole o código e explique as decisões e os testes.',
    criteria: ['Programa executa sem erros', 'Uso adequado de estruturas de dados', 'Função testada com assert', 'Explicação clara e dados fictícios'],
    questions: [
      Q('py-q1', 'Qual é o resultado de 17 // 5 em Python?', ['3.4', '3', '2', '4'], 1, '// é a divisão inteira.'),
      Q('py-q2', 'Em Python, a indentação serve para:', ['Deixar o código bonito apenas', 'Indicar quais instruções pertencem a um bloco', 'Acelerar o programa', 'Comentar o código'], 1, 'A indentação define a estrutura dos blocos.'),
      Q('py-q3', 'O que range(1, 4) gera?', ['1, 2, 3, 4', '0, 1, 2, 3', '1, 2, 3', '4'], 2, 'O valor final não é incluído.'),
      Q('py-q4', 'Como acessar o valor 18 em inscricoes = {"Web": 18}?', ['inscricoes[0]', 'inscricoes["Web"]', 'inscricoes.18', 'inscricoes("Web")'], 1, 'Dicionários são acessados pela chave.'),
      Q('py-q5', 'Um laço while que nunca altera sua condição:', ['Termina sozinho', 'Pode repetir indefinidamente', 'É mais rápido', 'Não é executado'], 1, 'É preciso que algo mude para o laço terminar.'),
    ],
  },
  {
    id: 'git-github', track: 'Git e GitHub', title: 'Git e GitHub para colaborar', sort: 45,
    level: 'Iniciante', hours: 6, prerequisites: 'Sua primeira página na web.',
    summary: 'Registre versões do seu código e colabore em projetos com Git e GitHub.',
    objectives: ['Entender controle de versão', 'Usar os comandos essenciais do Git', 'Publicar e colaborar no GitHub', 'Escrever boas mensagens de commit e README'],
    competencies: ['Controle de versão', 'Colaboração em equipe', 'Documentação'],
    intro: 'É possível praticar no computador com Git instalado ou pelo navegador no próprio GitHub (editando arquivos online). Não publique senhas, chaves ou dados pessoais em repositórios. Proposta de 2 horas por aula.',
    modules: [
      { id: 'git-m1', title: 'Versões e colaboração', lessons: [
        L('git-1', 'Por que controlar versões',
`Quem nunca teve arquivos como "trabalho_final", "trabalho_final2" e "trabalho_final_agora_vai"? O controle de versão resolve isso: ele registra o histórico de mudanças, quem fez cada uma e por quê, e permite voltar a versões anteriores.

Git é a ferramenta de controle de versão mais usada. Cada "foto" do projeto se chama commit. Um repositório é a pasta do projeto acompanhada pelo Git, com todo o seu histórico.

Os três estados principais: arquivos modificados (você alterou), preparados (você escolheu incluir no próximo commit, com git add) e registrados (salvos no histórico, com git commit).

Comandos essenciais:
git init — inicia um repositório
git status — mostra o que mudou
git add index.html — prepara o arquivo
git commit -m "Adiciona página inicial" — registra a versão
git log --oneline — mostra o histórico

Uma boa mensagem de commit explica o que mudou em poucas palavras, no imperativo: "Corrige contraste do botão" é melhor do que "mudanças".`,
          'Crie um repositório (no computador ou no GitHub pelo navegador) com sua página da web. Faça pelo menos três commits com mensagens claras e copie o histórico (git log --oneline ou a lista de commits do GitHub).'),
        L('git-2', 'GitHub, branches e pull requests',
`O GitHub é uma plataforma que hospeda repositórios Git na internet e facilita a colaboração. Comandos para sincronizar: git push envia seus commits; git pull traz as mudanças de outras pessoas.

Uma branch (ramificação) permite trabalhar em uma mudança sem afetar a versão principal (geralmente chamada main):

git switch -c melhora-menu
# edita arquivos, faz commits
git push -u origin melhora-menu

Depois, abre-se um pull request: um pedido para incorporar as mudanças, onde colegas podem revisar, comentar e aprovar. Revisar código é um ato de colaboração: comente sobre o código, não sobre a pessoa, e sugira alternativas.

Quando duas pessoas alteram a mesma linha, ocorre um conflito. O Git marca o trecho com <<<<<<<, ======= e >>>>>>>; você escolhe o conteúdo correto, remove as marcações e faz um novo commit.

O arquivo README.md apresenta o projeto: o que é, como usar, quem participou e a licença. Ele é a "porta de entrada" do repositório.`,
          'Em dupla (ou simulando sozinha com duas branches), crie uma branch, altere o README e abra um pull request. Peça uma revisão e registre um comentário recebido e como você respondeu.'),
      ]},
    ],
    practicePrompt: 'Publique (de forma privada ou pública, conforme sua escolha) um repositório com um projeto seu contendo: README com descrição e instruções, pelo menos cinco commits com mensagens claras e uma branch com pull request. Envie o link ou, se o repositório for privado, o histórico de commits e uma descrição do processo. Confirme que nenhum dado pessoal ou senha foi publicado.',
    criteria: ['README claro', 'Histórico de commits com boas mensagens', 'Uso de branch e pull request', 'Cuidado com dados e segredos'],
    questions: [
      Q('git-q1', 'O que é um commit?', ['Um servidor de hospedagem', 'Um registro de uma versão do projeto no histórico', 'Uma senha do GitHub', 'Um tipo de arquivo de imagem'], 1, 'Cada commit é uma "foto" registrada do projeto.'),
      Q('git-q2', 'Qual comando prepara um arquivo para o próximo commit?', ['git log', 'git add', 'git status', 'git init'], 1, 'git add move o arquivo para a área de preparação.'),
      Q('git-q3', 'Para que serve uma branch?', ['Apagar o histórico', 'Trabalhar em mudanças sem afetar a versão principal', 'Criar uma senha', 'Publicar o site automaticamente'], 1, 'Branches isolam o trabalho até a integração.'),
      Q('git-q4', 'Qual mensagem de commit é mais útil?', ['ajustes', 'aaa', 'Corrige contraste do botão de inscrição', 'final mesmo'], 2, 'Mensagens claras explicam o que mudou.'),
      Q('git-q5', 'O que NUNCA deve ser enviado a um repositório?', ['README', 'Arquivos HTML', 'Senhas e chaves de acesso', 'Mensagens de commit'], 2, 'Segredos publicados podem ser copiados e usados indevidamente.'),
    ],
  },
  {
    id: 'ia-com-proposito', track: 'Inteligência artificial', title: 'Inteligência artificial com propósito', sort: 70,
    level: 'Iniciante', hours: 8, prerequisites: 'Cidadania e segurança digital.',
    summary: 'Entenda como funcionam sistemas de IA, use-os com senso crítico e responsabilidade.',
    objectives: ['Explicar de forma simples como modelos aprendem com dados', 'Escrever instruções (prompts) claras e verificar respostas', 'Reconhecer vieses, limites e riscos', 'Planejar um uso responsável de IA em um projeto'],
    competencies: ['Letramento em IA', 'Pensamento crítico', 'Ética e privacidade'],
    intro: 'Não é necessário criar contas em serviços de IA para concluir o curso: as atividades podem ser feitas com exemplos fornecidos. Se usar alguma ferramenta, não insira dados pessoais seus ou de outras pessoas. Proposta de 2 horas por aula e 2 horas para a prática.',
    modules: [
      { id: 'ia-m1', title: 'Como a IA funciona', lessons: [
        L('ia-1', 'Aprender com exemplos',
`Inteligência artificial é um campo que cria sistemas capazes de realizar tarefas associadas à inteligência humana, como reconhecer imagens, traduzir textos ou gerar respostas. Boa parte dos sistemas atuais usa aprendizado de máquina: em vez de receber todas as regras escritas por pessoas, o sistema identifica padrões em muitos exemplos.

Imagine ensinar a separar e-mails comuns de mensagens indesejadas. Mostramos milhares de exemplos já classificados; o modelo ajusta seus parâmetros para acertar cada vez mais. Depois, ele tenta classificar mensagens novas. A qualidade do resultado depende muito da qualidade e da diversidade dos exemplos.

Modelos de linguagem, como os assistentes de conversa, foram treinados com grandes volumes de texto para prever continuações prováveis. Isso permite produzir textos fluentes, mas não garante que o conteúdo seja verdadeiro: o modelo pode inventar informações com confiança (às vezes chamadas de "alucinações").

Por isso, a IA é uma ferramenta: útil para rascunhos, ideias e explicações, mas o julgamento, a verificação e a responsabilidade pelo resultado continuam sendo de quem a usa.`,
          'Liste cinco situações do seu dia a dia em que você acredita haver IA envolvida (recomendações, filtros, tradução...). Para cada uma, indique quais exemplos (dados) o sistema provavelmente usou para aprender.'),
        L('ia-2', 'Prompts claros e verificação',
`Um prompt é a instrução dada a um sistema de IA generativa. Instruções vagas produzem respostas vagas. Um bom prompt costuma incluir: o papel ou contexto, a tarefa, o formato esperado e as restrições.

Vago: "Fale sobre Python."
Claro: "Explique para uma estudante do ensino médio, em até 5 frases, o que é uma variável em Python, com um exemplo usando o nome de uma fruta."

Verifique sempre: as informações conferem com fontes confiáveis? O código funciona quando executado? Há datas, números ou citações que precisam ser checados? Peça ao sistema as fontes, mas confira se elas realmente existem.

Ao usar IA em trabalhos, seja transparente: indique em que etapas a ferramenta ajudou e o que você revisou ou alterou. Copiar uma resposta sem compreender não desenvolve suas competências — use a IA para aprender, não para pular o aprendizado.`,
          'Reescreva três prompts vagos tornando-os claros (contexto, tarefa, formato, restrições). Se tiver acesso a uma ferramenta, compare as respostas e registre o que precisou ser verificado ou corrigido.'),
      ]},
      { id: 'ia-m2', title: 'Responsabilidade', lessons: [
        L('ia-3', 'Vieses, privacidade e impacto',
`Se os dados de treinamento refletem desigualdades, o sistema pode reproduzi-las. Um sistema de reconhecimento de imagens treinado com poucas fotos de mulheres negras tende a errar mais com esse grupo. Um gerador de imagens pode associar "engenheira" a estereótipos. Esse é o viés algorítmico.

Mais mulheres e pessoas diversas participando da criação de tecnologias ajudam a perceber esses problemas e a construir soluções mais justas. Perguntas úteis: quem pode ser prejudicado por um erro? Quem participou do desenvolvimento? Os dados representam as pessoas afetadas?

Privacidade: não insira em ferramentas de IA dados pessoais, documentos, fotos de outras pessoas ou informações confidenciais sem autorização. No Brasil, a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018) estabelece regras para o tratamento de dados pessoais, com cuidado especial para dados de crianças e adolescentes.

Usar IA com propósito significa partir de um problema real, avaliar se a IA é de fato a melhor solução, considerar riscos e manter pessoas responsáveis pelas decisões importantes.`,
          'Escolha um uso de IA (por exemplo, um app de recomendação de cursos). Identifique um possível viés, um risco de privacidade e uma medida para reduzir cada um.'),
      ]},
    ],
    practicePrompt: 'Proponha o uso de IA para apoiar um problema da sua comunidade ou escola. Descreva: o problema; como a IA ajudaria; quais dados seriam necessários e como protegê-los; possíveis vieses e como mitigá-los; como as respostas seriam verificadas por pessoas; e um exemplo de prompt claro. Indique se você usou alguma ferramenta de IA na elaboração e como revisou o resultado.',
    criteria: ['Problema e proposta bem definidos', 'Análise de dados, privacidade e vieses', 'Plano de verificação humana', 'Transparência sobre o uso de IA'],
    questions: [
      Q('ia-q1', 'Aprendizado de máquina significa, principalmente:', ['Escrever todas as regras manualmente', 'Identificar padrões a partir de exemplos', 'Usar apenas robôs físicos', 'Conectar computadores à internet'], 1, 'O modelo ajusta-se a partir de dados de exemplo.'),
      Q('ia-q2', 'Uma resposta fluente de um assistente de IA:', ['É sempre verdadeira', 'Pode conter informações inventadas e precisa ser verificada', 'Dispensa fontes', 'Tem validade oficial'], 1, 'Fluência não garante veracidade.'),
      Q('ia-q3', 'Qual prompt é mais claro?', ['Fale de IA', 'Me ajuda', 'Explique em 5 frases, para estudantes do ensino médio, o que é viés algorítmico, com um exemplo', 'Faça tudo'], 2, 'Contexto, tarefa, formato e restrições tornam o pedido claro.'),
      Q('ia-q4', 'Viés algorítmico pode surgir quando:', ['Os dados de treinamento não representam bem todas as pessoas', 'O computador está desligado', 'O texto está em português', 'Há muitas cores na tela'], 0, 'Dados desequilibrados levam a erros desiguais.'),
      Q('ia-q5', 'Antes de colar um documento com dados de colegas em uma ferramenta de IA, você deve:', ['Colar sem preocupação', 'Ter autorização e avaliar se é necessário, preferindo dados anonimizados', 'Publicar nas redes', 'Enviar para todas as pessoas'], 1, 'Proteção de dados pessoais exige necessidade e autorização.'),
    ],
  },
  {
    id: 'computacao-nuvem', track: 'Computação em nuvem', title: 'Computação em nuvem e boas práticas', sort: 80,
    level: 'Intermediário', hours: 6, prerequisites: 'Git e GitHub para colaborar.',
    summary: 'Entenda o que é a nuvem, como sites são publicados e como cuidar de segurança e custos.',
    objectives: ['Explicar o que é computação em nuvem e seus modelos (IaaS, PaaS, SaaS)', 'Compreender como uma aplicação web é publicada', 'Aplicar boas práticas de segurança e segredos', 'Reconhecer custos e responsabilidade no uso de recursos'],
    competencies: ['Fundamentos de nuvem', 'Publicação de aplicações', 'Segurança e governança'],
    intro: 'Não é necessário cadastrar cartão de crédito ou criar contas pagas. As atividades podem ser feitas com diagramas e com publicação gratuita de páginas estáticas, se você desejar. Proposta de 2 horas por aula.',
    modules: [
      { id: 'nv-m1', title: 'Fundamentos da nuvem', lessons: [
        L('nv-1', 'O que é a nuvem',
`"Nuvem" é o uso de recursos de computação — servidores, armazenamento, bancos de dados, redes — oferecidos pela internet por provedores, em vez de comprados e mantidos localmente. Os recursos ficam em data centers físicos espalhados pelo mundo; "nuvem" é só um nome para essa forma de acesso sob demanda.

Modelos de serviço:
• IaaS (infraestrutura como serviço): você aluga máquinas virtuais e cuida do sistema operacional e da aplicação.
• PaaS (plataforma como serviço): você envia o código e o provedor cuida dos servidores.
• SaaS (software como serviço): você usa o software pronto pelo navegador, como um editor de documentos on-line.

Vantagens: escalar recursos conforme a necessidade, pagar pelo uso e acessar de qualquer lugar. Desafios: dependência do provedor, custos que crescem sem acompanhamento, e a responsabilidade compartilhada pela segurança — o provedor protege a infraestrutura, mas a configuração correta dos acessos e dos dados é de quem usa.`,
          'Classifique dez serviços que você conhece (e-mail, armazenamento de fotos, hospedagem de site...) em IaaS, PaaS ou SaaS e justifique três escolhas.'),
        L('nv-2', 'Publicar com segurança e responsabilidade',
`Publicar uma aplicação web envolve: o código (por exemplo, em um repositório Git), um processo de construção (build), um ambiente de execução e um endereço (domínio). Muitas plataformas conectam-se ao repositório e publicam automaticamente a cada mudança — isso se chama implantação contínua.

Segredos (senhas de banco, chaves de API) nunca devem ficar no código. Use variáveis de ambiente configuradas na plataforma, com acesso restrito. Se um segredo for publicado por engano, troque-o imediatamente: apagar o commit não basta, pois cópias podem existir.

Boas práticas: princípio do menor privilégio (cada pessoa ou serviço com apenas o acesso necessário), autenticação em duas etapas nas contas, cópias de segurança testadas e registros (logs) para investigar problemas.

Custos: configure alertas de orçamento, desligue recursos que não estão em uso e prefira planos gratuitos para estudos. Sustentabilidade também importa: recursos ociosos consomem energia.`,
          'Desenhe o caminho de uma página desde o seu computador até o navegador de outra pessoa (repositório, build, hospedagem, domínio). Marque onde ficam os segredos e duas medidas de segurança.'),
      ]},
    ],
    practicePrompt: 'Elabore um plano de publicação para um projeto do programa: escolha um modelo (IaaS, PaaS ou SaaS) justificando; descreva o fluxo do código até a publicação; liste quais segredos existem e onde serão guardados; defina quem terá cada tipo de acesso; e indique como acompanhar custos e fazer cópias de segurança. Pode incluir um diagrama (foto ou link).',
    criteria: ['Escolha de modelo justificada', 'Fluxo de publicação compreensível', 'Gestão de segredos e acessos', 'Plano de custos e cópias de segurança'],
    questions: [
      Q('nv-q1', 'Um editor de documentos usado pelo navegador é um exemplo de:', ['IaaS', 'PaaS', 'SaaS', 'Hardware local'], 2, 'O software pronto é oferecido como serviço.'),
      Q('nv-q2', 'Onde devem ficar senhas de banco de dados de uma aplicação?', ['No README', 'Em variáveis de ambiente com acesso restrito', 'No código-fonte público', 'Em um post nas redes'], 1, 'Segredos não devem ficar no código.'),
      Q('nv-q3', 'Se uma chave de API foi publicada por engano, o mais importante é:', ['Apagar o commit e esquecer', 'Trocar (revogar) a chave imediatamente', 'Renomear o repositório', 'Esperar alguém avisar'], 1, 'Cópias podem existir; a chave precisa ser invalidada.'),
      Q('nv-q4', 'O princípio do menor privilégio significa:', ['Todas as pessoas são administradoras', 'Cada pessoa ou serviço recebe apenas o acesso necessário', 'Ninguém tem acesso', 'Usar a mesma senha para todos'], 1, 'Menos acesso reduz o impacto de erros e invasões.'),
      Q('nv-q5', 'Uma boa prática para controlar custos na nuvem é:', ['Deixar recursos ligados sempre', 'Configurar alertas de orçamento e desligar recursos ociosos', 'Criar várias contas pagas', 'Ignorar a fatura'], 1, 'Acompanhamento evita surpresas e desperdício.'),
    ],
  },
];
