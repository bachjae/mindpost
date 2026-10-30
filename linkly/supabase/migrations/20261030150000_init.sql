-- Linkly initial schema. Applied by the Supabase GitHub integration (dir: linkly, branch: main).
-- Data model: one JSON document per notebook (see app/src/lib/types.ts).

-- ---------- notebooks ----------
create table if not exists public.notebooks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  due_at timestamptz[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.notebooks enable row level security;

drop policy if exists "own notebooks" on public.notebooks;
create policy "own notebooks" on public.notebooks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Size guard: ~2 MB per notebook document.
alter table public.notebooks drop constraint if exists notebooks_size;
alter table public.notebooks add constraint notebooks_size check (pg_column_size(data) < 2000000);

-- ---------- profiles ----------
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}',
  email_nudges boolean not null default false,
  unsubscribe_token uuid not null default gen_random_uuid(),
  last_nudged_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------- shares (public read-only copies of a notebook) ----------
create table if not exists public.shares (
  id text primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.shares enable row level security;
alter table public.shares drop constraint if exists shares_size;
alter table public.shares add constraint shares_size check (pg_column_size(data) < 2000000);

drop policy if exists "anyone can read shares" on public.shares;
create policy "anyone can read shares" on public.shares for select to anon, authenticated using (true);
drop policy if exists "owner creates shares" on public.shares;
create policy "owner creates shares" on public.shares for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "owner deletes shares" on public.shares;
create policy "owner deletes shares" on public.shares for delete to authenticated using ((select auth.uid()) = owner);
drop policy if exists "owner reads own shares" on public.shares;

create index if not exists shares_owner_idx on public.shares (owner);

-- ---------- account deletion (user can delete everything) ----------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid(); -- cascades to notebooks, profiles, shares
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- daily nudge batch (used by the cron job) ----------
-- Private settings table: only the database owner can read it.
create schema if not exists private;
create table if not exists private.settings (key text primary key, value text not null);
revoke all on schema private from public, anon, authenticated;

-- Returns opted-in users with fading links. Protected by a shared secret
-- (insert it once: insert into private.settings values ('cron_secret', '<random>');)
create or replace function public.nudge_batch(secret text)
returns table (email text, fading int, streak int, unsubscribe_token uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- "is distinct from" also rejects when no secret has been configured yet (NULL).
  if coalesce(secret, '') = '' or secret is distinct from (select value from private.settings where key = 'cron_secret') then
    raise exception 'forbidden';
  end if;
  return query
  select u.email::text,
         (select count(*)::int from public.notebooks n, unnest(n.due_at) d where n.user_id = p.user_id and d <= now()) as fading,
         coalesce((p.data->>'streak')::int, 0) as streak,
         p.unsubscribe_token
  from public.profiles p
  join auth.users u on u.id = p.user_id
  where p.email_nudges
    and (p.last_nudged_at is null or p.last_nudged_at < now() - interval '20 hours');
end;
$$;
revoke all on function public.nudge_batch(text) from public, authenticated;
grant execute on function public.nudge_batch(text) to anon;

create or replace function public.mark_nudged(secret text, emails text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- "is distinct from" also rejects when no secret has been configured yet (NULL).
  if coalesce(secret, '') = '' or secret is distinct from (select value from private.settings where key = 'cron_secret') then
    raise exception 'forbidden';
  end if;
  update public.profiles p set last_nudged_at = now()
  from auth.users u where u.id = p.user_id and u.email = any (emails);
end;
$$;
revoke all on function public.mark_nudged(text, text[]) from public, authenticated;
grant execute on function public.mark_nudged(text, text[]) to anon;

-- One-click unsubscribe from email links (no sign-in needed).
create or replace function public.unsubscribe(token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare n int;
begin
  update public.profiles set email_nudges = false,
    data = jsonb_set(data, '{emailNudges}', 'false'::jsonb)
  where unsubscribe_token = token;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
revoke all on function public.unsubscribe(uuid) from public;
grant execute on function public.unsubscribe(uuid) to anon, authenticated;
