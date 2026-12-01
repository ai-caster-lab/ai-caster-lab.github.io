// 설문 흐름: 동의 → 응원 팀 → 사전 문항 → 영상 1 → 평가 1 → 영상 2 → 평가 2 → 사후 문항 → 사후 설명 → 피규어
import { TEAMS, FOCUS_TEAMS, STIMULI, SCENE_CHECK, LABELS, ORDERS, FAN_CHECK, POSITIONS, CONTACT } from './config.js?v=28';
import * as store from './store.js?v=28';
import { createCommentary } from './commentary.js?v=28';

const STEPS = ['consent', 'team', 'profile', 'clip0', 'rate0', 'clip1', 'rate1', 'post', 'debrief'];
const SESSION_KEY = 'hai_survey_session';
const DONE_KEY = 'hai_survey_done';
const FIGURE_TEAM = { 'T1 (레드)': 't1', '젠지 (골드)': 'geng' }; // 마지막에 고르는 피규어 팀

const app = document.getElementById('app');
// 새로고침·이어하기 때 브라우저가 예전 스크롤 위치를 되살리면 화면 윗부분(ROUND 표시 등)이 위 띠 뒤로 숨는다 → 항상 맨 위에서 시작
try { history.scrollRestoration = 'manual'; } catch { /* 옛 브라우저 */ }
if (store.testMode) document.getElementById('testBadge').classList.remove('hidden');

// ---------- 세션 (새로고침·앱 전환 후에도 이어서 하도록 저장) ----------
function newSession() {
  return {
    id: crypto.randomUUID(), step: 'consent', started: Date.now(),
    team: null, mine: null, cell: null, plan: null,
    answers: {}, timings: {}, video: {},
    device: { w: innerWidth, h: innerHeight, touch: matchMedia('(pointer: coarse)').matches },
  };
}
function load() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}
let S = load() || newSession();
function persist() {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(S)); } catch { /* 저장 공간이 없으면 이어하기만 안 될 뿐 */ }
}

let enteredAt = performance.now();
async function go(step, { completed = false } = {}) {
  S.timings[S.step] = (S.timings[S.step] || 0) + Math.round(performance.now() - enteredAt);
  S.step = step;
  persist();
  store.saveResponse(S, completed).catch(err => console.warn(err)); // 저장 실패가 진행을 막지 않게
  render();
}

