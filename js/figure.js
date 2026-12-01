// 나만의 피규어: 캡슐 개봉 → 등급 공개 → 손으로 돌리기(놓으면 제자리로)·확대·점프 → 도색 → 저장
// 피규어는 팀 2개 × 포지션 5개 = 10종. 등급(노멀·레어·레전더리)은 마감과 효과만 다르고, 모두 포지션 단품이다.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { TEAMS, TOTAL, MODEL_CREDIT } from './config.js?v=22';
import { buildCharacter, buildSet, ROSTER, POSITIONS, POSITION_LABEL } from './characters.js?v=22';
import { buildRelic } from './relics.js?v=22';
import { usesModels, loadModel, loadSet, finishModel } from './models.js?v=22';
import { getFigure } from './store.js?v=22';

const TIERS = [
  { key: 'legendary', label: 'LEGENDARY', p: 0.10 },
  { key: 'rare', label: 'RARE', p: 0.30 },
  { key: 'normal', label: 'NORMAL', p: 0.60 },
];
let PIVOT_Y = 1.25; // 피규어 몸 중심. 이 점을 기준으로 돌려야 위·아래를 자연스럽게 볼 수 있다 (팀 세트는 더 낮다)

// ---------- 상태 ----------
// 인증 링크: figure.html#f=<토큰>. 토큰으로 서버에 번호·등급·팀을 물어봐서, 맞을 때만 진짜 피규어(번호·FIRST EDITION)로 보여 준다.
//   figure.html?open=1#f=... 은 설문 직후: 캡슐 개봉 연출부터 시작
// 그 밖의 주소(예전 링크·주소를 고친 링크·그냥 연 페이지·관리자 미리보기)는 모두 'SAMPLE' 미리보기:
//   번호와 FIRST EDITION 각인이 없고, 저장·링크 버튼 대신 설문 참여 안내가 나온다.
const state = { team: 't1', tier: null, color: null, no: null, pos: null, token: null, verified: false, pick: null };
const fromLink = readHash();
const openFresh = new URLSearchParams(location.search).get('open') === '1';

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const f = h.get('f');
  if (f && /^[0-9a-f-]{36}$/i.test(f)) {
    state.token = f.toLowerCase();
    if (TEAMS[h.get('t')]?.figure) state.pick = h.get('t'); // 참가자가 마지막에 고른 피규어 팀 (모양만 바뀌어 고쳐도 상관없다)
    return true;
  }
  if (!h.get('tier')) return false;
  // 아래는 미리보기 주소(관리자 미리보기 등): 모양만 따르고 번호는 쓰지 않는다
  state.team = TEAMS[h.get('team')]?.figure ? h.get('team') : 't1';
  state.tier = TIERS.some(t => t.key === h.get('tier')) ? h.get('tier') : 'normal';
  state.color = /^[0-9a-f]{6}$/i.test(h.get('color') || '') ? '#' + h.get('color') : null;
  state.no = null;
  const pos = h.get('pos');
  // 예전 시험 링크의 팀 세트(pos=set)는 무작위 포지션 단품으로 바꿔 보여 준다
  state.pos = POSITIONS.includes(pos) ? pos : POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
  return true;
}
function writeHash() {
  // 인증된 피규어만 '#f=토큰'으로 남긴다 (미리보기 주소는 건드리지 않는다)
  if (state.verified) history.replaceState(null, '', location.pathname + '#f=' + state.token + (state.pick ? '&t=' + state.pick : ''));
}
// 토큰으로 포지션을 정한다 (같은 링크는 언제나 같은 피규어). T1·젠지 팬이 아니면 팀도 토큰으로 정한다
function fromToken(token) {
  let h = 0;
  for (const ch of token) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { pos: POSITIONS[h % POSITIONS.length], team: (h >>> 7) % 2 ? 'geng' : 't1' };
}
// 'ok' = 확인됨, 'missing' = 서버에 없는 토큰(고친 링크), 'error' = 인터넷 문제 등으로 확인 못 함 (세 번까지 다시 시도)
async function verify() {
  for (let i = 0; i < 3; i++) {
    try {
      const f = await getFigure(state.token);
      if (!f) return 'missing';
      const d = fromToken(state.token);
      state.team = state.pick || (TEAMS[f.team]?.figure ? f.team : d.team);
      state.tier = f.tier; state.no = f.no; state.pos = d.pos; state.color = null; state.verified = true;
      return 'ok';
    } catch (err) {
      console.warn('피규어 확인 실패', err);
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
  return 'error';
}
function rollTier() {
  let r = Math.random();
  for (const t of TIERS) { if ((r -= t.p) < 0) return t.key; }
  return 'normal';
}
const fig = () => TEAMS[state.team].figure;
const isSet = () => state.pos === 'set';
const figTitle = () => isSet() ? `${TEAMS[state.team].name} 팀 세트 (5인)` : `${TEAMS[state.team].name} ${POSITION_LABEL[state.pos]} · ${ROSTER[state.team][state.pos].name}`; // 예) T1 JUG · 신 짜오의 양날 창
// 포지션은 등급과 상관없이 무작위
const pickPos = () => POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
const firstEdition = () => state.verified && state.no > 0 && state.no <= TOTAL; // 모집 목표 인원 안이면 초판

// ---------- 렌더러·장면 ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40); // 가까이 확대해도 앞부분이 잘리지 않게 near를 작게

scene.add(new THREE.HemisphereLight(0xffffff, 0x222233, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(2.5, 4, 4);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.5);
fill.position.set(0, -4, 2); // 발밑을 들여다볼 때도 어둡지 않게
scene.add(fill);
const rim = new THREE.DirectionalLight(0xff3355, 2.2);
rim.position.set(-3, 2.5, -3);
scene.add(rim);

const bgCanvas = document.createElement('canvas');
bgCanvas.width = 512; bgCanvas.height = 1024;
const bgTex = new THREE.CanvasTexture(bgCanvas);
bgTex.colorSpace = THREE.SRGBColorSpace;
scene.background = bgTex;
function paintBackground() {
  const [c1, c2] = fig().bg;
  const g = bgCanvas.getContext('2d');
  const grd = g.createRadialGradient(256, 420, 40, 256, 520, 620);
  grd.addColorStop(0, c1); grd.addColorStop(1, c2);
  g.fillStyle = grd; g.fillRect(0, 0, 512, 1024);
  bgTex.needsUpdate = true;
}

// ---------- 재질 ----------
const mat = {
  main: new THREE.MeshPhysicalMaterial({ name: 'main' }),
  cape: new THREE.MeshPhysicalMaterial({ name: 'cape', side: THREE.DoubleSide }),
  dark: new THREE.MeshPhysicalMaterial({ name: 'dark' }),
  accent: new THREE.MeshPhysicalMaterial({ name: 'accent' }),
  skin: new THREE.MeshStandardMaterial({ name: 'skin', color: '#f3d2b8', roughness: 0.55 }),
  eye: new THREE.MeshStandardMaterial({ name: 'eye', color: '#15161a', roughness: 0.2 }),
  shine: new THREE.MeshBasicMaterial({ name: 'shine', color: '#ffffff' }),
};

// 등급 기준표 (README 참고)
//   노멀: 무광 비닐 · 검정 받침대 · 효과 없음
//   레어: 유광 코팅 + 금속 장식 · 파란 발광 테두리 · 파란 반짝이
//   레전더리: 크롬 금속 + 무지개빛 · 금장식 2단 받침대 · 금빛 후광 고리 · 은은한 빛기둥 · 금빛 입자
function applyTier() {
  const armor = [mat.main, mat.cape, mat.dark];
  for (const m of armor) { m.metalness = 0.0; m.roughness = 0.75; m.clearcoat = 0; m.iridescence = 0; }
  mat.accent.metalness = 0.3; mat.accent.roughness = 0.55; mat.accent.iridescence = 0;
  if (state.tier === 'rare') {
    for (const m of armor) { m.roughness = 0.3; m.clearcoat = 1; m.clearcoatRoughness = 0.05; }
    mat.accent.metalness = 0.95; mat.accent.roughness = 0.2;
  }
  if (state.tier === 'legendary') {
    for (const m of [mat.main, mat.cape]) {
      m.metalness = 0.75; m.roughness = 0.15; m.clearcoat = 1; m.clearcoatRoughness = 0.02;
      m.iridescence = 1; m.iridescenceIOR = 1.7; m.iridescenceThicknessRange = [180, 760];
    }
    mat.dark.metalness = 0.5; mat.dark.roughness = 0.2; mat.dark.clearcoat = 1;
    mat.accent.metalness = 1; mat.accent.roughness = 0.08;
    mat.accent.iridescence = 0.6; mat.accent.iridescenceIOR = 1.5;
  }
  for (const m of Object.values(mat)) m.needsUpdate = true;
  finishModel(modelRoot, state.tier);
  rareRing.visible = state.tier === 'rare';
  legendTier.visible = legendRing.visible = nimbus.visible = state.tier === 'legendary';
  stamp.position.y = state.tier === 'legendary' ? -0.082 : -0.012; // 레전더리는 아래 금장 단 밑에 각인
}
function applyColors() {
  const f = fig();
  mat.main.color.set(state.color);
  mat.cape.color.set(state.color).multiplyScalar(0.55);
  mat.dark.color.set(f.dark);
  mat.accent.color.set(state.tier === 'legendary' ? '#ffd36e' : f.accent); // 레전더리는 장식이 모두 금
  rim.color.set(f.rim);
}

// ---------- 임시 피규어 (치비 비율의 '모래의 황제' 모티프) ----------
const pivot = new THREE.Group();   // 회전 중심
pivot.position.y = PIVOT_Y;
scene.add(pivot);
const figure = new THREE.Group();  // 받침대 포함 전체
figure.position.y = -PIVOT_Y;
pivot.add(figure);
const body = new THREE.Group();    // 흔들기 점프는 body만
figure.add(body);

function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}
function textCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return [c, t];
}

// 받침대 (육각형) + 앞 명판 + 바닥 각인
// 면끼리 겹치면 깊이 계산이 엇갈려 혼자 깜빡거린다(z-fighting). 그래서 옆면은 수직으로, 테두리·명판·각인은 서로 떨어뜨려 둔다.
const baseGroup = new THREE.Group(); // 팀 세트일 때 가로로 늘린다
figure.add(baseGroup);
const base = mesh(new THREE.CylinderGeometry(0.97, 0.97, 0.16, 6), mat.dark, 0, 0.1, 0);
base.rotation.y = Math.PI / 6;
baseGroup.add(base);
const baseRim = mesh(new THREE.CylinderGeometry(1.02, 1.04, 0.04, 6), mat.accent, 0, 0.02, 0);
baseRim.rotation.y = Math.PI / 6;
baseGroup.add(baseRim);
// 레어: 파랗게 빛나는 테두리
const rareRing = mesh(new THREE.TorusGeometry(1.06, 0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#5fb0ff' }), 0, 0.045, 0, );
rareRing.rotation.set(Math.PI / 2, 0, Math.PI / 6);
baseGroup.add(rareRing);
// 레전더리: 아래 금장 단 + 금빛 고리
const goldMat = new THREE.MeshPhysicalMaterial({ color: '#ffcf5a', metalness: 1, roughness: 0.12, clearcoat: 1 });
const legendTier = mesh(new THREE.CylinderGeometry(1.18, 1.24, 0.06, 6), goldMat, 0, -0.04, 0);
legendTier.rotation.y = Math.PI / 6;
baseGroup.add(legendTier);
const legendRing = mesh(new THREE.TorusGeometry(1.32, 0.025, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), 0, -0.04, 0);
legendRing.rotation.x = Math.PI / 2;
baseGroup.add(legendRing);

const [plateCanvas, plateTex] = textCanvas(512, 96);
const plate = mesh(new THREE.PlaneGeometry(0.72, 0.135),
  new THREE.MeshStandardMaterial({ name: 'plate', map: plateTex, metalness: 0.4, roughness: 0.4 }), 0, 0.11, 0.853);
figure.add(plate);
// 글이 길면 글씨를 줄여서 정해진 너비 안에 넣는다 (밖으로 삐져나가지 않게)
function fitText(g, text, x, y, maxW, weight, size, minSize = 14) {
  let px = size;
  do { g.font = `${weight} ${px}px system-ui, sans-serif`; px -= 1; } while (g.measureText(text).width > maxW && px >= minSize);
  g.fillText(text, x, y);
}
function paintPlate() {
  const g = plateCanvas.getContext('2d');
  g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = fig().accent; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
  g.fillStyle = fig().accent;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const posTxt = state.pos ? (isSet() ? 'TEAM SET' : POSITION_LABEL[state.pos]) : '';
  fitText(g, `${TEAMS[state.team].name} ${posTxt} · ${state.verified ? 'No.' + String(state.no).padStart(2, '0') : 'SAMPLE'}`, 256, 50, 460, 800, 36); // 예) T1 JUG · No.02
  plateTex.needsUpdate = true;
}

const [stampCanvas, stampTex] = textCanvas(512, 512);
const stamp = mesh(new THREE.CircleGeometry(0.72, 48),
  new THREE.MeshStandardMaterial({ name: 'stamp', map: stampTex, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }), 0, -0.012, 0);
stamp.rotation.x = Math.PI / 2; // 아래를 향함: 피규어를 뒤집으면 보이는 바닥 각인
baseGroup.add(stamp);
function paintStamp() {
  // 바닥 각인은 세 줄만: 팀 이름 / 번호 / 초판·연도. 모든 줄을 원 안쪽 너비에 맞춘다
  const g = stampCanvas.getContext('2d');
  g.fillStyle = '#16171c'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = fig().accent; g.lineWidth = 8;
  g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
  g.fillStyle = fig().accent; g.textAlign = 'center'; g.textBaseline = 'middle';
  fitText(g, TEAMS[state.team].name, 256, 165, 300, 800, 44);
  fitText(g, state.verified ? `No.${String(state.no).padStart(2, '0')}` : 'SAMPLE', 256, 262, 380, 900, 110);
  fitText(g, state.verified ? `${firstEdition() ? 'FIRST EDITION · ' : ''}2026` : 'PREVIEW · 2026', 256, 355, 330, 700, 30);
  stampTex.needsUpdate = true;
}

// 몸: 팀·포지션이 바뀌면 다시 만든다
// 레전더리 뒤의 금빛 후광 고리 (피규어와 함께 돈다)
const nimbus = mesh(new THREE.TorusGeometry(0.95, 0.035, 10, 64), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), 0, 1.65, -0.75);
figure.add(nimbus);
let builtKey = '';
let bodyTick = null; // 상징물 피규어의 둥실 움직임
let modelRoot = null; // AI 3D 모델로 만든 몸 (등급 마감을 바꿀 때 쓴다)
let buildToken = 0;
const procedural = pos => {
  const entry = ROSTER[state.team][pos];
  return entry.relic ? buildRelic(entry.relic, mat) : buildCharacter(entry.motif, mat);
};
function rebuildBody() {
  const k = `${state.team}-${state.pos}`;
  if (k === builtKey) return;
  builtKey = k;
  const token = ++buildToken;
  layoutBase();
  if (usesModels(state.team, state.pos)) {
    // 모델 파일은 받는 데 시간이 걸린다. 받는 동안은 비워 두고, 다 받으면 끼운다
    body.clear(); modelRoot = null; bodyTick = null; bodyLoading = true;
    const p = isSet() ? loadSet(state.team, procedural) : loadModel(state.team, state.pos);
    modelsReady = p.then(root => {
      if (token !== buildToken) return;
      bodyLoading = false;
      const built = root || procedural(state.pos);
      if (root) { modelRoot = root; finishModel(root, state.tier); }
      setBody(built);
      if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {});
    });
    return;
  }
  modelRoot = null; bodyLoading = false;
  setBody(isSet() ? buildSet(state.team, mat) : procedural(state.pos));
}
let modelsReady = Promise.resolve();
let bodyLoading = false;
// 피규어의 키·폭 (받침대 기준). 카메라가 피규어 윗부분이 화면 위쪽에 붙지 않게 거리를 정하는 데 쓴다
let figFit = null;
function setBody(built) {
  body.clear();
  body.add(built);
  bodyTick = built.userData.tick || null;
  figure.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(built).applyMatrix4(figure.matrixWorld.clone().invert());
  const ax = Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), az = Math.max(Math.abs(box.min.z), Math.abs(box.max.z));
  const bb = new THREE.Box3().setFromObject(base).applyMatrix4(figure.matrixWorld.clone().invert());
  figFit = { top: box.max.y, r: Math.hypot(ax, az), bottom: bb.min.y, baseR: Math.max(bb.max.x, bb.max.z) };
  placeCamera();
}
function layoutBase() {
  // 팀 세트는 받침대를 가로로 늘리고, 회전 중심과 후광을 낮춘다
  baseGroup.scale.set(isSet() ? 2.25 : 1, 1, isSet() ? 1.25 : 1);
  plate.position.z = isSet() ? 1.07 : 0.853;
  PIVOT_Y = isSet() ? 0.85 : 1.25;
  pivot.position.y = PIVOT_Y;
  nimbus.position.set(0, isSet() ? 1.05 : 1.65, isSet() ? -0.9 : -0.75);
  nimbus.scale.setScalar(isSet() ? 1.9 : 1);
  placeCamera();
}

