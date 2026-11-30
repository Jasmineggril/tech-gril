import { OrbitArt, Journey } from "@/components/OrbitArt";
import { Mark } from "@/components/Logo";
import { PROGRAM_NAME } from "@/components/Program";
import { admin } from "@/lib/db";
import { sessionUser } from "@/lib/neon-auth";
import { label } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "TECH GIRL UnDF — Programa de extensão PIBEX 2026/2027" };

// Cronograma relativo do plano de trabalho (M1–M12), usado enquanto não há datas confirmadas.
const ROADMAP = ["Planejamento e mobilização", "Integração e formação inicial", "Fundamentos de programação", "Desenvolvimento web", "Desenvolvimento de aplicações", "Python, dados e APIs", "Inteligência artificial", "Computação em nuvem", "Projetos e inovação", "Hackathon Tech Girl UnDF", "Ações nas escolas e eventos", "Demo Day e encerramento"];

const STAGES = [
  { key: "universitaria", title: "Graduação na UnDF", tag: "Público prioritário", text: "Formação contínua em tecnologia, desenvolvimento de projetos, inovação, liderança e preparação para a atuação extensionista: as universitárias também atuam junto às escolas." },
  { key: "medio", title: "Ensino Médio da rede pública do DF", tag: "Comunidade", text: "Programação, desenvolvimento web, projetos em equipe e caminhos de formação: cursos técnicos, graduação, bolsas e oportunidades." },
  { key: "fundamental_ii", title: "Ensino Fundamental II da rede pública do DF", tag: "Comunidade", text: "Cidadania digital, pensamento computacional, lógica e primeiros projetos, com atividades que funcionam também sem computador." },
  { key: "comunidade", title: "Professoras e mulheres interessadas em tecnologia", tag: "Comunidade", text: "Cidadania e segurança digital, lógica, primeira página na web e inteligência artificial com propósito." },
];

async function data() {
  const svc = admin();
  const [goals, courses, events, projects, schools, hack, team] = await Promise.all([
    svc.from("program_goals").select("key,label,target,source").eq("program_id", "techgirl").order("sort"),
    svc.from("courses").select("id,title,track,audiences,published_version,course_versions(version,status,hours,hours_status,content)").order("sort"),
    svc.from("events").select("type,status,counts_for_goal,starts_at"),
    svc.from("projects").select("status"),
    svc.from("schools").select("status,students_reached"),
    svc.from("hackathons").select("title,status,regulation_status").limit(1),
    svc.from("profiles").select("role,status").in("role", ["coordenacao", "mentora"]).eq("status", "aprovada"),
  ]);
  return { goals: goals.data || [], courses: courses.data || [], events: events.data || [], projects: projects.data || [], schools: schools.data || [], hack: hack.data?.[0], team: team.data || [] };
}

