create or replace function hf_private.my_role()
returns text
language sql
stable security definer
set search_path to ''
as $function$
  select case when role = 'worker' and (data->>'approval') is distinct from 'Approved' then 'pending' else role end
  from public.hf_profiles
  where id = (select auth.uid()) and data->>'active' = 'true'
$function$;
