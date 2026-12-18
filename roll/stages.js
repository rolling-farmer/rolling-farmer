// 굴러라 농부 — 스테이지 데이터 (1장 · 텃밭, 2장 · 동굴, 3장 · 개울가)
//
// G.STAGES 는 장 구분 없이 한 줄 (저장의 별 기록 번호가 그대로 이어지게). 각 판의 ch = 몇 장.
// 화면에 보이는 번호는 G.stageLabel(i) → '2-1' 처럼 장 안에서 다시 센다.
//
// goal: clear(전멸) | rescue(닭장 전부 부수기) | boss(두목 쓰러뜨리기) | survive(N턴 버티기)
// 별 3개: ① 클리어 + stars: [②, ③] 조건. 없으면 ② 호박 지키기 ③ par발 안에 (survive는 kills마리 처치)
//   조건 t: safe(호박 안 뺏김) | shots(n발 안에) | kills(n마리) | harvest(다 자란 작물 n개 바구니에 거두기)
//          combo(한 번 굴러서 n마리 맞히기) | drown(연못에 n마리)
// 판 중에는 HUD 오른쪽 위 칩(아이콘+숫자), 설정 창, 결과 판넬에 조건이 보인다. 시작 전 설명 창은 없다.
//   (판 시작 배너에 판 이름과 목표 한 줄만 뜬다 — 별 ① 과 같은 말)
// cropTypes 이 판에 나오는 작물 종류 (자동 배치·새로 심기). 맨 앞이 이 판에서 처음 나오는 작물 — 자동 배치면 웨이브의 첫 다 익은 작물이 이것.
//   1장 앞쪽은 한 판에 새 작물 하나씩: 1-1 당근 → 1-2 호박 → 1-3 빨간 무 → 1-4 해바라기 → 1-5 양배추. 생략하면 전부
//
// waves[i] 웨이브 하나:
//   e      적 구성 { 종류: 마릿수 }
//   form   진형 row | cluster | vee | scatter | column | ring | boss
//   ground normal | slick | mud
//   ponds, rocks, crystals, crops, sheep, cows, cages  지형·동물 개수 (crops 생략 시 3~5개)
//          crystals = 수정 범퍼 (부딪힌 농부가 '팅!' 하고 다시 빨라진다, 2장)
//   kegs   화약 통 개수 (농부가 닿거나 세게 날아온 몬스터가 부딪히면 쾅, 둘레 통도 연달아)
//   hays   짚단 벽 줄 수 (셋이 가로로, 동굴은 나무 상자). 손 배치는 hay: [[x, y, 체력?]] — 체력 1 은 한 대면 부서진다
//   tunnels 두더지 굴 통로 짝 수 (한쪽 구멍에 굴러 들어가면 짝 구멍에서 같은 쪽으로 튀어나온다). 손 배치는 tunnels: [[x1, y1, x2, y2]]
//   slopes 비탈 칸 개수 (화살표 쪽으로 구르는 길이 휜다). 손 배치는 slopes: [[x, y, 너비, 높이, 'l'|'r'|'u'|'d']]
//   hp     종류별 체력 덮어쓰기 { chief: 18 }
//   hpUp   두목 말고 이 웨이브 적 모두 체력 +N (장 뒤쪽 판을 단단하게)
//   place  손으로 놓기 (있는 항목만 그대로, 없는 항목은 위 개수대로 자동)
//          e: [[종류, x, y, 체력?]], ponds: [[x, y, r]], rocks: [[x, y]], crystals: [[x, y]], kegs: [[x, y]], cage/sheep/cow: [[x, y, hp?]],
//          crops: [[종류, x, y, 단계 0~5]]   ※ 농부는 (72, 225)에서 출발, 곧게 위로 쏘면 x=72 줄을 지난다
//
// 새 기믹은 처음 나오는 판에서 '첫 발에 저절로 겪게' 놓는다 (마리오 1-1처럼):
//   1-1 왼쪽 호박 바로 위 고블린(체력 1)이 다음 차례에 넘어올 참 → 손가락이 그쪽으로 당겨 보인다 → 가는 길의 당근이 바구니로,
//       고블린은 한 방. 다음 차례에 손이 바구니 칸을 톡톡 → 쥐면 조준선이 불길
//       → 쏘면 맞은 고블린에 불이 붙고, 몬스터 차례마다 1 데미지
//   1-3 곧게 쏘면 빨간 무가 바구니로 → 연못 앞 고블린을 친다 (조금 약하게 쏘면 고블린이 연못에 풍덩)
//       → 무를 쥐고 연못가 고블린 무리에 쏘면 무가 쑥 솟아 둘레를 끌어모은다 (연못을 지나 끌려오면 풍덩)
//       (농부가 빠르게 연못에 들어가면 호박 하나를 잃고 물가로, 걸어 내려오던 적도 빠진다)
//   1-4 곧게 쏘면 약한 닭장이 부서지며 닭이 나온다 → 위 카운터가 1/2
//   1-7 세게 곧게 쏘면 슬라임이 둘로 갈라져 양옆 고블린을 친다 (약하게 쏘면 통 튕겨 나옴)
//   1-10 곧게 쏘면 고블린 사이의 폭탄 고블린이 터져 한꺼번에 날아간다
//   2-1 곧게 쏘면 땅속 두더지 흙더미를 그냥 지나쳐 뒤의 해골을 친다 → 적 턴에 두더지가 당근 옆으로 튀어나온다
//   2-4 곧게 쏘면 수정에 비스듬히 맞고 '팅!' 다시 빨라져 왼쪽 해골들로 튕겨 간다
// spawn  rescue·survive에서 적이 다 없어지거나 spawnEvery턴마다 위에서 새로 나오는 줄
//
// 배치는 스테이지마다 고정 시드 → 같은 스테이지는 늘 같은 판.
window.G = window.G || {};

