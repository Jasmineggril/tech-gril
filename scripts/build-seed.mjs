// Gera supabase/seed/0001_seed.sql a partir do conteúdo versionado em content/.
// Idempotente: usa ON CONFLICT DO NOTHING, nunca sobrescreve dados existentes.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { newCourses } from '../content/courses-new.mjs';
import { references, pathways, VERIFIED_ON } from '../content/references.mjs';

const legacy = JSON.parse(readFileSync(new URL('../content/legacy-catalog.json', import.meta.url), 'utf8'));
const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => `${q(JSON.stringify(v))}::jsonb`;

// Metadados acrescentados aos cursos originais (o texto das aulas e questões é preservado)
const legacyMeta = {
  'cidadania-digital': { track: 'Cidadania e segurança digital', sort: 10, level: 'Iniciante', prerequisites: 'Nenhum.',
    objectives: ['Proteger contas e permissões de compartilhamento', 'Reconhecer mensagens suspeitas', 'Colaborar com autoria, cuidado e acessibilidade'],
    competencies: ['Segurança digital', 'Cidadania digital', 'Colaboração'],
    modules: [['cd-m1', 'Proteção e identidade', ['digital-1', 'digital-2']], ['cd-m2', 'Convivência e autoria', ['digital-3']]] },
  'logica-programacao': { track: 'Lógica de programação', sort: 30, level: 'Iniciante', prerequisites: 'Recomendado: Pensamento computacional.',
    objectives: ['Identificar entradas, processamento e saídas', 'Usar decisões e repetições', 'Testar e explicar algoritmos'],
    competencies: ['Lógica de programação', 'Testes', 'Comunicação técnica'],
    modules: [['lg-m1', 'Do problema ao algoritmo', ['logica-1', 'logica-2']], ['lg-m2', 'Testar e melhorar', ['logica-3']]] },
  'primeira-pagina-web': { track: 'HTML e CSS', sort: 40, level: 'Iniciante', prerequisites: 'Nenhum. Recomendado: Lógica de programação.',
    objectives: ['Estruturar conteúdo com HTML semântico', 'Estilizar com CSS e o modelo de caixa', 'Revisar acessibilidade e responsividade'],
    competencies: ['HTML', 'CSS', 'Acessibilidade web'],
    modules: [['web-m1', 'Estrutura e estilo', ['web-1', 'web-2']], ['web-m2', 'Revisão e apresentação', ['web-3']]] },
};

const courses = [];
for (const c of legacy) {
  const m = legacyMeta[c.id];
  const byId = Object.fromEntries(c.lessons.map((l) => [l.id, { id: l.id, title: l.title, body: l.body, exercise: l.exercise }]));
  courses.push({
    id: c.id, track: m.track, title: c.title, sort: m.sort, hours: c.hours, passing: c.passingScore,
    status: 'publicada',
    reviewNote: 'Curso piloto original (publicado na versão anterior). Carga horária e nota mínima são propostas e aguardam aprovação pedagógica da coordenação.',
    content: {
      summary: c.summary, intro: c.intro, level: m.level, prerequisites: m.prerequisites,
      objectives: m.objectives, competencies: m.competencies,
      modules: m.modules.map(([id, title, ids]) => ({ id, title, lessons: ids.map((x) => byId[x]) })),
      practicePrompt: c.practicePrompt,
      criteria: ['Atende ao enunciado da prática', 'Apresenta justificativas próprias', 'Organização e clareza', 'Cuidado com dados pessoais e autoria'],
      questions: c.questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
    },
    keys: Object.fromEntries(c.questions.map((x) => [x.id, { correct: x.correctIndex, explanation: x.explanation }])),
  });
}
for (const c of newCourses) {
  courses.push({
    id: c.id, track: c.track, title: c.title, sort: c.sort, hours: c.hours, passing: 70,
    status: 'em_revisao',
    reviewNote: 'Conteúdo novo elaborado para revisão. Requer aprovação pedagógica (conteúdo, carga horária e critérios) antes da publicação.',
    content: {
      summary: c.summary, intro: c.intro, level: c.level, prerequisites: c.prerequisites,
      objectives: c.objectives, competencies: c.competencies, modules: c.modules,
      practicePrompt: c.practicePrompt, criteria: c.criteria,
      questions: c.questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
    },
    keys: Object.fromEntries(c.questions.map((x) => [x.id, { correct: x.correct, explanation: x.explanation }])),
  });
}

