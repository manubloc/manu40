-- Manu 40 – Einladung: Zusagen + Highscore
-- Einmal im Supabase SQL-Editor ausführen.
-- Gäste dürfen NICHT direkt lesen/schreiben (RLS ohne Policies);
-- alles läuft über die drei Funktionen unten. Zusagen sieht nur Manu im Dashboard.

create table if not exists public.guests (
  device_id  uuid primary key,
  name       text not null check (char_length(name) between 1 and 40),
  attending  boolean not null,
  persons    smallint not null default 1 check (persons between 0 and 10),
  message    text check (char_length(message) <= 300),
  bring      text check (char_length(bring) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  device_id  uuid not null,
  name       text not null check (char_length(name) between 1 and 40),
  points     numeric(6,1) not null check (points between 0 and 400),
  distance   numeric(6,1) not null check (distance between 0 and 400),
  created_at timestamptz not null default now()
);
create index if not exists scores_device_idx on public.scores (device_id, points desc);

alter table public.guests enable row level security;
alter table public.scores enable row level security;
revoke all on public.guests from anon, authenticated;
revoke all on public.scores from anon, authenticated;

-- Zusage / Absage (pro Gerät, kann geändert werden); p_bring = 'süß: Muffins' o. ä.
create or replace function public.submit_rsvp(
  p_device uuid, p_name text, p_attending boolean, p_persons int, p_message text default null, p_bring text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into guests (device_id, name, attending, persons, message, bring)
  values (p_device, left(trim(p_name), 40), p_attending,
          case when p_attending then greatest(1, least(coalesce(p_persons, 1), 10)) else 0 end,
          nullif(left(trim(coalesce(p_message, '')), 300), ''),
          case when p_attending then nullif(left(trim(coalesce(p_bring, '')), 100), '') end)
  on conflict (device_id) do update set
    name = excluded.name, attending = excluded.attending, persons = excluded.persons,
    message = excluded.message, bring = excluded.bring, updated_at = now();
end $$;

-- Sprung eintragen
create or replace function public.submit_score(
  p_device uuid, p_name text, p_points numeric, p_distance numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from scores where device_id = p_device) >= 300 then return; end if;
  insert into scores (device_id, name, points, distance)
  values (p_device, left(trim(p_name), 40), p_points, p_distance);
end $$;

-- Bestenliste: bester Sprung pro Gerät, aktueller Name aus der Zusage
create or replace function public.leaderboard(p_device uuid default null, p_limit int default 300)
returns table (rank bigint, name text, points numeric, distance numeric, is_me boolean)
language sql stable security definer set search_path = public as $$
  with best as (
    select distinct on (s.device_id) s.device_id, s.name, s.points, s.distance, s.created_at
    from scores s
    order by s.device_id, s.points desc, s.created_at asc
  )
  select row_number() over (order by b.points desc, b.created_at asc) as rank,
         coalesce(g.name, b.name) as name, b.points, b.distance,
         (b.device_id = p_device) as is_me
  from best b left join guests g on g.device_id = b.device_id
  order by b.points desc, b.created_at asc
  limit greatest(1, least(coalesce(p_limit, 300), 500));
$$;

revoke all on function public.submit_rsvp(uuid, text, boolean, int, text, text) from public;
revoke all on function public.submit_score(uuid, text, numeric, numeric) from public;
revoke all on function public.leaderboard(uuid, int) from public;
grant execute on function public.submit_rsvp(uuid, text, boolean, int, text, text) to anon, authenticated;
grant execute on function public.submit_score(uuid, text, numeric, numeric) to anon, authenticated;
grant execute on function public.leaderboard(uuid, int) to anon, authenticated;

-- Übersicht für Manu (im Table Editor / SQL-Editor; für Gäste unsichtbar)
create or replace view public.zusagen with (security_invoker = true) as
  select name,
         case when attending then 'kommt' else 'kommt nicht' end as antwort,
         persons as personen, message as nachricht, updated_at as zuletzt
  from public.guests
  order by attending desc, name;
revoke all on public.zusagen from anon, authenticated;

-- Schnell-Zählung:  select sum(persons) as personen, count(*) filter (where attending) as zusagen,
--                          count(*) filter (where not attending) as absagen from guests;

-- ===== Admin-Übersicht für Manu (admin.html#<code>) =====
create table if not exists public.admin_code (code text primary key);
alter table public.admin_code enable row level security;
revoke all on public.admin_code from anon, authenticated;
-- Code setzen:  insert into public.admin_code values ('DEIN-GEHEIMER-CODE');

create or replace function public.admin_overview(p_code text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if p_code is null or not exists (select 1 from admin_code where code = p_code) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return json_build_object(
    'guests', coalesce((select json_agg(json_build_object(
        'id', g.device_id, 'name', g.name, 'attending', g.attending, 'persons', g.persons, 'message', g.message, 'bring', g.bring,
        'updated_at', g.updated_at,
        'best', (select max(points) from scores s where s.device_id = g.device_id))
        order by g.attending desc, g.updated_at desc) from guests g), '[]'::json),
    'open', coalesce((select json_agg(json_build_object('id', o.device_id, 'name', o.name, 'best', o.best, 'updated_at', o.last) order by o.last desc)
        from (select distinct on (s.device_id) s.device_id, s.name, max(s.points) over (partition by s.device_id) as best,
                     max(s.created_at) over (partition by s.device_id) as last
              from scores s where not exists (select 1 from guests g where g.device_id = s.device_id)
              order by s.device_id, s.created_at desc) o), '[]'::json),
    'board', coalesce((select json_agg(json_build_object('id', b.device_id, 'name', coalesce(g.name, b.name), 'best', b.points, 'jumps', b.n, 'updated_at', b.created_at) order by b.points desc)
        from (select distinct on (device_id) device_id, name, points, created_at, count(*) over (partition by device_id) as n
              from scores order by device_id, points desc) b left join guests g on g.device_id = b.device_id), '[]'::json),
    'players', (select count(distinct device_id) from scores),
    'jumps', (select count(*) from scores)
  );
end $$;

-- Löschen: p_what = 'rsvp' (nur Zusage/Absage), 'scores' (nur Sprünge) oder 'all'
create or replace function public.admin_delete(p_code text, p_device uuid, p_what text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_code is null or not exists (select 1 from admin_code where code = p_code) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_what in ('rsvp', 'all') then delete from guests where device_id = p_device; end if;
  if p_what in ('scores', 'all') then delete from scores where device_id = p_device; end if;
end $$;
revoke all on function public.admin_delete(text, uuid, text) from public;
grant execute on function public.admin_delete(text, uuid, text) to anon, authenticated;

revoke all on function public.admin_overview(text) from public;
grant execute on function public.admin_overview(text) to anon, authenticated;
