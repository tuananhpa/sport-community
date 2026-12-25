-- The site's data. Only the Worker reaches it, through public.sync_apply with the secret key.
-- Browsers never talk to Supabase: anon and authenticated can neither read nor write anything here.
create schema if not exists app;
revoke all on schema app from public, anon, authenticated, service_role;

-- phone is unique in the site itself. Not again here: rows arrive in any order, and a number may pass from one account to the next.
create table app.users (id text primary key, phone text, name text, area text, role text, verified text, banned int, open int, data jsonb, created bigint, seen bigint);
create table app.user_secrets (id text primary key, salt text, hash text, recovery_hash text);
create table app.venues (slug text primary key, status text, owner text, data jsonb, at bigint);
create table app.matches (id text primary key, host text, date text, vis text, data jsonb, at bigint);
create table app.invites (id text primary key, match_id text, from_id text, to_id text, pos text, status text, at bigint);
create table app.chats (id text primary key, name text, match_id text, host text, members jsonb, at bigint);
create table app.messages (id text primary key, chat text, "user" text, data jsonb, at bigint);
create table app.polls (id text primary key, chat text, data jsonb);
create table app.bookings (id text primary key, venue text, "user" text, date text, status text, data jsonb, at bigint);
create table app.notices (id text primary key, "user" text, text text, href text, at bigint, read int);
create table app.inbox (id text primary key, kind text, name text, reach text, text text, at bigint, done int);
create table app.support_msgs (id text primary key, thread text, "user" text, name text, reach text, sender text, text text, at bigint);
create table app.settings (k text primary key, v text);

create index messages_chat on app.messages (chat, at);
create index bookings_venue on app.bookings (venue, date);
create index matches_date on app.matches (date);

-- Row level security on every table, and no policy at all: even if a grant slips in later, no row comes out.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;
alter default privileges in schema app revoke all on tables from public, anon, authenticated, service_role;

-- Supabase opens new tables and functions in public to everyone by default. Not here.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- "Everyone may run a new function" is a database-wide default, so it can only be taken back database-wide.
alter default privileges revoke execute on functions from public;

-- changes: [{ "t": table, "k": key, "row": {...} | null }]. All of them go in, or none.
create or replace function public.sync_apply(changes jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare c jsonb; t text; pk text;
begin
  if jsonb_typeof(changes) is distinct from 'array' then raise exception 'changes must be a list'; end if;
  for c in select * from jsonb_array_elements(changes) loop
    t := c ->> 't';
    pk := case
      when t in ('users', 'user_secrets', 'matches', 'invites', 'chats', 'messages', 'polls', 'bookings', 'notices', 'inbox', 'support_msgs') then 'id'
      when t = 'venues' then 'slug'
      when t = 'settings' then 'k'
    end;
    if pk is null then raise exception 'unknown table'; end if;
    execute format('delete from app.%I where %I = $1', t, pk) using c ->> 'k';
    if jsonb_typeof(c -> 'row') = 'object' then
      execute format('insert into app.%I select * from jsonb_populate_record(null::app.%I, $1)', t, t) using c -> 'row';
    end if;
  end loop;
  return jsonb_array_length(changes);
end $$;
revoke all on function public.sync_apply(jsonb) from public, anon, authenticated;
grant execute on function public.sync_apply(jsonb) to service_role;