// ---------- 반짝이 입자 ----------
const dotCanvas = document.createElement('canvas');
dotCanvas.width = dotCanvas.height = 64;
{
  const g = dotCanvas.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
}
const dotTex = new THREE.CanvasTexture(dotCanvas);

function makeSparkles(n) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.9 + Math.random() * 0.9;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 2.8; pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.07, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}
let ambient = null;
function setAmbientSparkles() {
  if (ambient) { scene.remove(ambient); ambient.geometry.dispose(); }
  const n = state.tier === 'legendary' ? 160 : state.tier === 'rare' ? 50 : 0;
  ambient = n ? makeSparkles(n) : null;
  if (ambient) {
    ambient.material.color.set(state.tier === 'legendary' ? '#fff3c4' : '#bcdcff');
    scene.add(ambient);
  }
}

const bursts = [];
function burst(count = 90) {
  const pos = new Float32Array(count * 3), vel = [];
  for (let i = 0; i < count; i++) {
    pos[i * 3 + 1] = 1.2;
    const a = Math.random() * Math.PI * 2, up = Math.random() * 2.2 + 0.4, out = Math.random() * 2.4 + 0.6;
    vel.push(Math.cos(a) * out, up, Math.sin(a) * out);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.09, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    color: new THREE.Color(fig().accent),
  }));
  scene.add(p);
  bursts.push({ p, vel, life: 0 });
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    const a = b.p.geometry.attributes.position;
    for (let k = 0; k < a.count; k++) {
      b.vel[k * 3 + 1] -= 3.2 * dt;
      a.array[k * 3] += b.vel[k * 3] * dt;
      a.array[k * 3 + 1] += b.vel[k * 3 + 1] * dt;
      a.array[k * 3 + 2] += b.vel[k * 3 + 2] * dt;
    }
    a.needsUpdate = true;
    b.p.material.opacity = Math.max(0, 1 - b.life / 1.3);
    if (b.life > 1.3) { scene.remove(b.p); b.p.geometry.dispose(); bursts.splice(i, 1); }
  }
}

