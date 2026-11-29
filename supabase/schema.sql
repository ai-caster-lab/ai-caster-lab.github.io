-- Supabase SQL Editor에 그대로 붙여 넣어 한 번 실행한다.
-- 표는 외부에서 직접 읽거나 쓸 수 없게 막고(RLS, 정책 없음), 아래 함수로만 접근하게 한다.

create table if not exists public.responses (
  id uuid primary key,
  cell_label smallint,            -- 0 = 관점 표시 없음, 1 = 있음
  cell_order smallint,            -- 1~4 장면·해설 순서
  team text,                      -- 응원 팀 응답
  mine text,                      -- 내 팀 관점 해설로 보여준 버전 (t1 / geng)
  payload jsonb not null default '{}'::jsonb,
  completed boolean not null default false,
  withdrawn boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.figures (
  response_id uuid primary key references public.responses(id),
  serial integer not null unique,
  tier text not null check (tier in ('legendary', 'rare', 'normal')),
  token uuid not null unique default gen_random_uuid(), -- 인증 링크용 (응답 ID는 링크에 넣지 않는다)
  created_at timestamptz not null default now()
);

alter table public.responses enable row level security;
alter table public.figures enable row level security;
revoke all on public.responses, public.figures from anon, authenticated;

-- 가장 적게 채워진 칸에 배정 (완료했거나 최근 20분 안에 진행 중인 응답 기준)
create or replace function public.assign_cell()
returns table (cell_label int, cell_order int)
language sql security definer set search_path = public as $$
  with cells as (
    select l, o from generate_series(0, 1) as l, generate_series(1, 4) as o
  ), counts as (
    select c.l, c.o, count(r.id) as n
    from cells c
    left join responses r
      on r.cell_label = c.l and r.cell_order = c.o
     and not r.withdrawn
     and (r.completed or r.updated_at > now() - interval '20 minutes')
    group by c.l, c.o
  )
  select l, o from counts order by n, random() limit 1;
$$;

create or replace function public.save_response(
  p_id uuid, p_cell_label int, p_cell_order int, p_team text, p_mine text, p_payload jsonb, p_completed boolean
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(p_payload::text) > 50000 then
    raise exception 'payload too large';
  end if;
  insert into responses (id, cell_label, cell_order, team, mine, payload, completed)
  values (p_id, p_cell_label, p_cell_order, p_team, p_mine, p_payload, p_completed)
  on conflict (id) do update
    set cell_label = coalesce(responses.cell_label, excluded.cell_label),
        cell_order = coalesce(responses.cell_order, excluded.cell_order),
        team = excluded.team,
        mine = coalesce(responses.mine, excluded.mine),
        payload = excluded.payload,
        completed = responses.completed or excluded.completed,
        updated_at = now();
end;
$$;

-- 완료한 응답에만 일련번호(완료 순서)와 무작위 등급(레전더리 10%, 레어 30%, 노멀 60%)을 준다
drop function if exists public.claim_figure(uuid);
create function public.claim_figure(p_id uuid)
returns table (serial int, tier text, token uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare r float := random();
begin
  if not exists (select 1 from responses where id = p_id and completed) then
    raise exception 'survey not completed';
  end if;
  if not exists (select 1 from figures where response_id = p_id) then
    lock table figures in share row exclusive mode;
    insert into figures (response_id, serial, tier)
    values (
      p_id,
      (select coalesce(max(f.serial), 0) + 1 from figures f),
      case when r < 0.1 then 'legendary' when r < 0.4 then 'rare' else 'normal' end
    );
  end if;
  return query select f.serial, f.tier, f.token from figures f where f.response_id = p_id;
end;
$$;

-- 인증 링크로 피규어 보기: 토큰이 맞을 때만 번호·등급·응원 팀을 돌려준다
create or replace function public.get_figure(p_token uuid)
returns table (serial int, tier text, team text)
language sql stable security definer set search_path = public as $$
  select f.serial, f.tier, r.team from figures f join responses r on r.id = f.response_id where f.token = p_token;
$$;

create or replace function public.withdraw_response(p_id uuid)
returns void
language sql security definer set search_path = public as $$
  update responses set withdrawn = true, updated_at = now() where id = p_id;
$$;

grant execute on function public.assign_cell(), public.save_response(uuid, int, int, text, text, jsonb, boolean),
  public.claim_figure(uuid), public.get_figure(uuid), public.withdraw_response(uuid) to anon;