G.CHAPTERS = [
  { n: 1, name: '텃밭' },
  { n: 2, name: '동굴' },
  { n: 3, name: '개울가' },
];

const CH1 = [
  // 첫 차례부터 왼쪽 호박 바로 위에 고블린 하나 — 이번에 못 막으면 다음 몬스터 차례에 호박을 들고 달아난다.
  // 방어선 깜빡임·호박 떨림·'호박을 지켜라!' 와 함께 손가락이 그쪽으로 당겨 보이고, 가는 길에 다 익은 당근을 밟는다
  { name: '첫 서리', goal: 'clear', par: 3, tutorial: true, cropTypes: ['carrot'],
    waves: [{ place: {
      e: [['goblin', 30, 200, 1], ['goblin', 72, 138], ['goblin', 104, 92]],
      crops: [['carrot', 52, 212, 5]],
    } }] },

  { name: '옹기종기', goal: 'clear', par: 7, stars: [{ t: 'combo', n: 3 }, { t: 'shots', n: 7 }], cropTypes: ['pumpkin', 'carrot'],
    waves: [{ e: { goblin: 7 }, form: 'cluster', crops: 3 }] },

  { name: '연못가', goal: 'clear', par: 8, stars: [{ t: 'drown', n: 1 }, { t: 'shots', n: 8 }], cropTypes: ['radish', 'carrot', 'pumpkin'],
    waves: [{ place: {
      e: [['goblin', 72, 172], ['goblin', 72, 92], ['goblin', 50, 70], ['goblin', 98, 72], ['goblin', 34, 110], ['goblin', 110, 112]],
      ponds: [[72, 146, 13], [72, 50, 12]],
      crops: [['radish', 72, 200, 5], ['carrot', 114, 176, 2], ['pumpkin', 30, 176, 1]],
    } }] },

  { name: '닭장 털이', goal: 'rescue', par: 5, spawn: { goblin: 4 }, cropTypes: ['sunflower', 'carrot', 'pumpkin', 'radish'],
    waves: [{ place: {
      e: [['goblin', 32, 96], ['goblin', 56, 100], ['goblin', 88, 100], ['goblin', 112, 96]],
      cage: [[72, 150, 1], [110, 62]],
      crops: [['sunflower', 100, 182, 5], ['pumpkin', 30, 150, 2], ['carrot', 44, 196, 3]],
    } }] },

  // 2026-12-17 연쇄 잣대: 첫 웨이브를 뭉치고(cluster) 바위 둘 — 박치기·벽꿍 자리가 늘어 연쇄 봇이 찌르기 봇보다 2발 빠르다
  { name: '날쌘 녀석들', goal: 'clear', par: 12, stars: [{ t: 'harvest', n: 2 }, { t: 'shots', n: 12 }], cropTypes: ['cabbage', 'carrot', 'sunflower', 'pumpkin', 'radish'],
    waves: [
      { e: { goblin: 4, runner: 2 }, form: 'cluster', sheep: 1, rocks: 2, hpUp: 1 },
      // 비탈이 처음 나오는 웨이브: 곧게 쏘면 가운데 비탈에서 오른쪽으로 휘어 오른쪽 무리를 친다 (조준선도 휘어 보인다)
      { place: {
        e: [['runner', 102, 86], ['goblin', 118, 70], ['goblin', 94, 62], ['runner', 38, 72], ['goblin', 26, 92], ['goblin', 50, 52]],
        slopes: [[30, 112, 84, 36, 'r']],
        sheep: [[30, 168]], rocks: [[116, 160]],
        crops: [['carrot', 22, 198, 5], ['sunflower', 120, 192, 3], ['cabbage', 74, 172, 1]],
      } },
    ] },

  { name: '두목 등장', goal: 'boss', par: 12,   // 부하 고블린 체력 3 — 찌르면 16발, 부하끼리 박치기시키면 11발
    waves: [{ e: { chief: 1, goblin: 3 }, form: 'boss', rocks: 2, crops: 4, hpUp: 1 }] },

  { name: '말랑말랑', goal: 'clear', par: 15, stars: [{ t: 'combo', n: 3 }, { t: 'shots', n: 15 }],
    waves: [
      { place: {
        e: [['slime', 72, 136], ['goblin', 46, 128], ['goblin', 98, 128], ['slime', 36, 82], ['goblin', 96, 78]],
        cow: [[34, 152]],
        crops: [['carrot', 22, 186, 5], ['pumpkin', 112, 170, 2], ['sunflower', 118, 120, 1]],
      }, hp: { goblin: 1 } },
      { e: { slime: 2, goblin: 4, runner: 2 }, form: 'column', cows: 1, rocks: 1, hpUp: 1 },
    ] },

  { name: '비 오는 날', goal: 'survive', turns: 10, kills: 11, spawnEvery: 2, spawn: { goblin: 2, runner: 2 },
    waves: [{ e: { goblin: 4 }, form: 'row', ground: 'slick', sheep: 1 }] },

  { name: '진흙탕 구출', goal: 'rescue', par: 13, stars: [{ t: 'harvest', n: 2 }, { t: 'shots', n: 13 }], spawn: { goblin: 3, runner: 1 },
    // 짚단이 처음 나오는 판: 닭장마다 짚단이 막고 있다. 곧게 쏘면 가운데 헌 짚단을 부수고 뚫고 지나가 뒤 닭장을 친다
    waves: [{ ground: 'mud', place: {
      e: [['goblin', 40, 52], ['goblin', 104, 48], ['goblin', 60, 34], ['goblin', 88, 30], ['runner', 120, 36]],
      cage: [[72, 96, 2], [26, 78], [118, 74]],
      hay: [[60, 120], [72, 120, 1], [84, 120], [26, 98], [40, 92], [104, 90], [118, 94]],
      sheep: [[110, 160]],
      crops: [['carrot', 28, 190, 5], ['cabbage', 118, 196, 3], ['sunflower', 50, 160, 2]],
    } }] },

  { name: '펑!', goal: 'clear', par: 10, stars: [{ t: 'combo', n: 4 }, { t: 'shots', n: 10 }],
    waves: [
      { place: {
        e: [['gbomber', 72, 104], ['goblin', 57, 95], ['goblin', 87, 95], ['goblin', 58, 120], ['goblin', 86, 120],
            ['gbomber', 108, 66]],
        ponds: [[28, 96, 12]],
        crops: [['cabbage', 110, 176, 5], ['pumpkin', 34, 160, 3], ['radish', 72, 196, 5]],
      }, hp: { gbomber: 1 } },
      { e: { slime: 2, gbomber: 2, goblin: 3 }, form: 'cluster', rocks: 3, hpUp: 2 },   // 뭉치고 바위 셋 — 연쇄면 9발, 찌르면 12발
    ] },

  // 화약 통이 처음 나오는 판: 곧게 쏘면 몬스터 무리 한가운데 통을 지나며 쾅 (조준선에 폭발 고리가 먼저 보인다).
  // 양옆 통은 나중에 내려오는 몬스터를 기다린다
  { name: '버텨라', goal: 'survive', turns: 12, kills: 16, spawnEvery: 2, spawn: { goblin: 2, slime: 1, runner: 1 },
    waves: [{ place: {
      e: [['goblin', 52, 94], ['goblin', 92, 94], ['goblin', 60, 74], ['goblin', 84, 74], ['slime', 26, 72], ['slime', 118, 72]],
      kegs: [[72, 104], [24, 132], [120, 128]],
      cow: [[106, 170]],
      crops: [['carrot', 30, 186, 5], ['pumpkin', 118, 196, 2], ['sunflower', 60, 150, 1]],
    }, hpUp: 1 }] },

  { name: '두목의 복수', goal: 'boss', par: 17,
    waves: [
      // 뭉치고 바위 둘씩 — 찌르기 봇은 다섯 판에 한 번 지고, 연쇄 봇은 다 이긴다
      { e: { goblin: 5, slime: 2 }, form: 'cluster', sheep: 1, slopes: 1, rocks: 2, hpUp: 1 },
      { e: { chief: 1, slime: 2 }, form: 'boss', cows: 1, kegs: 2, rocks: 2, hp: { chief: 17 }, hpUp: 1 },   // 폭발은 방패를 안 가린다
    ] },
];