const out = [];
out.push('begin;');
out.push(`insert into public.programs (id,name,short_name,description,audience,territory) values
 ('techgirl','TECH GIRL – Códigos que Incluem: Programa de Formação Tecnológica e Protagonismo Feminino','TECH GIRL UnDF',
  'Programa de extensão vinculado ao PIBEX da Universidade do Distrito Federal — UnDF, edição 2026/2027.',
  'Meninas da educação básica, estudantes universitárias e mulheres adultas','Distrito Federal')
 on conflict (id) do nothing;`);
out.push(`insert into public.settings (program_id,key,value) values
 ('techgirl','enrollment_mode','"convite"'),
 ('techgirl','email_integration','{"enabled":false,"note":"Depende de configuração de SMTP e autorização explícita da coordenação."}'),
 ('techgirl','public_area','{"enabled":false,"note":"Divulgação externa depende de aprovação da proprietária."}')
 on conflict do nothing;`);
const goals = [
  ['atividades', 'Atividades (oficinas, mentorias e palestras)', 12],
  ['projetos', 'Projetos desenvolvidos', 10],
  ['hackathon', 'Hackathon realizado', 1],
  ['escolas', 'Escolas públicas articuladas', 3],
  ['estudantes_undf', 'Estudantes da UnDF envolvidas (pessoas únicas)', 30],
  ['estudantes_basica', 'Estudantes da educação básica alcançadas (pessoas únicas)', 80],
];
out.push(`insert into public.program_goals (program_id,key,label,target,source,sort) values\n${goals.map(([k, l, t], i) => ` ('techgirl',${q(k)},${q(l)},${t},'Anexo 04 — Plano de trabalho PIBEX 2026/2027 (valores editáveis conforme documento vigente)',${i})`).join(',\n')}\n on conflict do nothing;`);

for (const c of courses) {
  out.push(`insert into public.courses (id,program_id,track,title,sort,published_version) values (${q(c.id)},'techgirl',${q(c.track)},${q(c.title)},${c.sort},${c.status === 'publicada' ? 1 : 'null'}) on conflict (id) do nothing;`);
  out.push(`insert into public.course_versions (course_id,version,status,content,hours,hours_status,passing_score,max_attempts,owner_name,change_note,review_note) values (${q(c.id)},1,${q(c.status)},${j(c.content)},${c.hours},'proposta',${c.passing},3,'Equipe TECH GIRL UnDF (responsável a confirmar pela coordenação)','Versão 1',${q(c.reviewNote)}) on conflict do nothing;`);
  out.push(`insert into public.course_answer_keys (course_id,version,keys) values (${q(c.id)},1,${j(c.keys)}) on conflict do nothing;`);
}

