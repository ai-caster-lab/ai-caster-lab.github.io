-- 칸 배정 균형 보정 (2026.11.29). Supabase SQL Editor에서 한 번 실행한다.
-- 예전: 모든 응답(다른 팀 팬·응원 팀 없음·시험 응답 포함)을 세어 가장 적은 칸에 배정
-- 지금: 분석 대상(T1·젠지 팬)이면서 시험(pilot)이 아닌 응답만 센다 → 분석 대상 40명이 8칸에 고르게 나뉜다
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
     and r.team in ('t1', 'geng')
     and not coalesce((r.payload->'device'->>'pilot')::boolean, false)
     and (r.completed or r.updated_at > now() - interval '20 minutes')
    group by c.l, c.o
  )
  select l, o from counts order by n, random() limit 1;
$$;
