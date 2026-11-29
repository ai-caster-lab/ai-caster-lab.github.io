// AI 해설 오디오를 유튜브 영상 시간에 맞추는 공통 로직 (설문 · 관리자 미리 듣기)
//
// 방식: 해설 mp3 전체를 받아 '소리 데이터'로 풀어 둔 뒤(Web Audio), 정해진 위치부터 바로 틀고 끈다.
//   - <audio> 태그로 틀면 아이폰에서 위치 이동·재생 속도 변경 때마다 소리가 뚝뚝 끊겼다.
//     풀어 둔 소리 데이터는 위치 이동이 즉시이고, 재생 속도를 건드릴 필요도 없다.
//   - 시계는 소리 장치의 정확한 시계를 쓰므로, 휴대폰이 영상·오디오 시간을 띄엄띄엄 알려 줘도 흔들리지 않는다.
//
// 휴대폰에서 지켜야 할 것
// 1) 소리는 '사용자가 누른 순간'에만 켤 수 있다 → 재생 버튼을 누를 때 start()로 소리 장치를 깨운다.
// 2) 아이폰 무음 스위치가 켜져 있어도 들리도록, 소리 종류를 '재생'으로 정하고 무음 오디오를 하나 같이 틀어 둔다.
// 3) 휴대폰은 영상 시간을 띄엄띄엄 알려 주므로, 마지막으로 바뀐 뒤 흐른 시간을 더해 추정한다(최대 1초).
//    영상 시간이 1.2초 넘게 그대로면 '멈춤'(광고·버퍼링)으로 보고 해설을 끈다. 재생 버튼을 누른 뒤
//    영상 시간이 한 번이라도 실제로 바뀌기 전까지는 틀지 않는다 (시작 전 광고 동안 해설이 새어 나오지 않게).
// 4) 해설은 한번 틀면 소리 장치 시계로 흘러가게 두고, 영상과 0.35초 넘게 어긋날 때만 다시 맞춘다(최대 1.5초에 한 번).

const MOVING_WINDOW = 1.2; // 이 시간 넘게 영상 시간이 그대로면 멈춘 것으로 본다(초)
const RESYNC_IF = 0.35;    // 이보다 크게 어긋나면 해설 위치를 다시 맞춘다(초)
const RESYNC_GAP = 1500;   // 다시 맞추기 사이 최소 간격(ms)
const FADE = 0.015;        // 틀고 끌 때 '틱' 소리가 나지 않게 아주 짧게 페이드(초)

// 소리 장치는 페이지에 하나만 (아이폰은 개수 제한이 있다)
let ctx = null;
function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  return ctx;
}
// 무음 스위치를 무시하게 하는 무음 오디오 (0.5초짜리 무음 wav를 반복)
let keepAlive = null;
function silentWav() {
  const n = 4000, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const w = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function decode(c, buf) {
  return new Promise((res, rej) => {
    const p = c.decodeAudioData(buf, res, rej); // 옛 사파리는 콜백 방식만 지원
    if (p && p.then) p.then(res, rej);
  });
}

export function createCommentary(src) {
  const info = { seeks: 0, pauses: 0, err: '', t: 0, moving: false, d: 0, sound: false, mode: 'webaudio', ctx: '' };
  let buffer = null;
  const c = getCtx();
  const ready = (c ? fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(a => decode(c, a)).then(b => { buffer = b; })
    : Promise.reject(new Error('no-webaudio')))
    .catch(e => { info.err = '불러오기 ' + (e.message || e.name); });

  let node = null, nodeGain = null, nodeOffset = 0, nodeAt = 0; // 지금 틀고 있는 소리: nodeOffset초 위치를 ctx 시각 nodeAt에 틀었다
  let lastRaw = null, lastMoveAt = 0, lastSyncAt = 0, active = false, seenMove = false;

  const pos = () => node ? nodeOffset + (c.currentTime - nodeAt) : nodeOffset;
  function halt() {
    if (!node) return;
    nodeOffset = pos();
    const g = nodeGain, n = node, now = c.currentTime;
    g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + FADE);
    try { n.stop(now + FADE + 0.01); } catch { /* 이미 멈춤 */ }
    node = nodeGain = null;
  }
  function playFrom(t, nowMs) {
    halt();
    if (!buffer || t >= buffer.duration - 0.05) { nodeOffset = t; return; }
    const now = c.currentTime;
    const g = c.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + FADE);
    const n = c.createBufferSource(); n.buffer = buffer; n.connect(g).connect(c.destination);
    n.start(now, Math.max(0, t));
    node = n; nodeGain = g; nodeOffset = Math.max(0, t); nodeAt = now; lastSyncAt = nowMs; info.seeks++;
  }

  // 옛 코드(설문의 from = audio.currentTime 등)와 맞추기 위한 읽기 전용 모양
  const audio = { get currentTime() { return pos(); }, get paused() { return !node; } };

  return {
    audio, ready, info,
    // 사용자가 재생 버튼을 누른 순간 부른다: 소리 장치를 깨운다
    start() {
      active = true; lastRaw = null; seenMove = false; halt(); nodeOffset = 0;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 옛 기기 */ }
      if (!c) { info.err = 'Web Audio 없음'; return Promise.reject(new Error('no-webaudio')); }
      try { // 아이폰: 누른 순간에 아주 짧은 무음을 한 번 틀어야 소리 장치가 풀린다
        const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
      } catch { /* 무시 */ }
      if (!keepAlive) { keepAlive = new Audio(silentWav()); keepAlive.loop = true; keepAlive.playsInline = true; }
      keepAlive.play().catch(() => {});
      return c.resume().catch(e => { info.err = e.name; throw e; });
    },
    stop() { active = false; halt(); if (keepAlive) keepAlive.pause(); },
    // 영상 상태로 해설을 맞춘다. raw = 영상 시간 - 구간 시작, playing = 유튜브가 '재생 중'이라고 알렸는지
    step(raw, playing) {
      const nowMs = performance.now();
      if (raw !== lastRaw) { if (lastRaw !== null) seenMove = true; lastRaw = raw; lastMoveAt = nowMs; }
      const since = (nowMs - lastMoveAt) / 1000;
      const moving = active && playing && seenMove && since < MOVING_WINDOW;
      const t = moving ? raw + Math.min(since, 1) : raw;
      if (c && active && c.state !== 'running') c.resume().catch(() => {}); // 전화·알림 등으로 끊겼으면 다시 깨운다
      if (!moving || t < 0) {
        halt(); nodeOffset = Math.max(0, t);
      } else if (!node) {
        playFrom(t, nowMs);
      } else {
        const d = pos() - t;
        if (Math.abs(d) > RESYNC_IF && nowMs - lastSyncAt > RESYNC_GAP) playFrom(t, nowMs);
      }
      Object.assign(info, { t, moving, d: pos() - t, sound: Boolean(node), ctx: c ? c.state : '없음' });
      return info;
    },
  };
}
