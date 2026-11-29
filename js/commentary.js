// AI 해설 오디오를 유튜브 영상 시간에 맞추는 공통 로직 (설문 · 관리자 미리 듣기)
//
// 휴대폰에서 지켜야 할 것
// 1) 소리 재생은 '사용자가 누른 순간'에만 시작할 수 있다 → 재생 버튼을 누를 때 start()로 한 번 시작하고,
//    그 뒤로는 끝날 때까지 멈추지 않는다. 영상이 멈춰 있으면(광고·버퍼링·일시정지) 소리만 끄고 제자리에 붙잡아 둔다.
// 2) 해설 파일을 네트워크에서 조금씩 받으면, 위치를 옮길 때마다 그 부분을 다시 받느라 해설이 멈춘다.
//    그러면 계속 어긋나서 또 옮기고… 를 반복해 0.6초씩 건너뛰며 소리가 안 난다.
//    → 파일 전체(약 400KB)를 먼저 메모리에 받아 둔다. 위치 이동이 즉시 끝난다.
// 3) 위치를 옮기는 중에는 또 옮기지 않고, 옮기기는 1초에 한 번까지만. 옮겨서 맞을 때까지는 소리를 끈다.
// 5) 아이폰은 '소리 끈 채로' 시작한 재생을 나중에(손가락으로 누르지 않은 때) 소리 켜면 재생을 멈춰 버린다.
//    → 오디오 자체는 처음부터 소리 켠 채로 재생하고, 소리 크기 조절기(Web Audio)로 0/1만 바꾼다.
// 4) 휴대폰은 영상 시간을 띄엄띄엄 알려 주므로, 마지막으로 바뀐 뒤 흐른 시간을 더해 추정한다(최대 1초).
//    영상 시간이 1.2초 넘게 그대로면 '멈춤'(광고·버퍼링)으로 본다. 재생 버튼을 누른 뒤 영상 시간이 한 번이라도
//    실제로 바뀌기 전까지는 흐르는 것으로 보지 않는다 (시작 전 광고 동안 해설이 새어 나오지 않게).

const MOVING_WINDOW = 1.2; // 이 시간 넘게 영상 시간이 그대로면 멈춘 것으로 본다(초). 휴대폰의 1초 간격 갱신은 견딘다
const SEEK_IF = 0.6;       // 이보다 크게 어긋나면 위치를 옮긴다(초)
const NUDGE_IF = 0.15;     // 이보다 크게 어긋나면 재생 속도를 살짝 바꿔 맞춘다(초)
const SEEK_GAP = 1000;     // 위치 이동 사이 최소 간격(ms)

export function createCommentary(src) {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.playsInline = true;
  // 파일 전체를 메모리로 받아 둔다. 실패하면 원래 주소로 (컴퓨터에서는 그래도 잘 된다)
  const ready = fetch(src)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => { audio.src = URL.createObjectURL(b); })
    .catch(() => { audio.src = src; })
    .then(() => new Promise(res => {
      if (audio.readyState >= 1) return res();
      audio.addEventListener('loadedmetadata', res, { once: true });
      setTimeout(res, 3000);
    }));

  let lastRaw = null, lastMoveAt = 0, lastSeekAt = 0, active = false, seenMove = false;
  let ctx = null, gain = null;
  const info = { seeks: 0, pauses: 0, err: '', t: 0, moving: false, d: 0, sound: false, mode: 'muted' };
  audio.addEventListener('seeking', () => { info.seeks++; });
  audio.addEventListener('pause', () => { if (active) info.pauses++; }); // 우리가 멈추지 않았는데 멈춘 횟수 (휴대폰이 멈춘 것)

  // 소리 크기 조절기를 붙인다. 반드시 사용자가 누른 순간에 불러야 한다
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 옛 기기 */ }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC();
        gain = ctx.createGain(); gain.gain.value = 0;
        ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
        info.mode = 'gain';
      } catch (e) { ctx = null; gain = null; info.err = 'ctx ' + e.name; return; }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function sound(on) {
    info.sound = on;
    if (gain) { audio.muted = false; gain.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.02); }
    else audio.muted = !on;
  }

  function seek(to, now) { audio.currentTime = to; lastSeekAt = now; audio.playbackRate = 1; }

  return {
    audio, ready, info,
    // 사용자가 재생 버튼을 누른 순간 부른다 (소리 끈 채로 시작해 둔다)
    start(from = 0) {
      active = true;
      unlock();
      sound(false);
      try { audio.currentTime = from; } catch { /* 아직 준비 전이면 무시 */ }
      lastRaw = null; seenMove = false;
      return audio.play().catch(e => { info.err = e.name; throw e; });
    },
    stop() { active = false; audio.pause(); },
    // 영상 상태로 해설을 맞춘다. raw = 영상 시간 - 구간 시작, playing = 유튜브가 '재생 중'이라고 알렸는지
    step(raw, playing) {
      const now = performance.now();
      if (raw !== lastRaw) { if (lastRaw !== null) seenMove = true; lastRaw = raw; lastMoveAt = now; }
      const since = (now - lastMoveAt) / 1000;
      const moving = playing && seenMove && since < MOVING_WINDOW;
      const t = moving ? raw + Math.min(since, 1) : raw;
      const dur = audio.duration || 0;
      const target = Math.max(0, dur ? Math.min(t, dur - 0.05) : t);
      const d = audio.currentTime - target;
      const canSeek = !audio.seeking && audio.readyState >= 2 && now - lastSeekAt > SEEK_GAP;
      if (!moving || t < 0) {
        sound(false); audio.playbackRate = 1;
        if (Math.abs(d) > SEEK_IF && canSeek) seek(target, now);
      } else if (Math.abs(d) > SEEK_IF) {
        sound(false); // 맞춰질 때까지 소리 끔
        if (canSeek) seek(target, now);
      } else {
        audio.playbackRate = Math.abs(d) > NUDGE_IF ? (d > 0 ? 0.97 : 1.03) : 1;
        sound(!audio.seeking);
      }
      if (active && audio.paused) audio.play().catch(e => { info.err = e.name; });
      if (active && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
      info.ctx = ctx ? ctx.state : '없음';
      Object.assign(info, { t, moving, d });
      return info;
    },
  };
}
