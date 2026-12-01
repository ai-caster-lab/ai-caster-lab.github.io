// AI로 만든 3D 모델(GLB)을 불러와 받침대 위에 세우고, 등급에 맞게 마감 재질을 바꾼다.
// 어떤 파일을 쓸지는 config.js의 MODELS에 적는다. 적혀 있지 않은 피규어는 코드로 만든 임시 피규어를 쓴다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MODELS, POSITIONS } from './config.js?v=27';

const BASE_TOP = 0.18; // 받침대 윗면 높이
const loader = new GLTFLoader();
loader.setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'));
loader.setMeshoptDecoder(MeshoptDecoder);

const cache = new Map(); // 파일 주소 → 불러오기 Promise (같은 파일을 두 번 받지 않게)

export const hasModel = (team, pos) => Boolean(MODELS[`${team}_${pos}`]);
// 팀 세트는 다섯 포지션 중 하나라도 모델이 있으면 모델 방식으로 만든다 (없는 자리는 임시 피규어)
export const usesModels = (team, pos) => pos === 'set' ? POSITIONS.some(p => hasModel(team, p)) : hasModel(team, pos);

// 모델 하나를 불러와 크기·방향·위치를 맞춘 묶음으로 돌려준다
export async function loadModel(team, pos) {
  const info = MODELS[`${team}_${pos}`];
  if (!info) return null;
  if (!cache.has(info.file)) cache.set(info.file, loader.loadAsync(info.file).then(g => g.scene));
  let src;
  try { src = await cache.get(info.file); }
  catch (err) { console.warn('모델을 불러오지 못했어요:', info.file, err); return null; }

  const inner = src.clone(true);
  inner.rotation.y = THREE.MathUtils.degToRad(info.rotY || 0); // AI 모델마다 앞쪽 방향이 달라서 돌려 맞춘다
  const holder = new THREE.Group();
  holder.add(inner);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const s = (info.height || 2.0) / (size.y || 1); // 높이를 맞춘다 (기본 2.0 = 받침대 지름의 약 1.2배)
  inner.scale.multiplyScalar(s);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
  inner.position.set(-c.x, BASE_TOP - box.min.y * s + (info.lift || 0), -c.z); // 가운데 맞추고 발바닥을 받침대 위에
  // metal: AI가 금속이 아닌 부분(나무 등)까지 금속으로 칠한 모델은 금속감을 줄인다 (0~1, 기본 1)
  inner.traverse(o => { if (o.isMesh) { o.userData.orig = o.material; o.userData.metalScale = info.metal ?? 1; o.castShadow = o.receiveShadow = false; } });
  return holder;
}

// 팀 세트: 다섯 모델을 한 받침대 위에 반원으로 세운다. 모델이 없는 자리는 fallback(p)로 채운다
export async function loadSet(team, fallback) {
  const g = new THREE.Group();
  const S = 0.62;
  const place = [[-1.5, -0.15, 0.35], [-0.75, 0.12, 0.15], [0, 0.28, 0], [0.75, 0.12, -0.15], [1.5, -0.15, -0.35]];
  const parts = await Promise.all(POSITIONS.map(p => loadModel(team, p)));
  const SLOT = 0.9, HMAX = 1.15; // 한 자리의 너비와 높이. 다섯 개가 비슷한 크기로 보이도록 넓은 것은 너비에, 긴 것은 높이에 맞춘다
  parts.forEach((part, i) => {
    const c = part || fallback(POSITIONS[i]);
    let s = S;
    if (part) {
      const size = new THREE.Box3().setFromObject(c).getSize(new THREE.Vector3());
      s = Math.min(SLOT / Math.max(size.x, size.z * 0.8, 0.01), HMAX / Math.max(size.y, 0.01));
    }
    c.scale.setScalar(s);
    c.position.set(place[i][0], BASE_TOP * (1 - s), place[i][1]);
    c.rotation.y = place[i][2];
    g.add(c);
  });
  return g;
}

// 등급 마감: AI가 입힌 색·질감은 그대로 두고 표면 마감만 바꾼다
//   노멀 = 무광 비닐, 레어 = 투명 유광 코팅, 레전더리 = 금속 광택 + 무지개빛
const COPY = ['map', 'normalMap', 'normalScale', 'roughnessMap', 'metalnessMap', 'aoMap', 'aoMapIntensity', 'emissive', 'emissiveMap',
  'emissiveIntensity', 'color', 'transparent', 'opacity', 'alphaMap', 'alphaTest', 'side', 'vertexColors'];
export function finishModel(root, tier) {
  if (!root) return;
  root.traverse(o => {
    if (!o.isMesh || !o.userData.orig || Array.isArray(o.userData.orig)) return;
    const src = o.userData.orig;
    if (o.material !== src) o.material.dispose();
    const m = new THREE.MeshPhysicalMaterial();
    for (const k of COPY) if (src[k] !== undefined) m[k] = src[k]?.clone && !src[k].isTexture ? src[k].clone() : src[k];
    const r = src.roughness ?? 0.6, mt = (src.metalness ?? 0) * (o.userData.metalScale ?? 1);
    if (o.userData.metalScale < 1 && src.metalnessMap) m.metalnessMap = null; // 금속 지도를 끄고 위 값만 쓴다
    if (tier === 'legendary') {
      m.roughness = Math.min(r, 0.4); m.metalness = Math.min(1, mt + 0.35);
      m.clearcoat = 1; m.clearcoatRoughness = 0.03;
      m.iridescence = 0.7; m.iridescenceIOR = 1.6; m.iridescenceThicknessRange = [180, 700];
      m.envMapIntensity = 1.5;
    } else if (tier === 'rare') {
      m.roughness = Math.min(r, 0.55); m.metalness = mt;
      m.clearcoat = 1; m.clearcoatRoughness = 0.05;
      m.envMapIntensity = 1.2;
    } else {
      m.roughness = Math.max(r, 0.7); m.metalness = mt * 0.5;
    }
    o.material = m;
  });
}