// ---------- 캡슐 ----------
// 세 번 두드려 연다: 두드릴수록 흔들림과 틈새 빛이 커지고, 두 번째부터 틈새 빛이 등급 색으로 바뀐다.
// 마지막에는 위 뚜껑이 튀어 오르고, 안에서 빛기둥과 함께 피규어가 솟아오른다.
const TIER_COLOR = { legendary: '#ffd36e', rare: '#7fb8ff', normal: '#fff4e0' };
const capsule = new THREE.Group();
const capTop = mesh(new THREE.SphereGeometry(0.85, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshPhysicalMaterial({ color: '#2a2f3a', metalness: 0.2, roughness: 0.08, clearcoat: 1, iridescence: 0.8, iridescenceIOR: 1.6, transparent: true }));
const capBottom = mesh(new THREE.SphereGeometry(0.85, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  new THREE.MeshPhysicalMaterial({ color: '#15171d', metalness: 0.5, roughness: 0.35, transparent: true }));
const capBand = mesh(new THREE.TorusGeometry(0.85, 0.06, 12, 48),
  new THREE.MeshPhysicalMaterial({ color: '#e8c45a', metalness: 1, roughness: 0.2, transparent: true }));
capBand.rotation.x = Math.PI / 2;
const seam = mesh(new THREE.TorusGeometry(0.875, 0.03, 8, 64), new THREE.MeshBasicMaterial({
  color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
seam.rotation.x = Math.PI / 2;
capsule.add(capTop, capBottom, capBand, seam);
capsule.position.y = 1.2;

// 빛기둥과 후광: 피규어 뒤에서 퍼지는 빛
const rayCanvas = document.createElement('canvas');
rayCanvas.width = 32; rayCanvas.height = 256;
{
  const g = rayCanvas.getContext('2d');
  const grd = g.createLinearGradient(0, 256, 0, 0);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 256);
}
const rayTex = new THREE.CanvasTexture(rayCanvas);
const rays = new THREE.Group();
rays.position.set(0, 1.2, -0.6);
for (let i = 0; i < 12; i++) {
  const geo = new THREE.PlaneGeometry(0.22 + Math.random() * 0.25, 4.2);
  geo.translate(0, 2.1, 0);
  const r = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: rayTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  r.rotation.z = (i / 12) * Math.PI * 2;
  rays.add(r);
}
scene.add(rays);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
halo.position.set(0, 1.2, 0.2);
scene.add(halo);
const coreLight = new THREE.PointLight('#ffffff', 0, 8);
coreLight.position.set(0, 1.2, 1.2);
scene.add(coreLight);

let taps = 0, capShake = 0, opening = -1, warmed = false;
// 개봉 순간에 피규어 재질의 셰이더를 처음 만들면 화면이 멈칫한다. 캡슐이 보이는 동안 미리 만들어 둔다.
const warmDots = makeSparkles(1);
warmDots.material.opacity = 0;
scene.add(warmDots);
function warmUp() {
  if (warmed || !state.tier) return;
  warmed = true;
  refreshAll();
  figure.visible = true;
  if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {});
  else renderer.compile(scene, camera);
  figure.visible = false;
}
function tapCapsule() {
  if (revealed || opening >= 0) return;
  if (!state.tier) { state.tier = rollTier(); state.pos = pickPos(state.tier); } // 시제품 단독 실행일 때만
  warmUp();
  taps++;
  capShake = 0.6 + taps * 0.25;
  const c = new THREE.Color(taps >= 2 ? TIER_COLOR[state.tier] : '#ffffff');
  seam.material.color.copy(c);
  seam.material.opacity = 0.25 * taps;
  coreLight.color.copy(c);
  coreLight.intensity = taps * 1.5;
  if (navigator.vibrate) navigator.vibrate(25 + taps * 15);
  document.querySelectorAll('#tapDots i').forEach((d, i) => d.classList.toggle('on', i < taps));
  if (taps >= 3) {
    opening = 0;
    document.getElementById('openBtn').disabled = true;
  }
}

// ---------- 카메라·확대 ----------
let zoom = 1, camShake = 0;
const ZOOM_MIN = 0.2; // 최대 5배 확대 (피규어 폭에 따라 zoomFloor가 더 막을 수 있다)
let zoomFloor = ZOOM_MIN, focusY = 1.25;
function placeCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  const portrait = camera.aspect < 0.8;
  camera.fov = portrait ? 38 : 30;
  const base = (portrait ? 8.0 : 7.0) * (isSet() ? (portrait ? 1.8 : 1.2) : 1); // 팀 세트는 넓어서 더 멀리서
  const fit = frameFit(base, portrait ? 0.15 : 0.2);
  // 아래쪽 조작 패널에 가리지 않도록 화면 속 피규어를 위로 올린다 (얼마나 올릴지는 frameFit이 정한다)
  camera.setViewOffset(w, h, 0, h * fit.lift, w, h);
  camera.updateProjectionMatrix();
  const jx = (Math.random() - 0.5) * camShake, jy = (Math.random() - 0.5) * camShake;
  // 너무 가까이 가서 피규어 속으로 들어가지 않게
  zoomFloor = figFit ? Math.min(1, (figFit.r + 0.45) / (base * fit.m)) : ZOOM_MIN;
  if (zoom < Math.max(ZOOM_MIN, zoomFloor)) zoom = Math.max(ZOOM_MIN, zoomFloor);
  // 확대할수록 손가락·마우스로 가리킨 높이 쪽을 본다 (원래 크기로 돌아오면 다시 가운데)
  const fy = (focusY - PIVOT_Y) * THREE.MathUtils.clamp((1 - zoom) / 0.6, 0, 1);
  camera.position.set(jx, PIVOT_Y + fy + 0.45 * zoom + jy, base * fit.m * zoom);
  camera.lookAt(jx * 0.5, PIVOT_Y + fy + jy * 0.5, 0);
  camera.updateMatrixWorld();
}
// 피규어 꼭대기는 화면 위에서 TOP_ROOM 아래, 받침대 아래 끝은 조작 패널 위(PANEL_TOP)에 오도록 맞춘다.
//   1) 원래 위치에서 다 들어오면 그대로 둔다 (대부분)
//   2) 길쭉해서 위가 닿으면, 먼저 화면 속에서 아래로 내린다 (패널까지 여유가 있는 만큼)
//   3) 그래도 안 들어가면 그때 조금씩 물러난다
// 돌려도 넘지 않게 피규어·받침대를 원기둥으로 보고, PC·휴대폰 모두 같은 규칙을 쓴다.
const TOP_ROOM = 0.15;  // 피규어 꼭대기 위에 남길 화면 높이 비율 (위쪽 'No.03 · FIRST EDITION' 표시 아래)
const PANEL_TOP = 0.72; // 아래 조작 패널이 시작하는 높이 비율
let fitKey = '', fitVal = { m: 1, lift: 0.2 };
function frameFit(base, lift0) {
  if (!figFit || isSet()) return { m: 1, lift: lift0 };
  const key = `${camera.aspect}|${camera.fov}|${figFit.top}|${figFit.r}|${base}|${lift0}`;
  if (key === fitKey) return fitVal;
  const ring = (y, r) => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, z]) => new THREE.Vector3(x * r, y, z * r));
  const tops = ring(figFit.top, figFit.r), bottoms = ring(figFit.bottom, figFit.baseR);
  camera.clearViewOffset(); camera.updateProjectionMatrix();
  const frac = v => (1 - v.clone().project(camera).y) / 2; // 화면 위에서부터의 비율
  let out = { m: 1, lift: lift0 };
  for (let m = 1, i = 0; i < 40; i++, m *= 1.03) {
    camera.position.set(0, PIVOT_Y + 0.45, base * m); camera.lookAt(0, PIVOT_Y, 0); camera.updateMatrixWorld();
    const yT = Math.min(...tops.map(frac)), yB = Math.max(...bottoms.map(frac));
    if (yT - lift0 >= TOP_ROOM && yB - lift0 <= PANEL_TOP) { out = { m, lift: lift0 }; break; }
    if (yB - yT <= PANEL_TOP - TOP_ROOM) { out = { m, lift: Math.min(lift0, yT - TOP_ROOM) }; break; }
    out = { m, lift: lift0 };
  }
  fitKey = key; fitVal = out;
  return out;
}
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  placeCamera();
}
window.addEventListener('resize', resize);
resize();

