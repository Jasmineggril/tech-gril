begin;
-- TECH GIRL UnDF — esquema no Neon (Lakebase Postgres).
-- Derivado de supabase/migrations/0001 e 0002. Diferenças:
--  * Identidade: Neon Auth (Managed Better Auth), usuários em neon_auth."user".
--  * public.current_uid() lê o ID da pessoa da configuração da transação (app.user_id),
--    definida pelo servidor a cada consulta, no lugar de auth.uid() do Supabase.
--  * As consultas da pessoa rodam com o papel restrito app_user (RLS aplicada);
--    escritas administrativas usam o papel dono, após verificação de papel no servidor.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then create role app_user nologin; end if;
end $$;
grant app_user to current_user;
create or replace function public.current_uid() returns uuid
language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- TECH GIRL UnDF — esquema principal (Postgres/Supabase)
-- Toda tabela tem RLS ativa. Escritas avaliativas (notas, feedback, certificação,
-- papéis, presença) são feitas pelo servidor com chave de serviço, após verificação
-- explícita de papel; leituras usam a sessão da usuária e passam pelas políticas abaixo.

create extension if not exists pgcrypto;

-- ───────────────────────── Programas (Tech Girl e, se houver, PoC Girl Techs/STEMulheres)
create table public.programs (
  id text primary key,
  name text not null,
  short_name text not null,
  description text not null default '',
  audience text not null default '',
  territory text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.settings (
  program_id text not null references public.programs(id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (program_id, key)
);

-- ───────────────────────── Pessoas
create table public.profiles (
  id uuid primary key references neon_auth."user"(id) on delete cascade,
  program_id text not null default 'techgirl' references public.programs(id),
  full_name text not null,
  social_name text not null default '',
  role text not null default 'participante' check (role in ('participante','mentora','coordenacao')),
  status text not null default 'pendente' check (status in ('pendente','aprovada','suspensa')),
  audience text not null default '' check (audience in ('','educacao_basica','universitaria','comunidade')),
  bio text not null default '',
  onboarding_done_at timestamptz,
  rules_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Informações administrativas restritas (somente coordenação)
create table public.participant_records (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  age_group text not null default '' check (age_group in ('','menor_14','14_17','18_mais')),
  institution text not null default '',
  guardian_name text not null default '',
  guardian_contact text not null default '',
  guardian_consent_status text not null default 'nao_aplicavel'
    check (guardian_consent_status in ('nao_aplicavel','pendente','recebida','validada','recusada')),
  guardian_consent_ref text not null default '',
  validated_by uuid,
  validated_at timestamptz,
  admin_notes text not null default '',
  updated_at timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  email text,
  role text not null default 'participante' check (role in ('participante','mentora','coordenacao')),
  cohort_id uuid,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid,
  revoked_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('termos_participacao','privacidade','uso_imagem','exposicao_portfolio','responsavel_legal')),
  granted boolean not null,
  document_version text not null,
  created_at timestamptz not null default now()
);
create index on public.consents(user_id, kind, created_at desc);

-- ───────────────────────── Turmas
create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  name text not null,
  description text not null default '',
  modality text not null default 'presencial' check (modality in ('presencial','online','hibrida')),
  school_id uuid,
  status text not null default 'planejada' check (status in ('planejada','confirmada','em_execucao','encerrada','validada')),
  starts_on date,
  ends_on date,
  rules text not null default '',
  created_at timestamptz not null default now()
);

create table public.cohort_members (
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null check (member_role in ('participante','mentora')),
  created_at timestamptz not null default now(),
  primary key (cohort_id, user_id)
);
create index on public.cohort_members(user_id);

-- ───────────────────────── Funções de permissão
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = public.current_uid() and status = 'aprovada'
$$;

create or replace function public.is_coord() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'coordenacao', false)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('coordenacao','mentora'), false)
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() is not null
$$;

