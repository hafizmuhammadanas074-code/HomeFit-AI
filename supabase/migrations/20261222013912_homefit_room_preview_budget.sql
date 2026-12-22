-- Reserve paid image attempts before making a provider request. Keep counters
-- outside the REST-exposed schema and expose only the narrowly scoped RPC.
begin;
create table hf_private.room_preview_budget (
  utc_day date not null,
  account_id uuid not null,
  used integer not null check (used between 1 and 20),
  primary key (utc_day, account_id)
);
alter table hf_private.room_preview_budget enable row level security;
revoke all on hf_private.room_preview_budget from public, anon, authenticated;
grant select, insert, delete on hf_private.room_preview_budget to authenticated;
grant update (used) on hf_private.room_preview_budget to authenticated;
create policy room_preview_budget_current on hf_private.room_preview_budget
  for select to authenticated using (
    (select hf_private.trusted()) and (select hf_private.my_role()) = 'customer'
    and account_id in ((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid)
    and utc_day = (statement_timestamp() at time zone 'UTC')::date
  );
create policy room_preview_budget_reserve on hf_private.room_preview_budget
  for insert to authenticated with check (
    (select hf_private.trusted()) and (select hf_private.my_role()) = 'customer'
    and account_id in ((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid)
    and utc_day = (statement_timestamp() at time zone 'UTC')::date
  );
create policy room_preview_budget_increment on hf_private.room_preview_budget
  for update to authenticated using (
    (select hf_private.trusted()) and (select hf_private.my_role()) = 'customer'
    and account_id in ((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid)
    and utc_day = (statement_timestamp() at time zone 'UTC')::date
  );
create policy room_preview_budget_expired on hf_private.room_preview_budget
  for select to authenticated
  using (
    (select hf_private.trusted()) and (select hf_private.my_role()) = 'customer'
    and utc_day < (statement_timestamp() at time zone 'UTC')::date - 7
  );
create policy room_preview_budget_expired_delete on hf_private.room_preview_budget
  for delete to authenticated
  using (
    (select hf_private.trusted()) and (select hf_private.my_role()) = 'customer'
    and utc_day < (statement_timestamp() at time zone 'UTC')::date - 7
  );

create function public.hf_reserve_room_preview() returns boolean
language plpgsql security invoker set search_path='' as $$
declare
  actor uuid := auth.uid();
  today_utc date := (statement_timestamp() at time zone 'UTC')::date;
  all_accounts constant uuid := '00000000-0000-0000-0000-000000000000';
begin
  if actor is null or actor = all_accounts
    or not hf_private.trusted() or hf_private.my_role() is distinct from 'customer' then
    raise exception 'room previews require an authenticated customer and server request'
      using errcode='42501';
  end if;
  -- Lock and increment the global counter first so concurrent requests across
  -- all app instances cannot exceed the limit. Roll it back when an account
  -- has exhausted its own limit.
  insert into hf_private.room_preview_budget as counter (utc_day, account_id, used)
    values (today_utc, all_accounts, 1)
    on conflict (utc_day, account_id) do update set used = counter.used + 1
      where counter.used < 20;
  if not found then return false; end if;
  insert into hf_private.room_preview_budget as counter (utc_day, account_id, used)
    values (today_utc, actor, 1)
    on conflict (utc_day, account_id) do update set used = counter.used + 1
      where counter.used < 2;
  if not found then raise exception 'account limit' using errcode='HF001'; end if;
  delete from hf_private.room_preview_budget where utc_day < today_utc - 7;
  return true;
exception when sqlstate 'HF001' then
  return false;
end
$$;
revoke all on function public.hf_reserve_room_preview() from public, anon, authenticated;
grant execute on function public.hf_reserve_room_preview() to authenticated;
commit;
