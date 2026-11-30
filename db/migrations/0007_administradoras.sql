begin;
-- 1) Poderes administrativos só para identidade verificada: papel "coordenacao" + situação aprovada + e-mail verificado no Neon Auth.
--    Sem e-mail verificado, a conta funciona apenas como participante (RLS e servidor).
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select case when p.role = 'coordenacao' and not coalesce(u."emailVerified", false) then 'participante' else p.role end
  from public.profiles p left join neon_auth."user" u on u.id = p.id
  where p.id = public.current_uid() and p.status = 'aprovada'
$$;

-- 2) Convites nominais (ativação individual das administradoras)
alter table public.invitations add column if not exists full_name text not null default '';

-- 3) Nunca ficar sem administradora ativa (vale também para exclusões em cascata).
--    A limpeza de contas de teste pode liberar com: select set_config('app.allow_no_admin','on',true)
create or replace function public.guard_last_admin() returns trigger
language plpgsql security definer set search_path = public as $$
declare remaining int;
begin
  if coalesce(current_setting('app.allow_no_admin', true), '') = 'on' then return coalesce(new, old); end if;
  if old.role = 'coordenacao' and old.status = 'aprovada'
     and (tg_op = 'DELETE' or new.role <> 'coordenacao' or new.status <> 'aprovada') then
    select count(*) into remaining from public.profiles where role = 'coordenacao' and status = 'aprovada' and id <> old.id;
    if remaining = 0 then raise exception 'Operação bloqueada: esta é a última conta administrativa ativa. Ative outra administradora antes.'; end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists profiles_guard_last_admin on public.profiles;
create trigger profiles_guard_last_admin before update or delete on public.profiles for each row execute function public.guard_last_admin();

-- 4) Lixeira: cópia integral do registro excluído (permite consultar e restaurar). Sem senhas nem tokens.
create table if not exists public.deleted_records (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  record_id text not null,
  label text not null default '',
  data jsonb not null,
  deleted_by uuid references public.profiles(id) on delete set null,
  deleted_at timestamptz not null default now(),
  restored_at timestamptz,
  restored_by uuid references public.profiles(id) on delete set null
);
alter table public.deleted_records enable row level security;
drop policy if exists deleted_read on public.deleted_records;
create policy deleted_read on public.deleted_records for select using (public.is_coord());
grant select on public.deleted_records to app_user;
commit;
