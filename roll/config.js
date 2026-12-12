// 굴러라 농부 — 설정값. 튜닝은 대부분 여기서.
window.G = window.G || {};

G.CFG = {
  // 세로 화면 (모바일 세로 기준)
  W: 144,
  H: 256,

  // 울타리 안쪽 경기장 경계
  L: 11, R: 133, T: 29, B: 241,
  STEAL_Y: 214,          // 적이 이 선을 넘으면 작물 도둑 (하트 -1)
  START: [72, 228],      // 첫 웨이브 농부 위치

  MAX_HP: 3,

  // 발사
  MAX_PULL: 42,          // 이만큼 당기면 최대 힘 (논리 px)
  MIN_PULL: 6,           // 이보다 짧게 당기면 취소
  MAX_SPEED: 350,

  // 물리
  FARMER_R: 6,
  FRICTION_K: 0.9,       // 속도 비례 감속 (/s)
  FRICTION_C: 34,        // 고정 감속 (px/s²)
  ENEMY_FRICTION_MULT: 1.9,
  POND_FRICTION_MULT: 6,
  E_WALL: 0.85,
  E_ENEMY: 0.92,         // 농부↔적 반발
  E_ENEMY_ENEMY: 0.8,
  HEAVY_HIT_SPEED: 230,  // 이 속도 이상으로 들이받으면 2 데미지
  CLASH_SPEED: 140,      // 적끼리 이 속도 이상으로 부딪히면 둘 다 1 데미지 (알까기)
  WALL_SLAM_SPEED: 120,  // 적이 이 속도 이상으로 울타리·바위에 부딪히면 1 데미지 (벽꿍)
  STOP_SPEED: 10,
  LATE_ROLL: 2.0,        // 이 시간이 지나면 마찰이 점점 커져서 턴이 늘어지지 않게
  MAX_ROLL_TIME: 6,

  // 적 진군
  STEP: 14,              // 한 턴에 내려오는 거리
  ADVANCE_TIME: 0.45,
};

G.ENEMY_DEFS = {
  goblin:   { sheet: 'goblin',   hp: 2, mass: 0.8, r: 6, steps: 1, tint: null,
              name: '고블린', tip: '2대' },
  runner:   { sheet: 'goblin',   hp: 1, mass: 0.6, r: 6, steps: 2, tint: 'blue',
              name: '파란 고블린', tip: '한 턴에 두 칸씩 내려와요' },
  skeleton: { sheet: 'skeleton', hp: 4, mass: 1.7, r: 6, steps: 1, tint: null,
              name: '해골', tip: '무겁고 튼튼해요 (4대)' },
  bomber:   { sheet: 'skeleton', hp: 2, mass: 1.2, r: 6, steps: 1, tint: 'gold', explode: true,
              name: '폭탄 해골', tip: '죽으면 폭발해서 주변 적에게 2 데미지' },
};

// 다 자란(5단계) 작물을 굴러서 밟으면 발동하는 능력
G.CROPS = {
  carrot:    { name: '당근',    power: 'fire',     label: '불덩이 (+1 데미지)', color: '#ff8a3d' },
  sunflower: { name: '해바라기', power: 'thunder',  label: '번개 3연쇄',        color: '#ffd84a' },
  pumpkin:   { name: '호박',    power: 'boom',     label: '대폭발',           color: '#ff6a2a' },
  wheat:     { name: '밀',      power: 'missiles', label: '사방 탄막',         color: '#e8e1a0' },
  cabbage:   { name: '양배추',   power: 'boost',    label: '재가속',           color: '#9be15d' },
};

// 웨이브마다 바뀌는 지면 (색과 이펙트로 미리 보여준다)
G.GROUNDS = {
  normal: { name: '보통 밭',      friction: 1.0,  desc: '' },
  slick:  { name: '비 온 뒤 밭',  friction: 0.55, desc: '잘 미끄러져요' },
  mud:    { name: '진흙밭',       friction: 1.7,  desc: '잘 안 굴러가요' },
};