// ---------- 화면 공통 ----------
function setTheme(team) {
  document.body.dataset.theme = FOCUS_TEAMS.includes(team) ? team : 'neutral';
}
function progress() {
  const i = STEPS.indexOf(S.step);
  document.getElementById('progressFill').style.width = `${Math.max(4, ((i + 1) / STEPS.length) * 100)}%`;
}
// 이전으로: 영상을 보기 전(응원 팀·사전 문항)까지만 돌아갈 수 있다.
// 영상을 본 뒤 앞 화면으로 돌아가 답을 고치면 장면 사이 비교가 흐려지므로 막는다.
const BACK = { team: 'consent', profile: 'team' };
function backLink() {
  return BACK[S.step] ? `<button type="button" class="back" id="back">← 이전</button>` : '';
}
function wireBack() {
  const b = document.getElementById('back');
  if (b) b.addEventListener('click', () => go(BACK[S.step]));
}
let toastTimer = null;
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}
// ---------- 설문을 마친 뒤: 팀별 참여 현황 + 공유 ----------
// 응답을 다 끝낸 뒤에만 보여 준다 (설문 전에 보여 주면 팀 경쟁심이 응답에 섞인다).
const SITE_URL = 'https://ai-caster-lab.github.io';
const SHARE_TEXT = 'T1·젠지 팬이라면 8분 설문하고 번호 새겨진 3D 디지털 피규어 받아 가세요 (만 19세 이상 · 익명)';
let standingTimer = null;
function standingHtml() {
  return `<div class="card standing" id="standing">
    <div class="st-head"><b>지금까지 참여 현황</b><span class="muted" id="stTotal">불러오는 중…</span></div>
    <div class="st-bar" id="stBar"><i class="t1"></i><i class="geng"></i><i class="etc"></i></div>
    <div class="st-legend" id="stLegend"></div>
    <p class="muted" style="margin:10px 0 8px">우리 팀 비율을 올리고 싶다면 주변 T1·젠지 팬에게 공유해 주세요.</p>
    <button type="button" class="share-btn" id="shareBtn">설문 링크 공유하기</button>
    <input class="share-url hidden" id="shareUrl" readonly value="${SITE_URL}">
  </div>`;
}
async function loadStanding() {
  const el = document.getElementById('standing');
  if (!el) { clearInterval(standingTimer); standingTimer = null; return; } // 화면을 떠났으면 멈춘다
  try {
    const st = await store.stats();
    const t1 = st.byTeam?.t1 || 0, geng = st.byTeam?.geng || 0, etc = Math.max(0, (st.completed || 0) - t1 - geng);
    const total = t1 + geng + etc;
    const pct = n => total ? Math.round((n / total) * 100) : 0;
    document.getElementById('stTotal').textContent = total ? `${total}명 참여 · 자동 갱신` : '아직 집계 전이에요';
    const bar = document.getElementById('stBar').children;
    [t1, geng, etc].forEach((n, i) => { bar[i].style.width = total ? `${(n / total) * 100}%` : '0%'; });
    document.getElementById('stLegend').innerHTML =
      `<span class="t1">T1 <b>${pct(t1)}%</b></span><span class="geng">젠지 <b>${pct(geng)}%</b></span><span class="etc">기타 <b>${pct(etc)}%</b></span>`;
    el.dataset.total = total;
  } catch (err) {
    console.warn(err);
    document.getElementById('stTotal').textContent = '현황을 불러오지 못했어요';
  }
}
function wireStanding() {
  clearInterval(standingTimer);
  loadStanding();
  standingTimer = setInterval(loadStanding, 15000); // 15초마다 새 숫자로
  const btn = document.getElementById('shareBtn'), url = document.getElementById('shareUrl');
  btn.addEventListener('click', async () => {
    // 휴대폰 공유 창 → 안 되면 클립보드 복사 → 그것도 안 되면(카톡 안 브라우저 등) 주소 칸을 보여 주고 선택해 둔다
    if (navigator.share) {
      try { await navigator.share({ title: 'AI 해설로 보는 LoL 명장면', text: SHARE_TEXT, url: SITE_URL }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(`${SHARE_TEXT}\n${SITE_URL}`); toast('링크를 복사했어요. 카톡에 붙여 넣어 주세요'); return; }
    catch { /* 아래로 */ }
    url.classList.remove('hidden'); url.focus(); url.select();
    toast('주소를 길게 눌러 복사해 주세요');
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.getElementById('standing')) loadStanding(); });

// ---------- 보상 피규어 미리보기 (첫 화면 버튼 → 뒤를 흐리게 하고 회전 영상을 띄움) ----------
// 영상은 실제 피규어 페이지의 자동 회전 속도(한 바퀴 약 14초)로 미리 녹화했다. 누를 때만 내려받는다.
function openPreview() {
  let m = document.getElementById('preview');
  if (!m) {
    m = document.createElement('div');
    m.id = 'preview'; m.className = 'preview'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', '보상 피규어 미리보기');
    m.innerHTML = `<div class="pv-panel">
      <div class="pv-head"><b>보상 피규어 미리보기</b><button type="button" class="pv-close" aria-label="닫기">닫기</button></div>
      <div class="pv-grid">
        <figure><video src="media/showcase/t1_mid.mp4?v=2" poster="media/showcase/t1_mid.jpg?v=2" muted loop playsinline preload="none"></video><figcaption>T1 · 레전더리 미드</figcaption></figure>
        <figure><video src="media/showcase/geng_mid.mp4?v=2" poster="media/showcase/geng_mid.jpg?v=2" muted loop playsinline preload="none"></video><figcaption>젠지 · 레전더리 미드</figcaption></figure>
      </div>
      <p class="pv-note">끝까지 참여하면 번호가 새겨진 3D 피규어를 받아요. 팀은 직접 고르고, 등급(레전더리 10% · 레어 30% · 노멀 60%)과 포지션은 무작위로 정해져요.</p>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.pv-close')) closePreview(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closePreview(); });
  }
  m.classList.add('on'); document.body.classList.add('no-scroll');
  m.querySelectorAll('video').forEach(v => { v.muted = true; v.play().catch(() => {}); });
  m.querySelector('.pv-close').focus();
}
function closePreview() {
  const m = document.getElementById('preview'); if (!m || !m.classList.contains('on')) return;
  m.classList.remove('on'); document.body.classList.remove('no-scroll');
  m.querySelectorAll('video').forEach(v => v.pause());
  document.getElementById('previewBtn')?.focus();
}

function nextButton(label = '다음') {
  return `<div class="next-wrap"><button class="next" id="next" disabled>${label}</button></div>`;
}
function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

// 7점 척도 (또는 -3~+3). 큰 버튼 한 줄 — 휴대폰에서 표 형태 문항은 이탈과 오응답이 많다
function scale(name, title, { left = '전혀 그렇지 않다', right = '매우 그렇다', values = [1, 2, 3, 4, 5, 6, 7] } = {}) {
  const v = S.answers[name];
  return `<div class="q" data-q="${name}">
    <div class="q-title">${title}</div>
    <div class="scale">${values.map(x => `<button type="button" data-v="${x}" class="${v === x ? 'on' : ''}" aria-label="${x}">${x}</button>`).join('')}</div>
    <div class="ends"><span>${left}</span><span>${right}</span></div>
  </div>`;
}
// 해설 방향 (양쪽 척도): 저장 값은 -3(젠지 쪽 끝) ~ 0(중립) ~ +3(T1 쪽 끝) 그대로지만,
// 화면에는 마이너스 부호를 쓰지 않는다 ('-'가 나쁜 쪽처럼 읽혀 한 팀이 손해 보는 느낌을 주지 않게).
// 양쪽은 팀 색으로 구분하고, 가운데는 '중립'으로 적는다.
function biasScale(name, title) {
  const v = S.answers[name];
  const side = x => x < 0 ? 'geng' : x > 0 ? 't1' : 'mid';
  const text = x => x === 0 ? '중립' : Math.abs(x);
  const aria = x => x === 0 ? '중립' : `${x < 0 ? '젠지' : 'T1'}에 유리 ${Math.abs(x)}`;
  return `<div class="q" data-q="${name}">
    <div class="q-title">${title}</div>
    <div class="ends bi"><span class="geng">◀︎ 젠지에 유리</span><span class="t1">T1에 유리 ▶︎</span></div>
    <div class="scale bi">${[-3, -2, -1, 0, 1, 2, 3].map(x => `<button type="button" data-v="${x}" class="${side(x)} ${v === x ? 'on' : ''}" aria-label="${aria(x)}">${text(x)}</button>`).join('')}</div>
    <div class="ends bi-sub"><span>많이</span><span>어느 쪽도 아님</span><span>많이</span></div>
  </div>`;
}
function choice(name, title, options) {
  const v = S.answers[name];
  return `<div class="q" data-q="${name}">
    <div class="q-title">${title}</div>
    <div class="opts">${options.map(o => `<button type="button" class="opt ${v === o ? 'on' : ''}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>
  </div>`;
}
// 문항 버튼 연결 + 필수 문항을 다 채우면 다음 버튼 활성화
function wire(required, onNext) {
  const next = document.getElementById('next');
  const ready = () => required.every(n => S.answers[n] !== undefined && S.answers[n] !== '');
  app.querySelectorAll('.q').forEach(q => {
    const name = q.dataset.q;
    q.querySelectorAll('button[data-v]').forEach(b => b.addEventListener('click', () => {
      const raw = b.dataset.v;
      S.answers[name] = /^-?\d+$/.test(raw) ? Number(raw) : raw;
      q.querySelectorAll('button[data-v]').forEach(x => x.classList.toggle('on', x === b));
      persist();
      next.disabled = !ready();
      if (navigator.vibrate) navigator.vibrate(8);
    }));
  });
  next.disabled = !ready();
  let sent = false; // 빠르게 두 번 눌러도 한 번만 넘어간다
  next.addEventListener('click', () => { if (sent) return; sent = true; onNext(); });
}

// ---------- 화면별 ----------
const screens = {
  consent() {
    app.innerHTML = `<section class="screen">
      <div class="kicker">LCK 시청자 대상 연구</div>
      <h1>AI 해설로 보는<br>LoL 명장면</h1>
      <p>AI가 만든 해설과 함께 LoL 경기 장면 2개를 보고 느낌을 답해 주세요.</p>
      <div class="card"><ul>
        <li>약 <b>8분</b> 걸려요. 영상에 소리가 있으니 <b>이어폰</b>을 권해요.</li>
        <li>이름·연락처는 받지 않아요. 응답은 연구 목적으로만 쓰여요.</li>
        <li>언제든 그만둘 수 있고, 끝난 뒤에도 응답 삭제를 요청할 수 있어요.</li>
        <li>답은 자동으로 저장돼요. 중간에 나가도 <b>같은 휴대폰·같은 앱</b>에서 이 링크를 다시 열면 하던 곳부터 이어서 할 수 있어요.</li>
        <li>끝까지 마치면 <b>넘버링된 나만의 3D 피규어</b>를 받아요 (1인 1개). 피규어 팀은 응원 팀과 상관없이 마지막에 직접 골라요.</li>
        <li>궁금한 점이나 응답 삭제 요청은 연구팀 메일로 보내 주세요: <a href="mailto:${CONTACT}" style="color:inherit">${CONTACT}</a> (삭제 요청 때는 받은 피규어 번호를 함께 적어 주세요)</li>
      </ul></div>
      <button type="button" class="preview-btn" id="previewBtn">보상 피규어 미리보기</button>
      <label class="check"><input type="checkbox" id="age"><span>만 19세 이상이에요</span></label>
      <label class="check"><input type="checkbox" id="agree"><span>위 내용을 읽었고, 연구 참여에 동의해요</span></label>
    </section>${nextButton('시작하기')}`;
    document.getElementById('previewBtn').addEventListener('click', openPreview);
    const next = document.getElementById('next');
    const upd = () => { next.disabled = !(age.checked && agree.checked); };
    const age = document.getElementById('age'), agree = document.getElementById('agree');
    age.addEventListener('change', upd); agree.addEventListener('change', upd);
    next.addEventListener('click', () => { S.answers.consent = true; go('team'); });
  },

  team() {
    const keys = Object.keys(TEAMS);
    app.innerHTML = `<section class="screen">
      ${backLink()}<div class="kicker">Q1</div>
      <h1>가장 응원하는<br>LCK 팀은 어디인가요?</h1>
      <div class="teams">${keys.map(k => `<button type="button" class="team ${k === 'none' ? 'wide' : ''} ${S.answers.team === k ? 'on' : ''}" data-team="${k}">
        <b>${esc(TEAMS[k].name)}</b><span>${esc(TEAMS[k].sub)}</span></button>`).join('')}</div>
    </section>${nextButton()}`;
    const next = document.getElementById('next');
    next.disabled = !S.answers.team;
    app.querySelectorAll('.team').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.team;
      const changed = S.answers.team !== k;
      S.answers.team = k;
      app.querySelectorAll('.team').forEach(x => x.classList.toggle('on', x === b));
      next.disabled = false;
      setTheme(k);
      if (changed && FOCUS_TEAMS.includes(k)) {
        const sw = document.getElementById('sweep');
        sw.textContent = TEAMS[k].name.toUpperCase();
        sw.classList.remove('run'); void sw.offsetWidth; sw.classList.add('run');
        if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
      }
      persist();
    }));
    next.addEventListener('click', async () => {
      next.disabled = true;
      if (S.team && S.team !== S.answers.team) { ['fan_check', 'id1', 'id2', 'id3'].forEach(k => delete S.answers[k]); delete S.fanOptions; }
      S.team = S.answers.team;
      // 분석 대상이 아닌 팀이면 내 팀 해설을 무작위로 보여준다 (분석에서는 제외)
      S.mine = FOCUS_TEAMS.includes(S.team) ? S.team : (Math.random() < 0.5 ? 't1' : 'geng');
      if (!S.cell) {
        try { S.cell = await store.assignCell(); }
        catch (err) { console.warn(err); S.cell = { label: Math.random() < 0.5 ? 0 : 1, order: 1 + Math.floor(Math.random() * 4) }; }
      }
      S.plan = ORDERS[S.cell.order].map(([scene, v]) => ({ scene, version: v === 'mine' ? S.mine : 'neutral' }));
      go('profile');
    });
  },

  profile() {
    const fc = FAN_CHECK[FOCUS_TEAMS.includes(S.team) ? S.team : 'other'];
    if (!S.fanOptions) { S.fanOptions = shuffle(fc.options); persist(); }
    const teamName = TEAMS[S.team].sub;
    const noTeam = S.team === 'none';
    app.innerHTML = `<section class="screen">
      ${backLink()}<div class="kicker">Q2</div>
      <h1>${noTeam ? '조금만 더 알려 주세요' : `${esc(teamName)} 팬이시군요!`}</h1>
      ${choice('fan_check', fc.q, S.fanOptions)}
      ${noTeam ? '' : `<div class="group"><div class="group-title">${esc(teamName)}에 대한 마음</div>
        ${scale('id1', '나는 스스로를 이 팀의 열성 팬이라고 생각한다.')}
        ${scale('id2', '이 팀이 지면 내 일처럼 속상하다.')}
        ${scale('id3', '이 팀의 팬이라는 것은 나에게 중요하다.')}
      </div>`}
      ${choice('watch', 'LCK 경기를 얼마나 자주 보나요?', ['거의 안 본다', '가끔 본다', '일주일에 한 번 이상', '거의 모든 경기를 본다'])}
    </section>${nextButton()}`;
    wire(noTeam ? ['fan_check', 'watch'] : ['fan_check', 'id1', 'id2', 'id3', 'watch'], () => go('clip0'));
  },

  clip0() { clip(0); },
  clip1() { clip(1); },
  rate0() { rate(0); },
  rate1() { rate(1); },

  post() {
    app.innerHTML = `<section class="screen">
      <div class="kicker">마지막</div>
      <h1>거의 다 왔어요</h1>
      ${choice('label_seen', '영상 위 ‘AI 해설’ 문구 옆에 해설의 관점(예: “T1 팬 관점”)도 함께 적혀 있었나요?', ['있었다', '없었다', '잘 모르겠다'])}
      <div class="q" data-q="team_again"><div class="q-title">응원하는 팀을 한 번 더 골라 주세요.</div>
        <select id="teamAgain"><option value="">선택해 주세요</option>
          ${Object.keys(TEAMS).map(k => `<option value="${k}" ${S.answers.team_again === k ? 'selected' : ''}>${esc(TEAMS[k].sub)}</option>`).join('')}
        </select></div>
      ${choice('age', '나이대', ['19–24세', '25–29세', '30–34세', '35세 이상'])}
      ${choice('gender', '성별', ['남성', '여성', '응답하지 않음'])}
      <div class="q"><div class="q-title">가장 기억에 남는 해설 한마디가 있다면? <span class="muted">(선택)</span></div>
        <textarea id="memo" rows="2" maxlength="200">${esc(S.answers.memo || '')}</textarea></div>
    </section>${nextButton('제출하기')}`;
    const sel = document.getElementById('teamAgain');
    const memo = document.getElementById('memo');
    sel.addEventListener('change', () => {
      S.answers.team_again = sel.value || undefined;
      persist();
      document.getElementById('next').disabled = !['label_seen', 'team_again', 'age', 'gender'].every(n => S.answers[n]);
    });
    memo.addEventListener('input', () => { S.answers.memo = memo.value; persist(); });
    wire(['label_seen', 'team_again', 'age', 'gender'], () => go('debrief', { completed: true }));
  },

  debrief() {
    app.innerHTML = `<section class="screen">
      <div class="kicker">참여해 주셔서 감사해요</div>
      <h1>이 연구에 대해</h1>
      <div class="card">
        <p>오늘 들은 해설은 모두 <b>AI가 만든 해설</b>이에요.</p>
        <p>그중 하나는 <b>일부러 한 팀의 편을 들도록</b> 만들었어요. 해설의 관점이 시청의 재미와 신뢰에 어떤 영향을 주는지 알아보기 위해서예요. 일부 참가자에게는 해설의 관점을 알려주는 표시도 함께 보여 드렸어요.</p>
        <p style="margin:0">해설 속 평가나 감정 표현은 실제 선수·팀에 대한 연구진의 의견이 아니에요.</p>
      </div>
      <p class="muted">실험 의도를 알고 나서 응답을 연구에서 빼고 싶다면 <button type="button" class="linkish" id="withdraw">여기를 눌러 주세요</button>. 피규어는 그대로 받을 수 있어요.</p>
      <p id="wmsg" class="muted"></p>
      <p class="muted">연구에 대해 궁금한 점은 <a href="mailto:${CONTACT}" style="color:inherit">${CONTACT}</a>로 보내 주세요.</p>
      ${standingHtml()}
      ${choice('figure_team', '어느 팀 피규어를 받을까요? (응원 팀과 상관없이 골라도 돼요)', Object.keys(FIGURE_TEAM))}
    </section>${nextButton('<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M3 12h18M12 8v13"/><path d="M12 8c-2.5 0-4.5-1-4.5-2.8S9.5 3 12 8zM12 8c2.5 0 4.5-1 4.5-2.8S14.5 3 12 8z"/></svg>내 피규어 받으러 가기')}`;
    document.getElementById('withdraw').addEventListener('click', async e => {
      e.target.disabled = true;
      try { await store.withdraw(S.id); document.getElementById('wmsg').textContent = '응답을 연구에서 제외했어요.'; }
      catch { document.getElementById('wmsg').textContent = '요청에 실패했어요. 잠시 뒤 다시 눌러 주세요.'; e.target.disabled = false; }
    });
    store.saveResponse(S, true).catch(() => {}).finally(wireStanding); // 내 응답이 집계에 들어간 뒤 현황을 띄운다
    const next = document.getElementById('next');
    // 피규어 팀 고르기: 응원 팀 답과 보상이 상관없게 해서, 피규어를 받으려고 응원 팀을 거짓으로 답할 이유를 없앤다
    if (!S.answers.figure_team && FOCUS_TEAMS.includes(S.team)) {
      S.answers.figure_team = Object.keys(FIGURE_TEAM).find(k => FIGURE_TEAM[k] === S.team); persist();
      app.querySelectorAll('[data-q="figure_team"] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.answers.figure_team));
    }
    app.querySelectorAll('[data-q="figure_team"] button').forEach(b => b.addEventListener('click', () => {
      S.answers.figure_team = b.dataset.v; persist();
      app.querySelectorAll('[data-q="figure_team"] button').forEach(x => x.classList.toggle('on', x === b));
      next.disabled = false;
    }));
    next.disabled = !S.answers.figure_team;
    next.addEventListener('click', async () => {
      next.disabled = true; next.textContent = '피규어 준비 중…';
      const figTeam = FIGURE_TEAM[S.answers.figure_team] || 't1';
      try {
        // '완료' 저장이 서버에 닿은 뒤에 피규어를 요청한다 (제출 때 저장이 늦거나 실패했으면 여기서 다시 저장)
        await store.saveResponse(S, true);
        const { no, tier, token } = await store.claimFigure(S.id);
        // 인증 링크: 주소에는 피규어 토큰만 넣고, 번호·등급·팀·포지션은 피규어 페이지가 서버에서 받아 온다
        // (토큰이 없으면 = 서버에 figure_token.sql을 아직 안 돌렸으면, 예전 방식으로 보내되 페이지가 SAMPLE로 보여 준다)
        let hash;
        if (token) hash = `f=${token}&t=${figTeam}`;
        else {
          const team = figTeam;
          const pos = POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
          hash = `team=${team}&tier=${tier}&pos=${pos}&no=${no}&color=${TEAMS[team].figure.main.slice(1)}`;
        }
        const url = `figure.html?open=1#${hash}`;
        localStorage.setItem(DONE_KEY, `figure.html#${hash}`);
        location.href = url;
      } catch (err) {
        console.warn(err);
        next.disabled = false; next.textContent = '다시 시도하기';
      }
    });
  },
};

// 영상 화면: LCK 공식 유튜브 영상을 임베드해 해당 구간만, 원래 소리는 끄고 재생하고
// 그 위에 AI 해설 오디오를 맞춰 튼다. 영상을 내려받거나 다시 올리지 않는다.
// 끝까지 봐야 다음으로 넘어갈 수 있고, 플레이어 조작은 막아 앞으로 건너뛸 수 없다.
let ytReady = null;
function loadYouTube() {
  if (!ytReady) ytReady = new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const sc = document.createElement('script');
    sc.src = 'https://www.youtube.com/iframe_api';
    sc.onerror = reject;
    document.head.appendChild(sc);
  });
  return ytReady;
}

function clip(i) {
  const { scene, version } = S.plan[i];
  const stim = STIMULI[scene];
  // 'AI 해설' 문구는 모든 참가자에게 같은 모양으로 보여 준다. 표시 집단(label 1)만 뒤에 관점이 붙는다.
  // (표시 집단만 'AI'를 보면 표시 유무가 관점 정보와 AI 여부를 동시에 바꾸게 된다)
  const showLabel = S.cell.label === 1;
  app.innerHTML = `<section class="screen">
    <div class="kicker">ROUND ${i + 1} / 2</div>
    <h1>${i === 0 ? '첫 번째' : '두 번째'} 장면</h1>
    <p class="muted">소리를 켜고 끝까지 봐 주세요. 영상이 끝나면 다음으로 넘어갈 수 있어요.<span class="rotate-hint"><br>휴대폰을 가로로 돌리면 영상을 더 크게 볼 수 있어요.</span><br>유튜브 광고가 먼저 나올 수 있어요. 광고가 끝나면 장면과 AI 해설이 함께 시작돼요.</p>
    <div class="bc-bar"><span class="live"><i></i>REPLAY</span><span class="label">${showLabel ? LABELS[version] : 'AI 해설'}</span></div>
    <div class="broadcast">
      <div id="yt"></div>
      <div class="yt-shield" id="shield"></div>
      <button type="button" class="play" id="play"><div><span>▶︎</span><em>영상 불러오는 중…</em></div></button>
      <div class="vbar"><div id="vfill"></div></div>
    </div>
    <p class="adnote hidden" id="adnote">영상을 준비하고 있어요. 광고가 나오면 영상 오른쪽 아래 <b>'건너뛰기'</b>를 눌러도 돼요. 광고가 끝나면 장면과 AI 해설이 자동으로 시작돼요.</p>
    <p class="source">영상 출처: LCK 공식 유튜브 (${stim.source}) · 원래 중계 음성 대신 연구용 AI 해설(음성 생성: ElevenLabs)을 들려 드려요.<br>라이엇 게임즈의 지식재산 이용 정책에 따라 사용했으며, 라이엇 게임즈·LCK의 후원을 받지 않은 학술 연구입니다.</p>
  </section>${nextButton('평가하러 가기')}`;
  const play = document.getElementById('play');
  const em = play.querySelector('em');
  const fill = document.getElementById('vfill');
  const next = document.getElementById('next');
  const cm = createCommentary(stim.audio[version]); // 해설 파일 전체를 먼저 받아 둔다 (js/commentary.js)
  const audio = cm.audio;
  const stat = S.video[i] = S.video[i] || { scene, version, plays: 0, pauses: 0, ended: false };
  const len = stim.end - stim.start;
  let player = null, playing = false, timer = null, done = stat.ended, ccTick = 0, bufTimer = null;
  let ytReadyNow = false, cmReadyNow = false, adTimer = null;
  // 광고: 재생을 눌렀는데 1.5초 안에 장면이 시작되지 않으면 광고(또는 긴 로딩) 중으로 본다.
  // 그동안은 덮개를 치워 유튜브의 '건너뛰기' 버튼을 누를 수 있게 하고, 장면이 시작되면 다시 덮는다.
  const shield = document.getElementById('shield'), adnote = document.getElementById('adnote');
  const adWait = on => {
    shield.style.pointerEvents = on ? 'none' : '';
    adnote.classList.toggle('hidden', !on);
    if (on) { play.classList.add('hidden'); stat.adWaits = (stat.adWaits || 0) + 1; }
  };
  // 유튜브 자동 자막에는 원래 중계진의 말이 나오므로 끈다
  // 유튜브 계정에서 '자막 항상 표시'를 켜 둔 사람은 재생 중에 자막이 다시 붙을 수 있어, 재생하는 동안 계속 끈다
  const hideCaptions = () => {
    try { player.setOption('captions', 'track', {}); } catch { /* 자막이 없으면 무시 */ }
    try { player.unloadModule('captions'); player.unloadModule('cc'); } catch { /* 자막 모듈이 없으면 무시 */ }
  };
  next.disabled = !done && !S.fast;

  const finish = () => {
    if (done) return;
    done = stat.ended = true;
    playing = false;
    player.pauseVideo(); cm.stop();
    next.disabled = false;
    play.classList.remove('hidden');
    play.querySelector('span').textContent = '↺︎';
    em.textContent = '다시 보기';
    persist();
  };
  // 영상 시간에 맞춰 해설을 맞춘다 (자세한 원리는 js/commentary.js). 재생 버튼을 누른 뒤로 끝날 때까지 계속 돈다.
  const sync = () => {
    if (!player || !player.getCurrentTime) return;
    const raw = player.getCurrentTime() - stim.start;
    const { t, moving } = cm.step(raw, playing);
    if (moving && ccTick < 3 && t > ccTick * 1.5) { ccTick++; hideCaptions(); } // 시작 직후 세 번만 자막을 끈다
    fill.style.width = `${Math.max(0, Math.min(1, t / len)) * 100}%`;
    if (raw >= len - 0.15) finish();
  };
  // 영상과 해설 파일이 모두 준비되면 재생 버튼을 켠다
  const readyCheck = () => { if (ytReadyNow && cmReadyNow) em.textContent = done ? '다시 보기' : '탭해서 재생'; };
  cm.ready.then(() => { cmReadyNow = true; readyCheck(); });

  loadYouTube().then(YT => {
    player = new YT.Player('yt', {
      videoId: stim.youtube,
      playerVars: { start: Math.floor(stim.start), end: Math.ceil(stim.end), controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, modestbranding: 1, mute: 1, cc_load_policy: 0, cc_lang_pref: 'zz', hl: 'ko', origin: location.origin },
      events: {
        onReady: () => { player.mute(); hideCaptions(); ytReadyNow = true; readyCheck(); },
        onStateChange: e => {
          if (e.data === YT.PlayerState.PLAYING) {
            clearTimeout(bufTimer); clearTimeout(adTimer); adWait(false);
            playing = true; play.classList.add('hidden'); hideCaptions();
            if (!timer) timer = setInterval(sync, 150); // 한 번 켜면 화면을 떠날 때까지 계속 맞춘다 (멈춤 중에도 소리를 끄고 붙잡아 둠)
          } else if (e.data === YT.PlayerState.BUFFERING) {
            // 아주 잠깐의 버퍼링에는 해설을 멈추지 않는다 (멈췄다 켜기를 반복하면 오히려 끊겨 들린다)
            clearTimeout(bufTimer);
            bufTimer = setTimeout(() => { if (player.getPlayerState() === YT.PlayerState.BUFFERING) playing = false; }, 400);
          } else if (e.data === YT.PlayerState.PAUSED) {
            playing = false;
            // 덮개가 없을 때(광고 직후 등) 영상을 눌러 멈췄어도 이어서 볼 수 있게 재생 버튼을 다시 보여 준다
            if (!done && shield.style.pointerEvents !== 'none') { play.classList.remove('hidden'); em.textContent = '탭해서 이어서 재생'; }
          } else if (e.data === YT.PlayerState.ENDED) {
            finish();
          }
        },
        onError: () => { em.textContent = '영상을 불러오지 못했어요. 새로고침해 주세요'; },
      },
    });
  }).catch(() => { em.textContent = '영상을 불러오지 못했어요. 새로고침해 주세요'; });

  play.addEventListener('click', () => {
    if (!player || !player.playVideo || !cmReadyNow) return;
    // 휴대폰은 사용자가 누른 순간에만 소리를 낼 수 있어, 여기서 해설을 (소리 끈 채로) 시작해 두고 끝까지 멈추지 않는다
    let from = audio.currentTime;
    if (done) { done = false; stat.replays = (stat.replays || 0) + 1; player.seekTo(stim.start, true); from = 0; }
    else stat.plays++;
    persist(); // 중간에 닫혀도 재생 기록이 남게
    cm.start(from).catch(() => { em.textContent = '소리를 켜려면 한 번 더 눌러 주세요'; play.classList.remove('hidden'); });
    fitLandscape();
    player.playVideo();
    clearTimeout(adTimer);
    adTimer = setTimeout(() => { if (!playing && !done) adWait(true); }, 1500);
  });
  // 휴대폰 가로 화면: 방송 띠가 화면 맨 위에 오게 내려서 영상이 한 화면에 꽉 차게 보이게 한다
  const landscape = matchMedia('(orientation: landscape) and (max-height: 500px)');
  const fitLandscape = () => { if (landscape.matches) app.querySelector('.bc-bar')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const onTurn = () => setTimeout(fitLandscape, 350);
  landscape.addEventListener?.('change', onTurn);
  const onHide = () => {
    if (document.hidden && playing && !done) { player.pauseVideo(); stat.hides = (stat.hides || 0) + 1; persist(); play.classList.remove('hidden'); em.textContent = '탭해서 이어서 재생'; }
  };
  document.addEventListener('visibilitychange', onHide);
  document.getElementById('shield').addEventListener('click', () => { // 영상을 누르면 일시정지
    if (playing && !done) { player.pauseVideo(); stat.pauses++; play.classList.remove('hidden'); em.textContent = '탭해서 이어서 재생'; }
  });
  next.addEventListener('click', () => {
    clearInterval(timer); clearTimeout(bufTimer); clearTimeout(adTimer); cm.stop();
    document.removeEventListener('visibilitychange', onHide);
    landscape.removeEventListener?.('change', onTurn);
    if (player && player.destroy) player.destroy();
    go(`rate${i}`);
  });
}

// 평가 화면: 재미 3 · 신뢰 3 · 편향 지각 · 내용 확인 (+ 두 번째에는 주의 확인 문항)
function rate(i) {
  const { scene } = S.plan[i];
  const chk = SCENE_CHECK[scene];
  const p = `c${i}_`;
  app.innerHTML = `<section class="screen">
    <div class="kicker">ROUND ${i + 1} / 2 · 평가</div>
    <h1>방금 본 장면과<br>AI 해설은 어땠나요?</h1>
    <div class="group"><div class="group-title">재미</div>
      ${scale(p + 'enj1', '이 영상을 재미있게 보았다.')}
      ${scale(p + 'enj2', '이 해설과 함께 장면을 보는 것이 즐거웠다.')}
      ${scale(p + 'enj3', '이런 해설이라면 경기를 더 보고 싶다.')}
    </div>
    <div class="group"><div class="group-title">신뢰</div>
      ${scale(p + 'tru1', '이 해설은 믿을 만하다.')}
      ${i === 1 ? scale('attention', '집중 확인 문항입니다. 이 문항에는 <b>5</b>를 선택해 주세요.') : ''}
      ${scale(p + 'tru2', '이 해설은 경기 상황을 정확하게 전달했다.')}
      ${scale(p + 'tru3', '이 해설이 전한 정보를 신뢰할 수 있다.')}
    </div>
    <div class="group"><div class="group-title">해설의 방향</div>
      ${biasScale(p + 'bias', '이 해설은 어느 팀에 더 유리하게 말했나요?')}
    </div>
    ${choice(p + 'check', chk.q, chk.options)}
  </section>${nextButton(i === 0 ? '두 번째 장면으로' : '다음')}`;
  const req = ['enj1', 'enj2', 'enj3', 'tru1', 'tru2', 'tru3', 'bias', 'check'].map(n => p + n);
  if (i === 1) req.push('attention');
  wire(req, () => go(i === 0 ? 'clip1' : 'post'));
}

// ---------- 시작 ----------
function render() {
  setTheme(S.team || S.answers.team);
  progress();
  enteredAt = performance.now();
  window.scrollTo({ top: 0, behavior: 'instant' });
  (screens[S.step] || screens.consent)();
  wireBack();
}

const done = localStorage.getItem(DONE_KEY);
// 팀원 시험용 (이렇게 시작한 응답은 pilot으로 표시해 분석에서 뺀다)
//   ?retake=1 처음부터 다시 하기
//   ?fast=1   다시 하기 + 영상을 끝까지 안 봐도 넘어갈 수 있음
const params = new URLSearchParams(location.search);
const fast = params.get('fast') === '1';
const retake = fast || params.get('retake') === '1';
if (retake) {
  localStorage.removeItem(SESSION_KEY); localStorage.removeItem(DONE_KEY);
  S = newSession(); S.device.pilot = true; S.fast = fast; persist();
  history.replaceState(null, '', location.pathname);
}
if (S.fast) {
  const b = document.getElementById('testBadge');
  b.textContent = 'FAST TEST'; b.classList.remove('hidden');
}
if (done && !retake) {
  app.innerHTML = `<section class="screen">
    <div class="kicker">이미 참여했어요</div>
    <h1>참여해 주셔서 감사해요!</h1>
    <p>설문은 1인 1회만 참여할 수 있어요. 받은 피규어는 언제든 다시 볼 수 있어요.</p>
    ${standingHtml()}
    ${S.answers?.consent ? `<p class="muted">응답을 연구에서 빼고 싶다면 <button type="button" class="linkish" id="withdraw">여기를 눌러 주세요</button>. 피규어는 그대로 볼 수 있어요.</p><p id="wmsg" class="muted"></p>` : ''}
  </section><div class="next-wrap"><a class="next" style="display:grid;place-items:center;text-decoration:none" href="${done}">내 피규어 보러 가기</a></div>`;
  wireStanding();
  // 동의서의 '끝난 뒤에도 응답 삭제를 요청할 수 있어요'를 지키기 위해, 나중에 다시 들어와도 같은 기기라면 삭제 요청을 받는다
  document.getElementById('withdraw')?.addEventListener('click', async e => {
    e.target.disabled = true;
    try { await store.withdraw(S.id); document.getElementById('wmsg').textContent = '응답을 연구에서 제외했어요.'; }
    catch { document.getElementById('wmsg').textContent = '요청에 실패했어요. 잠시 뒤 다시 눌러 주세요.'; e.target.disabled = false; }
  });
} else {
  const resumed = S.step !== 'consent';
  render();
  if (resumed) toast('지난번에 하던 곳부터 이어서 해요');
  // 휴대폰·브라우저의 '뒤로' 버튼: 사이트를 빠져나가지 않게 한 칸을 깔아 두고,
  // 돌아갈 수 있는 화면이면 이전 화면으로, 아니면 그대로 머물며 안내한다
  history.pushState({ survey: 1 }, '');
  addEventListener('popstate', () => {
    if (S.step === 'consent') { history.back(); return; } // 첫 화면에서는 원래대로 나간다
    if (BACK[S.step]) go(BACK[S.step]);
    else toast('이 화면에서는 이전으로 돌아갈 수 없어요. 답은 자동 저장돼요');
    history.pushState({ survey: 1 }, '');
  });
}