// ---------- 손으로 돌리기 ----------
// 손가락이 움직인 만큼 그대로 따라온다: 좌우 = 피규어 세로축 회전, 위아래 = 앞뒤로 젖히기(±83°, 정수리·발밑까지).
// 손을 놓으면 스프링처럼 부드럽게 원래 자세로 돌아온다 (살짝 튕긴 뒤 자리 잡음).
const AX_Y = new THREE.Vector3(0, 1, 0), AX_X = new THREE.Vector3(1, 0, 0);
const REST_YAW = 0.35, PITCH_MAX = 1.45, AUTO_SPIN_START = 0.45;
const SPRING_K = 14, SPRING_C = 2 * 0.78 * Math.sqrt(SPRING_K); // 감쇠비 0.78: 한 번 살짝 지나쳤다가 멈춤
let yaw = REST_YAW, pitch = 0, vYaw = AUTO_SPIN_START, vPitch = 0;
let dragVel = { yaw: 0, pitch: 0, t: 0 };
const pointers = new Map();
let pinch0 = null, tapStart = null, lastTap = 0;
const ZOOM_MAX = 1.6, ZOOM_HOLD = 3000; // 확대한 뒤 3초 동안은 그대로 두었다가 천천히 원래 크기로
let zoomHoldUntil = 0;
// 화면의 한 점(clientX·Y) 아래에 있는 피규어 높이. 그 높이 쪽으로 확대한다
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
function aimAt(x, y) {
  if (zoom < 0.85) return; // 이미 확대한 뒤에는 보던 곳을 유지한다
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(plane, hit)) return;
  const top = figFit ? figFit.top : PIVOT_Y + 0.8;
  focusY = THREE.MathUtils.clamp(hit.y, 0.3, top - 0.15);
}
const qx = new THREE.Quaternion(), qy = new THREE.Quaternion();

