// 굴러라 농부 — 스테이지 지도 (장마다 한 장면)
// 흙길이 화면 아래에서 들어와 칸을 차례로 지나 위로 나간다.
//   1장 텃밭: 하늘·언덕·풀밭. 연못·밭·나무·동물, 길은 윗 울타리 문을 넘어 언덕 너머(2장)로.
//   2장 동굴: 1장 문에서 이어져 아래 왼쪽 굴 입구(바깥 풀밭이 보임)로 들어온다. 돌바닥·바위 벽,
//            횃불이 비추는 데만 밝다. 광차 레일·광석·수정·해골 뼈·두더지 흙더미(가끔 두더지가 고개를 내민다),
//            맨 위 벽의 갱도 입구로 길이 들어간다. 아직 없는 판 앞은 나무 울타리로 막고, 그 뒤 횃불은 꺼져 있다.
//   3장 개울가: 갱도를 빠져나온 가을 들판. 1장과 같은 그림을 가을빛으로 칠하고(S.autumn), 가운데를 개울이 가로지른다
//            (길이 지나는 자리엔 나무다리). 위쪽 연못에선 두꺼비 대왕이 눈과 왕관만 내밀고 있다.
// 칸(버튼)은 screens.js가 HTML로 얹고, 여기서는 풍경과 내 농부만 그린다.
// 내 농부는 마지막에 한 칸(처음엔 지금 할 칸) 위에 올라서 있고, 새 칸이 열린 뒤 지도로 오면 그 칸까지 굴러간다.
// 칸을 누르면 그 칸까지 길을 따라 굴러간 뒤 판이 시작된다 (goTo).
// 내 농부는 칸 단추보다 위 캔버스(#stageTop)에 그려서 칸에 가리지 않는다. 다음 할 칸 앞에 서 있으면 머리 위에 화살표,
// 지도를 열면 폴짝 뛰며 한마디(말풍선 #mapSay, 가만히 있으면 가끔 또). 농부를 눌러도 그 칸이 시작된다.
// 앞 장을 다 깨고 처음 오면 화면 아래에서 굴러 들어온다.
(function () {
  const A = G.Assets, S = G.Scene;
  const W = 144, H = 296, LAND_Y = 64;
  const FIRST = 2;     // ROUTE 안에서 첫 칸의 순번
  // 농부는 칸 위에 올라선다 (2026-12-17 사용자: 길 한복판에 서 있어 어느 칸인지 안 보였다).
  // 길은 칸 한가운데를 지나서, 칸에 닿으면 LIFT 만큼 폴짝 올라 발이 칸 윗테두리에 걸친다 (숫자는 안 가린다)
  const LIFT = 13;

  // ---------------------------------------------------------------- 장별 지도
  const MAPS = {
    1: {
      nodes: [[38, 258], [72, 250], [108, 258], [118, 226], [86, 207], [50, 200],
              [24, 176], [44, 150], [80, 146], [114, 132], [104, 104], [68, 90]],
      head: [[28, 318], [32, 288]], tail: [[50, 74], [40, 60], [34, 48], [30, 40]],
      gate: 32,   // 윗 울타리 문 자리 (16px 칸)
      exit: [40, 47],
      pond: { x: 36, y: 229, rx: 19, ry: 9 },
      plots: [[96, 174], [112, 174], [128, 174], [96, 188], [112, 188], [128, 188]],
      rocks: [[126, 262], [0, 204]],
      mushrooms: [[56, 126, 0], [64, 130, 2], [132, 226, 1]],
      grassSeed: 777, pathSeed: 5,
      animals: rand => [
        S.makeAnimal(rand, 'sheep', 80, 237, 64, 96),
        S.makeAnimal(rand, 'cow', 24, 136, 14, 34),
        S.makeAnimal(rand, 'chicken', 108, 200, 100, 134),
        S.makeAnimal(rand, 'chicken', 126, 203, 104, 136),
      ],
      trees: [
        { key: 'deco.pine', fw: 28, x: 8, y: 140, ph: 0.4 },
        { key: 'deco.tree', fw: 32, x: 24, y: 122, ph: 1.1 },
        { key: 'deco.pine', fw: 28, x: 134, y: 100, ph: 2.3 },
        { key: 'deco.tree', fw: 32, x: 136, y: 294, ph: 0.2 },
      ],
      duck: true,
    },
    2: {
      cave: true,
      nodes: [[44, 264], [80, 256], [112, 240], [98, 210], [62, 214], [28, 196],
              [36, 166], [70, 158], [106, 150], [118, 120], [86, 104], [54, 92]],
      head: [[30, 318], [34, 290]], tail: [[46, 78], [42, 66]],
      tunnel: 42,                 // 윗 벽 갱도 입구의 가운데 x (길이 여기로 들어간다)
      exit: [42, 50],             // 3장으로 가는 화살표 자리 (갱도 입구)
      gate: 34,                   // 갱도 입구를 막는 나무 문 (2-12 를 깨기 전엔 잠김)
      entry: [67, 280],
      pond: { x: 124, y: 276, rx: 15, ry: 7 },   // 지하 웅덩이
      plots: [], rocks: [], mushrooms: [],
      pillars: [[132, 194, 11], [8, 122, 10]],    // 바닥에 솟은 바위 [x, y, 반지름]
      rails: [0, 230, 50],                        // 광차 레일 [x0, y, x1] — 광차는 그 위
      ores: [[128, 92, 'gold'], [16, 106, 'blue'], [126, 222, 'gold', 1], [84, 128, 'blue', 1]],   // [x, 밑동 y, 색, 작은 것]
      crystals: [[134, 150], [20, 148]],
      bones: [[68, 186], [116, 272]],
      hills: [[54, 132], [122, 198], [100, 184], [22, 178]],   // 두더지 흙더미 (앞 둘에 두더지)
      blueShrooms: [[10, 186, 0], [132, 132, 2], [92, 228, 1], [60, 120, 3]],
      // 횃불 [x, 밑동 y, 칸] — 그 칸이 있는 판이면 불이 켜져 있다 (아직 없는 판 쪽은 꺼진 채)
      torches: [[98, 272, 1], [134, 254, 2], [14, 224, 4], [16, 156, 6], [130, 184, 8], [108, 92, 10]],
      wallTorches: [[22, 58, 11], [62, 58, 11]],
      grassSeed: 919, pathSeed: 11,
      animals: () => [],
      trees: [],
    },
    3: {
      autumn: true,
      nodes: [[40, 264], [76, 256], [112, 246], [106, 216], [68, 210], [30, 200],
              [32, 150], [68, 144], [106, 138], [118, 110], [82, 100], [46, 90]],
      head: [[30, 318], [34, 290]], tail: [[40, 76], [40, 62], [40, 48]],
      gate: 32, exit: [40, 47],
      entry: [33, 280],
      stream: { y: 176, hw: 7 },
      pond: { x: 106, y: 76, rx: 24, ry: 10 },   // 두꺼비 대왕의 연못
      toad: true,
      plots: [[120, 270], [136, 270], [120, 284], [136, 284]],
      rocks: [[0, 228]],
      mushrooms: [[60, 122, 0], [68, 126, 2], [132, 232, 1], [10, 160, 3]],
      grassSeed: 1313, pathSeed: 7,
      animals: rand => [
        S.makeAnimal(rand, 'sheep', 90, 232, 80, 98),
        S.makeAnimal(rand, 'chicken', 122, 196, 112, 132),
        S.makeAnimal(rand, 'chicken', 54, 236, 50, 60),
      ],
      trees: [
        { key: 'deco.tree', fw: 32, x: 10, y: 132, ph: 0.7, autumn: true },
        { key: 'deco.pine', fw: 28, x: 136, y: 160, ph: 1.9, autumn: true },
        { key: 'deco.tree', fw: 32, x: 136, y: 296, ph: 0.3, autumn: true },
        { key: 'deco.pine', fw: 28, x: 10, y: 246, ph: 2.6, autumn: true },
      ],
    },
  };
  for (const m of Object.values(MAPS)) m.route = [...m.head, ...m.nodes, ...m.tail];

  const canvas = document.getElementById('stageMap');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const topCv = document.getElementById('stageTop'), tctx = topCv.getContext('2d');   // 칸 단추 위: 내 농부·화살표
  const sayEl = document.getElementById('mapSay');

  let sky = null, map = null, ch = 0, open = 12;   // open = 이 장에서 실제로 있는 판 수 (뒤는 울타리로 막음)
  let gateState = null, rattleT = 0;   // 윗 울타리 문: 'locked' 이면 닫힌 나무 문 + 자물쇠, 'open' 이면 열린 채 (화살표는 screens.js)
  const built = {};   // 장별 { land, route, open }
  let sheets = null, trailVfx = null;
  let t = 0, last = performance.now();
  const rand = (a, b) => a + Math.random() * (b - a);

  let clouds = [], birds = [], birdT = 2, animals = [], trees = [], hearts = [], vfx = [], crops = [], duck = null, moles = [], bats = [];
  const farmer = { s: 0, x: 0, y: 0, facing: 1, anim: 'idle', at: 0, node: -1, ch: 0, travel: null, cheer: 0, puff: 0, arrive: null, arriveT: 0, lift: 1 };
  const route = () => built[ch].route;
  let shade = S.makeCanvas(W, H);   // 동굴 어둠 (빛 자리만 뚫는다) — 화면 밖 띠까지

  // ---------------------------------------------------------------- 배경 (장마다 한 번만)
  // 화면 밖 띠(G.Frame bx·by)는 장마다 ext 로 따로 이어 그리고, 화면 안(144×296)은 land 가 그대로 덮는다.
  function buildSky() {
    const { bx, by } = G.Frame;
    const [c, x] = S.makeCanvas(W + bx * 2, H + by * 2);
    x.translate(bx, by);
    S.sky(x, W + bx * 2, LAND_Y, -bx, -by);
    return c;
  }
  // 흙길: 화면 안과 같은 길 + 아래 입구에서 곧게 더 (띠 아래 끝까지). x 는 변환 없이 캔버스 칸으로 칠한다
  function extPath(x, m, bx, by, path, o) {
    const [[hx, hy], [nx, ny]] = m.head, k = (by + 24) / (hy - ny);   // 첫 두 점 방향으로 띠 아래까지
    const sh = pts => pts.map(([px, py]) => [px + bx, py + by]);
    S.paintPath(x, [Object.assign({ pts: sh(m.route) }, path), { pts: sh([[hx + (hx - nx) * k, hy + (hy - ny) * k], [hx, hy]]), width: path.width }],
                Object.assign({ ox: bx, oy: by }, o));
  }
  function buildFarmExt(m) {
    const { bx, by } = G.Frame;
    const w = W + bx * 2, [c, x] = S.makeCanvas(w, H + by * 2);
    x.translate(bx, by);
    S.hills(x, w, LAND_Y, LAND_Y - 22, LAND_Y - 9, -bx);
    S.grassAt(x, -bx, LAND_Y, w, H - LAND_Y + by, m.grassSeed);
    if (by > 0) { x.setTransform(1, 0, 0, 1, 0, 0); extPath(x, m, bx, by, { width: 13, fade: 26 }, { seed: m.pathSeed, tuftEvery: 14 }); x.translate(bx, by); }
    const tile = S.tileFn(x);
    for (let tx = -Math.ceil(bx / 16) * 16; tx < W + bx; tx += 16) if (tx < 0 || tx >= W) tile(39, 2, tx, LAND_Y - 12);
    if (m.autumn) S.autumn(c);
    return c;
  }
  // 동굴: 사방이 바위 벽, 아래 굴 입구 길만 바깥 풀밭으로 이어진다
  function buildCaveExt(m) {
    const { bx, by } = G.Frame;
    const w = W + bx * 2, h = H + by * 2, [c, x] = S.makeCanvas(w, h);
    x.translate(bx, by);
    S.floorAt(x, -bx, -by, w, h, m.grassSeed);
    if (by > 0) { x.save(); x.beginPath(); x.rect(0, H - 1, 60, by + 1); x.clip(); S.grassAt(x, 0, H - 16, 64, by + 16, 5); x.restore(); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (by > 0) extPath(x, m, bx, by, { width: 13, fade: 10 }, { seed: m.pathSeed, pal: S.CAVE_PATH, tufts: false, crumbs: 0.03 });
    const out = (gx, gy) => gx < 3 || gx > W - 3 || gy < 3 || (gy > H - 4 && !(gx > 8 && gx < 52));
    S.rocks(x, (cx, cy) => cy - by >= LAND_Y - 3 && out(cx - bx, cy - by), 61, 8);   // 옆 벽, 아래 (입구 길만 비움)
    S.rocks(x, (cx, cy) => cy - by < LAND_Y - 3 && out(cx - bx, cy - by), 67, 10);   // 뒤 벽
    x.translate(bx, by);
    for (let py = -by; py < LAND_Y; py++) {   // 뒤 벽은 위로 갈수록 어둡게 (화면 안과 같은 비율, 그 위는 가장 어둡게)
      x.fillStyle = `rgba(24,20,37,${(0.5 * (1 - Math.max(0, py) / LAND_Y)).toFixed(3)})`;
      x.fillRect(-bx, py, w, 1);
    }
    const r = G.makeRng(405);   // 벽 속 광맥 반짝이
    for (let i = 0; i < Math.round((bx + by) * 1.2); i++) {
      const vx = r.int(-bx, W + bx - 1), vy = r.int(-by, H + by - 1);
      if (!out(vx, vy) || (vy > H - 8 && vx < 60)) continue;
      x.fillStyle = r.chance(0.5) ? '#feae34' : '#2ce8f5'; x.fillRect(vx, vy, 1, 1);
    }
    return c;
  }
  function extFor(b) {
    const { bx, by } = G.Frame, key = bx + ',' + by;
    if (b.extKey !== key) { b.extKey = key; b.ext = bx || by ? (map.cave ? buildCaveExt(map) : buildFarmExt(map)) : null; }
    return b.ext;
  }

  // 두더지 흙더미 (두더지 그림의 흙더미 줄과 같은 색)
  function paintHill(x, hx, hy) {
    const rows = ['....kkkkkk....', '..kkeeeeeekk..', '.keeReeeeReeek.', 'kRRrRRRrRRRrRRk', '.kkkkkkkkkkkkk.'];
    x.drawImage(G.pixelArtCanvas(rows), hx - 7, hy - rows.length);
  }

  function buildFarm(m, sp) {
    const [c, x] = S.makeCanvas(W, H);
    const tile = S.tileFn(x);
    S.hills(x, W, LAND_Y, LAND_Y - 22, LAND_Y - 9);
    S.grass(x, 0, LAND_Y, W, H - LAND_Y, m.grassSeed);
    S.paintPond(x, m.pond.x, m.pond.y, m.pond.rx, m.pond.ry);
    S.paintPath(x, [{ sp, width: 13, fade: 26 }], { seed: m.pathSeed, tuftEvery: 14 });
    // 윗 울타리 (길 지나는 자리는 문)
    for (let tx = 0; tx < W; tx += 16) {
      const gx = gateX(m);
      if (tx === gx) continue;
      tile(tx === gx - 16 ? 42 : tx === gx + 16 ? 38 : 39, 2, tx, LAND_Y - 12);
    }
    if (m.stream) paintStream(x, m, sp);
    for (const [px, py] of m.plots) x.drawImage(A.img.soil, px - 8, py - 6);
    for (const [rx, ry] of m.rocks) tile(31, 4, rx, ry);
    if (m.autumn) { S.autumn(c); paintLeaves(x, m, 90); }
    const mu = A.img['deco.mushroom'], mw = mu.width / 4;
    for (const [mx, my, f] of m.mushrooms)
      x.drawImage(mu, f * mw, 0, mw, mu.height, mx - mw / 2, my - mu.height, mw, mu.height);
    return c;
  }
  // 개울 (판의 개울과 같은 색) + 길이 건너는 자리에 나무다리
  function paintStream(x, m, sp) {
    const { y, hw } = m.stream, y0 = y - hw, y1 = y + hw, r = G.makeRng(m.grassSeed + 3);
    x.fillStyle = '#9a5a2a'; x.fillRect(0, y0 - 1, W, y1 - y0 + 2);
    x.fillStyle = '#2a7fc0'; x.fillRect(0, y0, W, y1 - y0);
    x.fillStyle = '#4fb5f0'; x.fillRect(0, y0 + 2, W, y1 - y0 - 3);
    x.fillStyle = 'rgba(24,20,37,0.18)'; x.fillRect(0, y1 + 1, W, 1);
    for (let gx = 3; gx < W - 3; gx += r.int(9, 15)) {
      x.fillStyle = r.chance(0.5) ? '#e4a672' : '#c28569';
      x.fillRect(gx, r.chance(0.5) ? y0 - 1 : y1, r.int(2, 3), 1);
    }
    const q = sp.pts.reduce((a, p) => Math.abs(p.y - y) < Math.abs(a.y - y) ? p : a, sp.pts[0]);
    const bx = Math.round(q.x) - 8, by0 = y0 - 3, by1 = y1 + 3;
    x.fillStyle = '#181425'; x.fillRect(bx - 1, by0 - 1, 18, by1 - by0 + 2);
    for (let py = by0; py < by1; py += 3) {   // 널빤지
      x.fillStyle = '#b86f50'; x.fillRect(bx, py, 16, 2);
      x.fillStyle = '#e4a672'; x.fillRect(bx, py, 16, 1);
      x.fillStyle = '#733e39'; x.fillRect(bx, py + 2, 16, 1);
    }
    x.fillStyle = '#733e39'; x.fillRect(bx - 1, by0 - 2, 2, by1 - by0 + 4); x.fillRect(bx + 15, by0 - 2, 2, by1 - by0 + 4);   // 난간
  }
  // 떨어진 단풍잎 (판 바닥과 같은 네 빛)
  function paintLeaves(x, m, n) {
    const r = G.makeRng(m.grassSeed + 9), cols = ['#e43b44', '#f77622', '#be4a2f', '#feae34'];
    for (let i = 0; i < n; i++) {
      const lx = r.int(2, W - 3), ly = r.int(LAND_Y + 2, H - 3);
      if (m.stream && Math.abs(ly - m.stream.y) < m.stream.hw + 2) continue;
      x.fillStyle = cols[r.int(0, 3)]; x.fillRect(lx, ly, r.chance(0.4) ? 2 : 1, 1);
    }
  }

  // ---- 2장 동굴
  const MINECART = [
    '.....kk.kk......',
    '....kYykyYk.k...',
    '..kkyYyyYyykYk..',
    '.kkkkkkkkkkkkkk.',
    '.kGGGGGGGGGGGGk.',
    '.kgNNNNNNNNNNgk.',
    '.kgNnnNNNNnnNgk.',
    '..kgNNNNNNNNgk..',
    '..kkkkkkkkkkkk..',
    '...kKk....kKk...',
    '...kgk....kgk...',
    '....k......k....',
  ];
  const CRYSTAL = [
    '....k......',
    '...kwk.....',
    '...kCk..k..',
    '..kCwCk.kwk',
    '..kCCck.kCk',
    'k.kCCck.kck',
    'kwkCCckkkck',
    'kCkCcckCkck',
    'kckCcckckUk',
    'kkkkkkkkkkk',
  ];
  // 광석 바위 (타일셋 오른쪽의 채광 바위: 금·파랑 / 큰 것·작은 것)
  const ORE = { gold: [432, 784, 848], blue: [400, 784, 848] };

  function buildCave(m, sp) {
    const [c, x] = S.makeCanvas(W, H);
    const tile = S.tileFn(x);
    // 바닥: 돌바닥 타일, 아래 왼쪽 굴 입구 너머로 바깥 풀밭이 보인다
    S.stoneFloor(x, 0, LAND_Y - 8, W, H - LAND_Y + 8, m.grassSeed);
    const [gc, gx] = S.makeCanvas(W, H);
    S.grass(gx, 0, H - 32, W, 32, 5);
    for (let py = H - 24; py < H; py++) {
      const k = (py - (H - 24)) / 24, half = Math.round(30 * Math.sqrt(Math.max(0, k)) + (S.hash(0, py, 4) - 0.5) * 2);
      x.drawImage(gc, 30 - half, py, half * 2, 1, 30 - half, py, half * 2, 1);
    }
    // 지하 웅덩이, 흙길 (가장자리는 풀 대신 돌)
    S.paintPond(x, m.pond.x, m.pond.y, m.pond.rx, m.pond.ry, S.CAVE_POND);
    S.paintPath(x, [{ sp, width: 13, fade: 10 }], { seed: m.pathSeed, pal: S.CAVE_PATH, tufts: false, crumbs: 0.03 });
    // 광차 레일: 나무 침목 + 쇠 레일 두 줄, 끝에 막이
    const [rx0, ry, rx1] = m.rails;
    for (let px = rx0; px < rx1; px += 5) {
      x.fillStyle = '#3e2731'; x.fillRect(px, ry - 2, 3, 9);
      x.fillStyle = '#733e39'; x.fillRect(px, ry - 2, 2, 8);
    }
    for (const yy of [ry - 1, ry + 4]) {
      x.fillStyle = '#262b44'; x.fillRect(rx0, yy + 1, rx1 - rx0, 1);
      x.fillStyle = '#c0cbdc'; x.fillRect(rx0, yy, rx1 - rx0, 1);
    }
    x.fillStyle = '#181425'; x.fillRect(rx1, ry - 3, 4, 10);
    x.fillStyle = '#b86f50'; x.fillRect(rx1 + 1, ry - 2, 2, 8);
    // 바위 벽: 양옆은 들쭉날쭉, 바닥 군데군데 바위 기둥
    const leftW = py => 9 + 5 * Math.sin(py * 0.06 + 1) + 3 * Math.sin(py * 0.17) + (py > 250 ? (py - 250) * 0.25 : 0);
    const rightW = py => 9 + 5 * Math.sin(py * 0.05 + 2.4) + 3 * Math.sin(py * 0.21 + 1);
    S.rocks(x, (cx, cy) => cy > LAND_Y - 4 && cy < H - 14 && (cx < leftW(cy) || cx > W - rightW(cy)), 31, 8);
    S.rocks(x, (cx, cy) => m.pillars.some(([px, py, r]) => Math.hypot(cx - px, (cy - py) * 1.3) < r), 57, 7);
    // 굴 입구 양옆 바위 (바깥 빛이 들어오는 아치)
    S.rocks(x, (cx, cy) => cy > H - 30 && (cx < 8 || (cx > 52 && cx < 70)), 77, 6);
    // 뒤 벽: 커다란 바위 면, 위로 갈수록 어둡게, 천장에서 종유석
    S.rocks(x, (cx, cy) => cy < LAND_Y - 3, 13, 10);
    for (let py = 0; py < LAND_Y; py++) {
      x.fillStyle = `rgba(24,20,37,${(0.5 * (1 - py / LAND_Y)).toFixed(3)})`;
      x.fillRect(0, py, W, 1);
    }
    const r = G.makeRng(404);
    for (let i = 0; i < 11; i++) {
      const sx = Math.round(r.range(2, W - 2)), len = r.int(6, 15), w = r.int(2, 4);
      for (let k = 0; k < len; k++) {
        const hw = Math.max(0, Math.round(w * (1 - k / len)));
        x.fillStyle = '#181425'; x.fillRect(sx - hw - 1, k, hw * 2 + 3, 1);
        x.fillStyle = '#3a4466'; x.fillRect(sx - hw, k, hw * 2 + 1, 1);
        x.fillStyle = '#5a6988'; x.fillRect(sx - hw, k, 1, 1);
      }
    }
    // 벽 속 광맥 반짝이
    for (let i = 0; i < 26; i++) {
      const vx = r.int(2, W - 3), vy = r.int(6, LAND_Y - 6);
      x.fillStyle = r.chance(0.5) ? '#feae34' : '#2ce8f5'; x.fillRect(vx, vy, 1, 1);
      if (r.chance(0.4)) { x.fillStyle = '#ffffff'; x.fillRect(vx, vy - 1, 1, 1); }
    }
    // 벽과 바닥이 만나는 그늘
    x.fillStyle = 'rgba(24,20,37,0.45)'; x.fillRect(0, LAND_Y - 3, W, 3);
    // 갱도 입구: 까만 아치 + 나무 틀. 길이 그 안으로 사라진다
    const gx0 = m.tunnel, top = LAND_Y - 26;
    for (let py = top; py <= LAND_Y + 1; py++) {
      const k = (py - top) / 10, half = Math.round(12 * Math.min(1, Math.sqrt(Math.max(0, k))));
      x.fillStyle = '#181425'; x.fillRect(gx0 - half, py, half * 2, 1);
    }
    for (const px of [gx0 - 15, gx0 + 12]) {
      x.fillStyle = '#181425'; x.fillRect(px - 1, top - 2, 5, LAND_Y - top + 5);
      x.fillStyle = '#733e39'; x.fillRect(px, top - 1, 3, LAND_Y - top + 3);
      x.fillStyle = '#b86f50'; x.fillRect(px, top - 1, 1, LAND_Y - top + 3);
    }
    x.fillStyle = '#181425'; x.fillRect(gx0 - 18, top - 5, 37, 5);
    x.fillStyle = '#733e39'; x.fillRect(gx0 - 17, top - 4, 35, 3);
    x.fillStyle = '#b86f50'; x.fillRect(gx0 - 17, top - 4, 35, 1);
    // 바닥 장식: 흙더미, 광석, 수정, 해골 뼈, 파란 버섯, 광차
    for (const [hx, hy] of m.hills) paintHill(x, hx, hy);
    for (const [ox, oy, kind, small] of m.ores) {
      const [sy, bx, smx] = ORE[kind];
      if (small) x.drawImage(A.img.tiles, smx, sy, 32, 32, ox - 16, oy - 29, 32, 32);
      else x.drawImage(A.img.tiles, bx, sy, 32, 32, ox - 16, oy - 29, 32, 32);
    }
    const cr = G.pixelArtCanvas(CRYSTAL);
    for (const [cx, cy] of m.crystals) x.drawImage(cr, cx - 5, cy - cr.height);
    const bone = A.sheets.skeleton.none.death;
    for (const [bx, by] of m.bones) S.drawChar(x, bone.img, bone.n - 1, bx, by + 6, bx > W / 2);
    const mu = A.img['deco.mushroomBlue'], mw = mu.width / 4;
    for (const [mx, my, f] of m.blueShrooms) x.drawImage(mu, f * mw, 0, mw, mu.height, mx - mw / 2, my - mu.height, mw, mu.height);
    x.drawImage(G.pixelArtCanvas(MINECART), 22, ry - 10);
    // 횃불 막대 (불꽃은 켜진 것만 매번 그린다)
    for (const [tx, ty] of [...m.torches, ...m.wallTorches]) S.torchPost(x, tx, ty);
    return c;
  }

  function buildLand(m, sp) { return m.cave ? buildCave(m, sp) : buildFarm(m, sp); }

  // 아직 없는 판 앞: 길을 가로막는 나무 울타리 (칸 open-1 과 open 사이)
  function paintBarrier(x, m, sp) {
    if (open >= m.nodes.length) return;
    const s = (sp.knotS[FIRST + open - 1] + sp.knotS[FIRST + open]) / 2, p = S.along(sp, s);
    const tile = S.tileFn(x), bx = Math.round(p.x - 16), by = Math.round(p.y - 10);
    tile(38, 2, bx, by); tile(42, 2, bx + 16, by);
  }

  function reset() {
    t = 0;
    clouds = [];
    const bx = G.Frame.bx;
    if (!map.cave) for (let i = 0; i < 5 + Math.round(bx / 24); i++) clouds.push(S.makeCloud(rand, rand(-20 - bx, W + 20 + bx), 8, 34));
    birds = []; hearts = []; vfx = [];
    animals = map.animals(rand);
    trees = map.trees.map(tr => tr.autumn ? Object.assign({}, tr, { key: S.autumnImg(tr.key) }) : tr);
    const types = Object.keys(G.CROPS);
    crops = map.plots.map(([px, py], i) => ({ x: px, y: py, type: types[i % types.length], stage: [5, 4, 5, 3, 5, 4][i] }));
    duck = map.duck ? { x: map.pond.x, y: map.pond.y + 1, tx: map.pond.x, facing: 1, at: 0, wait: 1 } : null;
    // 흙더미 앞 둘에는 두더지: 가끔 쏙 올라왔다가 숨는다 (누르면 바로)
    moles = (map.hills || []).slice(0, 2).map(([x, y], i) => ({ x, y, up: 0, wait: 1.5 + i * 2.2, ph: 0 }));
    // 박쥐: 어두운 위쪽을 빙글빙글
    bats = map.cave ? [0, 1, 2].map(i => ({ cx: rand(30, 114), cy: rand(80, 150), r: rand(10, 22), w: rand(0.6, 1.1) * (i % 2 ? 1 : -1), ph: rand(0, 6), x: 0, y: 0 })) : [];
  }

  // ---------------------------------------------------------------- 내 농부 한마디
  // 지도에 올 때: open 그냥 · clear 판을 깨고 다음 칸으로 굴러왔을 때 · lose 지고 왔을 때. 가만히 있으면 가끔 open 에서 하나
  const LINES = {
    open: ['가자!', '영차!', '으라차차!', '데굴데굴'],
    clear: ['다음 밭으로!', '이 기세로!', '해냈다!'],
    lose: ['한 번 더!', '아깝다!'],
  };
  let lastLine = '', sayT = 0, idleT = 10, greetT = -1, mood = 'open', arriveMood = null, nextNode = -1;
  function speak(kind) {
    const f = farmer, pool = LINES[kind].filter(l => l !== lastLine);
    const line = pool[Math.floor(Math.random() * pool.length)];
    lastLine = line; sayT = 1.7; idleT = rand(9, 13);
    if (f.anim !== 'jump') { setAnim('jump'); f.cheer = 0.6; }
    sayEl.textContent = line;
    sayEl.className = '';
    // 화면 밖으로 안 나가게 몸통만 옮기고 꼬리는 늘 머리 위
    const u = topCv.getBoundingClientRect().width / topCv.width || 1, wU = sayEl.offsetWidth / u, bx = G.Frame.bx;
    const cx = Math.max(-bx + wU / 2 + 2, Math.min(W + bx - wU / 2 - 2, f.x));
    sayEl.style.left = `calc(var(--u) * ${cx})`;
    sayEl.style.top = `calc(var(--u) * ${Math.round(f.y - 15 + liftY())})`;
    sayEl.style.setProperty('--tail', (f.x - cx).toFixed(1));
    void sayEl.offsetWidth;
    sayEl.className = 'on';
  }
  function hideSay() {
    if (sayEl.className === 'on') sayEl.className = 'out';
    sayT = 0;
  }
  function updateSay(dt) {
    const f = farmer, busy = f.travel || f.arrive;
    if (sayT > 0) { sayT -= dt; if (sayT <= 0 || f.travel) hideSay(); return; }
    if (busy) return;
    if (greetT > 0) { greetT -= dt; if (greetT <= 0) speak(mood); return; }
    idleT -= dt;
    if (idleT <= 0) speak('open');
  }
  const showArrow = () => nextNode >= 0 && farmer.node === nextNode && !farmer.travel && !farmer.arrive && sayT <= 0;

  function addVfx(name, x, y, o) {
    const v = A.vfx(name);
    vfx.push(Object.assign({ img: v.img, n: v.n, x, y, t: 0, fps: 24, a: 1, back: false }, o || {}));
  }

  // ---------------------------------------------------------------- 내 농부
  const FPS = { idle: 8, roll: 16, jump: 12 };
  const setAnim = a => { if (farmer.anim !== a) { farmer.anim = a; farmer.at = 0; } };
  const standS = i => route().knotS[FIRST + i];
  // 칸 위로 올라선 만큼 (0 길 위 ~ 1 칸 위). 그리기·말풍선·화살표·누르기가 다 이만큼 위로
  const liftY = () => -Math.round(LIFT * (1 - (1 - farmer.lift) ** 2));

  function place(i) {
    const f = farmer, p = S.along(route(), standS(i));
    Object.assign(f, { s: p.s, x: p.x, y: p.y, node: i, ch, travel: null, cheer: 0, arrive: null, lift: 1 });
    f.facing = map.nodes[i][0] >= p.x ? 1 : -1;
    setAnim('idle');
  }

  // 칸을 눌렀을 때: 그 칸까지 굴러가서(뒤로도) 닿으면 done. 멀면 빨리 굴러서 0.8초 안에 닿는다.
  // 이미 그 칸 앞이면 제자리에서 폴짝 뛰고 바로
  function goTo(i, done) {
    const f = farmer, to = standS(i), dist = Math.abs(to - f.s);
    if (dist < 1) {
      Object.assign(f, { travel: null, node: i, cheer: 0.4, arrive: done, arriveT: 0.22 });
      setAnim('jump');
      return;
    }
    f.travel = { to, node: i, delay: 0, v: Math.max(110, dist / 0.8), done };
    f.arrive = null;
    hideSay(); greetT = -1;
  }
  // 굴러가는 중에 또 누르면 바로 닿는다
  function hurry() {
    const f = farmer, tr = f.travel;
    if (tr && tr.done) { tr.delay = 0; tr.v = 1e6; }
    else if (f.arrive) f.arriveT = 0;
  }

  function updateFarmer(dt) {
    const f = farmer;
    f.at += dt;
    updateSay(dt);
    // 굴러가는 동안은 길 위, 칸에 서 있으면 칸 위 (내려올 땐 빨리, 올라설 땐 폴짝)
    const onNode = f.node >= 0 && !(f.travel && !(f.travel.delay > 0));
    f.lift = onNode ? Math.min(1, f.lift + dt * 7) : Math.max(0, f.lift - dt * 12);
    if (f.arrive) {
      f.arriveT -= dt;
      if (f.arriveT <= 0) { const fn = f.arrive; f.arrive = null; fn(); }
    }
    if (f.travel) {
      const tr = f.travel;
      if (tr.delay > 0) { tr.delay -= dt; return; }
      const px = f.x, v = (tr.v || 90) * dt;
      f.s = tr.to >= f.s ? Math.min(tr.to, f.s + v) : Math.max(tr.to, f.s - v);
      const p = S.along(route(), f.s);
      f.x = p.x; f.y = p.y;
      if (Math.abs(p.x - px) > 0.02) f.facing = p.x > px ? 1 : -1;
      setAnim('roll');
      f.puff -= dt;
      if (f.puff <= 0) {
        f.puff = 0.05;
        if (trailVfx) addVfx(trailVfx, f.x + rand(-2, 2), f.y - 6 + rand(-2, 2), { fps: 32, a: 0.95, back: true });
        else addVfx('Smoke and Dust/Dust Cloud', f.x, f.y + 2, { fps: 30, a: 0.55, back: true });
      }
      if (f.s === tr.to) {
        f.node = tr.node; f.travel = null; f.cheer = 0.75;
        f.facing = map.nodes[f.node][0] >= f.x ? 1 : -1;
        setAnim('jump');
        addVfx('Pickups and UI/Star Burst', f.x, f.y - 12 - LIFT, { top: true });
        if (tr.done) { f.arrive = tr.done; f.arriveT = 0.18; }   // 닿아서 폴짝 뛰는 게 보이고 나서 판으로
        else if (arriveMood) { speak(arriveMood); arriveMood = null; }   // 판을 깨고 다음 칸까지 굴러왔을 때 한마디
      }
    } else if (f.cheer > 0) {
      f.cheer -= dt;
      if (f.cheer <= 0) setAnim('idle');
    }
  }

  // ---------------------------------------------------------------- 움직임
  // 다음 장이 아직 안 열렸을 때 윗 울타리 길목의 닫힌 나무 문(두 짝) + 금색 자물쇠. 누르면 덜컹
  const GATE = [
    '.kkkkkkkkkkkkkk.',
    'kEeeeeeekeeeeeEk',
    'krrBrrBrkrBrrBrk',
    'krrBrrBrkrBrrBrk',
    'keeeeeeekeeeeeek',
    'krrBrrBrkrBrrBrk',
    'krrBrrBrkrBrrBrk',
    'krrBrrBrkrBrrBrk',
    'keeeeeeekeeeeeek',
    'krrBrrBrkrBrrBrk',
    'kBBBBBBBkBBBBBBk',
    '.kkkkkkkkkkkkkk.',
  ];
  const LOCK = [
    '..kkk..',
    '.kG.Gk.',
    '.kg.gk.',
    'kkkkkkk',
    'kYYYYyk',
    'kYykyok',
    'kyykyok',
    'kkkkkkk',
  ];
  let gateImg = null, lockImg = null;
  // 장 끝 문: 그 장 12번째 판을 깨기 전엔(다음 장이 아직 없어도) 닫힌 나무 문 + 자물쇠. 모든 장이 같다 —
  // 지도에 gate 가 없으면 exit 자리에 둔다 (2026-12-18 사용자: 2장→3장 길이 2-12 전에도 뚫려 있었다)
  const gateX = m => m.gate != null ? m.gate : m.exit ? m.exit[0] - 8 : null;
  function drawGate() {
    const gx = gateX(map);
    if (gx == null || gateState !== 'locked') return;
    gateImg = gateImg || G.pixelArtCanvas(GATE);
    lockImg = lockImg || G.pixelArtCanvas(LOCK);
    const k = rattleT > 0 ? rattleT / 0.35 : 0, dx = Math.round(Math.sin(rattleT * 60) * 1.5 * k);
    ctx.drawImage(gateImg, gx + dx, LAND_Y - 11);
    ctx.drawImage(lockImg, gx + 5 - dx, LAND_Y - 9 - Math.round(Math.abs(Math.sin(rattleT * 40)) * 2 * k));
  }

  // 3장 지도: 연못에서 두꺼비 대왕이 눈과 왕관만 내밀고 둥실 (가끔 쏙 들어갔다 나온다)
  function drawPondToad() {
    const im = A.monsters.toad.idle.im, P = map.pond, cyc = t % 7;
    const dip = cyc > 6.2 ? Math.min(1, (cyc - 6.2) / 0.2) * (cyc > 6.8 ? (7 - cyc) / 0.2 : 1) : 0;
    const show = Math.max(0, Math.round(8 * (1 - dip))), bob = Math.floor(t * 2) % 2;
    if (!show) return;
    const y0 = P.y + 1 - show + bob;
    ctx.drawImage(im, 0, 0, im.width, show, Math.round(P.x - im.width / 2), y0, im.width, show);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(P.x - im.width / 2) + 1, y0 + show, 4, 1); ctx.fillRect(Math.round(P.x + im.width / 2) - 5, y0 + show, 4, 1);
  }

  function update(dt) {
    if (rattleT > 0) rattleT = Math.max(0, rattleT - dt);
    if (!map.cave) {
      const bx = G.Frame.bx;
      S.moveClouds(clouds, dt, W + bx * 2, rand, 8, 34, -bx);
      birdT -= dt;
      if (birdT <= 0) { birdT = rand(9, 18); birds.push(...S.flock(rand, W + bx * 2, 10, 40, -bx)); }
      for (const b of birds) b.x += b.vx * dt;
      birds = birds.filter(b => b.x > -60 - bx && b.x < W + 60 + bx);
    }
    for (const a of animals) S.moveAnimal(a, dt, rand);
    // 오리: 연못 안에서만 왔다 갔다
    if (duck) {
      const P = map.pond;
      duck.at += dt;
      if (duck.wait > 0) { duck.wait -= dt; if (duck.wait <= 0) duck.tx = rand(P.x - P.rx + 7, P.x + P.rx - 7); }
      else {
        const dx = duck.tx - duck.x;
        if (Math.abs(dx) < 0.5) duck.wait = rand(1.5, 4);
        else { duck.facing = dx > 0 ? 1 : -1; duck.x += Math.sign(dx) * 4 * dt; }
      }
    }
    // 두더지: 숨어 있다가(wait) 쏙 올라와서(up 1) 잠깐 두리번, 다시 쏙
    for (const m of moles) {
      if (m.wait > 0) { m.wait -= dt; m.up = Math.max(0, m.up - dt * 6); if (m.wait <= 0) m.ph = rand(1.2, 2.2); continue; }
      m.up = Math.min(1, m.up + dt * 6);
      m.ph -= dt;
      if (m.ph <= 0) m.wait = rand(2.5, 6);
    }
    for (const b of bats) {
      b.ph += b.w * dt * 1.6;
      b.x = b.cx + Math.cos(b.ph) * b.r * 1.6;
      b.y = b.cy + Math.sin(b.ph * 2) * b.r * 0.4;
    }
    for (const h of hearts) h.t += dt;
    hearts = hearts.filter(h => h.t < 1.2);
    for (const v of vfx) v.t += dt;
    vfx = vfx.filter(v => v.t * v.fps < v.n);
    updateFarmer(dt);
  }

  // ---------------------------------------------------------------- 그리기
  function drawCrop(c) {
    const im = A.img[`crop.${c.type}.${c.stage}`];
    ctx.drawImage(im, Math.round(c.x - im.width / 2), Math.round(c.y - im.height + 3));
    if (c.stage >= 5) {
      const gl = A.img.glint, fw = gl.width / 6, gf = Math.floor(t * 8 + c.x) % 12;
      if (gf < 6) ctx.drawImage(gl, gf * fw, 0, fw, gl.height, Math.round(c.x - 2), Math.round(c.y - im.height - 2), fw, gl.height);
    }
  }

  function drawDuck() {
    const im = A.img['animal.duck'], fw = im.width / 4, fr = Math.floor(duck.at * (duck.wait > 0 ? 3 : 6)) % 4;
    const bob = Math.round(Math.sin(t * 3) * 0.6);
    // 물에 잠긴 아랫부분은 안 그린다
    const cut = Math.round(im.height * 0.25);
    ctx.save();
    ctx.translate(Math.round(duck.x), Math.round(duck.y) + bob);
    if (duck.facing > 0) ctx.scale(-1, 1);
    ctx.drawImage(im, fr * fw, 0, fw, im.height - cut, -fw / 2, -(im.height - cut), fw, im.height - cut);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';   // 물결
    ctx.fillRect(Math.round(duck.x - 4), Math.round(duck.y) + 1, 8, 1);
  }

  // 흙더미 속 두더지: up 0 = 안전모만, 1 = 다 올라옴
  function drawMole(m) {
    const M = A.monsters.mole, foot = Math.round(m.y);
    const sink = Math.round(9 * (1 - m.up));
    ctx.save();
    ctx.translate(Math.round(m.x), foot);
    ctx.beginPath(); ctx.rect(-12, -40, 24, 37); ctx.clip();
    ctx.drawImage(M.body, -9, -17 + sink);
    ctx.restore();
    ctx.drawImage(M.base, Math.round(m.x) - 9, foot - M.base.height);
  }

  // 박쥐: 2장짜리 날갯짓 (직접 찍은 픽셀)
  function drawBat(b) {
    const up = Math.floor(t * 10 + b.ph) % 2 === 0, x = Math.round(b.x), y = Math.round(b.y);
    ctx.fillStyle = '#181425';
    ctx.fillRect(x - 1, y - 1, 3, 3);
    if (up) { ctx.fillRect(x - 4, y - 3, 3, 1); ctx.fillRect(x - 2, y - 2, 1, 1); ctx.fillRect(x + 2, y - 3, 3, 1); ctx.fillRect(x + 2, y - 2, 1, 1); }
    else { ctx.fillRect(x - 4, y, 3, 1); ctx.fillRect(x - 2, y + 1, 1, 1); ctx.fillRect(x + 2, y, 3, 1); ctx.fillRect(x + 2, y + 1, 1, 1); }
    ctx.fillStyle = '#e43b44'; ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1);
  }

  // 그림자는 지도 캔버스(땅), 몸은 칸 단추 위 캔버스
  function drawFarmer(x) {
    const f = farmer, sh = sheets[f.anim], fps = FPS[f.anim] || 8;
    let fr = Math.floor(f.at * fps);
    fr = f.anim === 'jump' ? Math.min(fr, sh.n - 1) : fr % sh.n;
    const dy = liftY();
    S.shadow(x, f.x, f.y + 5 + dy, 10);
    S.drawChar(x, sh.img, fr, f.x, f.y + 6 + dy, f.facing < 0);
  }

  // layer: back 땅 위(지도) · front 물건 위(지도) · top 칸 단추 위(내 농부 쪽 반짝)
  function drawVfx(x, layer) {
    for (const v of vfx) {
      if ((v.back ? 'back' : v.top ? 'top' : 'front') !== layer) continue;
      x.globalAlpha = v.a;
      x.drawImage(v.img, Math.floor(v.t * v.fps) * 32, 0, 32, 32, Math.round(v.x - 16), Math.round(v.y - 16), 32, 32);
    }
    x.globalAlpha = 1;
  }

  // 칸 단추 위 층: 내 농부, 그 둘레 반짝, 다음 할 칸 앞이면 머리 위 화살표 (통통)
  function drawTop() {
    const { bx, by } = G.Frame;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, topCv.width, topCv.height);
    tctx.setTransform(1, 0, 0, 1, bx, by);
    drawFarmer(tctx);
    drawVfx(tctx, 'top');
    if (showArrow()) {
      const im = A.img['icon.indicator'], bob = Math.round((1 - Math.cos(t * Math.PI / 0.55)) * 1.25);
      tctx.drawImage(im, Math.round(farmer.x - im.width / 2), Math.round(farmer.y - 22 + liftY() - bob));
    }
  }

  // 동굴: 켜진 횃불 목록 (그 칸의 판이 있으면 켜짐)
  const litTorches = () => [...map.torches, ...map.wallTorches].filter(([, , n]) => n < open);

  // 동굴 어둠: 전체를 어둡게 칠하고 빛 자리만 계단식으로 뚫는다. 횃불 빛은 살짝 일렁인다.
  function drawDark() {
    const [sc, x] = shade, { bx, by } = G.Frame;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, sc.width, sc.height);
    x.fillStyle = 'rgba(14,10,26,0.62)';
    x.fillRect(0, 0, sc.width, sc.height);
    x.translate(bx, by);
    x.globalCompositeOperation = 'destination-out';
    for (const [tx, ty] of litTorches()) S.light(x, tx, ty - 14, 25 + Math.round(Math.sin(t * 9 + tx) * 1.2));
    S.light(x, farmer.x, farmer.y - 2 + liftY(), 17);
    S.light(x, 30, H + 4, 46);   // 굴 입구로 들어오는 바깥 빛
    if (by > 20) S.light(x, 30, H + by, 46);   // 화면 밖 띠: 입구 길 아래 끝
    for (const [cx, cy] of map.crystals) S.light(x, cx, cy - 4, 9);
    for (const [mx, my] of map.blueShrooms) S.light(x, mx, my - 4, 6);
    x.globalCompositeOperation = 'source-over';
    ctx.drawImage(sc, -bx, -by);
    // 빛 색: 횃불 둘레는 따뜻하게, 수정 둘레는 푸르게
    ctx.globalAlpha = 0.13;
    for (const [tx, ty] of litTorches()) S.disc(ctx, tx, ty - 14, 15, '#feae34');
    for (const [cx, cy] of map.crystals) S.disc(ctx, cx, cy - 4, 6, '#2ce8f5');
    ctx.globalAlpha = 1;
  }

  function drawFlames() {
    const v = A.vfx('Fire/Torch');
    for (const [tx, ty] of litTorches()) {
      const f = Math.floor(t * 14 + tx) % v.n;
      ctx.drawImage(v.img, f * 32, 0, 32, 32, Math.round(tx - 16), Math.round(ty - 13 - 28), 32, 32);
    }
  }

  function draw() {
    const { bx, by } = G.Frame, ext = extFor(built[ch]);
    ctx.setTransform(1, 0, 0, 1, bx, by);
    if (!map.cave) {
      ctx.drawImage(sky, -bx, -by);
      for (const c of clouds) if (c.far) S.drawCloud(ctx, c);
      for (const b of birds) S.drawBird(ctx, b, t);
      for (const c of clouds) if (!c.far) S.drawCloud(ctx, c);
    }
    if (ext) ctx.drawImage(ext, -bx, -by);
    ctx.drawImage(built[ch].land, 0, 0);
    drawGate();
    if (duck) drawDuck();
    if (map.toad) drawPondToad();
    drawVfx(ctx, 'back');
    const things = [
      ...trees.map(tr => ({ y: tr.y, d: () => S.drawTree(ctx, tr, t) })),
      ...crops.map(c => ({ y: c.y, d: () => drawCrop(c) })),
      ...animals.map(a => ({ y: a.y, d: () => S.drawAnimal(ctx, a) })),
      ...moles.map(m => ({ y: m.y, d: () => drawMole(m) })),
    ];
    things.sort((a, b) => a.y - b.y).forEach(o => o.d());
    drawVfx(ctx, 'front');
    if (map.cave) {
      for (const b of bats) drawBat(b);
      drawDark();
      drawFlames();
    }
    S.drawHearts(ctx, hearts);
    drawTop();
  }

  // ---------------------------------------------------------------- 입력: 동물·두더지 누르기
  canvas.addEventListener('pointerdown', e => {
    if (!map) return;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * canvas.width - G.Frame.bx, py = (e.clientY - r.top) / r.height * canvas.height - G.Frame.by;
    // 내 농부를 누르면 서 있는 칸을 누른 것과 같다
    const f = farmer;
    const fy = f.y + liftY();
    if (G.StageMap.onFarmer && f.node >= 0 && !f.travel && Math.abs(px - f.x) < 7 && py > fy - 18 && py < fy + 6) { G.StageMap.onFarmer(ch, f.node); return; }
    if (S.poke(animals, hearts, px, py)) return;
    for (const m of moles) {
      if (Math.hypot(m.x - px, m.y - 6 - py) < 10) {
        // 두더지는 몬스터라 하트 대신(사용자): 나와 있으면 콩 맞고 쏙 숨어 한참 안 나오고, 숨어 있으면 깜짝 고개를 내민다
        G.Sound.init();
        if (m.up > 0.4) {
          m.wait = rand(4, 7);
          addVfx('Smoke and Dust/Dust Cloud', m.x, m.y - 6);
          G.Sound.dig(1);
        } else {
          m.wait = 0; m.ph = 0.9;
          G.Sound.dig(0);
        }
        addVfx('Smoke and Dust/Dirt Kick', m.x, m.y - 2);
        return;
      }
    }
  });

  // ---------------------------------------------------------------- 루프
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (map && canvas.offsetParent) { t += dt; update(dt); draw(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  G.Frame.on((bx, by) => {
    G.Frame.fit(canvas, W, H);
    G.Frame.fit(topCv, W, H);
    shade = S.makeCanvas(W + bx * 2, H + by * 2);
    if (sky) sky = buildSky();
  });

  // 지도를 열 때마다. c = 보여 줄 장, cur = 그 장 안에서 농부가 설 칸 (그 칸 앞에 선다),
  // n = 그 장에 실제로 있는 판 수 (뒤의 칸 자리는 길만 있고 울타리로 막힘)
  // o.next = 다음 할 칸 (이 장에 없으면 -1), o.mood = 한마디 종류 (LINES)
  function show(look, c, cur, n, gate, o) {
    o = o || {};
    nextNode = o.next == null ? -1 : o.next;
    hideSay(); sayEl.className = '';
    mood = o.mood || 'open'; arriveMood = null; greetT = 0.55;   // 화면이 밝아지고 나서
    if (!sky) sky = buildSky();
    gateState = gate || null;
    const prevCh = ch, prevNode = farmer.node;
    if (c !== ch || n !== open) {
      ch = c; map = MAPS[c]; open = n;
      if (!built[c] || built[c].open !== n) {
        const sp = S.spline(map.route), land = buildLand(map, sp);
        paintBarrier(land.getContext('2d'), map, sp);
        built[c] = { land, route: sp, open: n };
      }
      reset();
    }
    sheets = A.farmerSheets(look);
    trailVfx = G.lookItem('trail', look.trail).vfx || null;
    const f = farmer;
    if (prevCh === c && prevNode >= 0 && cur > prevNode && cur - prevNode <= 3) f.travel = { to: standS(cur), node: cur, delay: 0.45 };
    else if (MAPS[prevCh] && prevCh === c - 1 && prevNode === MAPS[prevCh].nodes.length - 1 && cur === 0) {
      // 앞 장 마지막 칸에서 넘어옴: 화면 아래 길 끝에서 굴러 들어온다
      const p = S.along(route(), 0);
      Object.assign(f, { s: 0, x: p.x, y: p.y, node: -1, ch: c, cheer: 0 });
      f.travel = { to: standS(0), node: 0, delay: 0.3 };
    } else if (cur !== f.node || f.travel || prevCh !== c) place(cur);
    if (f.travel) { arriveMood = mood; greetT = -1; }   // 굴러가서 닿으면 한마디
  }

  G.StageMap = {
    show,
    goTo,
    hurry,
    nodes: c => MAPS[c].nodes,
    exit: c => MAPS[c].exit || null,     // 다음 장으로 가는 자리 (윗 울타리 문)
    gate: c => gateX(MAPS[c]) != null ? [gateX(MAPS[c]) + 8, LAND_Y - 4] : null,   // 닫힌 문 가운데 (자물쇠 누르는 자리)
    rattle: () => { rattleT = 0.35; },
    entry: c => MAPS[c].entry || null,   // 앞 장으로 돌아가는 자리 (아래 길 입구)
    // 테스트용
    peek: () => ({ ch, node: farmer.node, anim: farmer.anim, x: Math.round(farmer.x), y: Math.round(farmer.y), travel: !!farmer.travel,
      say: sayT > 0 ? lastLine : '', arrow: showArrow(), lift: +farmer.lift.toFixed(2),
      moles: moles.map(m => ({ x: m.x, y: m.y, up: +m.up.toFixed(2), wait: +m.wait.toFixed(1) })), hearts: hearts.length }),
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) { t += dt; update(dt); } draw(); },
  };
})();
