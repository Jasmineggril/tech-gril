begin;
-- Realtime: contador de notificações não lidas por pessoa. Sem RLS (exigência do Neon Realtime);
-- a autorização fica na consulta selada pelo servidor (user_id = pessoa da sessão).
-- O papel restrito app_user não acessa esta tabela.
create table if not exists public.notification_counters (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  unread integer not null default 0,
  updated_at timestamptz not null default now()
);
revoke all on public.notification_counters from app_user;

create or replace function public.refresh_notification_counter() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := coalesce(new.user_id, old.user_id);
begin
  insert into public.notification_counters (user_id, unread, updated_at)
  values (uid, (select count(*) from public.notifications where user_id = uid and read_at is null), now())
  on conflict (user_id) do update set unread = excluded.unread, updated_at = now();
  return null;
end $$;
drop trigger if exists notifications_counter on public.notifications;
create trigger notifications_counter after insert or update or delete on public.notifications
  for each row execute function public.refresh_notification_counter();
insert into public.notification_counters (user_id, unread)
  select p.id, (select count(*) from public.notifications n where n.user_id = p.id and n.read_at is null) from public.profiles p
  on conflict (user_id) do update set unread = excluded.unread;

-- AI Gateway: registro mínimo de uso (sem o texto da pergunta) para limite diário por pessoa.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null default '',
  lesson_id text not null default '',
  model text not null,
  ok boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_day on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;
create policy ai_usage_read on public.ai_usage for select using (user_id = public.current_uid() or public.is_coord());
grant select on public.ai_usage to app_user;
commit;
