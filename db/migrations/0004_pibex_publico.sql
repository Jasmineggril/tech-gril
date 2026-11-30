begin;
-- Escolaridade e experiência tecnológica são campos distintos (perfil, não administrativos).
alter table public.profiles add column if not exists schooling text not null default ''
  check (schooling in ('', 'fundamental_ii', 'medio', 'graduacao_undf', 'graduacao_outra', 'pos_graduacao', 'professora', 'outro'));
alter table public.profiles add column if not exists tech_level text not null default ''
  check (tech_level in ('', 'nenhuma', 'iniciante', 'intermediaria', 'avancada'));

-- Público recomendado por curso (etapas de ensino). Fundamental I não é oferecido (expansão sujeita à coordenação).
alter table public.courses add column if not exists audiences text[] not null default '{}';
update public.courses set audiences = case id
  when 'cidadania-digital' then array['fundamental_ii','medio','universitaria','comunidade']
  when 'pensamento-computacional' then array['fundamental_ii','medio','universitaria','comunidade']
  when 'logica-programacao' then array['fundamental_ii','medio','universitaria','comunidade']
  when 'primeira-pagina-web' then array['medio','universitaria','comunidade']
  when 'git-github' then array['medio','universitaria']
  when 'javascript-interfaces' then array['medio','universitaria']
  when 'python-dados' then array['medio','universitaria']
  when 'ia-com-proposito' then array['medio','universitaria','comunidade']
  when 'computacao-nuvem' then array['universitaria']
  else audiences end
where audiences = '{}';

-- Atividades: público e pré-requisitos.
alter table public.events add column if not exists audience text not null default '';
alter table public.events add column if not exists prerequisites text not null default '';
-- Projetos: objetivos e repositório.
alter table public.projects add column if not exists objectives text not null default '';
alter table public.projects add column if not exists repository_url text not null default '';
-- Escolas: etapa de ensino atendida.
alter table public.schools add column if not exists education_stage text not null default ''
  check (education_stage in ('', 'fundamental_ii', 'medio', 'fundamental_ii_medio'));
-- Hackathon: infraestrutura e mentorias.
alter table public.hackathons add column if not exists infrastructure text not null default '';
alter table public.hackathons add column if not exists mentoring text not null default '';

-- Novidades: responsável, atualização e revisão antes da disponibilização.
alter table public.publications add column if not exists responsible text not null default '';
alter table public.publications add column if not exists updated_at timestamptz not null default now();
alter table public.publications add column if not exists reviewed_by uuid;
alter table public.publications add column if not exists reviewed_at timestamptz;
alter table public.publications add column if not exists audience text not null default 'interna'
  check (audience in ('interna', 'externa'));
-- Novidades internas aprovadas ficam visíveis a quem tem acesso aprovado; a área externa segue desativada.
drop policy if exists pubs_read_approved on public.publications;
create policy pubs_read_approved on public.publications for select
  using (public.is_approved() and status = 'aprovada' and audience = 'interna');
grant select on public.publications to app_user;
commit;
