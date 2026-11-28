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
  // T1 BOT (Peyz · 진): 은빛 각진 가면 흉상 + 장식 장총 '속삭임' + 떠 있는 탄환 4발 (마지막 한 발은 붉게)
  jhin(g, mat) {
    const porcelain = new G.MeshPhysicalMaterial({ color: '#efe9dd', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, side: G.DoubleSide }); // 개머리판
    const ink = new G.MeshStandardMaterial({ color: '#141317', roughness: 0.6 });
    const steel = new G.MeshPhysicalMaterial({ color: '#2a2b31', metalness: 0.9, roughness: 0.28, clearcoat: 0.6 });
    const gold = mat.accent;
    const red = mat.main;

    // ----- 가면 흉상 (공식 일러스트 참고) -----
    // 은빛 금속 가면이 여러 면으로 각진 형태, 가운데 세로 능선과 이마의 뾰족한 꼭짓점,
    // 비스듬히 찢어진 눈, 입가의 세로 홈과 비웃는 듯한 턱선, 어두운 후드, 붉은 스카프와 초록 보석 장식
    const silver = new G.MeshPhysicalMaterial({ color: '#cdd2d9', metalness: 0.6, roughness: 0.3, clearcoat: 0.7, flatShading: true, side: G.DoubleSide });
    const seam = new G.MeshStandardMaterial({ color: '#4a4d55', roughness: 0.5 });
    const cloth = new G.MeshStandardMaterial({ color: '#211c22', roughness: 0.9 });
    const mask = new G.Group();
    const face = m(new G.SphereGeometry(0.55, 10, 8, 0, Math.PI, 0.1, Math.PI * 0.8), silver); // 적은 면으로 각지게
    face.scale.set(0.82, 1.2, 0.74);
    mask.add(face);
    mask.add(m(new G.BoxGeometry(0.06, 0.66, 0.06), silver, 0, 0.1, 0.39, -0.12));            // 가운데 세로 능선
    mask.add(m(new G.ConeGeometry(0.09, 0.26, 4), silver, 0, 0.66, 0.16, -0.25, Math.PI / 4)); // 이마 꼭짓점
    for (const s of [-1, 1]) {
      mask.add(tube([[0, 0.62, 0.22], [0.14 * s, 0.4, 0.36], [0.33 * s, 0.25, 0.27]], 0.009, seam));       // 이마 판 이음선
      mask.add(m(new G.BoxGeometry(0.21, 0.04, 0.04), ink, 0.17 * s, 0.1, 0.37, 0, 0.38 * s, 0.28 * s)); // 비스듬한 눈 틈 (안쪽이 낮은 성난 눈매)
      mask.add(tube([[0.27 * s, 0.05, 0.3], [0.3 * s, -0.12, 0.29], [0.2 * s, -0.33, 0.33]], 0.009, seam)); // 광대 판 이음선
    }
    mask.add(m(new G.SphereGeometry(0.018, 10, 8), new G.MeshStandardMaterial({ color: '#ff7a3d', emissive: '#ff4a1f', emissiveIntensity: 2 }), 0.17, 0.1, 0.39)); // 틈 사이로 보이는 눈빛
    mask.add(tube([[-0.29, -0.2, 0.3], [-0.13, -0.37, 0.37], [0.13, -0.37, 0.37], [0.29, -0.2, 0.3]], 0.011, seam)); // 비웃는 턱선
    for (let i = -2; i <= 2; i++) mask.add(m(new G.BoxGeometry(0.014, 0.12, 0.02), ink, i * 0.05, -0.3, 0.38)); // 입가의 세로 홈
    const hood = m(new G.SphereGeometry(0.62, 32, 20, Math.PI, Math.PI, 0, Math.PI * 0.72), cloth, 0, 0.08, 0.02); // 뒤쪽 반만 덮는 후드
    hood.scale.set(0.95, 1.15, 0.9);
    mask.add(hood);
    const brim = m(new G.TorusGeometry(0.5, 0.05, 10, 48, Math.PI), cloth, 0, 0.12, 0.08, 0, 0, 0); // 얼굴을 감싸는 후드 테두리
    brim.scale.set(0.95, 1.25, 1);
    mask.add(brim);
    const scarf = m(new G.TorusGeometry(0.34, 0.08, 12, 40), red, 0, -0.58, 0, Math.PI / 2 - 0.12); // 붉은 스카프
    scarf.scale.set(1.1, 1, 0.55);
    mask.add(scarf);
    mask.add(m(new G.BoxGeometry(0.14, 0.42, 0.03), red, 0.18, -0.8, 0.2, 0.2, 0, 0.15));
    mask.add(m(new G.BoxGeometry(0.22, 0.07, 0.05), gold, -0.12, -0.66, 0.4, 0.2, 0, -0.2)); // 금 장식 걸쇠
    mask.add(m(new G.OctahedronGeometry(0.05), new G.MeshPhysicalMaterial({ color: '#18c27a', metalness: 0.2, roughness: 0.1, clearcoat: 1 }), -0.12, -0.66, 0.45));
    mask.position.set(0, 2.0, 0.05);
    mask.rotation.set(-0.05, -0.25, 0.03);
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
      mask.position.y = 2.0 + Math.sin(t * 1.3) * 0.045;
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