// 2장 동굴: 해골·두더지 같은 동굴 몬스터만 (고블린 없음). 처음 나오는 두더지·수정은 손으로 놓는다.
// 2-6·2-12 두목은 두더지 대장.
const CH2 = [
  { name: '두더지 굴', goal: 'clear', par: 5,
    waves: [{ place: {
      e: [['mole', 72, 150], ['skeleton', 72, 92], ['skeleton', 36, 112]],
      crops: [['carrot', 102, 180, 3], ['sunflower', 30, 150, 5], ['cabbage', 112, 70, 1]],
    }, hp: { skeleton: 3 } }] },

  { name: '뼈다귀 갱도', goal: 'clear', par: 16,
    waves: [
      { e: { mole: 2, skeleton: 4 }, form: 'row', crops: 5, kegs: 1, hp: { skeleton: 3 }, hpUp: 1 },   // 통이 생겨 짧아진 만큼 해골 +1, 연쇄 잣대로 또 +1
      { e: { mole: 2, skeleton: 2, bomber: 2 }, form: 'scatter', crops: 5, ponds: 1, hpUp: 1 },
    ] },

  { name: '갱도 구출', goal: 'rescue', par: 9, spawn: { mole: 1, skeleton: 2 },
    waves: [{ e: { mole: 2, skeleton: 3 }, form: 'scatter', cages: 2, hays: 1, crops: 5 }] },

  { name: '수정 동굴', goal: 'clear', par: 6,
    waves: [{ place: {
      e: [['skeleton', 30, 112], ['skeleton', 44, 74], ['mole', 100, 96]],
      crystals: [[82, 150], [22, 60]],
      crops: [['carrot', 112, 176, 1], ['sunflower', 106, 130, 3], ['pumpkin', 30, 160, 5]],
    }, hp: { skeleton: 3 } }] },

  { name: '펑펑 갱도', goal: 'clear', par: 13,
    waves: [
      { e: { bomber: 1, skeleton: 5 }, form: 'cluster', crystals: 2, crops: 4, hp: { skeleton: 3 }, hpUp: 1 },
      { e: { bomber: 2, mole: 1, skeleton: 2 }, form: 'scatter', crystals: 1, ponds: 1, tunnels: 1, crops: 5, hpUp: 1 },
    ] },

  { name: '두더지 대장', goal: 'boss', par: 15,   // 해골 체력 4 — 찌르기 봇 65%, 연쇄 봇 90%
    waves: [{ e: { moleBoss: 1, skeleton: 3 }, form: 'boss', crystals: 2, crops: 5, hp: { skeleton: 3 }, hpUp: 1 }] },

  { name: '무너지는 갱도', goal: 'survive', turns: 10, kills: 8, spawnEvery: 2, spawn: { skeleton: 2, mole: 1 },
    waves: [{ e: { skeleton: 4, mole: 1 }, form: 'row', rocks: 1, kegs: 2, crops: 5 }] },

  { name: '진흙 구출', goal: 'rescue', par: 11, stars: [{ t: 'harvest', n: 2 }, { t: 'shots', n: 11 }], spawn: { mole: 1, skeleton: 2 },
    waves: [{ e: { mole: 2, skeleton: 3 }, form: 'scatter', ground: 'mud', cages: 3, crystals: 1, hays: 1, crops: 5, hpUp: 1 }] },   // 찌르기 60% · 연쇄 85%

  { name: '수정 미로', goal: 'clear', par: 9, stars: [{ t: 'combo', n: 3 }, { t: 'shots', n: 9 }],
    waves: [{ e: { skeleton: 3, bomber: 1, mole: 2 }, form: 'ring', crystals: 4, crops: 5 }] },

  { name: '뼈무덤', goal: 'clear', par: 20,
    waves: [
      // 두더지 굴 통로가 처음 나오는 웨이브: 곧게 쏘면 아래 구멍으로 들어가 해골 줄 뒤(위) 구멍에서 튀어나오고,
      // 위 울타리에 튕겨(쿠션) 해골을 뒤에서 친다. 조준선도 구멍을 건너뛰어 보여 준다
      { place: {
        e: [['skeleton', 32, 74], ['skeleton', 52, 76], ['skeleton', 72, 78], ['skeleton', 92, 76], ['skeleton', 112, 74]],
        tunnels: [[72, 158, 102, 36]],
        crystals: [[24, 130]], rocks: [[120, 138]],
        crops: [['carrot', 30, 190, 5], ['pumpkin', 116, 184, 2], ['sunflower', 100, 116, 1]],
      } },
      { e: { bomber: 2, skeleton: 3 }, form: 'cluster', crystals: 2 },
      { e: { skeleton: 4, mole: 2 }, form: 'scatter', ground: 'mud', crystals: 1, kegs: 2, hpUp: 1 },
    ] },

  { name: '버텨라 갱도', goal: 'survive', turns: 12, kills: 8, spawnEvery: 2, spawn: { skeleton: 2, bomber: 1, mole: 1 },
    waves: [{ e: { skeleton: 4, mole: 2 }, form: 'row', crystals: 2, slopes: 1, crops: 5, hpUp: 1 }] },

  { name: '대장의 복수', goal: 'boss', par: 22,
    waves: [
      { e: { skeleton: 4, mole: 2 }, form: 'row', crystals: 1, slopes: 1, crops: 5 },
      { e: { moleBoss: 1, bomber: 2 }, form: 'boss', crystals: 2, tunnels: 1, crops: 5, hp: { moleBoss: 14 } },
    ] },
];