create or replace function public.mentors_cohort(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'mentora' and exists (
    select 1 from public.cohort_members where cohort_id = c and user_id = public.current_uid() and member_role = 'mentora')
$$;

create or replace function public.in_cohort(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_approved() and exists (
    select 1 from public.cohort_members where cohort_id = c and user_id = public.current_uid())
$$;

-- Mentora vê uma participante somente se ambas estão na mesma turma (ela como mentora)
create or replace function public.mentor_sees(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'mentora' and exists (
    select 1 from public.cohort_members m
    join public.cohort_members p on p.cohort_id = m.cohort_id
    where m.user_id = public.current_uid() and m.member_role = 'mentora'
      and p.user_id = u and p.member_role = 'participante')
$$;

-- Leitura de registros de acompanhamento: própria pessoa, mentora da turma ou coordenação
create or replace function public.can_follow(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (u = public.current_uid() and public.is_approved()) or public.is_coord() or public.mentor_sees(u)
$$;

-- ───────────────────────── Escolas (articulação com escolas públicas)
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  name text not null,
  region text not null default '',
  infrastructure text not null default '',
  needs text not null default '',
  responsible text not null default '',
  status text not null default 'proposta' check (status in ('proposta','em_contato','confirmada','em_execucao','validada','encerrada')),
  students_reached integer not null default 0 check (students_reached >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cohorts add constraint cohorts_school_fk foreign key (school_id) references public.schools(id) on delete set null;

-- Contatos das escolas: acesso restrito à coordenação
create table public.school_contacts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  role text not null default '',
  email text not null default '',
  phone text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- ───────────────────────── Cursos versionados
create table public.courses (
  id text primary key,
  program_id text not null default 'techgirl' references public.programs(id),
  track text not null,
  title text not null,
  sort integer not null default 100,
  published_version integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_versions (
  course_id text not null references public.courses(id) on delete cascade,
  version integer not null,
  status text not null default 'rascunho' check (status in ('rascunho','em_revisao','aprovada','publicada','arquivada')),
  content jsonb not null,             -- sem gabaritos
  hours numeric(6,1) not null,
  hours_status text not null default 'proposta' check (hours_status in ('proposta','aprovada')),
  passing_score integer not null default 70 check (passing_score between 0 and 100),
  max_attempts integer not null default 3 check (max_attempts between 1 and 20),
  owner_name text not null default '',
  change_note text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text not null default '',
  primary key (course_id, version)
);

-- Gabaritos ficam separados e só a coordenação lê
create table public.course_answer_keys (
  course_id text not null,
  version integer not null,
  keys jsonb not null,  -- {"questionId": {"correct": 1, "explanation": "..."}}
  primary key (course_id, version),
  foreign key (course_id, version) references public.course_versions(course_id, version) on delete cascade
);

-- ───────────────────────── Matrículas e progresso
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id),
  course_version integer not null,
  cohort_id uuid references public.cohorts(id) on delete set null,
  status text not null default 'em_andamento' check (status in ('em_andamento','requisitos_cumpridos','finalizado')),
  best_score integer not null default 0,
  attempts integer not null default 0,
  last_lesson_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  requirements_met_at timestamptz,
  finished_at timestamptz,
  unique (user_id, course_id),
  foreign key (course_id, course_version) references public.course_versions(course_id, version)
);

create table public.lesson_progress (
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id text not null,
  status text not null default 'iniciada' check (status in ('iniciada','concluida')),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (enrollment_id, lesson_id)
);

create table public.drafts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null check (char_length(key) <= 200),
  content text not null default '' check (char_length(content) <= 60000),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_version integer not null,
  answers jsonb not null,
  score integer not null,
  passed boolean not null,
  feedback jsonb not null,
  created_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid references public.enrollments(id) on delete cascade,
  project_id uuid,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'pratica' check (kind in ('pratica','projeto','hackathon')),
  attempt integer not null default 1,
  content text not null default '',
  link_url text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  status text not null default 'entregue' check (status in ('entregue','em_correcao','corrigida','refazer')),
  score integer,
  feedback text not null default '',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.submissions(user_id);

-- ───────────────────────── Certificação
create table public.certification_requests (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null unique references public.enrollments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'solicitada' check (status in ('solicitada','em_validacao','pendencias','validada','emitida')),
  requirements jsonb not null,           -- critérios aprovados e evidências no momento da solicitação
  pending_note text not null default '',
  document_url text not null default '',
  document_reference text not null default '',
  issued_by text not null default '',
  issued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.certification_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.certification_requests(id) on delete cascade,
  actor_id uuid,
  from_status text,
  to_status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- ───────────────────────── Dúvidas, turmas e canal reservado
create table public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id),
  lesson_id text not null,
  cohort_id uuid references public.cohorts(id) on delete set null,
  body text not null check (char_length(body) between 5 and 4000),
  status text not null default 'aberta' check (status in ('aberta','respondida','oculta')),
  created_at timestamptz not null default now()
);

create table public.lesson_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.lesson_questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 4000),
  created_at timestamptz not null default now()
);

create table public.cohort_posts (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.cohort_posts(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 4000),
  hidden boolean not null default false,
  hidden_reason text not null default '',
  hidden_by uuid,
  created_at timestamptz not null default now()
);

create table public.support_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('dificuldade','desrespeito','acesso','outro')),
  body text not null check (char_length(body) between 5 and 6000),
  status text not null default 'recebido' check (status in ('recebido','em_acompanhamento','encerrado')),
  response text not null default '',
  handled_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Mentorias
