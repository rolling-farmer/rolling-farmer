// 굴러라 농부 — 설정값. 튜닝은 대부분 여기서.
window.G = window.G || {};

G.CFG = {
  // 세로 화면 (모바일 세로 기준). 맨 아래 24px은 농부 패널.
  W: 144,
  H: 296,
  PANEL_Y: 272,

  // 울타리 안쪽 경기장 경계
  L: 11, R: 133, T: 29, B: 257,
  // 적·연못·작물을 놓는 가로 범위 = 원래 경기장. 화면이 넓어 울타리가 밖으로 밀려도(game.js growField) 판 배치는 그대로
  PL: 11, PR: 133, PT: 29,
  STEAL_Y: 214,          // 적이 이 선을 넘으면 호박을 뺏긴다
  FARMER_X: 72,          // 농부 출발 자리
  FARMER_Y: 225,
  LIFE_Y: 246,           // 목숨 호박 3개 자리
  LIFE_XS: [28, 72, 116],

  MAX_HP: 3,

  // 발사
  MAX_PULL: 64,          // 고무줄이 늘어나는 끝 (논리 px). 42 였을 땐 폰에서 조금만 당겨도 최대라 손맛이 없었다
  MIN_PULL: 12,          // 이보다 짧게 당기면 취소 = 손가락 쪽 고리 가운데 취소 칸의 반지름 (6 이었을 땐 너무 작아 못 맞췄다)
  // 힘은 세 칸 (살살 · 보통 · 세게): 당긴 거리가 at 을 넘으면 그 칸 힘으로 딱 바뀐다 — 칸이 바뀔 때마다 '끽' 소리·떨림·웅크림.
  // 이어지는 힘이었을 땐 금방 차고 살살/세게를 일부러 고르기 어려웠다(사용자). 첫 칸 at 은 MIN_PULL 과 같아야 한다
  // 세게 칸은 60 — 이어지는 힘 땐 52 쯤에서 이미 거의 최대라 '금방 찬다'는 말을 들었다
  POWER_TIERS: [{ at: 12, power: 0.2 }, { at: 36, power: 0.55 }, { at: 60, power: 1 }],
  TIER_BACK: 4,          // 되돌릴 때는 이만큼 더 와야 아래 칸으로 (경계에서 칸이 깜빡이지 않게)
  // 손 뗄 때 떨림: 손가락이 화면에서 떨어지며 살짝 밀려 방향이 틀어지는 것 — 떼기 전 RELEASE_MS 동안 RELEASE_TURN(라디안)·
  // RELEASE_LEN 안쪽으로만 움직였으면 그 전에 잡고 있던 방향·힘으로 쏜다 (2026-12-17 사용자: 조준선대로 쐈는데 다르게 간다)
  RELEASE_MS: 80, RELEASE_TURN: 0.15, RELEASE_LEN: 8,
  // 당기기 자리: 농부가 위로 올라가 있어도 엄지가 닿는 화면 아래에 희미한 고리 (어디서 당겨도 되지만, 농부를 잡아야 할 것 같아서)
  PAD_X: 72,
  PAD_Y: 206,
  PAD_SHOW_DIST: 44,     // 농부가 이만큼 멀리 있을 때만 보인다
  MAX_SPEED: 350,
  // 빠르게 구를 때는 화면 속 시간을 늦춰서 눈으로 따라가게 (튕기는 길·맞는 세기는 그대로, 보이는 빠르기만)
  // 눈에 보이는 빠르기 = PACE_FROM 까지는 그대로, 그 위로는 PACE_RATE 만큼만 늘어남 → 350 이면 눈에는 100 + 250×0.3 = 175
  PACE_FROM: 100,
  PACE_RATE: 0.3,

  // 물리
  FARMER_R: 6,
  // 끝까지 당기면 약 206px(경기장 세로 228의 0.9배)를 간다. 0.9/34 였을 땐 290 — 한 번에 판을 1.3번 가로질러서
  // 튕겨 돌아오는 길을 읽을 수 없었고, 좁은 판이 더 좁게 느껴졌다
  FRICTION_K: 1.2,       // 속도 비례 감속 (/s)
  FRICTION_C: 56,        // 고정 감속 (px/s²) — 크면 끝자락이 질질 끌지 않고 딱 멈춘다
  // 적·소는 농부 마찰을 줄일 때 같이 줄여서 맞고 날아가는 거리는 예전(0.9/34 × 1.9, × 1.3)과 같게 — 날아가 부딪히는 맛은 그대로
  ENEMY_FRICTION_MULT: 1.42,
  COW_FRICTION_MULT: 1.0,
  POND_FRICTION_MULT: 6,  // 적만 (농부는 빠르면 풍덩 — 호박 하나, 느리면 가장자리에서 휘청)
  POND_SINK_IN: 3,       // 연못 가장자리에서 이만큼 안쪽으로 들어가면 빠진다
  TEETER_SPEED: 70,      // 이보다 느리게 연못에 닿으면 빠지지 않고 가장자리에서 휘청 멈춘다 (남은 거리 20px 남짓)
  E_WALL: 0.85,
  E_ENEMY: 0.92,         // 농부↔적 반발
  E_ENEMY_ENEMY: 0.8,
  E_SHEEP: 1.3,          // 양은 핀볼 범퍼: 부딪히면 더 빠르게 튕겨 낸다
  // 두목 방패가 막는 앞쪽: 농부가 두목 바로 아래 ±41° 안에서 오면 '방패!'. 0.5(±60°)였을 땐 위 울타리에 튕겨 뒤통수를 칠 수 있었는데
  // 한 발이 짧아져서 그 길이 거의 없어졌다 → 옆구리를 조금 더 넓게
  SHIELD_FRONT: 0.75,
  // 쿠션: 농부가 울타리·바위·수정에 세게(벽 쪽 빠르기 CUSHION_MIN 이상) 튕기면 힘을 잃지 않고 오히려 빨라지고(× CUSHION_E),
  // 튕긴 수만큼(최대 CUSHION_MAX) 다음에 맞는 몬스터에게 데미지 + (맞히면 다시 0). 2026-12-16 사용자: "벽에 튕기면 더 세고 빠르게"
  CUSHION_E: 1.15,
  CUSHION_MIN: 60,
  CUSHION_MAX: 3,
  HEAVY_HIT_SPEED: 180,  // 이 속도 이상으로 들이받으면 +1 데미지 (끝까지 당기면 약 120px 안쪽 — 230 이던 때와 같은 거리)
  // 적끼리 이 속도 이상으로 부딪히면 둘 다 CLASH_DMG (알까기). 80·벽꿍 100 으로 낮춰 보니 생각 없이 찔러도 박치기가 나서
  // 곧게 찌르는 봇 판당 발수가 12.3 → 11.3 으로 줄었다(판이 짧아짐). 문턱은 그대로 두고 데미지만 2 로 — 11.8발
  CLASH_SPEED: 140,
  CLASH_DMG: 2,          // 연쇄가 핵심 재미 — 찌르기(1)보다 박치기·벽꿍이 더 아프다
  SLAM_DMG: 2,           // 벽꿍 데미지
  WALL_SLAM_SPEED: 120,  // 적이 이 속도 이상으로 울타리·바위·농부에 부딪히면 SLAM_DMG (벽꿍)
  COW_HIT_SPEED: 60,     // 소가 이 속도 이상으로 적과 부딪히면 데미지 (소는 무거워서 잘 안 빨라진다)
  STOP_SPEED: 10,
  PHYS_H: 1 / 480,       // 물리 한 걸음 (늦춘 시간 초). 조준선도 같은 걸음으로 미리 굴려서 실제와 같은 길
  LATE_ROLL: 2.0,        // 이 시간이 지나면 마찰이 점점 커져서 턴이 늘어지지 않게
  MAX_ROLL_TIME: 6,

  // 필살기
  GAUGE_START: 40,       // 스테이지 시작 시 게이지
  GAUGE_PER_HIT: 10,     // 한 번 때릴 때마다

  // 작물 바구니와 몬스터 골탕 (G.CROPS)
  BASKET: 2,             // 바구니 칸. 꽉 차면 다 익은 작물을 밟아도 못 담는다
  BURN_TURNS: 2,         // 불붙음: 몬스터 차례마다 1 데미지, 이만큼
  STUN_TURNS: 1,         // 찌릿: 이만큼 몬스터 차례에 못 움직인다
  // 어질어질: 내 차례 동안 방어선 쪽(아래)으로 이만큼 넘게 밀려 내려와 다음 걸음에 방어선을 넘을 몬스터는
  // 다음 몬스터 차례에 제자리 (두더지 빼고). 쳐서 튕긴 몬스터가 곧바로 밭을 서리하러 오는 게 억울했다(2026-12-17 사용자).
  // 밀려 내려온 몬스터를 다 멈추게 하면 찌르기 봇 승률이 2-8 55→80%, 2-10 75→85% 로 올라서 방어선 앞만
  DAZE_DROP: 6,
  ZAP_TARGETS: 3,        // 찌릿: 처음 맞은 몬스터 + 곁으로 옮아가며 둘까지
  ZAP_R: 22,             // 찌릿이 옮아가는 거리 (앞 몬스터 가운데 → 다음 몬스터 가장자리). 나란히 선 이웃(18 떨어짐)·대각선까지, 한 칸 건너는 못 간다
  BOOM_R: 30,
  // 화약 통: 농부가 닿거나 세게(KEG_HIT 이상) 날아온 몬스터·소가 부딪히면 쾅 — 둘레 KEG_R 안 몬스터에 KEG_DMG.
  // 폭발에 걸린 다른 통은 KEG_CHAIN 초 뒤에 따라 터진다 (연달아 펑펑). 농부는 통을 뚫고 지나간다
  KEG_R: 34, KEG_DMG: 2, KEG_HIT: 45, KEG_CHAIN: 0.18,
  // 비탈: 화살표가 흐르는 칸 안에서 구르는 것(농부·몬스터·소)을 화살표 쪽으로 SLOPE_A(px/s²)만큼 민다 → 길이 휜다.
  // 빠르기 SLOPE_MIN 아래는 안 밀고 SLOPE_MIN+60 까지 점점 세게 (거의 멈춘 공이 비탈에서 끝없이 구르지 않게)
  SLOPE_A: 820, SLOPE_MIN: 40,
  // 짚단(동굴은 나무 상자): 바위처럼 막는 벽인데 세게(HAY_HIT 이상) 맞으면 한 칸씩 부서진다 (체력 HAY_HP).
  // 농부가 마지막 한 칸을 세게 치면 부수며 그대로 뚫고 지나간다. 쿠션도 된다. 폭발에도 부서진다
  HAY_HP: 2, HAY_HIT: 45,
  // 개울(3장): 판을 가로지르는 물길 { y, 반폭 STREAM_HW, dir ±1 }. 구르는 농부는 물살 쪽으로 STREAM_A(px/s²)만큼 밀려 길이 휜다
  // (비탈처럼 빠르기 SLOPE_MIN 아래는 안 민다 — 조준선도 같은 식). 농부가 개울 안에서 멈추면 가까운 물가로 밀려 나온다(호박은 그대로).
  // 맞아서 4 넘게 빠르게 들어온 몬스터는 FLOAT_SPEED 로 떠내려가며 물에 선 몬스터를 쳐서 같이 보내고, 울타리 밑으로 나가면 풍덩(처치).
  // 걸어서 건너는 몬스터는 반쯤 잠긴 채 그냥 건넌다. 무거운 두목(noDrown)은 안 떠내려간다
  STREAM_HW: 8, STREAM_A: 900, FLOAT_SPEED: 95,
  // 독버섯: 판 위 버섯(독버섯+아기)이 SHROOM_MAX 면 더 안 틔운다. 아기 버섯은 SPROUT_GROW 차례 뒤 독버섯
  SHROOM_MAX: 6, SPROUT_GROW: 2,
  // 작은 두꺼비가 쓰러지며 뿜는 물: 둘레 SQUIRT_R 안 몬스터를 SQUIRT_PUSH / 무게 만큼 바깥으로 민다 (다치지는 않는다)
  SQUIRT_R: 28, SQUIRT_PUSH: 190,
  // 두꺼비 대왕: 내려앉을 때 둘레 TOAD_LAND_R 안 몬스터를 TOAD_SHOVE 만큼 밀어낸다. 땅 위에 TOAD_UP 차례 머문다. 작은 두꺼비는 TOAD_MINIONS 까지
  TOAD_LAND_R: 30, TOAD_SHOVE: 14, TOAD_UP: 2, TOAD_MINIONS: 3,
  // 두더지 굴 통로: 짝지은 구멍 둘. 농부가 TUNNEL_MIN 넘게 빠르게 구멍(HOLE_R 안)에 들어가면 TUNNEL_T 초 뒤
  // 짝 구멍에서 같은 쪽으로 튀어나온다 (빠르기 × TUNNEL_KEEP). 한 발에 TUNNEL_MAX 번까지
  HOLE_R: 6, TUNNEL_MIN: 30, TUNNEL_T: 0.22, TUNNEL_KEEP: 0.95, TUNNEL_MAX: 4,            // 쾅: 처음 부딪힌 자리 둘레
  BOOM_DMG: 2,
  // 감자: 처음 부딪힌 자리에서 알감자 SPUD_N 개가 농부가 오던 쪽으로 부채꼴(SPUD_FAN 라디안 간격)로 굴러 나간다.
  // 알감자는 몬스터마다 한 번 SPUD_DMG 로 치고, 울타리·바위에 튕기다가 느려지거나 SPUD_LIFE 초가 지나면 흙으로 돌아간다
  CHARGE_SPEED: 220, CHARGE_T: 1.2,   // 돌격 고블린: 맞으면 이 빠르기로 이 시간까지 곧게 내달린다 (CLASH_SPEED 보다 빨라 부딪히면 박치기)
  SPUD_N: 3, SPUD_FAN: 0.42, SPUD_SPEED: 240, SPUD_R: 3, SPUD_M: 0.7, SPUD_LIFE: 1.8, SPUD_DMG: 1,
  PULL_R: 44,            // 끌어모으기(빨간 무): 처음 부딪힌 자리 둘레 이만큼 안의 몬스터를
  PULL_T: 0.55,          //   이 시간 동안 무 쪽으로 끌어당긴다
  PULL_SPEED: 110,       //   끌려가는 가장 빠른 속도 (무거운 몬스터는 덜 끌린다)
  YANK_DMG: 1,           //   둘레 두더지는 땅 위로 뽑힌다 — 숨어 있었으면 뽑혀 나오며 이만큼 다치고, 이번 차례엔 못 숨는다
  BIG_R: 11,             // 왕 양배추(양배추): 이번 발은 농부가 큰 양배추 공 — 몸 반지름 6 → 이만큼
  BIG_M: 2.4,            //   무게 1 → 이만큼 (몬스터를 세게 밀어내고 잘 안 멈춘다)
  TICK_TIME: 0.6,        // 몬스터 차례 앞에 골탕(불·찌릿)이 듣는 걸 보여 주는 시간

  // 적 진군
  STEP: 18,              // 한 턴에 내려오는 거리 (14 → 18: 너무 쉽고 금방 끝난다고 해서 2026-12-15)
  ADVANCE_TIME: 0.45,
  BOSS_SUMMON_EVERY: 3,  // 두목이 부하를 부르는 턴 간격
};