// Atividades propostas (sem datas, participantes ou resultados)
const acts = [
  ['Boas-vindas e cidadania digital', 'oficina', 'M2', 'Integração, combinados de convivência e segurança digital.', 'Cidadania digital'],
  ['Pensamento computacional', 'oficina', 'M3', 'Decomposição, padrões e desafios com algoritmos.', 'Pensamento computacional'],
  ['Lógica de programação', 'oficina', 'M4', 'Variáveis, condicionais, laços e resolução de problemas.', 'Lógica'],
  ['Primeiros passos na web', 'oficina', 'M4', 'HTML, CSS e uma primeira página com Git e GitHub.', 'HTML/CSS'],
  ['JavaScript e interfaces', 'oficina', 'M5', 'Interatividade, front-end e introdução a UX/UI.', 'JavaScript'],
  ['Mulheres que constroem tecnologia', 'palestra', 'M5', 'Trajetórias, oportunidades e protagonismo feminino.', 'Protagonismo feminino'],
  ['Python, dados e APIs', 'oficina', 'M6', 'Primeiras aplicações e integração de sistemas.', 'Python'],
  ['Inteligência artificial com propósito', 'oficina', 'M7', 'IA generativa, ética e aplicação nos projetos.', 'IA'],
  ['Cloud e boas práticas de desenvolvimento', 'oficina', 'M8', 'Computação em nuvem e caminhos de formação.', 'Nuvem'],
  ['Da ideia ao protótipo', 'mentoria', 'M9', 'Acompanhamento técnico dos projetos em equipe.', 'Projetos'],
  ['Preparação de pitch e hackathon', 'mentoria', 'M9', 'Preparação das equipes e apresentação de soluções.', 'Hackathon'],
  ['Tecnologia que transforma a comunidade', 'palestra', 'M11', 'Trocas com as escolas e oportunidades nas áreas STEM.', 'Escolas'],
];
out.push(`insert into public.events (id,program_id,title,type,theme,planned_month,description,status,location) select gen_random_uuid(),'techgirl',v.t,v.ty,v.th,v.m,v.d,'planejada','A definir' from (values\n${acts.map(([t, ty, m, d, th]) => ` (${q(t)},${q(ty)},${q(m)},${q(d)},${q(th)})`).join(',\n')}\n) as v(t,ty,m,d,th) where not exists (select 1 from public.events);`);

out.push(`insert into public.projects (program_id,title,description,stage,status) select 'techgirl', 'Projeto ' || lpad(g::text,2,'0') || ' — a definir', 'Vaga de projeto prevista na meta. Equipe, tema e orientação a definir.', 'proposta','planejado' from generate_series(1,10) g where not exists (select 1 from public.projects);`);
out.push(`insert into public.schools (program_id,name,status,notes) select 'techgirl','Escola ' || lpad(g::text,2,'0') || ' — a articular','proposta','Proposta de articulação. Nenhuma parceria confirmada.' from generate_series(1,3) g where not exists (select 1 from public.schools);`);
out.push(`insert into public.hackathons (program_id,title,status,regulation,schedule,criteria) select 'techgirl','Hackathon TECH GIRL UnDF','planejada',
 ${q(`MINUTA PARA APROVAÇÃO DA COORDENAÇÃO\n\n1. Objetivo: transformar desafios reais da comunidade em soluções tecnológicas desenvolvidas por equipes de participantes do programa.\n2. Participação: participantes aprovadas no TECH GIRL UnDF, com autorização da pessoa responsável quando menor de 18 anos.\n3. Equipes: de 3 a 5 integrantes, formadas na plataforma; a coordenação pode apoiar a composição para incluir participantes sem equipe.\n4. Convivência: aplicam-se as regras de participação do programa. Situações de desrespeito podem ser comunicadas pelo canal reservado.\n5. Entregas: protótipo (link ou código), apresentação (pitch) e descrição do problema e da solução.\n6. Avaliação: banca designada pela coordenação, com os critérios e pesos publicados nesta página.\n7. Uso de imagem e divulgação: somente com autorizações registradas.\n8. Casos omissos: decididos pela coordenação.\n\nData, local, formato e premiação (se houver) a definir.`)},
 ${j([{ title: 'Abertura e apresentação dos desafios', when: 'A definir' }, { title: 'Desenvolvimento com mentorias', when: 'A definir' }, { title: 'Entrega dos protótipos', when: 'A definir' }, { title: 'Apresentações e avaliação', when: 'A definir' }, { title: 'Divulgação dos resultados', when: 'A definir' }])},
 ${j([{ id: 'impacto', label: 'Relevância e impacto do problema', weight: 30 }, { id: 'solucao', label: 'Qualidade técnica da solução', weight: 25 }, { id: 'inovacao', label: 'Criatividade e inovação', weight: 20 }, { id: 'apresentacao', label: 'Clareza da apresentação', weight: 15 }, { id: 'inclusao', label: 'Acessibilidade e inclusão', weight: 10 }])}
 where not exists (select 1 from public.hackathons);`);

