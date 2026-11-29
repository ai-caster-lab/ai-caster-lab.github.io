-- 피규어 인증 링크 (2026.11.29 추가). Supabase SQL Editor에 붙여 넣어 한 번 실행한다. 여러 번 실행해도 안전하다.
--
-- 왜: 예전 '내 링크'는 주소에 등급·번호가 그대로 들어 있어서, 주소만 고치면 아무 등급·번호나 보였다.
-- 이제 링크에는 피규어마다 무작위로 만든 '토큰'만 넣고, 피규어 페이지가 이 토큰으로 서버에 번호·등급을 물어본다.
-- 응답 ID를 링크에 넣지 않는 이유: 응답 ID를 알면 남이 그 응답을 철회(withdraw)하거나 덮어쓸 수 있다.

alter table public.figures add column if not exists token uuid not null default gen_random_uuid();
create unique index if not exists figures_token_key on public.figures (token);

-- 완료한 응답에만 일련번호(완료 순서)와 무작위 등급을 주고, 인증 링크용 토큰도 함께 돌려준다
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

-- 인증 링크로 피규어 보기: 토큰이 맞을 때만 번호·등급·응원 팀을 돌려준다 (응답 내용은 돌려주지 않는다)
create or replace function public.get_figure(p_token uuid)
returns table (serial int, tier text, team text)
language sql stable security definer set search_path = public as $$
  select f.serial, f.tier, r.team from figures f join responses r on r.id = f.response_id where f.token = p_token;
$$;

grant execute on function public.claim_figure(uuid), public.get_figure(uuid) to anon;
