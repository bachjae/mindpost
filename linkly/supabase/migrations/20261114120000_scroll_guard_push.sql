-- Scroll guard: Web Push reminders at the times a student usually starts scrolling.
-- One row per device. Guests have no account, so a random token held by the device is the key
-- (and the secret). The table has no policies: only the security definer functions below touch it.

create table if not exists public.push_subscriptions (
  token uuid primary key,
  user_id uuid references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  tz text not null default 'UTC',
  times text[] not null default '{}',     -- local "HH:MM"
  apps text[] not null default '{}',      -- names shown in the reminder ("TikTok")
  due_at timestamptz[] not null default '{}', -- guests: snapshot of review due dates from the device
  fresh int not null default 0,           -- guests: links still to learn, from the device
  last_slot text,                         -- "YYYY-MM-DD HH:MM" of the last reminder sent
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint push_limits check (
    cardinality(times) <= 4 and cardinality(apps) <= 12 and cardinality(due_at) <= 5000
    and length(endpoint) < 1000 and length(p256dh) < 200 and length(auth) < 100
  )
);
alter table public.push_subscriptions enable row level security;
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Save (or update) this device's reminder settings. Signed-in devices are linked to the account,
-- so reminders count the account's due reviews instead of the device snapshot.
create or replace function public.push_save(
  p_token uuid, p_endpoint text, p_p256dh text, p_auth text, p_tz text,
  p_times text[], p_apps text[], p_due_at timestamptz[], p_fresh int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text := coalesce(nullif(p_tz, ''), 'UTC');
  v_times text[];
begin
  if p_token is null or coalesce(p_endpoint, '') !~ '^https://' then
    raise exception 'invalid subscription';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'UTC';
  end if;
  select coalesce(array_agg(distinct t order by t), '{}') into v_times
  from unnest(coalesce(p_times, '{}')) t where t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$';

  -- The same browser re-subscribing under a new token (e.g. after deleting its data) replaces the old row.
  delete from public.push_subscriptions where endpoint = p_endpoint and token <> p_token;

  insert into public.push_subscriptions as s (token, user_id, endpoint, p256dh, auth, tz, times, apps, due_at, fresh, updated_at)
  values (
    p_token, auth.uid(), p_endpoint, p_p256dh, p_auth, v_tz, v_times[1:4],
    coalesce(p_apps[1:12], '{}'), coalesce(p_due_at[1:5000], '{}'), greatest(coalesce(p_fresh, 0), 0), now()
  )
  on conflict (token) do update set
    user_id = excluded.user_id, endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, times = excluded.times, apps = excluded.apps, due_at = excluded.due_at,
    fresh = excluded.fresh, updated_at = now();
end;
$$;
revoke all on function public.push_save(uuid, text, text, text, text, text[], text[], timestamptz[], int) from public;
grant execute on function public.push_save(uuid, text, text, text, text, text[], text[], timestamptz[], int) to anon, authenticated;

create or replace function public.push_delete(p_token uuid)
returns void
language sql
security definer
set search_path = ''
as $$ delete from public.push_subscriptions where token = p_token; $$;
revoke all on function public.push_delete(uuid) from public;
grant execute on function public.push_delete(uuid) to anon, authenticated;

-- Reviews due for one subscription: the account's notebooks when signed in, else the device snapshot.
create or replace function private.push_due(s public.push_subscriptions)
returns int
language sql
stable
set search_path = ''
as $$
  select case when s.user_id is not null then
    (select count(*)::int from public.notebooks n, unnest(n.due_at) d where n.user_id = s.user_id and d <= now())
  else
    (select count(*)::int from unnest(s.due_at) d where d <= now())
  end;
$$;

-- One device's details, for the "Send a test" button. The token is the secret.
create or replace function public.push_test(p_token uuid)
returns table (endpoint text, p256dh text, auth text, apps text[], due int, fresh int)
language sql
security definer
set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth, s.apps, private.push_due(s), s.fresh
  from public.push_subscriptions s where s.token = p_token;
$$;
revoke all on function public.push_test(uuid) from public;
grant execute on function public.push_test(uuid) to anon, authenticated;

-- Claim every reminder that is due now (a chosen time passed less than 20 minutes ago and wasn't
-- sent yet) and return it. Called every ~10 minutes by the cron route. Protected by the cron secret.
create or replace function public.push_batch(secret text)
returns table (token uuid, endpoint text, p256dh text, auth text, apps text[], due int, fresh int)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(secret, '') = '' or secret is distinct from (select value from private.settings where key = 'cron_secret') then
    raise exception 'forbidden';
  end if;
  return query
  with local as (
    select s.token, (now() at time zone s.tz) as lt, s.times, s.last_slot from public.push_subscriptions s
    where cardinality(s.times) > 0
  ), hits as (
    select distinct on (l.token) l.token,
      to_char(l.lt - make_interval(mins => x.diff), 'YYYY-MM-DD') || ' ' || x.tm as slot
    from local l
    cross join lateral (
      select tm, ((extract(hour from l.lt)::int * 60 + extract(minute from l.lt)::int)
                 - (split_part(tm, ':', 1)::int * 60 + split_part(tm, ':', 2)::int) + 1440) % 1440 as diff
      from unnest(l.times) tm
    ) x
    where x.diff < 20
    order by l.token, x.diff
  ), claimed as (
    update public.push_subscriptions s set last_slot = h.slot
    from hits h
    where s.token = h.token and s.last_slot is distinct from h.slot
    returning s.token
  )
  select s.token, s.endpoint, s.p256dh, s.auth, s.apps, private.push_due(s), s.fresh
  from public.push_subscriptions s join claimed c on c.token = s.token;
end;
$$;
revoke all on function public.push_batch(text) from public, authenticated;
grant execute on function public.push_batch(text) to anon;

-- Remove subscriptions the push service says are gone (browser unsubscribed or app removed).
create or replace function public.push_drop(secret text, tokens uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(secret, '') = '' or secret is distinct from (select value from private.settings where key = 'cron_secret') then
    raise exception 'forbidden';
  end if;
  delete from public.push_subscriptions where token = any (tokens);
end;
$$;
revoke all on function public.push_drop(text, uuid[]) from public, authenticated;
grant execute on function public.push_drop(text, uuid[]) to anon;

-- ---------- schedule: call /api/cron/push every 10 minutes ----------
-- Vercel's free plan only runs cron jobs once a day, so the database calls the app instead.
-- Needs two settings (once): insert into private.settings values ('app_url', 'https://your-app.vercel.app');
-- and the existing 'cron_secret' (same value as CRON_SECRET in Vercel).
-- If pg_cron or pg_net isn't available, this part is skipped and the rest still works.
do $$
begin
  create extension if not exists pg_net with schema extensions;
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron/pg_net unavailable, push reminders need another scheduler: %', sqlerrm;
end;
$$;

create or replace function private.kick_push()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := (select value from private.settings where key = 'app_url');
  v_secret text := (select value from private.settings where key = 'cron_secret');
begin
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return;
  end if;
  perform net.http_get(
    url := rtrim(v_url, '/') || '/api/cron/push',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret)
  );
end;
$$;
revoke all on function private.kick_push() from public;

do $$
begin
  perform cron.schedule('linkly-push', '*/10 * * * *', 'select private.kick_push()');
exception when others then
  raise notice 'could not schedule linkly-push: %', sqlerrm;
end;
$$;
