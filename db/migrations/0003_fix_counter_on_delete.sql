-- Ao excluir uma conta, as notificações saem em cascata: o contador não deve recriar a linha de um perfil removido.
create or replace function public.refresh_notification_counter() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := coalesce(new.user_id, old.user_id);
begin
  if not exists (select 1 from public.profiles where id = uid) then return null; end if;
  insert into public.notification_counters (user_id, unread, updated_at)
  values (uid, (select count(*) from public.notifications where user_id = uid and read_at is null), now())
  on conflict (user_id) do update set unread = excluded.unread, updated_at = now();
  return null;
end $$;