canvas.addEventListener('pointerdown', e => {
  if (!revealed) { tapCapsule(); return; }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  vYaw = vPitch = 0;
  tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    aimAt((a.x + b.x) / 2, (a.y + b.y) / 2);
  }
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size >= 2 && pinch0) {
    const [a, b] = [...pointers.values()];
    zoom = THREE.MathUtils.clamp(pinch0.zoom * pinch0.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), ZOOM_MIN, ZOOM_MAX);
    zoomHoldUntil = performance.now() + ZOOM_HOLD;
    placeCamera();
    return;
  }
  const k = Math.PI / Math.max(320, window.innerWidth); // 화면 너비만큼 끌면 반 바퀴
  yaw += dx * k;
  pitch = THREE.MathUtils.clamp(pitch + dy * k, -PITCH_MAX, PITCH_MAX);
  const now = performance.now(), dt = Math.max(1, now - dragVel.t) / 1000;
  dragVel = { yaw: (dx * k) / dt, pitch: (dy * k) / dt, t: now };
});
function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch0 = null;
  if (pointers.size === 0) {
    // 튕기듯 놓으면 그 속도를 이어받은 뒤 제자리로 돌아온다
    const fresh = performance.now() - dragVel.t < 80;
    vYaw = fresh ? THREE.MathUtils.clamp(dragVel.yaw, -12, 12) : 0;
    vPitch = fresh ? THREE.MathUtils.clamp(dragVel.pitch, -8, 8) : 0;
    // 두 번 톡 치면 점프
    if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) < 10 && performance.now() - tapStart.t < 250) {
      if (performance.now() - lastTap < 320) { shake(); lastTap = 0; } else lastTap = performance.now();
    }
  }
}
// 손가락이 화면 밖이나 패널 위에서 떨어져도 놓친 것으로 남지 않게 창 전체에서 받는다
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.deltaY < 0) aimAt(e.clientX, e.clientY);
  zoom = THREE.MathUtils.clamp(zoom * (1 + e.deltaY * 0.001), ZOOM_MIN, ZOOM_MAX);
  zoomHoldUntil = performance.now() + ZOOM_HOLD;
  placeCamera();
}, { passive: false });

