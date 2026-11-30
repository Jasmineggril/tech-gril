begin;
-- Central de Oportunidades: catálogo com curadoria da equipe e acompanhamento individual privado.
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 2 and 200),
  institution text not null default '',
  description text not null default '',
  benefit text not null default '',
  category text not null check (category in ('comunidade','bolsa','estagio','mentoria','curso_externo','evento','hackathon','lideranca','retorno_mercado')),
  tech_areas text[] not null default '{}',
  stages text[] not null default '{}',
  experience text not null default 'qualquer' check (experience in ('qualquer','iniciante','intermediaria','avancada')),
  eligible_public text not null default '',
  schooling_req text not null default '',
  age_min integer check (age_min between 0 and 120),
  age_max integer check (age_max between 0 and 120),
  age_note text not null default '',
  scope text not null default 'nao_informado' check (scope in ('df','nacional','internacional','global','nao_informado')),
  countries text not null default '',
  brazil_eligibility text not null default 'nao_confirmada' check (brazil_eligibility in ('confirmada','nao_elegivel','nao_confirmada')),
  location text not null default '',
  languages text[] not null default '{}',
  modality text not null default 'online' check (modality in ('online','presencial','hibrida')),
  cost_type text not null default 'nao_confirmado' check (cost_type in ('gratuita','gratuita_com_adicional','associacao_paga','paga','nao_confirmado')),
  cost_note text not null default '',
  deadline date,
  deadline_note text not null default '',
  edition_status text not null default 'aguardando_edicao' check (edition_status in ('aberta','recorrente','aguardando_edicao','encerrada')),
  official_url text not null default '',
  source_note text not null default '',
  unconfirmed text not null default '',
  skills text[] not null default '{}',
  requirements text not null default '',
  external_certificate boolean not null default false,
  partnership_confirmed boolean not null default false,
  curation_status text not null default 'rascunho' check (curation_status in ('rascunho','em_revisao','publicada','arquivada')),
  verified_at date,
  verified_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists opportunities_pub on public.opportunities (curation_status, edition_status);

create table if not exists public.opportunity_tracking (
  user_id uuid not null references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  saved boolean not null default false,
  status text check (status in ('quero_participar','preparando','inscrita','resultado')),
  result_note text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

alter table public.opportunities enable row level security;
alter table public.opportunity_tracking enable row level security;
drop policy if exists opp_read on public.opportunities;
create policy opp_read on public.opportunities for select using (public.is_coord() or (public.is_approved() and curation_status = 'publicada'));
-- Registros individuais: somente a própria pessoa lê e escreve (nem a coordenação lê).
drop policy if exists opp_track_own on public.opportunity_tracking;
create policy opp_track_own on public.opportunity_tracking for all using (user_id = public.current_uid()) with check (user_id = public.current_uid());
grant select, insert, update, delete on public.opportunities, public.opportunity_tracking to app_user;
commit;
