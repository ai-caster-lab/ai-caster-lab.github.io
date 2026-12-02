// 팀원용 관리자 페이지: 응답 현황, 시험 바로가기, 피규어 미리보기, 이 기기 기록 지우기
import { SUPABASE, TEAMS, TOTAL, STIMULI, ORDERS } from './config.js?v=28';
import { createCommentary } from './commentary.js?v=28';

const KEYS = ['hai_survey_session', 'hai_survey_done', 'hai_test_db'];
const TEAM_NAME = { t1: 'T1', geng: '젠지' };
const VER_NAME = { neutral: '일반 해설', mine: '내 팀 해설' };
// 순서 ①~④를 '장면 · 해설'로 풀어 쓴 표 (ORDERS에서 바로 만든다)
function cellTable(cell) {
  const step = ([scene, v]) => `<span class="sc">${scene}</span> ${VER_NAME[v]}`;
  const rows = [1, 2, 3, 4].map(o => `<tr>
      <th scope="row"><div class="lab"><span class="no">${o}</span><span class="seq">1번째 ${step(ORDERS[o][0])}<br>2번째 ${step(ORDERS[o][1])}</span></div></th>
      <td>${cell(0, o)}</td><td>${cell(1, o)}</td><td class="sum">${cell(0, o) + cell(1, o)}</td></tr>`).join('');
  const col = l => [1, 2, 3, 4].reduce((a, o) => a + cell(l, o), 0);
  return `<table class="cells">
    <thead><tr><th scope="col">순서 (본 영상 · 해설)</th><th scope="col">표시<br>없음</th><th scope="col">표시<br>있음</th><th scope="col">합계</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><th scope="row">합계</th><td>${col(0)}</td><td>${col(1)}</td><td class="sum">${col(0) + col(1)}</td></tr></tfoot>
  </table>
  <p class="muted legend">장면 <span class="sc">A</span> 오너의 바론 스틸 (T1 유리) · 장면 <span class="sc">B</span> 젠지의 역공 한타 (젠지 유리)<br>내 팀 해설 = 참가자가 고른 응원 팀 관점 · 칸당 목표 5명</p>`;
}

// ---------- 1. 응답 현황 ----------
async function loadStats() {
  const box = document.getElementById('stats');
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/survey_stats`, {
      method: 'POST', headers: { apikey: SUPABASE.anonKey, 'Content-Type': 'application/json' }, body: '{}',
    });
    if (r.status === 404) {
      box.innerHTML = '<p class="muted">현황 함수가 아직 없어요. Supabase SQL Editor에서 <b>supabase/stats.sql</b>을 한 번 실행해 주세요.</p>';
      return;
    }
    if (!r.ok) throw new Error(await r.text());
    const s = await r.json();
    const cell = (l, o) => s.byCell[`${l}-${o}`] || 0;
    box.innerHTML = `
      <div class="stat"><span>완료 (분석 대상 후보)</span><b>${s.completed} / ${TOTAL}</b></div>
      <div class="stat"><span>T1 팬 · 젠지 팬 완료</span><b>${s.byTeam.t1 || 0} · ${s.byTeam.geng || 0}</b></div>
      <div class="stat"><span>그 밖의 팀·없음 완료</span><b>${s.completed - (s.byTeam.t1 || 0) - (s.byTeam.geng || 0)}</b></div>
      <div class="stat"><span>시작했지만 미완료</span><b>${s.started - s.completed - s.withdrawn}</b></div>
      <div class="stat"><span>응답 삭제 요청</span><b>${s.withdrawn}</b></div>
      <div class="stat"><span>시험용(pilot) 응답 · 발급된 피규어</span><b>${s.pilot} · ${s.figures}</b></div>
      <p class="muted" style="margin:12px 0 6px">칸별 완료 (T1·젠지 팬만) — 관점 표시 2 × 순서 4</p>
      ${cellTable(cell)}
      <p class="muted" style="margin:10px 0 0">${new Date().toLocaleString('ko-KR')} 기준 · <a href="#" id="reload" style="color:inherit">새로고침</a></p>`;
    document.getElementById('reload').addEventListener('click', e => { e.preventDefault(); loadStats(); });
  } catch (err) {
    box.innerHTML = `<p class="err">현황을 불러오지 못했어요: ${String(err.message).slice(0, 120)}</p>`;
  }
}
loadStats();

// ---------- 3. 피규어 미리보기 ----------
const pick = { team: 't1', tier: 'normal', pos: 'mid' };
for (const [id, key] of [['teamPick', 'team'], ['tierPick', 'tier'], ['posPick', 'pos']]) {
  document.querySelectorAll(`#${id} .opt`).forEach(b => b.addEventListener('click', () => {
    pick[key] = b.dataset.v;
    document.querySelectorAll(`#${id} .opt`).forEach(x => x.classList.toggle('on', x === b));
    document.body.dataset.theme = pick.team;
    updateLinks();
  }));
}
function updateLinks() { // 미리보기 주소: 피규어 페이지가 SAMPLE로 보여 준다 (번호 없음)
  const hash = `#team=${pick.team}&tier=${pick.tier}&pos=${pick.pos}&color=${TEAMS[pick.team].figure.main.slice(1)}`;
  document.getElementById('openCapsule').href = `figure.html?open=1${hash}`;
  document.getElementById('openFigure').href = `figure.html${hash}`;
}
updateLinks();
document.body.dataset.theme = pick.team;