const AUTO_SPIN = 0.45; // 손을 놓으면 천천히 오른쪽으로 계속 돈다 (rad/s)
function springBack(dt, now) {
  // 앞뒤 젖힘은 스프링처럼 똑바로 돌아오고, 좌우 회전은 튕긴 속도가 잦아들며 자동 회전으로 이어진다
  vYaw += (AUTO_SPIN - vYaw) * Math.min(1, dt * 1.6);
  yaw += vYaw * dt;
  const pitchTarget = Math.sin(now / 1300) * 0.04;
  vPitch += (SPRING_K * (pitchTarget - pitch) - SPRING_C * vPitch) * dt;
  pitch = THREE.MathUtils.clamp(pitch + vPitch * dt, -PITCH_MAX, PITCH_MAX);
  // 확대·축소는 손가락을 댄 동안과 마지막으로 조절한 뒤 3초 동안 유지하고, 그다음 천천히 원래 크기로
  if (pinch0) zoomHoldUntil = performance.now() + ZOOM_HOLD;
  if (performance.now() > zoomHoldUntil && Math.abs(zoom - 1) > 0.002) { zoom += (1 - zoom) * Math.min(1, dt * 1.2); placeCamera(); }
}

function shake() {
  if (hopY === 0) hopV = 3.2;
  vYaw += 4;
  burst(state.tier === 'legendary' ? 140 : 90);
  if (navigator.vibrate) navigator.vibrate(30);
}

// ---------- 개봉 ----------
let revealed = false, revealT = 0, raysT = 0;
let hopY = 0, hopV = 0;
let recording = null;

function reveal(instant) {
  revealed = true;
  revealT = instant ? 1 : 0;
  if (instant) scene.remove(capsule); // 링크로 바로 볼 때는 캡슐 없이
  raysT = instant || state.tier === 'normal' ? 99 : 0;
  document.getElementById('intro').classList.add('hidden');
  document.getElementById('panel').classList.remove('hidden');
  setAmbientSparkles();
  const badge = document.getElementById('tierBadge');
  badge.textContent = TIERS.find(t => t.key === state.tier).label;
  badge.className = 'tier ' + state.tier;
  if (!instant) {
    const c = new THREE.Color(TIER_COLOR[state.tier]);
    rays.children.forEach(r => r.material.color.copy(c));
    halo.material.color.copy(c);
    burst(state.tier === 'legendary' ? 240 : state.tier === 'rare' ? 150 : 90);
    camShake = state.tier === 'legendary' ? 0.22 : 0.12;
    if (navigator.vibrate) navigator.vibrate(state.tier === 'legendary' ? [60, 40, 60, 40, 120] : [40, 60, 40]);
  }
  writeHash(); // ?open=1 을 지워서, 저장한 링크는 다시 열어도 캡슐 없이 바로 보이게
}
document.getElementById('openBtn').addEventListener('click', tapCapsule);

// 상징물은 색 자체가 정체성이라 자유 도색과 팀 바꾸기는 두지 않는다. 팀 색은 정해진 자리(끈·보석·빛)에만 쓴다.

