begin;

-- Reservation counters only. No photographs, provider responses, cookie tokens or raw IP addresses.
create table hf_private.ai_trial_usage (
  feature text not null check (feature in ('recognition', 'generation')),
  scope text not null check (scope in ('all', 'guests', 'account', 'browser', 'network')),
  subject text not null,
  bucket date not null,
  used int not null check (used between 1 and 100),
  expires timestamptz not null,
  primary key (feature, scope, subject, bucket)
);
create index ai_trial_expiry_idx on hf_private.ai_trial_usage(feature, expires);
alter table hf_private.ai_trial_usage enable row level security;
revoke all on hf_private.ai_trial_usage from public, anon, authenticated;

-- Only the trusted HomeFit backend can reach the counters. Derive signed-in ownership
-- from auth.uid(), not client arguments, and keep the privileged function off the exposed schema.
create function hf_private.ai_trial(
  p_feature text,
  p_reserve boolean,
  p_browser text,
  p_network text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := auth.uid();
  guest boolean := person is null;
  t timestamptz := clock_timestamp();
  utc_day date := (t at time zone 'UTC')::date;
  indefinite constant date := date '2000-01-01';
  daily_expiry timestamptz := (utc_day + 2)::timestamp at time zone 'UTC';
  feature_limit int;
  guest_pool int;
  own_limit int;
  network_limit constant int := 3;
  network_used int;
  total_used int;
  guests_used int;
  own_used int;
  remaining int;
  reserved boolean := false;
begin
  if not hf_private.trusted() then raise exception 'server only' using errcode = '42501'; end if;
  if p_feature is null or p_feature not in ('recognition', 'generation') or p_reserve is null then
    raise exception 'invalid trial request' using errcode = '22023';
  end if;
  if guest then
    if p_browser is null or p_network is null
       or p_browser !~ '^[0-9a-f]{64}$' or p_network !~ '^[0-9a-f]{64}$' then
      raise exception 'invalid guest identity' using errcode = '22023';
    end if;
  elsif p_browser is not null or p_network is not null or hf_private.my_role() is distinct from 'customer' then
    raise exception 'customer required' using errcode = '42501';
  end if;

  feature_limit := case p_feature when 'recognition' then 50 else 20 end;
  guest_pool := case p_feature when 'recognition' then 12 else 5 end;
  own_limit := case when guest then 1 when p_feature = 'recognition' then 5 else 2 end;
  -- Serialize only reservations (not reads) per feature. A provider request is made
  -- outside this transaction, after all applicable counters commit together.
  if p_reserve then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('homefit_ai_trial:' || p_feature, 0));
    -- Recompute after obtaining the lock, including at a UTC-day boundary.
    t := clock_timestamp();
    utc_day := (t at time zone 'UTC')::date;
    daily_expiry := (utc_day + 2)::timestamp at time zone 'UTC';
  end if;

  select coalesce(max(used) filter (where scope = 'all'), 0),
         coalesce(max(used) filter (where scope = 'guests'), 0),
         coalesce(max(used) filter (where scope = 'account' and subject = person::text), 0)
    into total_used, guests_used, own_used from hf_private.ai_trial_usage
   where feature = p_feature and bucket = utc_day
     and ((scope in ('all', 'guests') and subject = '-') or (scope = 'account' and subject = person::text));

  if guest then
    select coalesce(max(used) filter (where scope = 'browser'), 0),
           coalesce(max(used) filter (where scope = 'network'), 0)
      into own_used, network_used from hf_private.ai_trial_usage
     where feature = p_feature and expires > t
       and ((scope = 'browser' and subject = p_browser and bucket = indefinite)
         or (scope = 'network' and subject = p_network and bucket = utc_day));
    remaining := greatest(0, least(own_limit - own_used, network_limit - network_used,
      guest_pool - guests_used, feature_limit - total_used));
  else
    remaining := greatest(0, least(own_limit - own_used, feature_limit - total_used));
  end if;

  if p_reserve and remaining > 0 then
    -- Increment the shared pools and the appropriate personal counters atomically.
    insert into hf_private.ai_trial_usage as u (feature, scope, subject, bucket, used, expires)
    values (p_feature, 'all', '-', utc_day, 1, daily_expiry)
    on conflict (feature, scope, subject, bucket) do update set used = u.used + 1;
    if guest then
      insert into hf_private.ai_trial_usage as u (feature, scope, subject, bucket, used, expires)
      values (p_feature, 'guests', '-', utc_day, 1, daily_expiry)
      on conflict (feature, scope, subject, bucket) do update set used = u.used + 1;
      insert into hf_private.ai_trial_usage (feature, scope, subject, bucket, used, expires)
      values (p_feature, 'browser', p_browser, indefinite, 1, t + interval '365 days')
      on conflict (feature, scope, subject, bucket)
        do update set used = 1, expires = excluded.expires;
      insert into hf_private.ai_trial_usage as u (feature, scope, subject, bucket, used, expires)
      values (p_feature, 'network', p_network, utc_day, 1, daily_expiry)
      on conflict (feature, scope, subject, bucket) do update set used = u.used + 1;
    else
      insert into hf_private.ai_trial_usage as u (feature, scope, subject, bucket, used, expires)
      values (p_feature, 'account', person::text, utc_day, 1, daily_expiry)
      on conflict (feature, scope, subject, bucket) do update set used = u.used + 1;
    end if;
    remaining := remaining - 1;
    reserved := true;
    delete from hf_private.ai_trial_usage a where a.ctid in (
      select b.ctid from hf_private.ai_trial_usage b
      where b.feature = p_feature and b.expires <= t order by b.expires limit 100
    );
  end if;
  return jsonb_build_object('remaining', remaining, 'dailyLimit', own_limit, 'reserved', reserved);
end;
$$;
revoke all on function hf_private.ai_trial(text, boolean, text, text) from public, anon, authenticated;
grant execute on function hf_private.ai_trial(text, boolean, text, text) to anon, authenticated;

create function public.hf_ai_trial(
  p_feature text,
  p_reserve boolean,
  p_browser text default null,
  p_network text default null
) returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select hf_private.ai_trial(p_feature, p_reserve, p_browser, p_network)
$$;
revoke all on function public.hf_ai_trial(text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.hf_ai_trial(text, boolean, text, text) to anon, authenticated;

commit;
