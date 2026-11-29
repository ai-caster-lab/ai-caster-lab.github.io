// 포지션별 치비 피규어 10종 + 팀 세트. 모두 three.js 기본 도형으로 만든다.
// 각 선수의 2026 시즌 주력 챔피언 분위기를 빌린 오리지널 캐릭터이며, 실존 선수의 얼굴·이름은 쓰지 않는다.
// 좌표 기준: 받침대 윗면 y = 0.18, 머리 중심 y ≈ 1.72
import * as THREE from 'three';
import { POSITIONS } from './config.js?v=12';

export { POSITIONS };
export const POSITION_LABEL = { top: 'TOP', jungle: 'JUG', mid: 'MID', adc: 'ADC', support: 'SUP', set: 'TEAM SET' };

// 팀·포지션별 모티프 (gol.gg 2026 시즌 주력 챔피언 기준)
export const ROSTER = {
  t1: {
    top: { motif: 'inventor', name: '제이스의 머큐리 해머' },     // Zeus · 제이스
    jungle: { motif: 'lancer', name: '신 짜오의 양날 창' },         // Oner · 신 짜오
    mid: { motif: 'emperor', name: '아지르의 매 투구와 태양 원반' },      // Faker · 아지르
    adc: { motif: 'masked', relic: 'jhin', name: '진의 가면과 네 번째 탄환' }, // Peyz · 진 (상징물 진열 샘플)
    support: { motif: 'wanderer', name: '바드의 뿔피리와 차임' },  // Keria · 바드
  },
  geng: {
    top: { motif: 'guardian', name: '크산테의 엇갈린 돌 톤파' },     // Siwoo · 크산테
    jungle: { motif: 'monk', name: '리신의 수련 목인과 붉은 안대' },     // Sharvel · 리 신
    mid: { motif: 'serpent', name: '카시오페아의 코브라 왕관' },      // Chovy · 카시오페아
    adc: { motif: 'explorer', name: '이즈리얼의 비전 건틀릿' },     // Ruler · 이즈리얼
    support: { motif: 'knight', name: '뽀삐의 망치와 방패' },     // Cloud · 뽀삐
  },
};

const G = THREE; // 짧게
function m(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new G.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
const glow = (c, i = 1.6) => new G.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 });

// ---------- 공통 몸 ----------
function baseBody(g, mat, o = {}) {
  if (!o.noLegs) {
    for (const s of [-1, 1]) {
      g.add(m(new G.CapsuleGeometry(0.13, 0.2, 6, 16), mat.dark, 0.17 * s, 0.42, 0));
      const sole = m(new G.CylinderGeometry(0.15, 0.15, 0.06, 20), mat.accent, 0.17 * s, 0.21, 0.03);
      sole.scale.z = 1.3;
      g.add(sole);
    }
  }
  const torso = m(new G.CylinderGeometry(0.33, 0.42, 0.62, 32), mat.main, 0, 0.9, 0);
  if (o.broad) torso.scale.set(1.2, 1, 1.1);
  g.add(torso);
  g.add(m(new G.TorusGeometry(0.41 * (o.broad ? 1.2 : 1), 0.045, 12, 40), mat.accent, 0, 0.66, 0, Math.PI / 2));
  if (!o.noPads) for (const s of [-1, 1]) {
    g.add(m(new G.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat.accent, 0.42 * s * (o.broad ? 1.15 : 1), 1.17, 0));
  }
  // 팔: down = 내림, raise = 들어 올림, forward = 앞으로 뻗음
  const arm = (s, pose) => {
    const p = {
      down: { a: [0.5, 0.92, 0.02], r: [0, 0, 0.25], h: [0.56, 0.7, 0.04] },
      raise: { a: [0.52, 1.0, 0.08], r: [0, 0, -0.5], h: [0.64, 1.12, 0.1] },
      forward: { a: [0.42, 1.0, 0.25], r: [-1.2, 0, -0.15], h: [0.46, 1.02, 0.5] },
    }[pose];
    g.add(m(new G.CapsuleGeometry(0.09, 0.3, 6, 12), mat.main, p.a[0] * s, p.a[1], p.a[2], p.r[0], p.r[1], p.r[2] * s));
    g.add(m(new G.SphereGeometry(0.1, 16, 12), mat.skin, p.h[0] * s, p.h[1], p.h[2]));
    return new G.Vector3(p.h[0] * s, p.h[1], p.h[2]);
  };
  const hands = { L: arm(-1, o.left || 'down'), R: arm(1, o.right || 'raise') };
  // 머리
  g.add(m(new G.SphereGeometry(0.52, 48, 32), mat.skin, 0, 1.72, 0));
  if (!o.noEyes) for (const s of [-1, 1]) {
    const e = m(new G.SphereGeometry(0.075, 20, 16), mat.eye, 0.18 * s, 1.66, 0.46);
    e.scale.set(1, 1.25, 0.6);
    g.add(e);
    g.add(m(new G.SphereGeometry(0.022, 10, 8), mat.shine, 0.18 * s + 0.025, 1.70, 0.505));
  }
  return hands;
}
function cape(g, mat, len = 0.98) {
  g.add(m(new G.CylinderGeometry(0.42, 0.66, len, 32, 1, true, Math.PI / 2, Math.PI), mat.cape, 0, 1.27 - len / 2, -0.02));
}
function helmet(g, mat, color = mat.main) {
  g.add(m(new G.SphereGeometry(0.565, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.47), color, 0, 1.76, -0.02));
  g.add(m(new G.TorusGeometry(0.56, 0.04, 12, 48), mat.accent, 0, 1.8, -0.02, Math.PI / 2));
}
function spear(mat, len = 2.3, tip = 0.34) {
  const s = new G.Group();
  s.add(m(new G.CylinderGeometry(0.03, 0.03, len, 12), mat.accent));
  s.add(m(new G.ConeGeometry(0.09, tip, 4), mat.accent, 0, len / 2 + tip / 2 - 0.02, 0));
  s.add(m(new G.TorusGeometry(0.08, 0.025, 8, 16), mat.accent, 0, len / 2 - 0.05, 0, Math.PI / 2));
  return s;
}