// 컨셉: 농부는 몸으로 굴리고(필살기), 밭은 작물로 거든다(몬스터 골탕). 굴리며 거두고, 조준하며 쓴다.
// 필살기 = 농부의 구르기가 바뀌는 것 4종. 몬스터를 맞혀 게이지를 채우고, 조준할 때 아래 패널을 눌러 쓴다.
// '내 농장' 화면에서 하나를 장착해 간다 (새로 열리면 자동 장착).
// unlock = 이 스테이지를 깨면 열림 (0 = 처음부터). icon = 아이콘으로 쓸 이펙트 시트.
// desc 는 개발 메모 — 화면에는 이름·아이콘만 띄우고, 효과는 조준선 미리보기와 써 보는 것으로 알게 한다.
// (불꽃 질주는 당근 불붙이기로, 번개 튕김은 해바라기 찌릿으로 합쳤다)
G.SKILLS = {
  again:  { name: '한 번 더',  unlock: 0,  icon: 'Magic/Buff Up',
            desc: '멈춘 뒤 바로 한 번 더 굴러요. 그동안 적은 안 내려와요.' },
  quake:  { name: '땅울림',    unlock: 2,  icon: 'Explosions/Shockwave',
            desc: '멈추는 자리에 충격파! 주변 적에게 2 데미지.' },
  pierce: { name: '뚫고 가기', unlock: 6,  icon: 'Magic/Wind Gust',
            desc: '이번엔 적에게 막히지 않고 뚫고 지나가며 때려요.' },
  bloom:  { name: '풍년',      unlock: 10, icon: 'Pickups and UI/Item Glow',
            desc: '밭 작물이 전부 다 자라고, 뺏긴 호박 하나를 되찾아요.' },
};
G.SKILL_ORDER = ['again', 'quake', 'pierce', 'bloom'];

