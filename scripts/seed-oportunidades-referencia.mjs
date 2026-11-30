// Cadastra, como RASCUNHO, os programas citados nas imagens de referência enviadas pela proprietária
// (carrossel "Women in Tech 2026–27" de uma rede social). Nada aqui foi verificado em fonte oficial:
// sem link oficial e sem data de verificação, a publicação fica bloqueada até a curadoria conferir.
// Idempotente: não duplica títulos já cadastrados.  Uso: node scripts/seed-oportunidades-referencia.mjs
import { loadEnv, getPool } from "./neon-pool.mjs";
const REF = "Referência: imagem de rede social enviada pela proprietária (não é fonte oficial).";
const AVISO = "Todos os dados vieram de uma imagem de referência, não da fonte oficial. Confirmar no site oficial: público, idade, países aceitos (inclusive residentes no Brasil), custo, prazo e situação das inscrições.";
// [título, instituição, categoria, benefício (referência), público (referência), custo, abrangência, nota de abrangência]
const ITEMS = [
  ["AnitaB.org", "AnitaB.org", "comunidade", "Comunidade; Grace Hopper Celebration", "Estudantes e profissionais", "gratuita_com_adicional", "nao_informado", "Referência indica associação gratuita e paga."],
  ["Women Techmakers", "Google (Women Techmakers)", "comunidade", "Rede de membros e eventos", "Qualquer pessoa", "gratuita", "nao_informado", ""],
  ["Rewriting the Code", "Rewriting the Code", "comunidade", "Comunidade online privada; trilha Fellows", "Graduação, pós-graduação e início de carreira", "gratuita", "nao_informado", "Referência indica organização baseada nos EUA."],
  ["ACM-W", "ACM (Association for Computing Machinery)", "comunidade", "Bolsas, capítulos e eventos", "Estudantes e profissionais", "associacao_paga", "nao_informado", ""],
  ["IEEE Women in Engineering", "IEEE", "comunidade", "Networking e eventos", "Membros do IEEE", "associacao_paga", "nao_informado", "Referência indica gratuidade para estudantes membros."],
  ["Women in AI", "Women in AI", "comunidade", "Projetos de pesquisa e voluntariado", "Quem atua ou aprende IA", "gratuita", "nao_informado", ""],
  ["Women in Data", "Women in Data", "comunidade", "Capítulos locais e mentoria", "Consultar site oficial", "gratuita_com_adicional", "nao_informado", "Referência indica associação gratuita e paga."],
  ["WomenTech Network", "WomenTech Network", "comunidade", "Eventos, mentoria e conferência (plano Pro)", "Estudantes a profissionais", "gratuita_com_adicional", "nao_informado", "Referência indica que a conferência é benefício do plano pago."],
  ["Cisco Women Internship", "Cisco", "estagio", "Estágio de 2 meses em Bangalore", "Estudantes de engenharia (2º ano)", "nao_confirmado", "internacional", "Referência indica somente Índia."],
  ["Amazon Future Engineer (Índia)", "Amazon", "bolsa", "Bolsas (500 novas) e notebook", "Mulheres em computação/engenharia", "nao_confirmado", "internacional", "Referência indica somente Índia."],
  ["SWE India Scholars", "Society of Women Engineers (SWE)", "bolsa", "Bolsas de estudo", "Mulheres em faculdades afiliadas à SWE", "nao_confirmado", "internacional", "Referência indica somente Índia e ciclo 2026 encerrado."],
  ["ACM-W Scholarships", "ACM-W", "bolsa", "Auxílio de viagem para conferências de pesquisa (referência: até US$ 600 / US$ 1.200)", "Estudantes em conferências de pesquisa", "gratuita", "global", ""],
  ["Girls Who Code — Pathways", "Girls Who Code", "curso_externo", "Programa virtual gratuito Pathways", "Meninas e pessoas não binárias do ensino médio", "gratuita", "nao_informado", ""],
  ["WiCyS", "Women in CyberSecurity (WiCyS)", "comunidade", "Comunidade e bolsas para conferência", "Membros que atuam em cibersegurança", "associacao_paga", "nao_informado", "Referência indica organização baseada nos EUA."],
  ["Ada Developers Academy", "Ada Developers Academy", "curso_externo", "Formação sem mensalidade e fellowship", "Mulheres e pessoas de gênero expansivo, 21+", "gratuita", "internacional", "Referência indica somente EUA."],
  ["Kode With Klossy", "Kode With Klossy", "curso_externo", "Acampamentos de programação gratuitos (verão)", "Meninas e pessoas de gênero expansivo, 13 a 18 anos", "gratuita", "internacional", "Referência indica EUA e Londres."],
  ["WT Scholars (antiga Anita Borg)", "Google", "bolsa", "Bolsa (por região)", "Mulheres em computação, conforme a região", "nao_confirmado", "nao_informado", "Referência indica ciclo 2026 não confirmado e regras por região."],
  ["Women Entrepreneurs Quest", "DST e IUSSTF", "evento", "Concurso para fundadoras", "Fundadoras de startups de tecnologia indianas", "nao_confirmado", "internacional", "Referência indica somente Índia."],
  ["Women in Product India", "Women in Product", "comunidade", "Capítulos, eventos e mentoria", "Mulheres em funções de produto", "gratuita_com_adicional", "internacional", "Referência indica Índia."],
  ["HerKey", "HerKey", "retorno_mercado", "Vagas, aprendizagem e feiras de carreira", "Mulheres na Índia em várias fases da carreira", "gratuita", "internacional", "Referência indica Índia."],
  ["WITI", "WITI (Women in Technology International)", "lideranca", "Networking e mentoria", "Profissionais de tecnologia", "associacao_paga", "global", ""],
  ["Amazon Rekindle", "Amazon", "retorno_mercado", "Programa de contratação para retorno ao trabalho", "Mulheres com pausa na carreira de 12+ meses", "nao_confirmado", "internacional", "Referência indica Índia; candidatura a vaga."],
  ["TCS Rebegin", "Tata Consultancy Services", "retorno_mercado", "Iniciativa de retorno ao trabalho", "Profissionais após pausa na carreira", "nao_confirmado", "internacional", "Referência indica Índia; candidatura a vaga."],
];
loadEnv();
const pool = await getPool();
let added = 0;
for (const [title, institution, category, benefit, pub, cost, scope, scopeNote] of ITEMS) {
  const { rows } = await pool.query("select 1 from opportunities where title = $1", [title]);
  if (rows.length) continue;
  await pool.query(
    `insert into opportunities (title, institution, category, benefit, eligible_public, cost_type, scope, brazil_eligibility, edition_status, unconfirmed, source_note, curation_status, description)
     values ($1,$2,$3,$4,$5,$6,$7,'nao_confirmada','aguardando_edicao',$8,$9,'rascunho','')`,
    [title, institution, category, benefit, pub, cost, scope, [AVISO, scopeNote].filter(Boolean).join(" "), REF],
  );
  added++;
}
console.log(`Rascunhos cadastrados: ${added} (de ${ITEMS.length}).`);
await pool.end();
