// 응답 저장소. Supabase가 설정되어 있으면 서버 함수(schema.sql)를 부르고, 아니면 이 브라우저에만 저장하는 테스트 모드.
import { SUPABASE } from './config.js?v=28';

export const testMode = !SUPABASE.url || !SUPABASE.anonKey;

async function rpc(fn, args) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    // 새 형식의 공개 키(sb_publishable_…)는 apikey 헤더로만 보낸다. 예전 JWT 형식 키일 때만 Authorization도 붙인다.
    headers: {
      apikey: SUPABASE.anonKey,
      ...(SUPABASE.anonKey.startsWith('eyJ') ? { Authorization: `Bearer ${SUPABASE.anonKey}` } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn} 실패 (${r.status}): ${await r.text()}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

const LOCAL_KEY = 'hai_test_db';
function localDb() {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || { responses: {}, figures: [] }; }
  catch { return { responses: {}, figures: [] }; }
}
function saveLocalDb(db) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(db)); } catch { /* 저장 공간이 없어도 진행은 계속 */ }
}

// 응답 수가 가장 적은 칸(관점 표시 2 × 순서 4)에 배정
export async function assignCell() {
  if (!testMode) {
    const rows = await rpc('assign_cell', {});
    return { label: rows[0].cell_label, order: rows[0].cell_order };
  }
  return { label: Math.random() < 0.5 ? 0 : 1, order: 1 + Math.floor(Math.random() * 4) };
}

export async function saveResponse(s, completed = false) {
  const payload = { answers: s.answers, timings: s.timings, video: s.video, plan: s.plan, device: s.device, started: s.started };
  if (!testMode) {
    return rpc('save_response', {
      p_id: s.id, p_cell_label: s.cell?.label ?? null, p_cell_order: s.cell?.order ?? null,
      p_team: s.team, p_mine: s.mine, p_payload: payload, p_completed: completed,
    });
  }
  const db = localDb();
  const prev = db.responses[s.id];
  db.responses[s.id] = { team: s.team, mine: s.mine, cell: s.cell, payload, completed: completed || !!prev?.completed };
  saveLocalDb(db);
}

// 완료한 응답에만 일련번호와 등급을 준다. 같은 응답으로 다시 부르면 같은 값이 돌아온다.
export async function claimFigure(id) {
  if (!testMode) {
    const rows = await rpc('claim_figure', { p_id: id });
    return { no: rows[0].serial, tier: rows[0].tier, token: rows[0].token || null }; // token은 figure_token.sql 실행 후부터
  }
  const db = localDb();
  let f = db.figures.find(x => x.id === id);
  if (!f) {
    const r = Math.random();
    f = { id, no: db.figures.length + 1, tier: r < 0.1 ? 'legendary' : r < 0.4 ? 'rare' : 'normal', token: crypto.randomUUID() };
    db.figures.push(f);
    saveLocalDb(db);
  }
  return { no: f.no, tier: f.tier, token: f.token };
}

// 인증 링크의 토큰으로 서버에 번호·등급을 물어본다. 없는 토큰이면 null
export async function getFigure(token) {
  if (!testMode) {
    const rows = await rpc('get_figure', { p_token: token });
    return rows && rows[0] ? { no: rows[0].serial, tier: rows[0].tier, team: rows[0].team } : null;
  }
  const f = localDb().figures.find(x => x.token === token);
  return f ? { no: f.no, tier: f.tier, team: localDb().responses[f.id]?.team || null } : null;
}

export async function withdraw(id) {
  if (!testMode) return rpc('withdraw_response', { p_id: id });
  const db = localDb();
  if (db.responses[id]) db.responses[id].withdrawn = true;
  saveLocalDb(db);
}

// 참여 현황 (설문을 마친 사람에게 보여 줄 팀별 완료 수). 숫자만 돌려준다 (stats.sql의 survey_stats)
export async function stats() {
  if (!testMode) return rpc('survey_stats', {});
  const rs = Object.values(localDb().responses).filter(r => r.completed && !r.withdrawn && !r.payload?.device?.pilot);
  const byTeam = {};
  rs.forEach(r => { byTeam[r.team] = (byTeam[r.team] || 0) + 1; });
  return { completed: rs.length, byTeam };
}
