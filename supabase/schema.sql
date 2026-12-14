-- ColorEvolve schema. Tables are closed to the public API; all access goes through
-- security definer functions below.

create sequence if not exists public.question_seq start 4096;

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 32),
  created_at timestamptz not null default now()
);

create table if not exists public.results (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  question_no bigint not null unique,
  phase smallint not null check (phase between 1 and 5),
  mode text not null check (mode in ('facil','medio','dificil','fast','leitura')),
  score smallint not null check (score between 0 and 100),
  duration_ms integer not null check (duration_ms >= 0),
  created_at timestamptz not null default now()
);
create index if not exists results_player_idx on public.results(player_id);

alter table public.players enable row level security;
alter table public.results enable row level security;
revoke all on public.players, public.results from anon, authenticated;

-- Hands out a question number that no one has ever received. The number seeds the question.
create or replace function public.next_question() returns bigint
language sql security definer set search_path = public as $$
  select nextval('public.question_seq');
$$;

create or replace function public.register_player(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into public.players(name) values (left(trim(p_name), 32)) returning id into v_id;
  return v_id;
end $$;

create or replace function public.rename_player(p_player uuid, p_name text) returns void
language sql security definer set search_path = public as $$
  update public.players set name = left(trim(p_name), 32) where id = p_player;
$$;

create or replace function public.submit_result(
  p_player uuid, p_question bigint, p_phase int, p_mode text, p_score int, p_duration int
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_question > (select last_value from public.question_seq) then
    raise exception 'question not issued';
  end if;
  insert into public.results(player_id, question_no, phase, mode, score, duration_ms)
  values (p_player, p_question, p_phase, p_mode, p_score, p_duration);
end $$;

create or replace function public.leaderboard(p_days int default 7, p_limit int default 20)
returns table(name text, total bigint, plays bigint, best int)
language sql security definer set search_path = public as $$
  select p.name, sum(r.score)::bigint as total, count(*)::bigint as plays, max(r.score)::int as best
  from public.results r join public.players p on p.id = r.player_id
  where r.created_at > now() - make_interval(days => p_days)
  group by p.id, p.name
  order by total desc
  limit least(p_limit, 100);
$$;

create or replace function public.fast_leaderboard(p_limit int default 20)
returns table(name text, best_ms int, plays bigint)
language sql security definer set search_path = public as $$
  select p.name, min(r.duration_ms)::int, count(*)::bigint
  from public.results r join public.players p on p.id = r.player_id
  where r.mode = 'fast' and r.score >= 85 and r.created_at > now() - interval '7 days'
  group by p.id, p.name
  order by 2 asc
  limit least(p_limit, 100);
$$;

revoke all on function public.next_question, public.register_player, public.rename_player,
  public.submit_result, public.leaderboard, public.fast_leaderboard from public;
grant execute on function public.next_question, public.register_player, public.rename_player,
  public.submit_result, public.leaderboard, public.fast_leaderboard to anon, authenticated;
