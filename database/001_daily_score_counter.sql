-- Copy of the migration applied to the Supabase project "numbat" on 30 December 2026.
create table public.daily_scores_numbat (
  day date not null,
  player text not null check (player ~ '^[0-9a-f]{32}$'),
  score smallint not null check (score between 0 and 240),
  created_at timestamptz not null default now(),
  primary key (day, player)
);
alter table public.daily_scores_numbat enable row level security;
revoke all on public.daily_scores_numbat from anon, authenticated;

create function public.submit_score_numbat(p_day date, p_player text, p_score integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'utc')::date;
begin
  if p_day is null or p_player is null or p_score is null
     or p_day > today or p_day < today - 1
     or p_player !~ '^[0-9a-f]{32}$' or p_score not between 0 and 240 then
    raise exception 'invalid score' using errcode = '22023';
  end if;
  if (select count(*) from public.daily_scores_numbat where day = p_day) < 20000 then
    insert into public.daily_scores_numbat (day, player, score) values (p_day, p_player, p_score)
    on conflict (day, player) do nothing;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_array(s.score, s.players) order by s.score)
    from (select score, count(*) as players from public.daily_scores_numbat where day = p_day group by score) s), '[]'::jsonb);
end $$;
revoke all on function public.submit_score_numbat(date, text, integer) from public, authenticated;
grant execute on function public.submit_score_numbat(date, text, integer) to anon;