create table public.mentor_slots (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  duration_min integer not null default 30 check (duration_min between 10 and 240),
  modality text not null default 'online' check (modality in ('presencial','online')),
  location text not null default '',
  topics text not null default '',
  booked_request_id uuid,
  created_at timestamptz not null default now()
);

create table public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null check (char_length(topic) between 3 and 200),
  details text not null default '' check (char_length(details) <= 4000),
  preferred_times text not null default '',
  status text not null default 'solicitada' check (status in ('solicitada','agendada','realizada','cancelada')),
  mentor_id uuid references public.profiles(id),
  slot_id uuid references public.mentor_slots(id) on delete set null,
  scheduled_at timestamptz,
  guidance text not null default '',      -- orientação registrada, visível à participante
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Notas pedagógicas internas (equipe), nunca visíveis à participante
create table public.followup_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 2 and 4000),
  created_at timestamptz not null default now()
);

-- ───────────────────────── Notificações e lembretes
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications(user_id, created_at desc);

create table public.reminder_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default true,
  frequency text not null default 'semanal' check (frequency in ('diaria','semanal','nunca')),
  weekday integer not null default 1 check (weekday between 0 and 6),
  email_opt_in boolean not null default false,  -- só tem efeito se a coordenação configurar e-mail
  last_sent_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Portfólio
create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 180),
  kind text not null default 'projeto' check (kind in ('projeto','codigo','pagina','apresentacao','outro')),
  description text not null default '' check (char_length(description) <= 4000),
  link_url text not null default '',
  code text not null default '' check (char_length(code) <= 30000),
  competencies text[] not null default '{}',
  visibility text not null default 'privado' check (visibility in ('privado','equipe','externo_solicitado','externo_autorizado')),
  feedback text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Agenda / atividades
