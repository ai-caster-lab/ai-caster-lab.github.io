// 상징물 진열 피규어: 사람 대신 챔피언을 바로 떠올리게 하는 상징물을 전시대 위에 띄워 진열한다.
// Riot Games의 팬 콘텐츠 정책(비상업·무료)에 따른 팬 작품이며 Riot Games의 승인을 받지 않았다.
// 좌표 기준: 받침대 윗면 y = 0.18
import * as THREE from 'three';

const G = THREE;
function m(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new G.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
const tube = (pts, r, mat) => m(new G.TubeGeometry(new G.CatmullRomCurve3(pts.map(p => new G.Vector3(...p))), 48, r, 10), mat);

const RELICS = {
  // T1 BOT (Peyz · 진): 웃는 도자기 가면 + 장식 장총 '속삭임' + 떠 있는 탄환 4발 (마지막 한 발은 붉게)
  jhin(g, mat) {
    const porcelain = new G.MeshPhysicalMaterial({ color: '#f2ede3', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, side: G.DoubleSide });
    const ink = new G.MeshStandardMaterial({ color: '#141317', roughness: 0.6 });
    const steel = new G.MeshPhysicalMaterial({ color: '#2a2b31', metalness: 0.9, roughness: 0.28, clearcoat: 0.6 });
    const gold = mat.accent;
    const red = mat.main;

    // ----- 가면 -----
    const mask = new G.Group();
    const face = m(new G.SphereGeometry(0.55, 64, 40, 0, Math.PI, 0.14, Math.PI * 0.78), porcelain);
    face.scale.set(0.82, 1.12, 0.66);
    mask.add(face);
    for (const s of [-1, 1]) {
      const eye = m(new G.CircleGeometry(0.085, 32), ink, 0.165 * s, 0.07, 0.345, 0, 0.42 * s, -0.25 * s);
      eye.scale.set(1.35, 0.75, 1);
      mask.add(eye);
      const rimEye = m(new G.TorusGeometry(0.1, 0.012, 8, 40), gold, 0.165 * s, 0.07, 0.35, 0, 0.42 * s, -0.25 * s);
      rimEye.scale.set(1.3, 0.78, 1);
      mask.add(rimEye);
    }
    mask.add(m(new G.BoxGeometry(0.06, 0.2, 0.06), porcelain, 0, -0.05, 0.37, -0.25)); // 콧날
    // 길게 찢어진 미소 (새겨진 선) + 양 끝 보조개
    const smile = m(new G.TorusGeometry(0.22, 0.014, 8, 48, Math.PI * 0.9), ink, 0, -0.08, 0.3, -0.2, 0, Math.PI + Math.PI * 0.05);
    smile.scale.set(1.05, 0.55, 1);
    mask.add(smile);
    for (const s of [-1, 1]) mask.add(m(new G.SphereGeometry(0.018, 10, 8), ink, 0.225 * s, -0.08, 0.31));
    // 이마의 금 장식: 가운데 붉은 보석에서 눈썹선을 따라 퍼지는 금선
    const gem = m(new G.OctahedronGeometry(0.06), red, 0, 0.36, 0.3);
    gem.scale.set(0.8, 1.4, 0.6);
    mask.add(gem);
    for (const s of [-1, 1]) {
      mask.add(tube([[0.03 * s, 0.36, 0.31], [0.15 * s, 0.3, 0.32], [0.3 * s, 0.25, 0.25], [0.42 * s, 0.12, 0.1]], 0.014, gold));
      mask.add(tube([[0.03 * s, 0.4, 0.29], [0.12 * s, 0.47, 0.25], [0.22 * s, 0.46, 0.2]], 0.01, gold));
    }
    mask.add(m(new G.TorusGeometry(0.5, 0.016, 8, 80, Math.PI * 0.86), gold, 0, 0.0, 0.05, 0, 0, Math.PI * 0.07)); // 가장자리 금테
    mask.children.at(-1).scale.set(0.84, 1.12, 1);
    for (const s of [-1, 1]) mask.add(m(new G.BoxGeometry(0.05, 0.42, 0.01), red, 0.32 * s, -0.25, -0.18, 0.3, 0, 0.18 * s)); // 뒤로 늘어진 붉은 끈
    mask.position.set(0, 1.98, 0.05);
    mask.rotation.set(-0.08, -0.25, 0.04);
    g.add(mask);

    // ----- 장총 '속삭임' -----
    const gun = new G.Group();
    gun.add(m(new G.CylinderGeometry(0.05, 0.062, 1.45, 24), steel, 0.3, 0, 0, 0, 0, Math.PI / 2));
    for (const x of [-0.1, 0.35, 0.8]) gun.add(m(new G.TorusGeometry(0.066, 0.014, 8, 24), gold, x, 0, 0, 0, Math.PI / 2));
    const bell = new G.LatheGeometry([new G.Vector2(0.06, 0), new G.Vector2(0.075, 0.08), new G.Vector2(0.1, 0.16), new G.Vector2(0.15, 0.22), new G.Vector2(0.13, 0.24)], 32);
    gun.add(m(bell, gold, 1.0, 0, 0, 0, 0, -Math.PI / 2)); // 나팔처럼 벌어진 총구
    const chamber = m(new G.CylinderGeometry(0.13, 0.13, 0.22, 32), gold, -0.48, 0, 0, 0, 0, Math.PI / 2);
    gun.add(chamber);
    for (let i = 0; i < 4; i++) { // 탄창 구멍 4개
      const a = i * Math.PI / 2 + Math.PI / 4;
      gun.add(m(new G.CylinderGeometry(0.03, 0.03, 0.02, 12), ink, -0.37, Math.sin(a) * 0.07, Math.cos(a) * 0.07, 0, 0, Math.PI / 2));
    }
    // 곡선 개머리판 (단면을 그려 두께를 준다)
    const stock = new G.Shape();
    stock.moveTo(0, 0.06);
    stock.bezierCurveTo(-0.25, 0.08, -0.45, 0.02, -0.62, -0.1);
    stock.lineTo(-0.66, -0.34);
    stock.bezierCurveTo(-0.5, -0.3, -0.35, -0.18, -0.16, -0.12);
    stock.lineTo(0, -0.07);
    const stockGeo = new G.ExtrudeGeometry(stock, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 24 });
    stockGeo.translate(0, 0, -0.05);
    gun.add(m(stockGeo, porcelain, -0.58, 0, 0));
    gun.add(tube([[-0.58, 0.07, 0], [-0.85, 0.07, 0], [-1.05, 0.0, 0], [-1.24, -0.12, 0]], 0.014, gold));
    gun.add(m(new G.TorusGeometry(0.08, 0.014, 8, 24, Math.PI), gold, -0.38, -0.1, 0, 0, 0, Math.PI)); // 방아쇠울
    gun.add(m(new G.BoxGeometry(0.22, 0.05, 0.02), gold, 0.15, 0.08, 0, 0, 0, 0.15)); // 가늠쇠 장식
    gun.position.set(0.05, 1.0, 0.1);
    gun.rotation.set(0.1, -0.35, 0.1);
    g.add(gun);

    // 전시 거치대: 받침대에서 올라온 금 막대와 받침 고리
    g.add(m(new G.CylinderGeometry(0.025, 0.035, 0.78, 12), gold, 0, 0.57, 0.1));
    g.add(m(new G.TorusGeometry(0.09, 0.016, 8, 24, Math.PI), gold, 0, 0.96, 0.1, 0, -0.35, Math.PI));

    // ----- 떠 있는 탄환 4발: 네 번째는 붉게 빛난다 -----
    const bullets = new G.Group();
    const redGlow = new G.MeshStandardMaterial({ color: '#ff4d6a', emissive: '#ff2a4d', emissiveIntensity: 1.8, roughness: 0.3 });
    // 가면을 둘러싸도록 좌우에 두 발씩, 오른쪽 위가 네 번째(붉은) 탄환
    const spots = [[-0.82, -0.15, 0.5], [-0.7, 0.45, 0.25], [0.82, -0.15, -0.5], [0.7, 0.45, -0.25]];
    spots.forEach(([x, y, rz], i) => {
      const b = new G.Group();
      b.add(m(new G.CylinderGeometry(0.05, 0.05, 0.18, 16), i === 3 ? redGlow : gold));
      b.add(m(new G.ConeGeometry(0.05, 0.11, 16), i === 3 ? redGlow : steel, 0, 0.145, 0));
      b.position.set(x, y, 0);
      b.rotation.z = rz;
      b.userData.y = y;
      bullets.add(b);
    });
    bullets.position.set(0, 1.98, 0.05);
    g.add(bullets);

    g.userData.tick = t => { // 둥실 떠 있는 움직임
      mask.position.y = 1.98 + Math.sin(t * 1.3) * 0.045;
      bullets.rotation.z = Math.sin(t * 0.6) * 0.07;
      bullets.children.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * 1.6 + i) * 0.035; });
    };
  },
};

export function buildRelic(key, mat) {
  const g = new G.Group();
  RELICS[key](g, mat);
  return g;
}
