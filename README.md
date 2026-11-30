# TECH GIRL UnDF

**TECH GIRL – Códigos que Incluem: Programa de Formação Tecnológica e Protagonismo Feminino**
Projeto de extensão universitária do PIBEX da Universidade do Distrito Federal — UnDF, edição 2026/2027 (área temática Tecnologia e Produção).

- Coordenação: profa. Cíntia da Costa Souza
- Execução e apoio tecnológico: Jasmine de Sá Araujo e Jeysllene de Vasconcelos Brito

Site publicado: https://tech-girl-undf.vercel.app (apresentação pública; a plataforma de estudos e de gestão exige login).

## O que a plataforma faz

| Área | Funcionalidades |
| --- | --- |
| Apresentação pública (`/`, `/sobre`) | Programa, objetivos, público, cursos, jornada, metas e cronograma, projetos, escolas, equipe, privacidade e contato. Só dados agregados. |
| Participante | Acolhimento e diagnóstico, trilhas e cursos com aulas, exercícios, questionário e atividade prática; agenda, mentorias, turma, projetos, hackathon, portfólio, laboratório, certificação, **Central de Oportunidades**, novidades e biblioteca. |
| Mentoria | Turmas acompanhadas, correção de entregas, dúvidas, acompanhamento e kit da facilitadora. |
| Administração | Participantes e acessos, **Administradoras**, turmas, cursos e revisão, atividades, projetos, hackathon, escolas, curadoria de oportunidades, evidências, certificação, canal reservado, relatórios, impacto, metas e configurações, auditoria e **lixeira**. |

## Arquitetura

| Camada | Tecnologia |
| --- | --- |
| Aplicação | Next.js 16 (App Router, Server Actions), hospedada na **Vercel** (projeto `tech-girl-undf`, região `gru1`) |
| Banco | **Neon (Postgres 18)**, projeto `green-credit-28966947`, branch `production`. RLS em todas as tabelas (`db/migrations/`). |
| Autenticação | **Neon Auth** (Managed Better Auth): e-mail e senha (senhas só no provedor, com hash), verificação de e-mail por código, recuperação por token de uso único. |
| Arquivos | **Neon Object Storage** (S3), bucket privado `uploads`, leitura por URL assinada (10 min). |
| Tempo real | **Neon Realtime**: contador de notificações ao vivo. |
| IA | **Neon AI Gateway**: assistente de estudos nas aulas (15 perguntas/dia, sem guardar o texto). Depende de créditos no Neon. |
| Lembretes | **Neon Function** `lembretes` com gatilho diário (10h13 de Brasília). |

Toda a infraestrutura Neon está declarada em `neon.ts` (`neon deploy --env .env.local`).

## Permissões

- Cada consulta da pessoa logada roda numa transação com o papel restrito `app_user` e `app.user_id` = ID da sessão (`lib/db/pool.ts`); as políticas RLS usam `current_uid()`.
- **Visitante**: só a apresentação pública, login, cadastro e privacidade.
- **Participante**: só os próprios registros. Não lê gabaritos, dados administrativos nem registros de outras pessoas.
- **Mentora**: só participantes das turmas atribuídas (`mentor_sees()` no banco, `assertCanFollow()` no servidor).
- **Administradoras** (papel `coordenacao`): Jasmine, Jeysllene e profa. Cíntia têm **os mesmos poderes administrativos completos**. O papel só vale com o **e-mail verificado** (`my_role()` no banco e `getViewer()` no servidor); sem verificação, a conta funciona como participante. Ninguém corrige a própria entrega nem decide a própria certificação. A última administradora ativa não pode ser desativada nem rebaixada (gatilho no banco).
- Escritas avaliativas (notas, correções, certificação, papéis, presença) usam o papel dono do banco **depois** da verificação explícita do papel no servidor. Notas nunca vêm do navegador.
- Sessões encerradas ou contas desativadas perdem o acesso na hora (a sessão é conferida no banco a cada requisição).

## Contas administrativas

Não há conta compartilhada nem cadastro público de administradoras. Os e-mails ficam em **campos protegidos** do servidor, nunca no código:

| Integrante | Variável na Vercel (tipo *Sensitive*, Production) |
| --- | --- |
| Jasmine de Sá Araujo | `EMAIL_ADMIN_JASMINE` |
| Jeysllene de Vasconcelos Brito | `EMAIL_ADMIN_JEY` |
| Profa. Cíntia da Costa Souza | `EMAIL_ADMIN_CINTIA` |

Ativação de cada conta:

1. A proprietária preenche as variáveis na Vercel e publica de novo.
2. A titular abre https://tech-girl-undf.vercel.app/cadastro/administradora, informa o próprio e-mail e **cria a própria senha** (mínimo de 10 caracteres). A resposta é sempre neutra; e-mails fora da configuração não recebem conta.
3. Entra em `/entrar` e confirma o código de 6 dígitos enviado ao e-mail (`/verificar-email`). As sessões anteriores são encerradas.
4. No acesso seguinte, a **Área administrativa** é liberada. O estado de cada posto fica em Administração → *Administradoras* (e-mails mascarados).