const products = ['Plano de trabalho e responsabilidades', 'Identidade visual', 'Site do programa', 'Instagram e calendário editorial', 'Inscrições e diagnóstico', 'Planos de aula e materiais didáticos', 'Registros de presença e evidências', 'Relatório outubro–novembro', 'Relatório final e resultados'];
out.push(`insert into public.deliverables (program_id,title,due_on,notes,sort) select 'techgirl',v.t,v.d::date,v.n,v.s from (values\n${products.map((t, i) => ` (${q(t)},${i === 7 ? "'2026-12-15'" : 'null'},${q(i === 7 ? 'Prazo comunicado pela PROEXTC em 19/10/2026, registrado no plano de implantação.' : '')},${i})`).join(',\n')}\n) as v(t,d,n,s) where not exists (select 1 from public.deliverables);`);

// Kit da facilitadora: um plano por curso, como rascunho para revisão
out.push(`insert into public.lesson_plans (program_id,course_id,title,objectives,duration_min,resources,steps,exercises,assessment,low_equipment,status) select 'techgirl',c.id,'Plano de oficina — ' || c.title,
  array_to_string(array(select jsonb_array_elements_text(v.content->'objectives')), E'\n'),120,
  'Projetor ou TV (opcional); computadores ou celulares em duplas/trios; materiais impressos das aulas; papel e canetas.',
  E'1. Acolhimento e combinados (10 min)\n2. Exploração da aula 1 com exemplo guiado (30 min)\n3. Exercício em duplas (30 min)\n4. Socialização das soluções (20 min)\n5. Orientação da atividade prática e dúvidas (20 min)\n6. Registro de presença e encerramento (10 min)',
  'Exercícios das aulas do curso correspondente na plataforma.',
  'Use os critérios de avaliação do curso. Dê feedback descritivo e ofereça nova tentativa quando necessário.',
  'Com poucos equipamentos: trabalhe em trios com rodízio de papéis (piloto, navegadora, relatora); use versões impressas das aulas; atividades desplugadas no papel; entregas fotografadas ou enviadas depois pelo celular.',
  'rascunho'
  from public.courses c join public.course_versions v on v.course_id=c.id and v.version=1
  where not exists (select 1 from public.lesson_plans);`);

out.push(`insert into public.references_women (name,area,summary,source_url,verified_on,sort) select * from (values\n${references.map((r, i) => ` (${q(r.name)},${q(r.area)},${q(r.summary)},${q(r.url)},${VERIFIED_ON ? `'${VERIFIED_ON}'::date` : 'null::date'},${i})`).join(',\n')}\n) v where not exists (select 1 from public.references_women);`);
out.push(`insert into public.pathways (category,title,institution,description,url,verified_on,sort) select * from (values\n${pathways.map((p, i) => ` (${q(p.category)},${q(p.title)},${q(p.institution)},${q(p.description)},${q(p.url)},${VERIFIED_ON ? `'${VERIFIED_ON}'::date` : 'null::date'},${i})`).join(',\n')}\n) v where not exists (select 1 from public.pathways);`);
out.push('commit;');

mkdirSync(new URL('../supabase/seed/', import.meta.url), { recursive: true });
writeFileSync(new URL('../supabase/seed/0001_seed.sql', import.meta.url), out.join('\n\n') + '\n');
console.log(`Seed gerado: ${courses.length} cursos.`);