// 3장 개울가 (가을 들판): 밭을 가로지르는 개울(streams), 작은 두꺼비·독버섯, 두목 두꺼비 대왕. 1장 몬스터가 다시 나온다 (동굴 몬스터는 없음)
//   streams: [[y, dir]] 웨이브마다 물길 (dir 1 = 오른쪽으로 흐름)
const CH3 = [
  // 개울이 처음 나오는 판: 곧게 쏘면 개울에 선 고블린을 쳐서 물에 빠뜨리고, 떠내려가며 옆 고블린까지 데려간다.
  // 개울을 건너는 길은 물살 쪽으로 휜다 (조준선도 휘어 보인다)
  // 물에 선 고블린은 체력 3 — 세게 쳐도 한 방에 안 쓰러지고 떠내려가는 걸 보게
  { name: '개울 건너기', goal: 'clear', par: 11, stars: [{ t: 'drown', n: 3 }, { t: 'shots', n: 11 }],
    waves: [{ streams: [[118, 1]], place: {
      e: [['goblin', 72, 118, 3], ['goblin', 98, 118, 3], ['goblin', 30, 118, 3], ['goblin', 44, 70], ['goblin', 72, 58], ['goblin', 102, 74]],
      crops: [['carrot', 30, 190, 5], ['pumpkin', 112, 186, 2], ['sunflower', 52, 150, 1]],
    } },
    { e: { goblin: 4, runner: 1 }, form: 'row', crops: 3, streams: [[96, 1]] }] },

  // 작은 두꺼비가 처음 나오는 판: 곧게 쏘면 앞의 작은 두꺼비(체력 1)가 쓰러지며 물을 뿜어, 개울에 선 고블린 둘을 물살로 밀어 보낸다.
  // 웅크린 두꺼비는 다음 차례에 두 칸을 뛴다
  { name: '폴짝폴짝', goal: 'clear', par: 12, stars: [{ t: 'drown', n: 3 }, { t: 'shots', n: 12 }],
    waves: [{ streams: [[100, -1]], place: {
      e: [['toadlet', 72, 130, 1], ['goblin', 58, 100, 3], ['goblin', 86, 100, 3], ['toadlet', 30, 74], ['toadlet', 112, 80], ['goblin', 72, 56]],
      crops: [['sunflower', 110, 180, 5], ['carrot', 30, 160, 2], ['pumpkin', 96, 140, 1]],
    } },
    { e: { toadlet: 3, goblin: 3, slime: 1 }, form: 'scatter', crops: 3, streams: [[112, -1]], hpUp: 1 }] },

  // 독버섯이 처음 나오는 판: 곧게 쏘면 아기 버섯(체력 1)을 줄줄이 쓸고 독버섯까지 닿는다. 놔두면 두 차례마다 아기가 돋고 자란다
  { name: '독버섯 밭', goal: 'clear', par: 9, stars: [{ t: 'combo', n: 3 }, { t: 'shots', n: 9 }],
    waves: [{ streams: [[56, 1]], place: {
      e: [['sprout', 72, 116], ['sprout', 56, 106], ['sprout', 88, 106], ['toadstool', 72, 92], ['toadstool', 28, 76], ['goblin', 110, 72], ['goblin', 96, 40]],
      crops: [['potato', 30, 186, 5], ['radish', 114, 176, 2], ['carrot', 100, 136, 1]],   // 감자가 처음 나오는 판
    } }] },

  { name: '개울가 구출', goal: 'rescue', par: 12, spawn: { goblin: 2, toadlet: 1 },
    waves: [{ e: { goblin: 4, toadlet: 2, toadstool: 1 }, form: 'scatter', cages: 3, crops: 4, streams: [[96, -1]], hpUp: 1 }] },

  { name: '단풍 들판', goal: 'clear', par: 20, stars: [{ t: 'drown', n: 3 }, { t: 'shots', n: 20 }],
    waves: [
      { e: { goblin: 5, runner: 2, toadstool: 2 }, form: 'cluster', rocks: 1, kegs: 1, streams: [[150, 1]], hpUp: 1 },
      { e: { toadlet: 4, slime: 2, goblin: 3 }, form: 'row', sheep: 1, streams: [[150, -1]], hpUp: 2 },
    ] },

  // 두목: 위쪽 연못에 숨은 두꺼비 대왕. 그림자 자리로 뛰어올라 쿵 → 땅 위 두 차례만 맞는다 → 연못으로 돌아가며 작은 두꺼비를 부른다.
  // 연못은 위 귀퉁이 — 가운데 두면 대왕을 친 농부가 그대로 연못에 빠져 호박을 너무 자주 잃었다(봇 한 판에 셋까지)
  { name: '두꺼비 대왕', goal: 'boss', par: 16,
    waves: [{ streams: [[140, 1]], place: {
      e: [['toadKing', 34, 48], ['goblin', 40, 96], ['goblin', 104, 96], ['toadlet', 56, 116], ['toadlet', 90, 116], ['runner', 72, 70], ['runner', 120, 80]],
      ponds: [[34, 48, 15]],
      crops: [['carrot', 28, 186, 5], ['pumpkin', 116, 190, 3], ['cabbage', 72, 172, 1]],
    }, hp: { toadKing: 17 }, hpUp: 1 }] },

  // 개울 아래 비탈: 곧게 찌르면 비탈에 휘어 몬스터를 놓친다. 처음엔 비 온 뒤 미끄러운 밭이었는데,
  // 농부가 멀리 굴러 곧게 찔러도 다 쓸어서(찌르기 봇 100%) 비탈로 바꿨다 (2026-12-18). 돌격 고블린이 들어온 뒤
  // 체력 +4 는 연쇄 봇이 86% 로 떨어져서 +3 (찌르기 69%, 연쇄 97%)
  { name: '둑방길', goal: 'survive', turns: 12, kills: 24, spawnEvery: 2, spawn: { goblin: 2, toadlet: 3, runner: 2, toadstool: 1 },
    waves: [{ e: { goblin: 4, toadlet: 3, runner: 2, toadstool: 2 }, form: 'row', slopes: 1, streams: [[110, 1]], hpUp: 3 }] },

  // 개울 두 줄이 서로 다른 쪽으로 흐른다
  // 무거운 슬라임은 쳐도 개울까지 잘 안 날아간다 — 가벼운 녀석을 슬라임에 맞혀 개울로 보내야 한다
  // 아래 개울은 호박 바로 위(190): 처음엔 판 가운데(150)라 몬스터가 거기서 다 떠내려가 곧게 찔러도 이겼다(2026-12-18).
  // 이제 농부는 쏘자마자 물살에 옆으로 밀리고, 개울을 건넌 몬스터는 곧장 호박 앞이다
  { name: '두 갈래 개울', goal: 'clear', par: 24, stars: [{ t: 'drown', n: 5 }, { t: 'shots', n: 24 }],
    waves: [
      { e: { goblin: 5, toadstool: 2, runner: 2, slime: 2 }, form: 'scatter', crops: 5, streams: [[78, -1], [190, 1]], hpUp: 3 },
      { e: { slime: 4, toadlet: 3, gbomber: 1, goblin: 3 }, form: 'cluster', crops: 4, streams: [[78, -1], [190, 1]], hpUp: 3 },
      { e: { goblin: 4, runner: 2, toadlet: 2, slime: 2 }, form: 'row', crops: 3, streams: [[78, -1], [190, 1]], hpUp: 4 },
    ] },

  // 개울에 선 폭탄 고블린: 떠내려가다 울타리에서 펑
  { name: '펑펑 개울', goal: 'clear', par: 17, stars: [{ t: 'combo', n: 4 }, { t: 'shots', n: 17 }],
    waves: [
      { streams: [[96, 1]], place: {
        e: [['gbomber', 46, 96], ['goblin', 30, 96], ['goblin', 62, 96], ['gbomber', 96, 96], ['goblin', 112, 96],
            ['toadlet', 72, 124], ['goblin', 50, 60], ['goblin', 94, 60]],
        kegs: [[120, 128]],
        crops: [['pumpkin', 30, 184, 5], ['sunflower', 112, 188, 3], ['radish', 72, 160, 1]],
      }, hp: { gbomber: 1 } },
      { e: { gbomber: 2, goblin: 4, toadstool: 2, toadlet: 3, runner: 2 }, form: 'cluster', rocks: 2, streams: [[150, -1]], hpUp: 4 },
    ] },

  { name: '짚단 구출', goal: 'rescue', par: 12, stars: [{ t: 'harvest', n: 2 }, { t: 'shots', n: 12 }], spawn: { goblin: 2, toadlet: 1 },
    waves: [{ e: { goblin: 3, toadstool: 2 }, form: 'scatter', cages: 3, hays: 2, crops: 5, streams: [[120, -1]], hpUp: 1 }] },

  { name: '버텨라 개울가', goal: 'survive', turns: 14, kills: 16, spawnEvery: 2, spawn: { goblin: 2, toadlet: 1, runner: 1, slime: 1 },
    waves: [{ e: { goblin: 4, toadstool: 2, runner: 1 }, form: 'row', slopes: 1, crops: 5, streams: [[104, 1]], hpUp: 2 }] },

  { name: '대왕의 연못', goal: 'boss', par: 22,
    waves: [
      { e: { goblin: 4, toadstool: 2, runner: 2 }, form: 'cluster', rocks: 2, crops: 5, streams: [[130, -1]], hpUp: 1 },
      { streams: [[124, 1]], place: {
        e: [['toadKing', 110, 48], ['toadlet', 40, 92], ['toadlet', 104, 92], ['slime', 72, 100], ['gbomber', 30, 66]],
        ponds: [[110, 48, 15]], kegs: [[56, 58]],
        crops: [['radish', 30, 186, 5], ['cabbage', 112, 186, 3], ['sunflower', 72, 168, 1]],
      }, hp: { toadKing: 18 }, hpUp: 1 },
    ] },
];

G.STAGES = [...CH1.map(s => Object.assign(s, { ch: 1 })), ...CH2.map(s => Object.assign(s, { ch: 2 })), ...CH3.map(s => Object.assign(s, { ch: 3 }))];
for (const c of G.CHAPTERS) {
  c.from = G.STAGES.findIndex(s => s.ch === c.n);
  c.count = G.STAGES.filter(s => s.ch === c.n).length;
}
G.chapterOf = i => G.CHAPTERS[G.STAGES[i].ch - 1];
G.stageLabel = i => `${G.STAGES[i].ch}-${i - G.chapterOf(i).from + 1}`;
