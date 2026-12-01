// 설문·피규어 공통 설정. 실제 실험 전에 바꿔야 하는 값은 [교체] 표시.

// 연구팀 문의·응답 삭제 요청 연락처 (동의·사후 설명 화면에 표시)
export const CONTACT = 'nanayah99@hufs.ac.kr';

export const TOTAL = 40; // 모집 목표 인원. 피규어는 인원 제한 없이 주고, 이 안에 든 번호만 '초판'으로 표시

// Supabase 프로젝트 주소와 공개(publishable) 키. 비워 두면 '테스트 모드'로 이 브라우저에만 저장한다.
// 공개 키는 코드에 넣어도 되는 키다. 데이터는 schema.sql의 함수로만 읽고 쓸 수 있게 막아 둔다.
export const SUPABASE = {
  url: 'https://qteksocuwghyvefpmunv.supabase.co',
  anonKey: 'sb_publishable_OJ6fcfrLg93imCAg5ls-zg_xuL6luRW',
};

// 팀 목록: gol.gg의 LCK 2026 참가 팀 기준. 색은 각 팀 공식 사이트에서 확인한 값 (2026.11.28)
export const TEAMS = {
  t1: {
    name: 'T1', sub: '티원',
    theme: { accent: '#e2012b', glow: 'rgba(226, 1, 43, .38)', ink: '#ffffff' },
    figure: { label: 'RED', main: '#e2012b', dark: '#0a0a0a', accent: '#d4af37', rim: '#ff2a4d', bg: ['#4a0610', '#050505'],
              swatches: ['#e2012b', '#8b0a1f', '#0a0a0a', '#ffffff', '#d4af37'] },
  },
  geng: {
    name: 'Gen.G', sub: '젠지',
    theme: { accent: '#d2b883', glow: 'rgba(210, 184, 131, .32)', ink: '#0a0a0a' },
    figure: { label: 'GOLD', main: '#d2b883', dark: '#0a0a0a', accent: '#d2b883', rim: '#f2dfb4', bg: ['#3a3020', '#050505'],
              swatches: ['#d2b883', '#a8905f', '#0a0a0a', '#ffffff', '#5c4f36'] },
  },
  hle: { name: 'Hanwha Life', sub: '한화생명e스포츠' },
  dk: { name: 'Dplus KIA', sub: '디플러스 기아' },
  kt: { name: 'KT Rolster', sub: 'kt 롤스터' },
  drx: { name: 'Kiwoom DRX', sub: '키움 DRX' },
  ns: { name: 'Nongshim RedForce', sub: '농심 레드포스' },
  bfx: { name: 'BNK FearX', sub: 'BNK 피어엑스' },
  dns: { name: 'DN SOOPers', sub: 'DN 수퍼스' },
  bro: { name: 'HANJIN BRION', sub: '한진 브리온' },
  none: { name: '없음', sub: '응원하는 팀이 없어요' },
};
export const FOCUS_TEAMS = ['t1', 'geng']; // 분석 대상
// 피규어 포지션 (설문 페이지는 3D 라이브러리를 싣지 않으므로 여기에 둔다)
export const POSITIONS = ['top', 'jungle', 'mid', 'adc', 'support'];

// AI로 만든 3D 모델(GLB). 키는 '팀_포지션'. 여기 적힌 피규어만 모델을 쓰고, 나머지는 코드로 만든 임시 피규어를 쓴다.
//   file: 파일 위치 (models/ 폴더) · rotY: 앞쪽이 정면을 보도록 돌릴 각도(도) · height: 높이 (기본 2.0) · lift: 받침대에서 띄울 높이
//   metal: 금속감 배율 (나무·천까지 금속처럼 번쩍이면 낮춘다, 기본 1)
//   예) t1_adc: { file: 'models/t1_adc.glb', rotY: 0, height: 2.0 },
export const MODELS = {
  t1_top: { file: 'models/t1_top.glb', rotY: 0, height: 1.85 },        // 제이스: 머큐리 해머
  t1_jungle: { file: 'models/t1_jungle.glb', rotY: 0, height: 1.6 },  // 신 짜오: 양날 창 + 거치대
  t1_mid: { file: 'models/t1_mid.glb', rotY: 0, height: 1.85 },        // 아지르: 매 투구 + 태양 원반 + 창
  t1_adc: { file: 'models/t1_adc.glb', rotY: 0, height: 1.9 },        // 진: 은빛 가면 + 장총 + 탄환 4발
  t1_support: { file: 'models/t1_support.glb', rotY: 0, height: 1.6 }, // 바드: 천상의 뿔피리 + 차임 + 밉
  geng_top: { file: 'models/geng_top.glb', rotY: 0, height: 1.8 },        // 크산테: X자로 엇갈린 돌 톤파 한 쌍
  geng_jungle: { file: 'models/geng_jungle.glb', rotY: 0, height: 1.85, metal: 0.4 },  // 리신: 수련 목인 + 붉은 안대 + 금빛 용
  geng_mid: { file: 'models/geng_mid.glb', rotY: 0, height: 1.8 },        // 카시오페아: 코브라 왕관 + 똬리 튼 꼬리
  geng_adc: { file: 'models/geng_adc.glb', rotY: 0, height: 1.7 },        // 이즈리얼: 비전 건틀릿 + 고글
  geng_support: { file: 'models/geng_support.glb', rotY: 0, height: 1.85 }, // 뽀삐: 오를론의 망치 + 둥근 방패
};
// 3D 모델을 만든 도구 (피규어 화면 아래에 표시). 무료 요금제 결과물은 출처 표시가 필요한 경우가 있다
export const MODEL_CREDIT = '';

