-- Run once on an empty Supabase project. See README for the separate server-key setup.
begin;
create schema if not exists hf_private;
revoke all on schema hf_private from public;
grant usage on schema hf_private to anon, authenticated;
create table hf_private.app_key (singleton boolean primary key check(singleton), digest text not null);
revoke all on hf_private.app_key from public, authenticated, anon;
create function hf_private.trusted() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from hf_private.app_key where digest=encode(sha256(convert_to(nullif(current_setting('request.headers',true),'')::jsonb ->> 'x-homefit-server','UTF8')),'hex'))
$$;
revoke execute on function hf_private.trusted() from public;
grant execute on function hf_private.trusted() to anon,authenticated;
-- The guest workspace is separate from all real accounts. No browser has the write header.
create table public.hf_demos (id text primary key,rev integer not null default 1, data jsonb not null,updated_at timestamptz not null default now(),check(length(id)=64),check(octet_length(data::text)<4000000));
alter table public.hf_demos enable row level security;
revoke all on public.hf_demos from public,anon,authenticated;
grant select,insert,update,delete on public.hf_demos to anon;
create policy demo_server on public.hf_demos for all to anon using ((select hf_private.trusted())) with check ((select hf_private.trusted()));
create index hf_demo_date on public.hf_demos(updated_at);

-- Typed JSON payloads preserve complete versioned bills. Generated UUIDs enforce relations.
do $ddl$
declare t text;
begin
foreach t in array array['profiles','products','services','projects','rooms','proposals','messages','picks','tasks','jobs','quotes','updates','payments','media','notifications','tickets'] loop
 execute format('create table public.%I (id uuid primary key, data jsonb not null check(data ? ''id'' and (data->>''id'')::uuid=id),created_at timestamptz not null default now(),updated_at timestamptz not null default now())','hf_'||t);
 execute format('alter table public.%I enable row level security','hf_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','hf_'||t);
 execute format('grant select,insert,update,delete on public.%I to authenticated','hf_'||t);
end loop;
end $ddl$;
alter table public.hf_profiles add foreign key (id) references auth.users(id) on delete cascade,
 add role text generated always as (data->>'role') stored not null check(role in ('customer','worker','admin'));
alter table public.hf_products add category text generated always as (data->>'category') stored not null,
 add vendor text generated always as (data->>'vendor') stored not null,add check((data->>'price')::numeric>0);
alter table public.hf_jobs add status text generated always as (data->>'status') stored not null check(status in ('Requested','Assigned','Reviewed','Quoted','Accepted','Scheduled','In progress','Completed','Cancelled'));
create index hf_jobs_status on public.hf_jobs(status);
create index hf_products_cat on public.hf_products(category);
do $refs$
declare x text[]; c text;
begin
foreach x slice 1 in array array[
 ['projects','owner','profiles'],['rooms','owner','profiles'],['rooms','project','projects'],
 ['proposals','owner','profiles'],['proposals','room','rooms'],['proposals','parent','proposals'],
 ['rooms','selected','proposals'],['messages','owner','profiles'],['messages','room','rooms'],['messages','plan','proposals'],
 ['picks','owner','profiles'],['picks','room','rooms'],['picks','product','products'],
 ['tasks','owner','profiles'],['tasks','plan','proposals'],['jobs','owner','profiles'],['jobs','worker','profiles'],['jobs','room','rooms'],
 ['quotes','job','jobs'],['quotes','worker','profiles'],['payments','job','jobs'],['updates','job','jobs'],
 ['media','owner','profiles'],['media','room','rooms'],['media','job','jobs'],['jobs','share','media'],
 ['notifications','owner','profiles'],['tickets','owner','profiles']
] loop
 c=x[2]||'_id';
 execute format('alter table public.%I add %I uuid generated always as ((data->>%L)::uuid) stored %s references public.%I(id) deferrable initially deferred','hf_'||x[1],c,x[2],case when x[2] in ('share','selected','parent') or (x[1]='jobs' and x[2]='worker') or (x[1]='media' and x[2]<>'owner') then '' else 'not null' end,'hf_'||x[3]);
 execute format('create index on public.%I (%I)','hf_'||x[1],c);
end loop;
end $refs$;
create unique index hf_pick_unique on public.hf_picks(owner_id,room_id,product_id,(data->>'kind'));
create unique index hf_task_unique on public.hf_tasks(plan_id,(data->>'index'));
create unique index hf_media_path on public.hf_media((data->>'path'));
create function hf_private.my_role() returns text language sql stable security definer set search_path='' as $$
 select case when role='worker' and (data->>'approval') is distinct from 'Approved' then 'pending' else role end from public.hf_profiles where id=(select auth.uid()) and data->>'active'='true'
$$;
revoke execute on function hf_private.my_role() from public;
grant execute on function hf_private.my_role() to authenticated;
create policy profile_view on public.hf_profiles for select to authenticated using (id=(select auth.uid()) or (select hf_private.my_role())='admin');
create policy inventory on public.hf_products for select to authenticated using ((select hf_private.my_role()) is not null);
create policy rates on public.hf_services for select to authenticated using ((select hf_private.my_role()) is not null);
do $policies$
declare t text; rule text;
begin
foreach t in array array['projects','rooms','proposals','messages','tasks','picks','notifications','tickets'] loop
 rule='owner_id=(select auth.uid()) and (select hf_private.my_role()) is not null';
 if t in ('projects','rooms','tasks','tickets') then rule='('||rule||') or (select hf_private.my_role())=''admin'''; end if;
 execute format('create policy read_scope on public.%I for select to authenticated using (%s)','hf_'||t,rule);