// 코인: 전투에서 벌어 꾸미기에 쓴다
G.COINS = {
  kill: 3,          // 적 한 마리
  boss: 30,         // 두목
  cage: 10,         // 닭장 구출
  clear: 30,        // 스테이지 클리어 (다시 깨도 받음)
  newStar: 20,      // 처음 받는 별 하나마다
  // 잘 쏜 한 발 (멈춘 자리에서 쏟아진다): 한 발에 3 HIT 부터 (HIT − 2) × 2, 쿠션으로 맞힐 때·풍덩마다 + 2
  shotHit: 2, shotTrick: 2,
};

// 꾸미기. price 0 = 처음부터 가진 것. chest: n = n장 별 상자에서만 나오는 것 (상점에서 못 삼, rewards.js)
// 색 ramp: 피부 [가장 어두운, 그늘, 기본], 옷 [그늘, 기본], 머리 [가장 어두운, 그늘, 기본, 밝은]
G.LOOK_PARTS = {
  hair: { label: '머리', items: [
    { id: 'shorthair',  name: '단정 머리',   price: 0 },
    { id: 'longhair',   name: '묶은 머리',   price: 0 },
    { id: 'bowlhair',   name: '바가지 머리', price: 0 },
    { id: 'curlyhair',  name: '곱슬 머리',   price: 120 },
    { id: 'spikeyhair', name: '삐죽 머리',   price: 120 },
    { id: 'mophair',    name: '덥수룩 머리', price: 120 },
    { id: 'none',       name: '민머리',      price: 50 },
  ] },
  hairColor: { label: '머리색', items: [
    { id: 'brown',  name: '갈색', price: 0,   ramp: ['#3e2731', '#623530', '#945542', '#b8754f'] },
    { id: 'black',  name: '검정', price: 0,   ramp: ['#211c2b', '#2c2638', '#3e3650', '#5c5470'] },
    { id: 'orange', name: '주황', price: 0,   ramp: ['#60362f', '#944526', '#e07317', '#f69345'] },
    { id: 'blond',  name: '금발', price: 80,  ramp: ['#6e4a1c', '#b07f28', '#e6be4c', '#f8e08a'] },
    { id: 'auburn', name: '밤색', price: 80,  ramp: ['#4a1f1f', '#7a2e26', '#a8452f', '#d0683e'] },
    { id: 'red',    name: '빨강', price: 100, ramp: ['#5a1424', '#a22633', '#e43b44', '#f2646a'] },
    { id: 'pink',   name: '분홍', price: 120, ramp: ['#7a2e52', '#b84a7a', '#f07aa8', '#ffb3cf'] },
    { id: 'blue',   name: '파랑', price: 150, ramp: ['#1f2e5e', '#2f4f9a', '#4a7ad8', '#8ab0f0'] },
    { id: 'green',  name: '초록', price: 150, ramp: ['#1f4a2a', '#2f7a3a', '#52b04a', '#9ad870'] },
    { id: 'silver', name: '은발', price: 200, ramp: ['#4e4e5e', '#7e7e90', '#bcbcca', '#eeeef6'] },
    { id: 'maple',  name: '단풍', chest: 3, ramp: ['#5d2c28', '#be4a2f', '#f77622', '#feae34'] },
  ] },
  skin: { label: '피부', items: [
    { id: 'base',   name: '',  price: 0, ramp: ['#bb6d53', '#c87f5b', '#e8ad7d'] },
    { id: 'light',  name: '',  price: 0, ramp: ['#c98668', '#e0a585', '#f7d3b2'] },
    { id: 'tan',    name: '',  price: 0, ramp: ['#8a4a32', '#a8603f', '#cf8a5c'] },
    { id: 'brown',  name: '',  price: 0, ramp: ['#5e3324', '#7a4430', '#a0664a'] },
    { id: 'deep',   name: '',  price: 0, ramp: ['#3e2219', '#55301f', '#74452f'] },
  ] },
  shirt: { label: '윗옷', items: [
    { id: 'red',    name: '빨강', price: 0,   ramp: ['#a51f33', '#e93245'] },
    { id: 'blue',   name: '파랑', price: 0,   ramp: ['#2a4f9e', '#3f7fe0'] },
    { id: 'green',  name: '초록', price: 0,   ramp: ['#2f7d32', '#52b947'] },
    { id: 'yellow', name: '노랑', price: 60,  ramp: ['#c98a10', '#f2c12e'] },
    { id: 'purple', name: '보라', price: 80,  ramp: ['#5a2a8a', '#8a4fd0'] },
    { id: 'pink',   name: '분홍', price: 80,  ramp: ['#c2456e', '#f27aa0'] },
    { id: 'white',  name: '흰색', price: 100, ramp: ['#9aa3b5', '#e8ecf2'] },
    { id: 'black',  name: '검정', price: 120, ramp: ['#24242f', '#3d3d50'] },
    { id: 'miner',  name: '광부 주황', chest: 2, ramp: ['#b5501a', '#f77622'] },
  ] },
  pants: { label: '멜빵', items: [
    { id: 'navy',   name: '남색', price: 0,  ramp: ['#252c43', '#374464'] },
    { id: 'denim',  name: '청',   price: 0,  ramp: ['#2d4f7c', '#4a78b0'] },
    { id: 'brown',  name: '갈색', price: 60, ramp: ['#4a2f22', '#6e4a33'] },
    { id: 'green',  name: '초록', price: 60, ramp: ['#2c4a2a', '#456b3a'] },
    { id: 'red',    name: '빨강', price: 80, ramp: ['#6e1f2a', '#9a2f3c'] },
    { id: 'gray',   name: '회색', price: 80, ramp: ['#3e4048', '#5d606b'] },
  ] },
  trail: { label: '구르기', items: [
    { id: 'dust',     name: '흙먼지',   price: 0 },
    { id: 'bubbles',  name: '비눗방울', price: 150, vfx: 'Ambient/Bubbles' },
    { id: 'leaves',   name: '나뭇잎',   price: 150, vfx: 'Ambient/Falling Leaves' },
    { id: 'sparkle',  name: '반짝반짝', price: 200, vfx: 'Ambient/Sparkles Ambient' },
    { id: 'ember',    name: '불씨',     price: 250, vfx: 'Fire/Ember Rise' },
    { id: 'firefly',  name: '반딧불',   price: 300, vfx: 'Ambient/Fireflies' },
    { id: 'spark',    name: '찌릿찌릿', price: 300, vfx: 'Lightning/Spark Trail' },
    { id: 'stars',    name: '별가루',   price: 350, vfx: 'Ambient/Stars Twinkle' },
    { id: 'coinspark', name: '코인 반짝', chest: 1, vfx: 'Pickups and UI/Coin Sparkle' },
  ] },
};
G.LOOK_ORDER = ['hair', 'hairColor', 'skin', 'shirt', 'pants', 'trail'];
G.DEFAULT_LOOK = { name: '', hair: 'shorthair', hairColor: 'brown', skin: 'base', shirt: 'red', pants: 'navy', trail: 'dust' };
// 똥 (내 농장 꾸미기): 한 글자 = 한 픽셀 (G.PIXEL_PAL). 세 겹 똬리, 끝이 오른쪽으로 말린다. 황금 똥은 같은 모양에 금빛
const POOP_ROWS = [
  '....kk.....',
  '...krBk....',
  '...kBBbk...',
  '..krrBBBk..',
  '.krBBBBBbk.',
  '.kbbbbbbbk.',
  'krrrBBBBBbk',
  'kBBBBBBBbbk',
  '.kkkkkkkkk.',
];
const GOLD_POOP_ROWS = POOP_ROWS.map((row, i) => (i === 1 ? '...kwyk....' : row.replace(/[rBb]/g, m => ({ r: 'Y', B: 'y', b: 'x' })[m])));
// 내 농장 꾸미기: 로비 마당 = 내 농장. 자리(spot)마다 하나씩 고른다 (자리 위치는 lobby.js).
// spr = 타일셋(16px) 안의 [x, y, w, h], art = 직접 찍은 그림 줄. 동물은 산 만큼 마당에 나오고(닭은 두 마리), 친구는 가진 동물 중 하나가 판에 따라간다.
G.FARM = {
  hut: { label: '집', chips: true, items: [
    { id: 'red',    name: '빨간 지붕', price: 0,   spr: [520, 552, 32, 56], ramp: ['#9e2835', '#e43b44', '#f6757a'] },
    { id: 'blue',   name: '파란 지붕', price: 200, spr: [520, 168, 32, 56], ramp: ['#124e89', '#0099db', '#2ce8f5'] },
    { id: 'green',  name: '초록 지붕', price: 200, spr: [520, 296, 32, 56], ramp: ['#265c42', '#3e8948', '#63c74d'] },
    { id: 'orange', name: '주황 지붕', price: 300, spr: [520, 424, 32, 56], ramp: ['#be4a2f', '#f77622', '#feae34'] },
    { id: 'purple', name: '보라 지붕', price: null, chest: 2, spr: [520, 680, 32, 56], ramp: ['#68386c', '#b55088', '#f6757a'] },
  ] },
  well: { label: '우물', items: [
    { id: 'stone', name: '돌 우물',   price: 150, spr: [598, 311, 20, 25] },
    { id: 'roof',  name: '지붕 우물', price: 300, spr: [646, 307, 20, 40] },
  ] },
  bush: { label: '덤불', items: [
    { id: 'berry',  name: '열매 덤불', price: 120, spr: [788, 54, 24, 21] },
    { id: 'orange', name: '귤 덤불',   price: 180, spr: [788, 86, 24, 21] },
    { id: 'round',  name: '동글 덤불', price: 80,  spr: [788, 22, 24, 21] },
  ] },
  flower: { label: '꽃', flat: true, items: [
    { id: 'red',   name: '빨간 꽃', price: 60, spr: [523, 33, 37, 12] },
    { id: 'blue',  name: '파란 꽃', price: 60, spr: [523, 17, 37, 12] },
    { id: 'wild',  name: '들꽃',    price: 60, spr: [523, 49, 51, 14] },
  ] },
  // 똥: 2026-12-18 사용자 "로비에서 구매하여 배치 가능한 물건으로 똥도". 보통 똥엔 파리가 붙어 날고, 황금 똥은 반짝인다
  poop: { label: '똥', items: [
    { id: 'plain', name: '똥',      price: 30,  art: POOP_ROWS, flies: true },
    { id: 'gold',  name: '황금 똥', price: 400, art: GOLD_POOP_ROWS, shine: true },
  ] },
  animal: { label: '동물', multi: true, items: [
    { id: 'chicken', name: '닭',   price: 0 },
    { id: 'sheep',   name: '양',   price: 0 },
    { id: 'pig',     name: '돼지', price: 300 },
    { id: 'cow',     name: '소',   price: 600 },
  ] },
};
G.FARM_ORDER = ['hut', 'well', 'bush', 'flower', 'poop', 'animal'];
G.DEFAULT_FARM = { hut: 'red', well: null, bush: null, flower: null, poop: null, animals: ['chicken', 'sheep'], buddy: 'chicken' };
G.farmItem = (spot, id) => G.FARM[spot].items.find(o => o.id === id) || null;