create table public.events (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  title text not null,
  type text not null check (type in ('oficina','mentoria','palestra','encontro','hackathon','escola')),
  theme text not null default '',
  modality text not null default 'presencial' check (modality in ('presencial','online','hibrida')),
  cohort_id uuid references public.cohorts(id) on delete set null,
  school_id uuid references public.schools(id) on delete set null,
  status text not null default 'planejada' check (status in ('planejada','confirmada','executada','validada','cancelada')),
  planned_month text not null default '',
  starts_at timestamptz,
  duration_min integer not null default 0 check (duration_min between 0 and 1440),
  location text not null default '',
  online_link text not null default '',
  responsible text not null default '',
  capacity integer check (capacity is null or capacity >= 0),
  registration_open boolean not null default false,
  description text not null default '',
  materials text not null default '',
  counts_for_goal boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.event_registrations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'inscrita' check (status in ('inscrita','presente','ausente','cancelada')),
  attended_minutes integer not null default 0,
  validated_at timestamptz,
  validated_by uuid,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.evidences (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  event_id uuid references public.events(id) on delete set null,
  project_id uuid,
  school_id uuid references public.schools(id) on delete set null,
  kind text not null default 'registro' check (kind in ('lista_presenca','material','entrega','foto_autorizada','relatorio','registro','outro')),
  description text not null,
  evidence_date date,
  responsible text not null default '',
  link_url text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  image_authorized boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Projetos
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  hackathon_id uuid,
  title text not null,
  description text not null default '',
  stage text not null default 'proposta' check (stage in ('proposta','ideacao','desenvolvimento','validacao','apresentado')),
  status text not null default 'planejado' check (status in ('planejado','confirmado','em_execucao','executado','validado','cancelado')),
  cohort_id uuid references public.cohorts(id) on delete set null,
  mentor_id uuid references public.profiles(id) on delete set null,
  guidance text not null default '',
  final_presentation_url text not null default '',
  presented_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.submissions add constraint submissions_project_fk foreign key (project_id) references public.projects(id) on delete cascade;
alter table public.evidences add constraint evidences_project_fk foreign key (project_id) references public.projects(id) on delete set null;

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (project_id, user_id)
);

create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  stage text not null default 'desenvolvimento',
  assignee_id uuid references public.profiles(id) on delete set null,
  due_on date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Hackathon
create table public.hackathons (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  title text not null,
  status text not null default 'planejada' check (status in ('planejada','confirmada','executada','validada','cancelada')),
  starts_at timestamptz,
  location text not null default '',
  regulation text not null default '',
  regulation_status text not null default 'rascunho' check (regulation_status in ('rascunho','aprovado')),
  schedule jsonb not null default '[]',
  criteria jsonb not null default '[]',   -- [{"id":"impacto","label":"Impacto","weight":30}]
  registration_open boolean not null default false,
  results text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.projects add constraint projects_hackathon_fk foreign key (hackathon_id) references public.hackathons(id) on delete set null;

create table public.hackathon_registrations (
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  interests text not null default '',
  created_at timestamptz not null default now(),
  primary key (hackathon_id, user_id)
);

create table public.hackathon_scores (
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  evaluator_id uuid not null references public.profiles(id),
  scores jsonb not null,
  comment text not null default '',
  created_at timestamptz not null default now(),
  primary key (hackathon_id, project_id, evaluator_id)
);

-- ───────────────────────── Metas, produtos e kit da facilitadora
create table public.program_goals (
  program_id text not null references public.programs(id) on delete cascade,
  key text not null,
  label text not null,
  target integer not null check (target >= 0),
  source text not null default '',
  sort integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (program_id, key)
);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  title text not null,
  status text not null default 'a_iniciar' check (status in ('a_iniciar','em_andamento','concluido')),
  owner text not null default '',
  due_on date,
  link_url text not null default '',
  notes text not null default '',
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.lesson_plans (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  course_id text references public.courses(id) on delete set null,
  title text not null,
  objectives text not null default '',
  duration_min integer not null default 120,
  resources text not null default '',
  steps text not null default '',
  exercises text not null default '',
  assessment text not null default '',
  low_equipment text not null default '',
  status text not null default 'rascunho' check (status in ('rascunho','em_revisao','aprovado')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Referências e caminhos (conteúdo sujeito a mudança, com data de verificação)
create table public.references_women (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  area text not null,
  summary text not null,
  source_url text not null,
  verified_on date not null,
  sort integer not null default 0
);

create table public.pathways (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('curso_livre','tecnico','graduacao','bolsa','oportunidade','comunidade')),
  title text not null,
  institution text not null,
  description text not null,
  url text not null,
  verified_on date not null,
  sort integer not null default 0
);

-- ───────────────────────── Diagnóstico e impacto
create table public.access_conditions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  device text not null default '' check (device in ('','computador_proprio','computador_compartilhado','somente_celular','sem_dispositivo')),
  internet text not null default '' check (internet in ('','boa','instavel','somente_dados_moveis','sem_acesso')),
  needs_support boolean not null default false,
  accessibility_needs text not null default '' check (char_length(accessibility_needs) <= 2000),
  updated_at timestamptz not null default now()
);

create table public.diagnostics (
  user_id uuid not null references public.profiles(id) on delete cascade,
  phase text not null check (phase in ('inicial','final')),
  program_id text not null default 'techgirl' references public.programs(id),
  knowledge jsonb not null,        -- {"logica":0..3, "web":0..3, ...}
  interest integer not null check (interest between 1 and 5),
  confidence integer not null check (confidence between 1 and 5),
  belonging integer not null check (belonging between 1 and 5),
  pathways integer not null check (pathways between 1 and 5),
  intention integer not null check (intention between 1 and 5),
  interests text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, phase)
);

-- ───────────────────────── Divulgação institucional futura (publicação controlada)
create table public.publications (
  id uuid primary key default gen_random_uuid(),
  program_id text not null default 'techgirl' references public.programs(id),
  title text not null,
  body text not null,
  status text not null default 'rascunho' check (status in ('rascunho','aguardando_aprovacao','aprovada','retirada')),
  approved_by uuid,
  approved_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Trilha de auditoria
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text not null default '',
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_log(created_at desc);

-- ───────────────────────── RLS
create or replace function public.is_project_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_approved() and exists (select 1 from public.project_members where project_id = p and user_id = public.current_uid())
$$;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Programas, metas, referências, caminhos: leitura para pessoas aprovadas
create policy read_programs on public.programs for select using (public.is_approved());
create policy read_settings on public.settings for select using (public.is_coord());
create policy read_goals on public.program_goals for select using (public.is_approved());
create policy read_refs on public.references_women for select using (public.is_approved());
create policy read_paths on public.pathways for select using (public.is_approved());

-- Perfis: a própria pessoa; equipe vê quem acompanha; coordenação vê todos.
create policy profile_self on public.profiles for select using (id = public.current_uid());
create policy profile_staff on public.profiles for select using (public.can_follow(id));
-- Colegas de turma veem nome (necessário para fórum e equipes)
create policy profile_classmates on public.profiles for select using (
  public.is_approved() and exists (
    select 1 from public.cohort_members a join public.cohort_members b on a.cohort_id = b.cohort_id
    where a.user_id = public.current_uid() and b.user_id = profiles.id));
create policy profile_mentors_visible on public.profiles for select using (public.is_approved() and role in ('mentora','coordenacao') and status = 'aprovada');
-- Edição do próprio perfil limitada a campos não administrativos (gatilho abaixo protege role/status)
create policy profile_update_self on public.profiles for update using (id = public.current_uid()) with check (id = public.current_uid());

create or replace function public.protect_profile_admin_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.current_uid() is not null and not public.is_coord() then
    if new.role is distinct from old.role or new.status is distinct from old.status or new.program_id is distinct from old.program_id then
      raise exception 'Somente a coordenação altera papel, situação ou programa.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_protect before update on public.profiles for each row execute function public.protect_profile_admin_fields();

create policy records_coord on public.participant_records for select using (public.is_coord());
create policy invitations_coord on public.invitations for select using (public.is_coord());
create policy consents_self on public.consents for select using (user_id = public.current_uid() or public.is_coord());
create policy consents_insert_self on public.consents for insert with check (user_id = public.current_uid());

-- Turmas
create policy cohorts_read on public.cohorts for select using (public.is_coord() or public.in_cohort(id));
create policy members_read on public.cohort_members for select using (public.is_coord() or public.in_cohort(cohort_id));

-- Escolas: equipe lê dados gerais; contatos somente coordenação
create policy schools_read on public.schools for select using (public.is_staff());
create policy school_contacts_coord on public.school_contacts for select using (public.is_coord());

-- Cursos: catálogo publicado para aprovadas; versão própria da matrícula; equipe vê tudo
create policy courses_read on public.courses for select using (public.is_approved());
create policy versions_read on public.course_versions for select using (
  public.is_staff()
  or (public.is_approved() and status = 'publicada')
  or exists (select 1 from public.enrollments e where e.user_id = public.current_uid() and e.course_id = course_versions.course_id and e.course_version = course_versions.version));
create policy keys_coord on public.course_answer_keys for select using (public.is_coord());

-- Aprendizagem: própria participante, mentora da turma, coordenação
create policy enroll_read on public.enrollments for select using (public.can_follow(user_id));
create policy progress_read on public.lesson_progress for select using (public.can_follow(user_id));
create policy attempts_read on public.quiz_attempts for select using (public.can_follow(user_id));
create policy subs_read on public.submissions for select using (public.can_follow(user_id)
  or (project_id is not null and public.is_project_member(submissions.project_id)));
create policy cert_read on public.certification_requests for select using (public.can_follow(user_id));
create policy cert_events_read on public.certification_events for select using (
  exists (select 1 from public.certification_requests r where r.id = request_id and public.can_follow(r.user_id)));

-- Rascunhos: somente a dona
create policy drafts_own on public.drafts for all using (user_id = public.current_uid() and public.is_approved()) with check (user_id = public.current_uid() and public.is_approved());

-- Dúvidas por aula: autora, equipe que acompanha, e colegas da mesma turma
create policy lq_read on public.lesson_questions for select using (
  status <> 'oculta' and (public.can_follow(user_id) or (cohort_id is not null and public.in_cohort(cohort_id))));
create policy lq_insert on public.lesson_questions for insert with check (user_id = public.current_uid() and public.is_approved() and (cohort_id is null or public.in_cohort(cohort_id)));
create policy la_read on public.lesson_answers for select using (
  exists (select 1 from public.lesson_questions q where q.id = question_id and q.status <> 'oculta' and (public.can_follow(q.user_id) or (q.cohort_id is not null and public.in_cohort(q.cohort_id)))));
create policy la_insert on public.lesson_answers for insert with check (
  user_id = public.current_uid() and exists (select 1 from public.lesson_questions q where q.id = question_id and (public.can_follow(q.user_id) or (q.cohort_id is not null and public.in_cohort(q.cohort_id)))));

-- Espaço da turma
create policy posts_read on public.cohort_posts for select using ((public.in_cohort(cohort_id) and (not hidden or user_id = public.current_uid())) or public.is_coord());
create policy posts_insert on public.cohort_posts for insert with check (user_id = public.current_uid() and public.in_cohort(cohort_id) and hidden = false);

-- Canal reservado: autora e coordenação
create policy reports_read on public.support_reports for select using (user_id = public.current_uid() or public.is_coord());
create policy reports_insert on public.support_reports for insert with check (user_id = public.current_uid() and public.is_approved() and status = 'recebido' and response = '');

-- Mentorias
create policy slots_read on public.mentor_slots for select using (public.is_approved());
create policy slots_own on public.mentor_slots for insert with check (mentor_id = public.current_uid() and public.is_staff());
create policy slots_delete_own on public.mentor_slots for delete using (mentor_id = public.current_uid() and booked_request_id is null);
create policy mreq_read on public.mentorship_requests for select using (user_id = public.current_uid() or public.is_coord() or mentor_id = public.current_uid() or public.mentor_sees(user_id));
create policy mreq_insert on public.mentorship_requests for insert with check (user_id = public.current_uid() and public.is_approved() and status = 'solicitada' and guidance = '' and mentor_id is null);
create policy notes_staff on public.followup_notes for select using (public.is_coord() or public.mentor_sees(user_id));

-- Notificações e lembretes
create policy notif_read on public.notifications for select using (user_id = public.current_uid());
create policy notif_update on public.notifications for update using (user_id = public.current_uid()) with check (user_id = public.current_uid());
create policy prefs_own on public.reminder_prefs for all using (user_id = public.current_uid()) with check (user_id = public.current_uid());

-- Portfólio: a dona controla; equipe que acompanha lê; visibilidade 'equipe' abre à turma
create policy pf_read on public.portfolio_items for select using (
  public.can_follow(user_id)
  or (visibility in ('equipe','externo_solicitado','externo_autorizado') and public.is_approved() and exists (
      select 1 from public.cohort_members a join public.cohort_members b on a.cohort_id = b.cohort_id
      where a.user_id = public.current_uid() and b.user_id = portfolio_items.user_id)));
create policy pf_insert on public.portfolio_items for insert with check (user_id = public.current_uid() and public.is_approved() and visibility in ('privado','equipe','externo_solicitado') and feedback = '');
create policy pf_update on public.portfolio_items for update using (user_id = public.current_uid()) with check (user_id = public.current_uid() and visibility in ('privado','equipe','externo_solicitado'));
create policy pf_delete on public.portfolio_items for delete using (user_id = public.current_uid());

-- Agenda: aprovadas veem atividades confirmadas em diante; equipe vê tudo
create policy events_read on public.events for select using (
  public.is_staff() or (public.is_approved() and status in ('confirmada','executada','validada','cancelada')
    and (cohort_id is null or public.in_cohort(cohort_id))));
create policy regs_read on public.event_registrations for select using (public.can_follow(user_id) or public.is_coord());
create policy evidences_read on public.evidences for select using (public.is_coord());

-- Projetos
create policy projects_read on public.projects for select using (
  public.is_staff() or public.is_project_member(projects.id));
create policy pmembers_read on public.project_members for select using (public.is_staff() or public.is_project_member(project_members.project_id));
create policy ptasks_read on public.project_tasks for select using (public.is_staff() or public.is_project_member(project_tasks.project_id));

-- Hackathon
create policy hack_read on public.hackathons for select using (public.is_approved());
create policy hreg_read on public.hackathon_registrations for select using (user_id = public.current_uid() or public.is_staff());
create policy hscore_read on public.hackathon_scores for select using (public.is_coord() or evaluator_id = public.current_uid());

-- Gestão
create policy deliverables_read on public.deliverables for select using (public.is_coord());
create policy plans_read on public.lesson_plans for select using (public.is_staff());
create policy access_read on public.access_conditions for select using (public.can_follow(user_id));
-- Respostas individuais de diagnóstico/impacto: somente a própria pessoa
create policy diag_read on public.diagnostics for select using (user_id = public.current_uid());
create policy pubs_read on public.publications for select using (public.is_coord());
create policy audit_read on public.audit_log for select using (public.is_coord());

-- Indicadores agregados protegidos (n mínimo de 5 respostas por grupo)
create or replace function public.impact_summary(p_program text)
returns table(phase text, respondents bigint, interest numeric, confidence numeric, belonging numeric, pathways numeric, intention numeric, knowledge numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_coord() then raise exception 'Acesso restrito à coordenação.'; end if;
  return query
  select d.phase, count(*)::bigint,
    case when count(*) >= 5 then round(avg(d.interest),2) end,
    case when count(*) >= 5 then round(avg(d.confidence),2) end,
    case when count(*) >= 5 then round(avg(d.belonging),2) end,
    case when count(*) >= 5 then round(avg(d.pathways),2) end,
    case when count(*) >= 5 then round(avg(d.intention),2) end,
    case when count(*) >= 5 then round(avg((select avg(value::numeric) from jsonb_each_text(d.knowledge))),2) end
  from public.diagnostics d where d.program_id = p_program group by d.phase;
end $$;

-- Evolução pareada: apenas quem respondeu inicial e final (n mínimo 5)
create or replace function public.impact_paired(p_program text)
returns table(pairs bigint, knowledge_delta numeric, confidence_delta numeric, belonging_delta numeric, interest_delta numeric, pathways_delta numeric, intention_delta numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_coord() then raise exception 'Acesso restrito à coordenação.'; end if;
  return query
  with p as (
    select i.user_id,
      (select avg(value::numeric) from jsonb_each_text(f.knowledge)) - (select avg(value::numeric) from jsonb_each_text(i.knowledge)) dk,
      f.confidence - i.confidence dc, f.belonging - i.belonging db, f.interest - i.interest di,
      f.pathways - i.pathways dp, f.intention - i.intention dn
    from public.diagnostics i join public.diagnostics f on f.user_id = i.user_id and f.phase = 'final'
    where i.phase = 'inicial' and i.program_id = p_program)
  select count(*)::bigint,
    case when count(*) >= 5 then round(avg(dk),2) end, case when count(*) >= 5 then round(avg(dc),2) end,
    case when count(*) >= 5 then round(avg(db),2) end, case when count(*) >= 5 then round(avg(di),2) end,
    case when count(*) >= 5 then round(avg(dp),2) end, case when count(*) >= 5 then round(avg(dn),2) end
  from p;
end $$;




-- Referências: a data de verificação só é registrada quando alguém confere a fonte.
alter table public.references_women alter column verified_on drop not null;
alter table public.pathways alter column verified_on drop not null;
alter table public.references_women add column if not exists recorded_on date not null default current_date;
alter table public.pathways add column if not exists recorded_on date not null default current_date;
update public.references_women set verified_on = null;
update public.pathways set verified_on = null;
-- Tentativas extras concedidas pela equipe (registradas na auditoria)
alter table public.enrollments add column if not exists extra_attempts integer not null default 0 check (extra_attempts between 0 and 20);
-- Revisão pedagógica: quem aprovou cada versão e quando
alter table public.course_versions add column if not exists approved_by uuid;
alter table public.course_versions add column if not exists approved_at timestamptz;
commit;

-- Permissões do papel restrito (as políticas RLS decidem quais linhas)
grant usage on schema public to app_user;
grant select, insert, update, delete on all tables in schema public to app_user;
grant usage, select on all sequences in schema public to app_user;
grant execute on all functions in schema public to app_user;
grant usage on schema neon_auth to app_user;
