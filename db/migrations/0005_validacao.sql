begin;
-- Equipe de gestão: todas com papel "coordenacao" executam a gestão; a validação institucional e pedagógica
-- (aprovar cursos e planos, validar atividades, projetos e certificações, aprovar novidades) exige can_validate.
alter table public.profiles add column if not exists can_validate boolean not null default false;
create or replace function public.protect_profile_admin_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.current_uid() is not null and not public.is_coord() then
    if new.role is distinct from old.role or new.status is distinct from old.status or new.program_id is distinct from old.program_id or new.can_validate is distinct from old.can_validate then
      raise exception 'Somente a coordenação altera papel, situação, validação ou programa.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
commit;