// ---------- 4. 이 기기 기록 ----------
function showLocal() {
  let session = null;
  try { session = JSON.parse(localStorage.getItem(KEYS[0])); } catch { /* 없음 */ }
  const done = localStorage.getItem(KEYS[1]);
  document.getElementById('local').textContent = [
    `설문 진행: ${session ? `${session.step} 단계${session.team ? ` · ${TEAM_NAME[session.team] || session.team} 팬` : ''}${session.device?.pilot ? ' · 시험용' : ''}` : '없음'}`,
    `받은 피규어: ${done ? done.replace('figure.html#', '') : '없음'}`,
  ].join('\n');
}
showLocal();
document.getElementById('clear').addEventListener('click', () => {
  KEYS.forEach(k => localStorage.removeItem(k));
  showLocal();
  document.getElementById('clearMsg').textContent = '지웠어요. 이제 이 기기에서 설문을 처음부터 다시 할 수 있어요. (서버에 저장된 응답은 그대로예요)';
});

// ---------- 3. 해설 미리 듣기 (설문과 같은 방식: 영상은 음소거, 해설은 js/commentary.js로 영상 시간에 맞춘다) ----------
const pv = { scene: 'A', view: 'neutral' };
let pvCm = null, pvPlayer = null, pvTimer = null, pvPlaying = false, pvCc = 0, pvBuf = null;
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  return new Promise(res => {
    window.onYouTubeIframeAPIReady = () => res(window.YT);
    const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(sc);
  });
}
function pvHideCc() {
  try { pvPlayer.setOption('captions', 'track', {}); } catch { /* 없음 */ }
  try { pvPlayer.unloadModule('captions'); pvPlayer.unloadModule('cc'); } catch { /* 없음 */ }
}
function pvLoad() {
  const st = STIMULI[pv.scene];
  if (pvCm) pvCm.stop();
  clearInterval(pvTimer); pvTimer = null; pvPlaying = false; pvWant = false;
  pvCm = createCommentary(st.audio[pv.view]);
  document.getElementById('pvInfo').textContent = `${st.source} · ${st.start}~${st.end}초 · 해설 파일 ${st.audio[pv.view]}`;
  document.getElementById('pvDebug').textContent = '해설 파일 불러오는 중…';
  pvCm.ready.then(() => { document.getElementById('pvDebug').textContent = '준비됨 · 처음부터 재생을 눌러 주세요'; });
  const vars = { start: Math.floor(st.start), end: Math.ceil(st.end), controls: 0, disablekb: 1, rel: 0, playsinline: 1, mute: 1, cc_load_policy: 0, cc_lang_pref: 'zz', hl: 'ko', iv_load_policy: 3, origin: location.origin };
  if (pvPlayer) { pvPlayer.destroy(); pvPlayer = null; }
  loadYT().then(YT => {
    pvPlayer = new YT.Player('pvYt', { videoId: st.youtube, playerVars: vars, events: {
      onReady: () => { pvPlayer.mute(); pvHideCc(); if (pvWant) pvStartVideo(); },
      onStateChange: e => {
        if (e.data === YT.PlayerState.PLAYING) { clearTimeout(pvBuf); clearTimeout(pvAd); pvShieldOn(true); pvPlaying = true; pvHideCc(); if (!pvTimer) pvTimer = setInterval(pvSync, 150); }
        else if (e.data === YT.PlayerState.BUFFERING) { clearTimeout(pvBuf); pvBuf = setTimeout(() => { if (pvPlayer.getPlayerState() === YT.PlayerState.BUFFERING) pvPlaying = false; }, 400); }
        else pvPlaying = false;
      },
    } });
  });
}
function pvSync() {
  if (!pvPlayer || !pvPlayer.getCurrentTime) return;
  const st = STIMULI[pv.scene], raw = pvPlayer.getCurrentTime() - st.start;
  const r = pvCm.step(raw, pvPlaying);
  if (r.moving && pvCc < 3 && r.t > pvCc * 1.5) { pvCc++; pvHideCc(); }
  const a = pvCm.audio;
  // 휴대폰 확인용: 영상 시간 · 해설 시간 · 차이 · 소리 상태 · 위치 이동 횟수 (문제가 있으면 이 줄을 캡처해 주세요)
  document.getElementById('pvDebug').textContent =
    `v29 · 누름 ${pvTaps} · 영상 ${raw.toFixed(1)}초 · 해설 ${a.currentTime.toFixed(1)}초 · 차이 ${r.d.toFixed(2)} · ${r.sound ? '소리 켬' : '소리 끔(대기)'}` +
    ` · ${r.moving ? '영상 흐름' : '영상 멈춤'} · 맞춤 ${r.seeks}회 · ${r.mode}/${r.ctx} · 유튜브 ${pvPlayer.getPlayerState()}${r.err ? ' · 오류 ' + r.err : ''}`;
  if (raw >= st.end - st.start - 0.15) { pvPlayer.pauseVideo(); pvCm.stop(); pvPlaying = false; clearInterval(pvTimer); pvTimer = null; }
}
for (const [id, key] of [['scenePick', 'scene'], ['viewPick', 'view']]) {
  document.querySelectorAll(`#${id} .opt`).forEach(b => b.addEventListener('click', () => {
    pv[key] = b.dataset.v;
    document.querySelectorAll(`#${id} .opt`).forEach(x => x.classList.toggle('on', x === b));
    pvLoad();
  }));
}
let pvWant = false; // 재생 버튼을 눌렀는데 영상이 아직 준비 전이면, 준비되는 대로 재생한다
function pvStartVideo() {
  pvWant = false;
  pvPlayer.seekTo(STIMULI[pv.scene].start, true); pvPlayer.playVideo();
}
let pvTaps = 0, pvAd = null;
// 설문과 같이: 재생을 눌렀는데 1.5초 안에 장면이 안 나오면 광고 중으로 보고 덮개를 치워 '건너뛰기'를 누를 수 있게 한다
function pvShieldOn(on) { document.getElementById('pvShield').style.pointerEvents = on ? '' : 'none'; }
function pvStart() {
  pvCc = 0; pvTaps++;
  clearTimeout(pvAd);
  pvAd = setTimeout(() => { if (!pvPlaying) { pvShieldOn(false); document.getElementById('pvDebug').textContent = '광고 또는 로딩 중 · 광고의 \'건너뛰기\'를 눌러도 돼요. 끝나면 장면과 해설이 자동으로 시작돼요'; } }, 1500);
  // 휴대폰은 '누른 순간'에만 소리를 시작할 수 있다. 영상이 준비 전이어도 해설은 지금 바로 시작해 둔다
  pvCm.start(0).catch(() => {});
  if (pvPlayer && pvPlayer.playVideo) pvStartVideo(); else pvWant = true;
}
function pvHalt() { pvWant = false; clearTimeout(pvAd); pvShieldOn(true); if (pvPlayer && pvPlayer.pauseVideo) pvPlayer.pauseVideo(); pvCm.stop(); clearInterval(pvTimer); pvTimer = null; }
document.getElementById('pvPlay').addEventListener('click', pvStart);
document.getElementById('pvStop').addEventListener('click', pvHalt);
// 유튜브 화면을 직접 누르면 해설이 시작되지 않으므로(소리를 켤 수 없음), 화면 위를 덮어 우리 버튼처럼 동작하게 한다
document.getElementById('pvShield').addEventListener('click', () => { if (pvPlaying) pvHalt(); else pvStart(); });
pvLoad();