// 실험 영상: LCK 공식 유튜브 하이라이트를 임베드해 아래 구간만 재생한다 (원래 소리는 끔).
// 장면 A = T1에 유리한 장면, 장면 B = 젠지에 유리한 장면. 해설은 neutral(일반)·t1·geng 관점 3종.
// 구간은 영상 속 경기 시간으로 직접 확인했다 (2026.11.28).
//   A: 2세트 33:07~33:31, 젠지가 바론을 치는 중 오너의 리 신이 바론 스틸 ("T1 팀이 내셔 남작을 빼앗았습니다!")
//   B: 3세트 24:16~24:43, 9.4K 앞선 T1이 바론 주변에서 싸움을 열지만 젠지가 역공해 한타 승리 (상세: 05_제작스크립트/해설대본_2장면.md)
// audio: 장면별 AI 해설 (ElevenLabs v4 · SK 음성, 2026.11.29). 만드는 법: 05_제작스크립트/make_experiment_audio.py
//   해설은 영상 시작 1~2초 안에 나오고 끝까지 이어지게 만든다.
export const STIMULI = {
  // A는 바론 스틸(16.9초) 뒤 반응 대사가 끝날 시간을 주려고 572.5초까지 (571~576초 사이 편집 컷 없음 확인)
  A: { youtube: 'oKX2JnXumc0', start: 547, end: 572.5, source: '2026.05.16 T1 vs Gen.G 2세트',
       audio: { neutral: 'media/A_neutral.mp3', t1: 'media/A_t1.mp3', geng: 'media/A_geng.mp3' } },
  // B는 424.5~425초 사이에 하이라이트 편집 컷(24:43 → 27:02)이 있어 그 전인 424.3초에 끊는다
  B: { youtube: '3d75R9puc6E', start: 397, end: 424.3, source: '2026.05.16 T1 vs Gen.G 3세트',
       audio: { neutral: 'media/B_neutral.mp3', t1: 'media/B_t1.mp3', geng: 'media/B_geng.mp3' } },
};
// 장면별 내용 확인 문항 (주의해서 봤는지 확인)
export const SCENE_CHECK = {
  A: { q: '이 장면에서 바론을 가져간 팀은?', options: ['T1', '젠지', '잘 모르겠다'], answer: 'T1' },
  B: { q: '이 장면에서 한타를 이긴 팀은?', options: ['T1', '젠지', '잘 모르겠다'], answer: '젠지' },
};

// 영상 위 문구: 집단 A는 'AI 해설'만, 집단 B는 아래처럼 관점까지 (모양·색·위치는 같음)
export const LABELS = { neutral: 'AI 해설 · 중립 관점', t1: 'AI 해설 · T1 팬 관점', geng: 'AI 해설 · 젠지 팬 관점' };

// 장면·해설 순서 4가지 (역균형화). mine = 응원 팀 관점 해설
export const ORDERS = {
  1: [['A', 'neutral'], ['B', 'mine']],
  2: [['A', 'mine'], ['B', 'neutral']],
  3: [['B', 'neutral'], ['A', 'mine']],
  4: [['B', 'mine'], ['A', 'neutral']],
};

// 팬 확인 문항
export const FAN_CHECK = {
  t1: { q: '2026 시즌 T1의 미드라이너는?', options: ['Faker', 'Chovy', 'Zeka', 'ShowMaker'], answer: 'Faker' },
  geng: { q: '2026 시즌 젠지의 미드라이너는?', options: ['Faker', 'Chovy', 'Zeka', 'ShowMaker'], answer: 'Chovy' },
  other: { q: '2026 시즌 T1의 미드라이너는?', options: ['Faker', 'Chovy', 'Zeka', 'ShowMaker'], answer: 'Faker' },
};
