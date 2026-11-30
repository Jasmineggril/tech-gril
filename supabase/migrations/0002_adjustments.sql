begin;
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