// ---------- 모티프 10종 ----------
const MOTIFS = {
  // T1 TOP: 변신하는 해머-캐논을 든 발명가
  inventor(g, mat) {
    baseBody(g, mat, { right: 'raise' });
    g.add(m(new G.SphereGeometry(0.55, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), mat.dark, 0, 1.78, -0.03)); // 머리카락
    g.add(m(new G.TorusGeometry(0.53, 0.05, 10, 40), mat.accent, 0, 1.98, 0.04, Math.PI / 2 - 0.25));       // 고글 띠
    for (const s of [-1, 1]) g.add(m(new G.CylinderGeometry(0.11, 0.11, 0.08, 20), glow('#7fd8ff', 0.9), 0.2 * s, 2.06, 0.42, Math.PI / 2 - 0.5));
    const h = new G.Group();
    h.add(m(new G.CylinderGeometry(0.04, 0.04, 1.5, 12), mat.dark));
    h.add(m(new G.BoxGeometry(0.62, 0.34, 0.34), mat.main, 0, 0.82, 0));
    for (const s of [-1, 1]) h.add(m(new G.CylinderGeometry(0.18, 0.18, 0.06, 6), mat.accent, 0.33 * s, 0.82, 0, 0, 0, Math.PI / 2));
    h.add(m(new G.SphereGeometry(0.1, 16, 12), glow('#7fd8ff', 2.2), 0, 0.82, 0.18));
    h.position.set(0.68, 1.3, 0.12); h.rotation.z = -0.35;
    g.add(h);
  },
  // T1 JUNGLE: 붉은 깃 장식 투구와 긴 창
  lancer(g, mat) {
    baseBody(g, mat, { right: 'raise' });
    cape(g, mat);
    helmet(g, mat);
    const plume = m(new G.SphereGeometry(0.16, 20, 16), mat.cape, 0, 2.32, -0.25);
    plume.scale.set(0.6, 1, 2.2);
    g.add(plume);
    g.add(m(new G.ConeGeometry(0.06, 0.18, 4), mat.accent, 0, 2.3, 0.05));
    const s = spear(mat, 2.5, 0.4);
    s.add(m(new G.ConeGeometry(0.1, 0.22, 10), mat.cape, 0, 1.0, 0, Math.PI)); // 창끝 술
    s.position.set(0.66, 1.2, 0.1); s.rotation.z = -0.08;
    g.add(s);
  },
  // T1 MID: 매 투구·황금 창·모래 병사
  emperor(g, mat) {
    baseBody(g, mat, { right: 'raise' });
    cape(g, mat);
    helmet(g, mat);
    const beak = m(new G.ConeGeometry(0.12, 0.36, 4), mat.accent, 0, 1.98, 0.52, Math.PI / 2 + 0.75);
    g.add(beak);
    for (const s of [-1, 1]) {
      const w = m(new G.ConeGeometry(0.13, 0.62, 4), mat.accent, 0.5 * s, 2.08, -0.08, -0.25, 0, -0.75 * s);
      w.scale.set(0.35, 1, 1);
      g.add(w);
    }
    g.add(m(new G.ConeGeometry(0.08, 0.42, 4), mat.main, 0, 2.38, -0.12, -0.35));
    g.add(m(new G.OctahedronGeometry(0.07), mat.accent, 0, 2.33, 0.05));
    const sp = spear(mat); sp.position.set(0.66, 1.15, 0.1); sp.rotation.z = -0.08; g.add(sp);
    const sand = new G.MeshStandardMaterial({ color: '#cfa95f', roughness: 0.85 });
    for (const s of [-1, 1]) { // 작은 모래 병사
      const sol = new G.Group();
      sol.add(m(new G.CylinderGeometry(0.08, 0.1, 0.24, 12), sand, 0, 0.12, 0));
      sol.add(m(new G.SphereGeometry(0.08, 12, 10), sand, 0, 0.3, 0));
      sol.add(m(new G.ConeGeometry(0.03, 0.4, 6), sand, 0.1, 0.3, 0));
      sol.position.set(0.72 * s, 0.18, 0.45);
      g.add(sol);
    }
  },
  // T1 BOT: 얼굴을 가린 가면과 장식 장총, 떠 있는 탄환 4발
  masked(g, mat) {
    baseBody(g, mat, { noEyes: true, right: 'forward', left: 'forward' });
    cape(g, mat, 0.8);
    const porcelain = new G.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.25, clearcoat: 1 });
    const mask = m(new G.SphereGeometry(0.535, 40, 24, -Math.PI / 2, Math.PI, 0, Math.PI), porcelain, 0, 1.72, 0.01);
    g.add(mask);
    for (const s of [-1, 1]) g.add(m(new G.CircleGeometry(0.06, 16), mat.eye, 0.18 * s, 1.72, 0.548));
    g.add(m(new G.TorusGeometry(0.42, 0.03, 8, 40, Math.PI), mat.accent, 0, 1.72, 0.3, 0, 0, Math.PI)); // 가면 금테
    for (let i = 0; i < 5; i++) g.add(m(new G.ConeGeometry(0.05, 0.28, 4), mat.accent, (i - 2) * 0.16, 2.25 - Math.abs(i - 2) * 0.05, -0.05)); // 관
    const gun = new G.Group();
    gun.add(m(new G.CylinderGeometry(0.05, 0.06, 1.3, 14), mat.dark, 0, 0, 0, Math.PI / 2));
    gun.add(m(new G.BoxGeometry(0.16, 0.2, 0.4), mat.main, 0, -0.05, -0.55));
    for (const z of [0.2, -0.2]) gun.add(m(new G.TorusGeometry(0.07, 0.02, 8, 16), mat.accent, 0, 0, z));
    gun.position.set(0, 1.05, 0.75);
    g.add(gun);
    for (let i = 0; i < 4; i++) { // 떠 있는 탄환 4발
      const a = -0.9 + i * 0.6;
      g.add(m(new G.CapsuleGeometry(0.05, 0.12, 4, 10), mat.accent, Math.sin(a) * 0.95, 1.55 + Math.cos(a) * 0.45, -0.5, 0, 0, a));
    }
  },
  // T1 SUPPORT: 후드로 얼굴이 가려진 방랑자, 종 달린 지팡이, 작은 정령들
  wanderer(g, mat) {
    baseBody(g, mat, { noEyes: true, right: 'raise', noPads: true });
    cape(g, mat, 1.0);
    const hood = m(new G.SphereGeometry(0.6, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.75), mat.cape, 0, 1.75, -0.04);
    g.add(hood);
    g.add(m(new G.ConeGeometry(0.3, 0.6, 24), mat.cape, 0, 2.38, -0.2, -0.5));
    g.add(m(new G.CircleGeometry(0.36, 32), new G.MeshBasicMaterial({ color: '#060608' }), 0, 1.68, 0.5)); // 후드 속 그림자
    for (const s of [-1, 1]) g.add(m(new G.SphereGeometry(0.05, 12, 10), glow('#fff1b8', 2.5), 0.13 * s, 1.72, 0.52));
    const staff = new G.Group();
    staff.add(m(new G.CylinderGeometry(0.035, 0.035, 2.1, 10), mat.accent));
    staff.add(m(new G.TorusGeometry(0.16, 0.03, 8, 24), mat.accent, 0, 1.12, 0));
    for (let i = 0; i < 3; i++) staff.add(m(new G.CylinderGeometry(0.035, 0.05, 0.16, 10), mat.accent, (i - 1) * 0.12, 0.92, 0));
    staff.position.set(0.66, 1.15, 0.1);
    g.add(staff);
    const meep = glow('#ffe39a', 1.2);
    for (let i = 0; i < 3; i++) { // 작은 정령
      const a = i * 2.1;
      const mp = m(new G.SphereGeometry(0.1, 16, 12), meep, Math.cos(a) * 0.85, 1.0 + i * 0.35, Math.sin(a) * 0.5);
      g.add(mp);
    }
  },
  // Gen.G TOP: 넓은 어깨의 수호자와 큰 방패
  guardian(g, mat) {
    baseBody(g, mat, { broad: true, left: 'forward' });
    g.add(m(new G.TorusGeometry(0.52, 0.06, 10, 40), mat.accent, 0, 1.92, 0, Math.PI / 2 - 0.15)); // 머리띠
    g.add(m(new G.SphereGeometry(0.55, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.32), mat.dark, 0, 1.8, -0.04));
    const sh = new G.Group();
    sh.add(m(new G.BoxGeometry(0.75, 1.15, 0.12), mat.main));
    sh.add(m(new G.BoxGeometry(0.82, 0.08, 0.16), mat.accent, 0, 0.55, 0));
    sh.add(m(new G.BoxGeometry(0.82, 0.08, 0.16), mat.accent, 0, -0.55, 0));
    sh.add(m(new G.BoxGeometry(0.1, 1.15, 0.16), mat.accent, 0, 0, 0));
    sh.add(m(new G.OctahedronGeometry(0.12), mat.accent, 0, 0, 0.1));
    sh.position.set(-0.55, 0.95, 0.55); sh.rotation.y = 0.35;
    g.add(sh);
  },
  // Gen.G JUNGLE: 눈을 천으로 가린 무도가, 빛나는 주먹
  monk(g, mat) {
    baseBody(g, mat, { noEyes: true, right: 'forward', left: 'down', noPads: true });
    const band = m(new G.TorusGeometry(0.5, 0.075, 12, 48), mat.main, 0, 1.7, 0, Math.PI / 2);
    band.scale.set(1.05, 1.05, 1.6);
    g.add(band);
    for (const s of [-1, 1]) {
      const rib = m(new G.BoxGeometry(0.1, 0.55, 0.02), mat.main, 0.12 * s, 1.45, -0.55, 0.5, 0, 0.25 * s);
      g.add(rib);
    }
    g.add(m(new G.SphereGeometry(0.16, 20, 16), glow('#ffcf5a', 2.4), 0.46, 1.02, 0.58)); // 빛나는 주먹
    g.add(m(new G.TorusGeometry(0.24, 0.03, 10, 32), glow('#ffcf5a', 1.5), 0.46, 1.02, 0.62));
    for (const s of [-1, 1]) g.add(m(new G.CylinderGeometry(0.1, 0.1, 0.14, 14), mat.accent, 0.56 * s, 0.82, 0.04));
  },
  // Gen.G MID: 하반신이 뱀 꼬리인 마법사, 왕관과 독빛 구슬
  serpent(g, mat) {
    baseBody(g, mat, { noLegs: true, right: 'raise' });
    for (let i = 0; i < 3; i++) g.add(m(new G.TorusGeometry(0.42 - i * 0.07, 0.13 - i * 0.015, 14, 40), mat.main, 0, 0.3 + i * 0.17, 0, Math.PI / 2));
    g.add(m(new G.ConeGeometry(0.08, 0.5, 12), mat.main, 0.55, 0.32, 0.25, 0, 0, -1.2)); // 꼬리 끝
    g.add(m(new G.SphereGeometry(0.58, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.4), mat.dark, 0, 1.78, -0.05)); // 머리카락
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.35;
      g.add(m(new G.ConeGeometry(0.05, 0.24, 6), mat.accent, Math.sin(a) * 0.45, 2.2 - Math.abs(i - 2) * 0.04, Math.cos(a) * 0.15));
    }
    g.add(m(new G.SphereGeometry(0.15, 20, 16), glow('#7dff9a', 2.2), 0.64, 1.32, 0.12));
  },
  // Gen.G BOT: 이마의 고글, 목도리, 빛나는 건틀릿과 마법 화살
  explorer(g, mat) {
    baseBody(g, mat, { right: 'forward' });
    g.add(m(new G.SphereGeometry(0.56, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), new G.MeshStandardMaterial({ color: '#e9c27a', roughness: 0.6 }), 0, 1.77, -0.03));
    g.add(m(new G.TorusGeometry(0.53, 0.05, 10, 40), mat.dark, 0, 2.0, 0.02, Math.PI / 2 - 0.3));
    for (const s of [-1, 1]) g.add(m(new G.CylinderGeometry(0.1, 0.1, 0.08, 20), glow('#8fd3ff', 0.8), 0.19 * s, 2.08, 0.4, Math.PI / 2 - 0.55));
    g.add(m(new G.TorusGeometry(0.3, 0.09, 12, 32), mat.main, 0, 1.24, 0, Math.PI / 2)); // 목도리
    g.add(m(new G.BoxGeometry(0.16, 0.5, 0.05), mat.main, -0.18, 1.0, -0.33, 0.2));
    g.add(m(new G.CylinderGeometry(0.13, 0.11, 0.3, 16), mat.accent, 0.43, 1.0, 0.4, Math.PI / 2 - 0.2)); // 건틀릿
    g.add(m(new G.OctahedronGeometry(0.08), glow('#ffd36e', 2.5), 0.43, 1.12, 0.42));
    g.add(m(new G.CapsuleGeometry(0.06, 0.7, 6, 12), glow('#ffd36e', 2.2), 0.46, 1.02, 1.05, Math.PI / 2)); // 마법 화살
  },
  // Gen.G SUPPORT: 땋은 머리의 꼬마 기사, 몸보다 큰 망치와 둥근 방패
  knight(g, mat) {
    baseBody(g, mat, { right: 'raise', left: 'forward' });
    const hair = new G.MeshStandardMaterial({ color: '#dfe6ff', roughness: 0.6 });
    g.add(m(new G.SphereGeometry(0.56, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.4), hair, 0, 1.77, -0.03));
    for (const s of [-1, 1]) {
      g.add(m(new G.SphereGeometry(0.13, 16, 12), hair, 0.5 * s, 1.55, -0.1));
      g.add(m(new G.CapsuleGeometry(0.08, 0.45, 6, 12), hair, 0.56 * s, 1.18, -0.12));
    }
    const hm = new G.Group();
    hm.add(m(new G.CylinderGeometry(0.045, 0.045, 1.7, 12), mat.dark));
    hm.add(m(new G.CylinderGeometry(0.34, 0.34, 0.7, 24), mat.main, 0, 0.95, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) hm.add(m(new G.CylinderGeometry(0.36, 0.36, 0.06, 24), mat.accent, 0.36 * s, 0.95, 0, 0, 0, Math.PI / 2));
    hm.position.set(0.7, 1.35, 0.1); hm.rotation.z = -0.3;
    g.add(hm);
    const bk = new G.Group();
    bk.add(m(new G.CylinderGeometry(0.4, 0.4, 0.08, 32), mat.main, 0, 0, 0, Math.PI / 2));
    bk.add(m(new G.TorusGeometry(0.4, 0.04, 10, 40), mat.accent));
    bk.add(m(new G.SphereGeometry(0.1, 16, 12), mat.accent, 0, 0, 0.06));
    bk.position.set(-0.5, 1.0, 0.62);
    g.add(bk);
  },
};

export function buildCharacter(motif, mat) {
  const g = new G.Group();
  MOTIFS[motif](g, mat);
  return g;
}

// 팀 세트: 다섯 피규어를 한 받침대 위에 반원으로 세운다
export function buildSet(team, mat) {
  const g = new G.Group();
  const S = 0.62;
  const place = [[-1.5, -0.15, 0.35], [-0.75, 0.12, 0.15], [0, 0.28, 0], [0.75, 0.12, -0.15], [1.5, -0.15, -0.35]];
  POSITIONS.forEach((p, i) => {
    const c = buildCharacter(ROSTER[team][p].motif, mat);
    c.scale.setScalar(S);
    c.position.set(place[i][0], 0.18 * (1 - S), place[i][1]);
    c.rotation.y = place[i][2];
    g.add(c);
  });
  return g;
}