function refreshAll() {
  if (!state.color) state.color = fig().main;
  if (state.pos) rebuildBody();
  document.getElementById('figTitle').textContent = state.pos ? figTitle() : '';
  // 번호 = 설문을 끝낸 순서. 인원 제한은 없고, 먼저 마친 40명(모집 목표)은 초판이다.
  // 표기 규칙: 피규어에 새겨지는 표시(배지·바닥 각인·카드)는 영어 FIRST EDITION, 한국어 안내 문장은 '초판'
  document.getElementById('serial').textContent = state.verified ? `No.${String(state.no).padStart(2, '0')}${firstEdition() ? ' · FIRST EDITION' : ''}` : 'SAMPLE · 미리보기';
  document.getElementById('serialNote').textContent = !state.verified ? '설문을 마치면 번호가 새겨진 내 피규어를 받을 수 있어요'
    : firstEdition() ? `연구에 ${state.no}번째로 참여한 분께 발급된 초판 피규어예요`
    : `연구에 ${state.no}번째로 참여한 분께 발급된 피규어예요`;
  applyColors();
  if (state.tier) { applyTier(); if (revealed) setAmbientSparkles(); } // 개봉 전에는 등급이 드러나지 않게
  if (revealed) writeHash();
  paintBackground();
  paintPlate();
  paintStamp();
}

// ---------- 저장 ----------
const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 3500);
}
function fileBase() { return `my-figure_No${String(state.no).padStart(2, '0')}_${state.tier}`; }

async function deliver(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: '나만의 피규어' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

document.getElementById('saveCard').addEventListener('click', () => {
  renderer.render(scene, camera);
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const src = renderer.domElement;
  const s = Math.max(W / src.width, H / src.height);
  g.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2 - 60, src.width * s, src.height * s);
  const f = fig();
  g.strokeStyle = f.accent; g.lineWidth = 14; g.strokeRect(28, 28, W - 56, H - 56);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(28, H - 330, W - 56, 302);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '600 34px system-ui, sans-serif';
  g.fillText('HAI 2026 · 연구 참여 기념 피규어', W / 2, 110);
  fitText(g, figTitle(), W / 2, 170, W - 80, 800, 44); // 긴 제목도 카드 밖으로 나가지 않게
  g.fillStyle = f.accent; g.font = '900 120px system-ui, sans-serif';
  g.fillText(`No. ${String(state.no).padStart(2, '0')}`, W / 2, H - 175);
  g.fillStyle = '#ffffff';
  fitText(g, `${TIERS.find(x => x.key === state.tier).label}${firstEdition() ? ' · FIRST EDITION' : ''}`, W / 2, H - 100, W - 80, 800, 44);
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '400 24px system-ui, sans-serif';
  g.fillText('AI로 생성한 비상업적 연구 보상 이미지', W / 2, H - 52);
  c.toBlob(b => deliver(b, fileBase() + '.png'), 'image/png');
});

document.getElementById('saveVideo').addEventListener('click', () => {
  if (recording) return;
  if (!canvas.captureStream || typeof MediaRecorder === 'undefined') { toast('이 브라우저는 영상 저장을 지원하지 않아요'); return; }
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(canvas.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : undefined);
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    const type = rec.mimeType || 'video/webm';
    deliver(new Blob(chunks, { type }), fileBase() + (type.includes('mp4') ? '.mp4' : '.webm'));
    toast('360° 영상을 저장했어요');
  };
  recording = { start: performance.now(), from: yaw, dur: 4500, rec };
  rec.start();
  toast('360° 영상 녹화 중… (4.5초)');
});

document.getElementById('saveGlb').addEventListener('click', () => {
  new GLTFExporter().parse(figure, glb => {
    deliver(new Blob([glb], { type: 'model/gltf-binary' }), fileBase() + '.glb');
  }, err => toast('3D 파일 저장 실패: ' + err.message), { binary: true });
});

document.getElementById('copyLink').addEventListener('click', async () => {
  writeHash();
  try { await navigator.clipboard.writeText(location.href); toast('내 피규어 링크를 복사했어요. 언제든 이 링크로 다시 볼 수 있어요'); }
  catch { prompt('이 링크를 저장하세요', location.href); }
});