Administradoras alternam entre **Área administrativa** e **Minha área de participante** (cookie `tg_area`; só muda a experiência). Matrículas, notas, entregas e progresso são individuais.

## Operação

- **Segurança da conta** (Perfil): alterar senha (encerra as outras sessões), alterar e-mail (exige a senha, mantém o ID da conta e exige verificar o novo endereço), sair de todos os dispositivos e revelar o e-mail com a senha.
- **E-mails protegidos**: mascarados nas telas; revelar exige a senha da administradora e fica na auditoria; não aparecem em URLs, auditoria nem exportações.
- **Recuperação de acesso**: *Esqueci minha senha* (mensagem neutra, token individual válido por 1 hora e de uso único) ou *Enviar e-mail de redefinição* na ficha da pessoa.
- **Convites**: Administração → Participantes e acessos → *Gerar link de convite*. Convite de administradora é nominal (nome e e-mail) e vale até 7 dias.
- **Menores de 18 anos**: a conta fica pendente até a autorização da pessoa responsável ser registrada e aprovada.
- **Cursos**: rascunho → revisão → aprovação (parecer obrigatório) → publicação. Uma nova versão não altera matrículas existentes.
- **Atividades**: planejamento → confirmação (exige data) → execução (exige presença) → validação (exige evidência). Só atividades **validadas** contam nas metas.
- **Certificação**: solicitada → em validação → validada → emitida. A emissão exige o documento oficial e a confirmação de emissão pela UnDF. O registro interno é identificado como **sem validade institucional**.
- **Central de Oportunidades**: curadoria rascunho → revisão → publicação → arquivo. Publicar exige instituição, benefício, link oficial, data da verificação, prazo quando aberta e, se global, elegibilidade de brasileiras definida. O acompanhamento da participante é privado (nem a administração lê). Os programas das imagens de referência estão como **rascunhos não verificados** (`scripts/seed-oportunidades-referencia.mjs`).
- **Exclusões**: exigem digitar EXCLUIR e guardam cópia na **Lixeira** (restaurável). Registros que fazem parte do histórico (validados, com presença, membros, entregas ou acompanhamento) não são excluídos: arquive ou encerre.
- **Relatórios**: por período, programa, turma, escola, curso e projeto; pessoas contadas uma única vez; CSV e JSON.
- **Cópia de segurança** (guarde em local restrito, contém dados pessoais):
  ```bash
  node scripts/backup.mjs backup.json
  ```
  ```bash
  node scripts/restore-check.mjs backup.json
  ```
  O Neon também permite restauração para um instante anterior.

## Configuração local

1. Variáveis em `.env.local` (ver `.env.example`): as do Neon (`DATABASE_URL`, `NEON_AUTH_BASE_URL`, `AWS_*`, `NEON_AI_GATEWAY_*`, `NEON_REALTIME_*`), `NEON_AUTH_COOKIE_SECRET` (32+ caracteres), `APP_URL`, `EMAIL_ADMIN_*` e `TECH_GIRL_OWNER_EMAIL`.
2. Esquema e conteúdo:
   ```bash
   npm run db:migrate
   ```
3. Desenvolvimento:
   ```bash
   npm install
   ```
   ```bash
   npm run dev
   ```
   Atrás de um proxy HTTPS sem saída TCP, use `NEON_DB_DRIVER=ws` e `NODE_USE_ENV_PROXY=1`.

## Publicação

```bash
npx vercel deploy --prod
```
Se o painel da Vercel fizer *Rollback* ou *Redeploy* de uma versão antiga, o endereço principal passa a servir essa versão até a mais nova ser promovida (Deployments → ⋯ → *Promote to Production*).

## Testes

```bash
npm test
```
Testes de banco e de navegador usam contas temporárias `@techgirl.test`:
```bash
QA_FILE=/caminho/qa.json node tests/qa-fixtures.mjs up
```
```bash
QA_FILE=/caminho/qa.json npm run test:rls
```
```bash
BASE=http://localhost:3000 QA_FILE=/caminho/qa.json npm run test:e2e
```
```bash
BASE=http://localhost:3000 QA_FILE=/caminho/qa.json npm run test:oportunidades
```
```bash
BASE=http://localhost:3000 QA_FILE=/caminho/qa.json npm run test:neon
```
Três administradoras (servidor iniciado com `EMAIL_ADMIN_*` = `qa.adm.{jasmine,jey,cintia}@techgirl.test`):
```bash
BASE=http://localhost:3000 QA_FILE=/caminho/qa.json node tests/e2e/administradoras.mjs
```
```bash
QA_FILE=/caminho/qa.json node tests/qa-fixtures.mjs down
```
Resultados e capturas em `docs/evidencias/`.

## Histórico

A plataforma começou no Sites/Cloudflare D1, passou pelo Supabase e foi migrada para o Neon em 28/11/2026, com os dados copiados tabela a tabela e as mesmas políticas RLS (`scripts/migrate-from-supabase.mjs`; migrações antigas em `supabase/migrations/`). O conteúdo pedagógico dos cursos piloto, as atividades propostas, as metas do Anexo 04 e os produtos foram migrados sem alteração de texto.