G.lookItem = (part, id) => G.LOOK_PARTS[part].items.find(o => o.id === id) || G.LOOK_PARTS[part].items[0];

// tip 은 개발 메모 — 게임 안에서는 설명하지 않고 처음 볼 때 머리 위에 "!" 만 띄운다
// desc 는 몬스터 도감 소개 쪽지 글 (잡은 뒤에만 보인다). 사전처럼 담백하게 '~한다' 말투, 의성어·'~요' 말투 없이. 두 문장 — 문장마다 한 줄(25자 안팎)로 끊어 보여 준다
G.ENEMY_DEFS = {
  goblin:   { sheet: 'goblin',   hp: 2, mass: 0.8, r: 6, steps: 1, tint: null,
              name: '고블린', desc: '밤마다 밭에 내려와 호박을 훔쳐 가는 고블린. 몸이 작아 두 번 맞으면 쓰러진다.', tip: '2대' },
  // charge: 맞고 살아남으면 맞은 쪽으로 CHARGE_SPEED 로 내달려(마찰 없이) 처음 닿는 몬스터를 들이받는다(박치기) — 울타리·바위면 벽꿍.
  // 2026-12-18 사용자: 하늘색 '파란 고블린'(체력 1, 두 칸) 대신 다른 색 + 기믹 보완 → 잿빛 돌격 고블린. 키는 판 기록 때문에 runner 그대로
  runner:   { sheet: 'goblin',   hp: 2, mass: 0.6, r: 6, steps: 2, tint: 'gray', charge: true,
              name: '돌격 고블린', desc: '한 차례에 두 칸씩 달려오는 잿빛 고블린. 맞으면 멈추지 않고 내달려 앞의 몬스터를 들이받는다.', tip: '맞으면 맞은 쪽으로 내달려 들이받아요' },
  skeleton: { sheet: 'skeleton', hp: 4, mass: 1.7, r: 6, steps: 1, tint: null,
              name: '해골', desc: '동굴 깊은 곳을 떠도는 해골. 무겁고 단단해서 잘 밀려나지 않는다.', tip: '무겁고 튼튼해요 (4대)' },
  bomber:   { sheet: 'skeleton', hp: 2, mass: 1.2, r: 6, steps: 1, tint: 'gold', explode: true,
              name: '폭탄 해골', desc: '화약을 품고 다니는 해골. 쓰러지면 터져서 둘레의 몬스터도 다친다.', tip: '죽으면 폭발해서 주변 적에게 2 데미지' },
  chief:    { sheet: 'goblin',   hp: 16, mass: 3.2, r: 11, steps: 1, tint: 'red', boss: true, scale: 2, noDrown: true, shield: true, minion: 'goblin',
              name: '고블린 두목', desc: '고블린 무리를 이끄는 두목. 앞은 나무 방패로 막지만 등 뒤는 비어 있다.', tip: '앞은 방패! 위로 돌아가서 뒤통수를 노려요' },
  gbomber:  { sheet: 'goblin',   hp: 2, mass: 1.0, r: 6, steps: 1, tint: 'orange', explode: true, carryBomb: true,
              name: '폭탄 고블린', desc: '폭탄을 머리에 이고 다니는 고블린. 쓰러지는 순간 폭탄이 터진다.', tip: '죽으면 폭발해서 주변 적에게 2 데미지 (1장용, 2장은 폭탄 해골)' },
  // art = monster-art.js 의 직접 찍은 그림 (sheet 대신)
  // 1장 슬라임. split: 2 데미지 이상(세게·불·폭발) 맞으면 작은 슬라임 둘로 갈라져 양옆으로 튄다.
  // bouncy: 약하게 맞으면 농부를 통 튕겨 낸다 (무거워서 잘 안 밀림)
  slime:    { art: 'slime', hp: 2, mass: 2, r: 6, steps: 1, split: true, bouncy: true,
              name: '슬라임', desc: '몸이 말랑한 젤리 몬스터. 약하게 맞으면 튕겨 내고, 세게 맞으면 둘로 갈라진다.', tip: '세게 치면 둘로 갈라져요. 약하게 치면 통 튕겨 나와요' },
  slimeS:   { art: 'slimeS', hp: 1, mass: 0.5, r: 4, steps: 1,
              name: '작은 슬라임', desc: '슬라임에서 갈라져 나온 작은 몸. 가벼워서 맞으면 멀리 날아간다.', tip: '1대, 가벼워서 멀리 날아가요' },
  // 2장 동굴
  // burrow: 땅속 턴(흙더미, 굴러도 지나감)과 땅 위 턴(구멍에 박혀 안 밀림)을 번갈아. 땅속에서 다른 작물 옆으로 파고 간다
  mole:     { art: 'mole', hp: 2, mass: 1000, r: 6, steps: 0, burrow: true, noDrown: true,
              name: '두더지 광부', desc: '안전모를 쓰고 굴을 파는 두더지. 고개를 내밀었을 때만 맞힐 수 있다.', tip: '나와 있을 때만 맞아요. 숨으면 다음 턴에 다른 작물 옆에서 튀어나와요' },
  // 2장 두목: 큰 두더지. 두더지처럼 숨었다 나왔다 하고(한 번에 한 칸씩만), 튀어나올 때 땅이 울리고 부하 두더지를 부른다
  moleBoss: { art: 'mole', hp: 14, mass: 1000, r: 10, steps: 0, burrow: true, noDrown: true, boss: true, scale: 2, minion: 'mole',
              name: '두더지 대장', desc: '두더지 광부들의 우두머리. 땅속을 옮겨 다니며 부하를 불러낸다.', tip: '나와 있을 때만 맞아요' },
  // 3장 개울가 (가을 들판). 그림은 나노바나나로 다듬어 격자로 읽은 것 (monster-art.js)
  // spore: 두 차례마다 곁 빈자리에 아기 버섯을 하나 틔운다 (판 위 버섯이 SHROOM_MAX 면 쉰다)
  toadstool: { art: 'mushroom', hp: 2, mass: 0.9, r: 6, steps: 1, spore: true,
               name: '독버섯', desc: '가을 들판을 걸어 다니며 포자를 뿌리는 버섯. 두 차례마다 곁에 아기 버섯을 틔운다.', tip: '두 턴마다 아기 버섯을 심어요' },
  // grow: 걷지 않고, SPROUT_GROW 차례 뒤 다 자라 독버섯이 된다
  sprout:    { art: 'mushroomBaby', hp: 1, mass: 0.5, r: 4, steps: 0, grow: true,
               name: '아기 버섯', desc: '독버섯 포자에서 돋은 어린 버섯. 걷지 못하고, 두 차례 뒤 독버섯이 된다.', tip: '두 턴 뒤 독버섯이 돼요' },
  // hop: 한 차례 웅크려 쉬고 다음 차례에 두 칸을 폴짝 (앞 몬스터도 넘는다). squirt: 쓰러지면 물을 뿜어 둘레 몬스터를 다치지 않게 밀어낸다
  // noDrown: 두꺼비라 헤엄친다 — 개울·연못에 빠뜨려 잡을 수 없다 (곧게 찔러 개울로만 보내면 안 되게)
  toadlet:   { art: 'toadlet', hp: 2, mass: 0.45, r: 5, steps: 0, hop: true, squirt: true, noDrown: true,
               name: '작은 두꺼비', desc: '두꺼비 대왕을 따르는 작은 두꺼비. 웅크렸다가 두 칸을 뛰고, 쓰러지면 물을 뿜는다.', tip: '웅크리면 다음 턴에 두 칸 폴짝' },
  // 3장 두목. pond: 판 위쪽 연못에 산다 — 연못 속에선 눈과 왕관만 보이고 맞지 않는다.
  // 연못 속 차례엔 떨어질 자리에 그림자 → 몬스터 차례에 뛰어올라 쿵(둘레 몬스터를 밀어낸다, 개울·연못으로 밀리면 풍덩)
  // → 땅 위 TOAD_UP 차례(이때만 맞는다) → 연못으로 돌아가며 작은 두꺼비를 부른다. 연못·개울로 밀려 들어가도 빠지지 않고 연못으로 숨는다
  toadKing:  { art: 'toad', hp: 14, mass: 3.5, r: 13, steps: 0, boss: true, noDrown: true, pond: true, minion: 'toadlet',
               name: '두꺼비 대왕', desc: '개울가 연못에 사는 두꺼비들의 왕. 뛰어올라 쿵 내려앉고, 연못에서 부하를 부른다.', tip: '땅 위에 있을 때만 맞아요' },
};