export default async function Home() {
  const [u, d] = await Promise.all([sessionUser(), data()]);
  const goal = (k: string) => d.goals.find((g: any) => g.key === k)?.target ?? 0;
  const acts = d.events.filter((e: any) => e.counts_for_goal);
  const byStatus = (s: string) => acts.filter((e: any) => e.status === s).length;
  const published = d.courses.filter((c: any) => c.published_version);
  const inReview = d.courses.filter((c: any) => !c.published_version);
  const proposedHours = d.courses.every((c: any) => (c.course_versions || []).every((v: any) => v.hours_status === "proposta"));
  const validatedSchools = d.schools.filter((s: any) => ["validada", "encerrada"].includes(s.status)).length;
  const validatedProjects = d.projects.filter((p: any) => p.status === "validado").length;
  const nav = [["#programa", "Apresentação"], ["#equipe", "Equipe"], ["#cursos", "Cursos"], ["#agenda", "Agenda"], ["#projetos", "Projetos"], ["#escolas", "Escolas"], ["#materiais", "Materiais"], ["#novidades", "Novidades"], ["#contato", "Contato"]];
  return (
    <div className="home">
      <header className="home-top">
        <a className="brand" href="/sobre" aria-label="TECH GIRL UnDF — sobre o programa"><Mark /><span className="brand-text">TECH GIRL<small>UnDF</small></span></a>
        <nav aria-label="Seções da página" className="home-nav">{nav.map(([h, l]) => <a key={h} href={h}>{l}</a>)}</nav>
        <div className="row">
          {u ? <a className="btn small" href="/painel">Meu painel</a> : <a className="btn small" href="/entrar">Entrar</a>}
        </div>
      </header>

      <main id="conteudo">
        <section className="home-wrap" style={{ paddingTop: "1.5rem" }} id="programa">
          <div className="hero">
            <div className="hero-copy">
              <p className="hero-kicker">TECH GIRL · Códigos que incluem</p>
              <h1 className="hero-title">Aprender tecnologia.<br /><span>Ampliar possibilidades.</span></h1>
              <p className="hero-lead"><strong>{PROGRAM_NAME}</strong>: projeto de extensão universitária do Programa Institucional de Bolsas de Extensão (PIBEX) da Universidade do Distrito Federal — UnDF, edição 2026/2027. Forma meninas e mulheres em tecnologia, com aulas práticas, projetos com propósito e acompanhamento próximo.</p>
              <div className="hero-actions">
                <a className="btn" href={u ? "/painel" : "/entrar"}>{u ? "Ir para o meu painel" : "Entrar na plataforma"}</a>
                <a className="btn secondary" href="#como-funciona">Como funciona</a>
              </div>
            </div>
            <OrbitArt />
          </div>
          <dl className="home-facts" style={{ marginTop: "1rem" }}>
            <div><dt>Natureza</dt><dd>Extensão universitária</dd></div>
            <div><dt>Área temática</dt><dd>Tecnologia e Produção</dd></div>
            <div><dt>Finalidades</dt><dd>Educação, inclusão digital e protagonismo feminino</dd></div>
            <div><dt>Território</dt><dd>Distrito Federal</dd></div>
          </dl>
          <p className="small muted">Esta apresentação é pública. A plataforma de estudos e de gestão é restrita: a entrada é por convite ou aprovação da coordenação, e os dados das participantes nunca aparecem aqui.</p>
        </section>

        <section className="home-wrap" aria-labelledby="jornada">
          <h2 id="jornada">Uma jornada, muitas descobertas</h2>
          <p>Do aprendizado à transformação social.</p>
          <Journey />
          <p className="small muted">Percurso de referência · calendário sujeito à validação da coordenação.</p>
        </section>

        <section className="home-band">
          <div className="home-wrap">
            <h2>Objetivos</h2>
            <ul className="home-goals">
              <li><strong>Formar</strong> estudantes da UnDF e da comunidade em fundamentos de computação, programação, web, dados, inteligência artificial e nuvem.</li>
              <li><strong>Incluir</strong> meninas e mulheres no mundo digital, com cidadania, segurança e acessibilidade, considerando quem tem pouco acesso a computador e internet.</li>
              <li><strong>Fortalecer o protagonismo feminino</strong> com referências de mulheres na tecnologia, mentorias, portfólio e caminhos de continuidade dos estudos.</li>
              <li><strong>Integrar universidade e escola pública</strong>: universitárias desenvolvem projetos e levam oficinas a escolas da rede pública do DF.</li>
            </ul>
          </div>
        </section>

        <section className="home-wrap" aria-labelledby="publico">
          <h2 id="publico">Para quem é</h2>
          <div className="grid g2">
            {STAGES.map((s) => (
              <article key={s.key} className="card">
                <p className="eyebrow">{s.tag}</p>
                <h3>{s.title}</h3>
                <p className="small">{s.text}</p>
                <p className="small muted" style={{ margin: 0 }}>Cursos indicados: {published.filter((c: any) => (c.audiences || []).includes(s.key)).map((c: any) => c.title).join(" · ") || "em preparação"}</p>
              </article>
            ))}
          </div>
          <p className="alert info small" style={{ marginTop: "1rem" }}><strong>Ensino Fundamental I:</strong> é uma possibilidade de expansão, sujeita à definição pedagógica da coordenação. Ainda não é um atendimento aprovado nem disponível.</p>
          <p className="small muted">No cadastro, <strong>escolaridade</strong> e <strong>experiência com tecnologia</strong> são perguntas diferentes: a trilha recomendada considera as duas.</p>
        </section>

        <section className="home-wrap" id="cursos" aria-labelledby="cursos-t">
          <h2 id="cursos-t">Trilhas de aprendizagem</h2>
          <p>Cada curso tem objetivo, público recomendado, nível, pré-requisitos, competências, carga horária proposta, módulos e aulas, exercícios, questionário corrigido no servidor, atividade prática avaliada pela equipe e critérios de conclusão. A versão do conteúdo fica registrada em cada matrícula: alterações posteriores não reescrevem o histórico de quem já começou.</p>
          <div className="table-wrap"><table>
            <thead><tr><th>Trilha</th><th>Curso</th><th>Público indicado</th><th>Carga proposta</th><th>Situação</th></tr></thead>
            <tbody>{d.courses.map((c: any) => { const v = (c.course_versions || []).sort((a: any, b: any) => b.version - a.version)[0]; return (
              <tr key={c.id}><td>{c.track}</td><td>{c.title}</td><td className="small">{(c.audiences || []).map((a: string) => ({ fundamental_ii: "Fund. II", medio: "Médio", universitaria: "Graduação", comunidade: "Comunidade" } as Record<string, string>)[a]).join(", ")}</td><td>{v ? `${Number(v.hours)} h` : "—"}</td><td><span className={`badge ${c.published_version ? "ok" : "warn"}`}>{c.published_version ? "Publicado" : "Em revisão pedagógica"}</span></td></tr>
            ); })}</tbody>
          </table></div>
          <p className="small muted">{published.length} curso(s) publicado(s) e {inReview.length} aguardando aprovação pedagógica.{proposedHours ? " Todas as cargas horárias são propostas e dependem de validação da coordenação." : ""} Laboratório de programação (HTML, CSS, JavaScript e Python) executa os exemplos em ambiente isolado no navegador.</p>
        </section>

        <section className="home-band" id="como-funciona">
          <div className="home-wrap">
            <h2>Como funciona para a participante</h2>
            <ol className="home-flow">
              {["Convite ou solicitação aprovada pela coordenação", "Acolhimento: regras, diagnóstico e trilha recomendada", "Aulas com progresso salvo em qualquer dispositivo", "Exercícios, questionário e atividade prática", "Feedback da equipe e nova tentativa quando preciso", "Conferência dos requisitos e solicitação de validação", "Validação institucional pela UnDF", "Certificado emitido pela UnDF disponível na plataforma"].map((s, i) => <li key={s}><span>{i + 1}</span>{s}</li>)}
            </ol>
            <p className="small">Durante o percurso: mentorias com agenda, dúvidas por aula, espaço moderado da turma, canal reservado para comunicar dificuldades ou desrespeito, assistente de estudos, portfólio individual e lembretes configuráveis.</p>
            <p className="alert warn small"><strong>Certificação:</strong> o certificado oficial segue o fluxo institucional da UnDF. A plataforma só disponibiliza o documento efetivamente emitido e registra a referência dele. O comprovante gerado pela plataforma é um <strong>registro interno</strong>, sem assinatura nem reconhecimento de carga horária.</p>
          </div>
        </section>

        <section className="home-wrap" id="agenda" aria-labelledby="metas-t">
          <h2 id="metas-t">Metas e execução</h2>
          <p className="small muted">Valores configuráveis pela coordenação, conforme o plano de trabalho vigente. Só contam como realizados os itens <strong>validados</strong> (executados, com presença e evidências conferidas).</p>
          <div className="grid g3">
            {[
              ["Atividades formativas", `${byStatus("validada")} de ${goal("atividades")} validadas`, `${byStatus("planejada")} em planejamento · ${byStatus("confirmada")} confirmadas · ${byStatus("executada")} realizadas aguardando validação`],
              ["Projetos", `${validatedProjects} de ${goal("projetos")} validados`, `${d.projects.length} vaga(s) de projeto cadastrada(s) como proposta`],
              ["Hackathon Tech Girl UnDF", `${d.hack?.status === "validada" ? 1 : 0} de ${goal("hackathon")}`, `Situação: ${label(d.hack?.status)} · regulamento ${d.hack?.regulation_status === "aprovado" ? "aprovado" : "em minuta"}`],
              ["Escolas públicas", `${validatedSchools} de ${goal("escolas")} com ação validada`, `${d.schools.length} articulação(ões) cadastrada(s), sem parceria confirmada`],
              ["Estudantes da UnDF", `meta de ${goal("estudantes_undf")}`, "Pessoas únicas, sem dupla contagem"],
              ["Educação básica", `meta de ${goal("estudantes_basica")}`, "Pessoas únicas, sem dupla contagem"],
            ].map(([t, n, s]) => <div key={t} className="card"><p className="eyebrow">{t}</p><p style={{ margin: ".2rem 0", fontWeight: 700, fontSize: "1.15rem" }}>{n}</p><p className="small muted" style={{ margin: 0 }}>{s}</p></div>)}
          </div>
          <h3 style={{ marginTop: "1.5rem" }}>Cronograma de referência (M1–M12)</h3>
          <p className="small muted">Meses relativos do plano de trabalho, usados enquanto as datas não são confirmadas. A agenda da plataforma diferencia atividades planejadas, confirmadas, realizadas e validadas.</p>
          <ol className="home-roadmap">{ROADMAP.map((r, i) => <li key={r}><b>M{i + 1}</b>{r}</li>)}</ol>
        </section>

        <section className="home-band" id="projetos">
          <div className="home-wrap grid g2">
            <div>
              <h2>Projetos e hackathon</h2>
              <p className="small">Projetos em equipe com objetivos, etapas, tarefas, entregas, orientação, repositório e apresentação final. O Hackathon Tech Girl UnDF reúne regulamento, inscrições, formação de equipes, cronograma, infraestrutura, mentorias, critérios de avaliação com pesos e registro dos resultados.</p>
              <p className="small muted">Os cadastros iniciais são propostas: não há equipes, inscrições, resultados ou premiações registrados.</p>
            </div>
            <div id="escolas">
              <h2>Escolas públicas</h2>
              <p className="small">Articulação com pelo menos três escolas da rede pública do DF, com etapa de ensino, região, infraestrutura, necessidades, responsáveis, contatos de acesso restrito à coordenação e situação da parceria.</p>
              <p className="small muted">Nenhuma parceria está confirmada nesta versão: as escolas cadastradas são propostas de articulação.</p>
            </div>
          </div>
        </section>

        <section className="home-wrap" id="equipe" aria-labelledby="equipe-t">
          <h2 id="equipe-t">Equipe</h2>
          <div className="grid g3">
            <article className="card"><p className="eyebrow">Coordenação</p><h3>Prof.ª Cíntia da Costa Souza</h3><p className="small muted">Coordenação do projeto e validação pedagógica e institucional.</p></article>
            <article className="card"><p className="eyebrow">Execução e desenvolvimento</p><h3>Jasmine de Sá Araujo</h3><p className="small muted">Execução, desenvolvimento e apoio tecnológico.</p></article>
            <article className="card"><p className="eyebrow">Execução e apoio tecnológico</p><h3>Jeysllene de Vasconcelos Brito</h3><p className="small muted">Execução e apoio tecnológico.</p></article>
          </div>
          <p className="small muted">Na plataforma, as três integrantes têm contas individuais com os mesmos poderes administrativos; a coordenação institucional do projeto é da profa. Cíntia. Não há conta compartilhada nem um único e-mail administrativo.</p>
        </section>

        <section className="home-band" id="materiais">
          <div className="home-wrap grid g2">
            <div>
              <h2>Materiais e acompanhamento</h2>
              <ul className="small">
                <li>Kit da facilitadora: planos de aula com objetivos, duração, recursos, exercícios, avaliação e alternativas para escolas com poucos equipamentos.</li>
                <li>Biblioteca com materiais autorais do TECH GIRL e referências institucionais da UnDF (normas e cartilhas), com autorias identificadas.</li>
                <li>Evidências por atividade, com presença, materiais e registros autorizados. As horas previstas, a participação registrada e as horas validadas ficam separadas.</li>
                <li>Relatórios por período, turma, escola, curso e projeto, sem dupla contagem de pessoas, com exportação CSV e JSON.</li>
                <li>Diagnóstico inicial e avaliação final de aprendizagem, interesse, autoconfiança, pertencimento e intenção de continuidade, publicados só como indicadores agregados.</li>
              </ul>
            </div>
            <div id="novidades">
              <h2>Novidades</h2>
              <p className="small">Notícias, resultados e informações institucionais são publicados dentro da plataforma só depois de revisão e aprovação, com responsável e data de atualização. Nenhum conteúdo é divulgado fora do ambiente restrito sem autorização.</p>
              <a className="btn secondary small" href="/novidades">Ver novidades</a>
            </div>
          </div>
        </section>

        <section className="home-wrap" aria-labelledby="priv-t">
          <h2 id="priv-t">Privacidade, menores e acessibilidade</h2>
          <div className="grid g2">
            <div className="card">
              <h3>Dados e autorizações</h3>
              <p className="small">Coleta mínima de dados, com aviso de privacidade (LGPD). Cada participante vê apenas os próprios registros; mentoras veem apenas as turmas atribuídas, com as permissões aplicadas no servidor e no banco. A exposição de nomes, imagens ou trabalhos exige autorização registrada.</p>
              <p className="small">Participantes menores de 18 anos só têm acesso depois que a coordenação valida a autorização da pessoa responsável.</p>
            </div>
            <div className="card">
              <h3>Menores de 13 anos</h3>
              <p className="small">A conta é individual, com e-mail e senha, e não depende de contas pessoais em serviços de terceiros. Para estudantes com menos de 13 anos, a <strong>proposta</strong> é atender em atividades mediadas na escola, conduzidas pela equipe, com contas criadas apenas mediante autorização da pessoa responsável e validação institucional, ou com o uso de materiais impressos e desplugados. Essa proposta depende de validação da UnDF.</p>
            </div>
          </div>
          <p className="small muted">Referência de verificação: WCAG 2.2 nível AA (teclado, foco visível, leitores de tela, contraste, ampliação de texto). Uso otimizado para celular e internet limitada, com rascunhos salvos também offline e atividades que podem ser feitas no papel e entregues depois.</p>
        </section>

        <section className="home-band" id="contato">
          <div className="home-wrap">
            <h2>Contato</h2>
            <p className="small">Participantes falam com a equipe pelo canal <strong>Pedir ajuda</strong> da plataforma, que é reservado e visível só à coordenação. Os contatos institucionais oficiais do programa serão publicados aqui depois da validação da coordenação.</p>
            <p className="small"><a href="/privacidade">Aviso de privacidade e regras de participação</a></p>
          </div>
        </section>
      </main>

      <footer className="home-foot">
        <p>{PROGRAM_NAME}</p>
        <p>Projeto de extensão universitária · PIBEX · Universidade do Distrito Federal — UnDF · edição 2026/2027</p>
        <p>Equipe: Cíntia da Costa Souza (coordenação) · Jasmine de Sá Araujo · Jeysllene de Vasconcelos Brito</p>
      </footer>
    </div>
  );
}