end loop;
end $policies$;
create policy job_participants on public.hf_jobs for select to authenticated using (
 (select hf_private.my_role())='admin' or (owner_id=(select auth.uid()) and (select hf_private.my_role())='customer')
 or (worker_id=(select auth.uid()) and (select hf_private.my_role())='worker')
 or ((select hf_private.trusted()) and id::text=current_setting('homefit.release',true)));
create policy quote_access on public.hf_quotes for select to authenticated using (job_id in(select id from public.hf_jobs) and ((select hf_private.my_role())<>'worker' or worker_id=(select auth.uid())));
create policy update_access on public.hf_updates for select to authenticated using (job_id in(select id from public.hf_jobs));
create policy payment_access on public.hf_payments for select to authenticated using (job_id in(select id from public.hf_jobs));
create policy private_media on public.hf_media for select to authenticated using (
 (owner_id=(select auth.uid()) and (select hf_private.my_role()) is not null and data->>'kind'<>'Progress') or
 (data->>'kind'='Receipt' and (select hf_private.my_role())='admin') or
 (data->>'kind'='Progress' and job_id in(select id from public.hf_jobs)) or
 (data->>'kind'='Room' and id in(select share_id from public.hf_jobs where worker_id=(select auth.uid()))));
-- Only the Next.js server can request mutations, and only under an authenticated user's session.
do $policies$
declare t text; guard text; own text;
begin
foreach t in array array['profiles','products','services','projects','rooms','proposals','messages','picks','tasks','jobs','quotes','updates','payments','media','notifications','tickets'] loop
 guard='(select hf_private.trusted()) and (select auth.uid()) is not null';
 own=case
 when t in ('products','services') then '(select hf_private.my_role())=''admin'''
 when t='profiles' then 'id=(select auth.uid()) or (select hf_private.my_role())=''admin'''
 when t in ('projects','rooms','proposals','messages','picks','tasks','media') then 'owner_id=(select auth.uid())'
 when t='tickets' then 'owner_id=(select auth.uid()) or (select hf_private.my_role())=''admin'''
 when t in ('updates','quotes','payments') then 'job_id in(select id from public.hf_jobs)'
 when t='jobs' then 'owner_id=(select auth.uid()) or (select hf_private.my_role()) in (''worker'',''admin'')'
 else 'true' end;
 guard=guard||' and ('||own||')';
 execute format('create policy server_insert on public.%I for insert to authenticated with check (%s)','hf_'||t,guard);
 if t not in ('proposals','messages','quotes','updates','media') then
 execute format('create policy server_update on public.%I for update to authenticated using (%s) with check (%s)','hf_'||t,guard,guard);
 end if;
 if t='picks' then execute format('create policy server_delete on public.hf_picks for delete to authenticated using (%s)',guard); end if;
end loop;
end $policies$;
create function public.hf_read() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare t text; result jsonb='{}'; rows jsonb;
begin
foreach t in array array['profiles','products','services','projects','rooms','proposals','messages','picks','tasks','jobs','quotes','updates','payments','media','notifications','tickets'] loop
 execute format('select coalesce(jsonb_agg(data order by created_at,id),''[]'') from public.%I','hf_'||t) into rows;
 result=result||jsonb_build_object(t,rows);
end loop;
return result;
end $$;
create function public.hf_commit(changes jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare op jsonb; t text; oldrow jsonb; newrow jsonb; affected int;
begin
if auth.uid() is null or not hf_private.trusted() then raise exception 'server only'; end if;
for op in select * from jsonb_array_elements(changes) loop
 t=op->>'table'; oldrow=op->'before'; newrow=op->'after';
 if t not in ('profiles','products','services','projects','rooms','proposals','messages','picks','tasks','jobs','quotes','updates','payments','media','notifications','tickets') then raise exception 'invalid collection'; end if;
 -- Allow the declining assignee to finish this transaction including its history insert.
 if t='jobs' and oldrow->>'worker'=auth.uid()::text and oldrow->>'status'='Assigned' and newrow->>'status'='Requested' and newrow->>'worker' is null then
 perform set_config('homefit.release',oldrow->>'id',true);
 end if;
 if oldrow is null then
 execute format('insert into public.%I (id,data) values (($1->>''id'')::uuid,$1)','hf_'||t) using newrow;
 elsif newrow is null then
 execute format('delete from public.%I where id=($1->>''id'')::uuid and data=$1','hf_'||t) using oldrow;
 else
 execute format('update public.%I set data=$2, updated_at=now() where id=($1->>''id'')::uuid and data=$1','hf_'||t) using oldrow,newrow;
 end if;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'stale record'; end if;
end loop;
end $$;
revoke execute on function public.hf_read(),public.hf_commit(jsonb) from public,anon;
grant execute on function public.hf_read(),public.hf_commit(jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('homefit','homefit',false,3000000,array['image/webp']);
create policy hf_upload on storage.objects for insert to authenticated with check (bucket_id='homefit' and (select hf_private.trusted()) and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy hf_photos on storage.objects for select to authenticated using (bucket_id='homefit' and name in(select data->>'path' from public.hf_media));
commit;