// ---------- 매 프레임 ----------
const clock = new THREE.Clock();
const easeOutBack = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();

  if (!revealed) {
    if (!capsule.parent) scene.add(capsule);
    figure.visible = false;
    capShake *= Math.pow(0.02, dt); // 두드린 뒤 흔들림이 잦아듦
    const idle = Math.sin(now / 900) > 0.7 ? 0.05 : 0.012;
    if (opening < 0) {
      capsule.rotation.z = Math.sin(now / 45) * 0.12 * capShake + Math.sin(now / 180) * idle;
      capsule.rotation.y += dt * 0.6;
      seam.material.opacity = Math.max(0, 0.25 * taps + Math.sin(now / 120) * 0.08 * taps);
    } else {
      // 개봉 직전 0.55초: 점점 세게 떨리고 틈새 빛과 후광이 차오른다
      opening += dt;
      const p = Math.min(1, opening / 0.55);
      capsule.rotation.z = Math.sin(now / 28) * 0.16 * (0.5 + p);
      capsule.position.x = Math.sin(now / 23) * 0.04 * p;
      seam.material.opacity = 0.8 + p * 0.2;
      coreLight.intensity = 5 + p * 25;
      halo.material.opacity = p * 0.9;
      halo.scale.setScalar(1 + p * 2.5);
      if (opening >= 0.55 && !bodyLoading) reveal(false); // 3D 모델을 아직 받는 중이면 다 받을 때까지 떨면서 기다린다
    }
  } else {
    figure.visible = true;
    revealT = Math.min(1, revealT + dt / 0.75);
    figure.scale.setScalar(Math.max(0.001, 0.25 + 0.75 * easeOutBack(revealT)));
    figure.position.y = -PIVOT_Y - (1 - Math.min(1, revealT * 1.3)) * 0.7; // 캡슐 안에서 솟아오름

    if (capsule.parent) {
      // 뚜껑은 회전하며 위·뒤로 튀어 오르고, 아래 반쪽은 가라앉으며 사라진다
      capTop.position.y += dt * 5.5; capTop.position.z -= dt * 2.5;
      capTop.rotation.x -= dt * 5; capTop.rotation.z += dt * 3;
      capBottom.position.y -= dt * 3; capBottom.rotation.x += dt * 1.2;
      capBand.position.y -= dt * 3; seam.position.y -= dt * 3;
      for (const m of [capTop.material, capBottom.material, capBand.material, seam.material]) m.opacity = Math.max(0, m.opacity - dt * 2.4);
      if (capTop.material.opacity <= 0) scene.remove(capsule);
    }
    // 후광은 크게 번쩍인 뒤 사라지고, 빛기둥은 레어·레전더리에서 1.6초간 돌며 사라진다
    halo.material.opacity = Math.max(0, halo.material.opacity - dt * 1.6);
    halo.scale.multiplyScalar(1 + dt * 1.5);
    coreLight.intensity = Math.max(0, coreLight.intensity - dt * 30);
    raysT += dt;
    let rayA = raysT < 0.25 ? raysT / 0.25 : Math.max(0, 1 - (raysT - 0.25) / 1.35);
    if (state.tier === 'legendary') rayA = Math.max(rayA, 0.28); // 레전더리는 은은한 빛기둥이 계속
    rays.visible = rayA > 0;
    rays.rotation.z += dt * 0.6;
    rays.children.forEach((r, i) => { r.material.opacity = rayA * (0.35 + 0.25 * Math.sin(now / 90 + i)); });
    rays.scale.setScalar((0.6 + Math.min(1, raysT * 2) * (state.tier === 'legendary' ? 0.9 : 0.6)) * (isSet() ? 1.4 : 1));
    rays.position.y = isSet() ? 0.9 : 1.2;
    nimbus.rotation.z += dt * 0.4;
    legendRing.material.color.setHSL(0.12, 1, 0.6 + Math.sin(now / 500) * 0.12);
    if (camShake > 0.001) { camShake *= Math.pow(0.01, dt); placeCamera(); }

    if (recording) {
      const p = Math.min(1, (now - recording.start) / recording.dur);
      yaw = recording.from + p * Math.PI * 2; pitch = 0; vYaw = vPitch = 0;
      if (p >= 1) { recording.rec.stop(); recording = null; }
    } else if (pointers.size === 0) {
      springBack(dt, now);
    }
    qy.setFromAxisAngle(AX_Y, yaw);
    qx.setFromAxisAngle(AX_X, pitch);
    pivot.quaternion.copy(qx).multiply(qy);

    if (hopV !== 0 || hopY > 0) {
      hopV -= 14 * dt; hopY += hopV * dt;
      if (hopY <= 0) { hopY = 0; hopV = hopV < -2 ? -hopV * 0.3 : 0; }
    }
    body.position.y = hopY;
    if (bodyTick) bodyTick(now / 1000);
  }

  if (ambient) {
    ambient.rotation.y += dt * 0.25;
    ambient.material.opacity = 0.8 + Math.sin(now / 900) * 0.1; // 전체가 한꺼번에 깜빡이지 않게 은은하게
  }
  updateBursts(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ---------- 시작 ----------
function sampleMode(msg) {
  document.body.classList.add('sample');
  document.querySelector('.row.save').classList.add('hidden');
  document.getElementById('join').classList.remove('hidden');
  document.querySelector('#intro .intro-title').textContent = msg || '피규어 미리보기';
  document.querySelector('#intro .intro-sub').textContent = '예시 캡슐이에요. 세 번 두드려 열어 보세요';
}
async function start() {
  if (state.token) {
    // 확인하는 동안(보통 0.3초 안팎)은 캡슐·안내를 숨겨 둔다 (바로 볼 링크인데 캡슐이 잠깐 보이지 않게)
    const btn = document.getElementById('openBtn'), intro = document.getElementById('intro');
    btn.disabled = true;
    if (!openFresh) { intro.classList.add('hidden'); capsule.visible = false; }
    const res = await verify();
    btn.disabled = false; intro.classList.remove('hidden'); capsule.visible = true;
    if (res === 'error') {
      // 진짜 참가자가 인터넷이 잠깐 끊긴 경우: '가짜 링크'처럼 보이지 않게, 다시 확인하기를 안내한다
      document.querySelector('#intro .intro-title').textContent = '지금은 피규어를 확인할 수 없어요';
      document.querySelector('#intro .intro-sub').textContent = '인터넷 연결을 확인한 뒤 아래 버튼을 눌러 주세요. 링크는 그대로 쓸 수 있어요';
      document.getElementById('tapDots').classList.add('hidden');
      document.querySelector('#intro .odds').classList.add('hidden');
      const retry = btn.cloneNode(false); // 캡슐 두드리기 대신 다시 확인하기
      retry.textContent = '↻ 다시 확인하기';
      retry.addEventListener('click', () => location.reload());
      btn.replaceWith(retry);
      return;
    }
    if (res === 'missing') {
      state.token = null;
      sampleMode('확인할 수 없는 링크예요');
      toast('링크를 확인할 수 없어 예시로 보여 드려요');
    } else if (!openFresh) { refreshAll(); reveal(true); return; }
  } else {
    sampleMode();
    if (fromLink && !openFresh) { refreshAll(); reveal(true); return; }
  }
  if (!state.color) state.color = fig().main;
  refreshAll();
  setTimeout(warmUp, 300);
}
start();
tick();
if (MODEL_CREDIT) document.getElementById('modelCredit').textContent = ` 3D 모델: ${MODEL_CREDIT}로 생성.`;