// 밭 위의 동물·물건
G.ANIMALS = {
  sheep: { r: 7 },            // 고정 범퍼
  cow:   { r: 8, mass: 2.6 }, // 밀려다니는 무거운 몸
  cage:  { r: 7, hp: 3 },     // 부수면 닭 구출
};

// 작물 = 몬스터 골탕. 다 자란(5단계) 작물을 굴러 밟으면 아래 패널 바구니(BASKET 칸)에 담기고,
// 조준할 때 바구니 칸을 눌러 쥐면 조준선이 미리 보여 주고, 그 발에 효과가 난다.
//   burn  이번 발에 부딪힌 몬스터에 불 — 몬스터 차례마다 1 데미지 (BURN_TURNS)
//   zap   처음 부딪힌 몬스터에서 바로 곁 몬스터로 둘까지 번개가 옮아가 1 데미지, 다음 몬스터 차례에 못 움직임 (ZAP_R)
//   boom  처음 부딪힌 자리에서 펑 (아무것도 안 맞으면 멈춘 자리)
//   big   이번 발은 농부가 큰 양배추 공 안에서 구른다 — 몸이 커서 여러 마리를 맞히고 세게 밀어낸다 (BIG_R, BIG_M)
//   pull  처음 부딪힌 자리에 큰 무가 쑥 솟아 둘레 몬스터를 한데 끌어모은다 (PULL_R) — 다음 발에 한꺼번에, 연못가면 풍덩.
//         둘레 두더지는 땅 위로 뽑혀(숨어 있었으면 YANK_DMG) 다음 몬스터 차례에 숨지 못한다 (숨은 두더지를 칠 길)
// (2026-12-16: 양배추 '미끌'은 알아보기 어렵고, 빨간 무 '폴짝'은 연못 판 전용이라 둘 다 바꿨다)
// label 은 머리 위 골탕 이름(짧게), icon = 머리 위·조준선 표시 그림 (game.js STATUS_ART)
// (밀 탄막은 호박 쾅과 겹쳐서 뺐다)
// desc = 채소 도감 소개 (사전 말투, 문장마다 한 줄)
G.CROPS = {
  carrot:    { name: '당근',    power: 'burn', label: '불붙이기', color: '#f77622',
               desc: '쥐고 구르면 농부 몸에 불이 붙는다. 부딪힌 몬스터는 두 차례 불에 타며 다친다.' },
  sunflower: { name: '해바라기', power: 'zap',  label: '찌릿',    color: '#fee761',
               desc: '처음 부딪힌 몬스터에 번개가 치고, 바로 곁의 몬스터로 두 번까지 옮아간다. 번개를 맞으면 한 차례 움직이지 못한다.' },
  pumpkin:   { name: '호박',    power: 'boom', label: '쾅',      color: '#ff6a2a',
               desc: '처음 부딪힌 자리에서 터져 둘레 몬스터가 다친다. 아무것도 못 맞히면 멈춘 자리에서 터진다.' },
  cabbage:   { name: '양배추',   power: 'big',  label: '왕 양배추', color: '#63c74d',
               desc: '쥐고 구르면 농부가 큰 양배추 공이 된다. 크고 무거워서 여러 마리를 세게 밀어낸다.' },
  radish:    { name: '빨간 무',  power: 'pull', label: '끌어모으기', color: '#e43b44',
               desc: '처음 부딪힌 자리로 둘레 몬스터를 끌어모은다. 숨은 두더지는 뽑혀 나오며 다치고, 둘레 두더지는 한 차례 숨지 못한다. 연못가에서 쓰면 몬스터가 물에 빠지기도 한다.' },
  // ch: 이 장부터 밭에 난다
  potato:    { name: '감자',    power: 'spud', label: '알감자',   color: '#e4a672', ch: 3,
               desc: '처음 부딪힌 자리에서 알감자 셋이 부채꼴로 굴러 나간다. 알감자는 몬스터를 치고 울타리에 튕긴다.' },
};
// 저절로 심는 작물 (ch 를 주면 그 장까지 나온 것만)
G.cropPool = ch => Object.keys(G.CROPS).filter(t => ch == null || (G.CROPS[t].ch || 1) <= ch);

// 웨이브마다 바뀌는 지면 (색과 이펙트로 미리 보여준다)
G.GROUNDS = {
  normal: { name: '보통 밭',      friction: 1.0,  desc: '' },
  slick:  { name: '비 온 뒤 밭',  friction: 0.55, desc: '잘 미끄러져요' },
  mud:    { name: '진흙밭',       friction: 1.4,  desc: '잘 안 굴러가요' },   // 1.7 은 짧아진 한 발에서 판 절반밖에 못 가서
};
