// 굴러라 농부 — 타이틀(로비) 배경
// 하늘(빛줄기·구름·새) → 언덕·풍차·나무 → 울타리 친 마당.
// 마당에서는 내 농부가 돌아다니며 작물에 물을 주고, 동물들이 어슬렁거린다.
// 가끔 고블린이 다 익은 작물을 훔쳐 가면 농부가 굴러가서 튕겨 낸다.
// 마당을 누르면 농부가 그쪽으로 구르고, 동물을 누르면 하트가 뜬다.
// 마당 = 내 농장: 집·우물·덤불·꽃과 산 동물이 자리마다 놓이고, 동물 친구는 농부를 졸졸 따라다닌다.
(function () {
  const A = G.Assets, S = G.Scene;
  const W = 144, H = 296;
  const YARD_Y = 228;            // 마당이 시작되는 줄 (울타리 바로 아래). 마당 높이 68
  const SUN = [72, 95];          // 로고 뒤 빛줄기 가운데
  const MILL = { x: 15, y: YARD_Y - 10, h: 26 };   // 풍차 탑 밑동과 높이 (날개가 버튼 밑으로 덜 들어가게 낮고 왼쪽에)
  const HUB = [MILL.x, MILL.y - MILL.h - 2];  // 날개 축

  const canvas = document.getElementById('lobby');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  let sky = null, land = null, landExt = null;   // 한 번만 그려 두는 배경 (landExt = 화면 밖 띠에 이어 그린 언덕·울타리·마당)
  let look = null, sheets = null, trailVfx = null;
  let t = 0, last = performance.now();
  let rng = Math.random;

  const rand = (a, b) => a + rng() * (b - a);
  const pick = arr => arr[Math.floor(rng() * arr.length)];

  // ---------------------------------------------------------------- 배경 (한 번만)
  // 화면 밖 띠(G.Frame bx·by)까지: 하늘은 위로, 언덕·울타리·마당은 옆으로, 마당과 흙길은 아래로 잇는다.
  // 화면 안(144×296)은 land 가 그대로 덮는다.
  function buildSky() {
    const { bx, by } = G.Frame;
    const [c, x] = S.makeCanvas(W + bx * 2, H + by * 2);
    x.translate(bx, by);
    S.sky(x, W + bx * 2, YARD_Y, -bx, -by);
    return c;
  }
  function buildLandExt() {
    const { bx, by } = G.Frame;
    if (!bx && !by) return null;
    const w = W + bx * 2, [c, x] = S.makeCanvas(w, H + by * 2);
    x.translate(bx, by);
    S.hills(x, w, YARD_Y, YARD_Y - 40, YARD_Y - 22, -bx);
    S.grassAt(x, -bx, YARD_Y, w, H - YARD_Y + by, 4242);
    if (by > 0) {   // 흙길: 화면 안과 같은 길 + 아래 끝에서 곧게 더
      x.setTransform(1, 0, 0, 1, 0, 0);
      const sh = pts => pts.map(([px, py]) => [px + bx, py + by]), k = (by + 24) / 14;
      S.paintPath(x, [
        { pts: sh(PATHS[0].pts), width: 15, fade: 16 }, { pts: sh(PATHS[1].pts), width: 9, wobble: 0.8, fade: 8 },
        { pts: sh([[64 - 3 * k, H + 12 + 14 * k], [64, H + 12]]), width: 15 },
      ], { seed: 11, ox: bx, oy: by });
      x.translate(bx, by);
    }
    const tile = S.tileFn(x);
    for (let tx = -Math.ceil(bx / 16) * 16; tx < W + bx; tx += 16) if (tx < 0 || tx >= W) tile(39, 2, tx, YARD_Y - 12);
    return c;
  }

  const GATE_X = 56;   // 울타리 문 (길이 들어오는 자리)
  const PATHS = [
    { pts: [[64, H + 12], [67, YARD_Y + 54], [63, YARD_Y + 34], [58, YARD_Y + 14], [GATE_X, YARD_Y - 2], [GATE_X - 1, YARD_Y - 16]] },
    { pts: [[62, YARD_Y + 24], [74, YARD_Y + 28], [88, YARD_Y + 28]] },
  ];

  function buildLand() {
    const [c, x] = S.makeCanvas(W, H);
    const tile = S.tileFn(x);
    S.hills(x, W, YARD_Y, YARD_Y - 40, YARD_Y - 22);
    // 풍차 탑 (날개는 따로 돈다)
    const mx = MILL.x, my = MILL.y, th = MILL.h;
    for (let k = 0; k < th; k++) {
      const half = Math.round(7 - (k / th) * 2.5), yy = my - k;
      x.fillStyle = '#5a3d24'; x.fillRect(mx - half - 1, yy, half * 2 + 2, 1);
      x.fillStyle = '#e6d2ae'; x.fillRect(mx - half, yy, half, 1);
      x.fillStyle = '#c9a97c'; x.fillRect(mx, yy, half, 1);
      if (k % 6 === 0 && k > 0) { x.fillStyle = '#b8966a'; x.fillRect(mx - half, yy, half * 2, 1); }
    }
    x.fillStyle = '#5a3d24'; x.fillRect(mx - 2, my - 7, 4, 7);      // 문
    x.fillStyle = '#3b2615'; x.fillRect(mx - 1, my - 6, 2, 6);
    x.fillStyle = '#5a3d24'; x.fillRect(mx - 1, my - 19, 3, 4);     // 창
    x.fillStyle = '#ffe9a8'; x.fillRect(mx, my - 18, 1, 2);
    // 지붕
    for (let k = 0; k < 9; k++) {
      const half = 7 - Math.floor(k * 0.8), yy = my - th - k;
      x.fillStyle = '#5a2016'; x.fillRect(mx - half - 1, yy, half * 2 + 2, 1);
      x.fillStyle = k < 2 ? '#a3311f' : '#d9472e'; x.fillRect(mx - half, yy, half * 2, 1);
      x.fillStyle = '#f07a52'; if (half > 1) x.fillRect(mx - half + 1, yy, 1, 1);
    }
    // 마당 풀
    S.grass(x, 0, YARD_Y, W, H - YARD_Y, 4242);
    // 흙길: 아래에서 올라와 울타리 문을 지나 언덕 너머로 가늘어지고, 중간에 밭으로 가는 샛길
    S.paintPath(x, [
      { pts: PATHS[0].pts, width: 15, fade: 16 },
      { pts: PATHS[1].pts, width: 9, wobble: 0.8, fade: 8 },
    ], { seed: 11 });
    // 울타리: 문 자리만 비우고 양쪽 끝은 기둥으로 마무리
    const gate = Math.floor(GATE_X / 16) * 16;
    for (let tx = 0; tx < W; tx += 16) {
      if (tx === gate) continue;
      tile(tx === gate - 16 ? 42 : tx === gate + 16 ? 38 : 39, 2, tx, YARD_Y - 12);
    }
    // 밭 흙
    for (const p of PLOTS) x.drawImage(A.img.soil, p.x - 8, p.y - 6);
    return c;
  }

  // ---------------------------------------------------------------- 내 농장 자리
  // 아래 가운데(밑동) 기준. 꽃은 두 군데에 같은 꽃을 깐다.
  const SPOTS = {
    hut: { x: 122, y: YARD_Y + 13 },
    well: { x: 20, y: YARD_Y + 38 },
    bush: { x: 33, y: YARD_Y + 16 },
    flower: { x: 44, y: YARD_Y + 33 },
    poop: { x: 80, y: YARD_Y + 40 },   // 길과 밭 사이 풀밭, 닭이 노는 자리 바로 위
  };
  const FLOWER2 = { x: 92, y: YARD_Y + 64 };
  // 동물이 어슬렁거리는 곳 [x, y, x0, x1] (닭은 두 마리)
  const PENS = {
    chicken: [[80, YARD_Y + 46, 72, 90], [118, YARD_Y + 52, 104, 132]],
    sheep: [[28, YARD_Y + 54, 16, 40]],
    pig: [[96, YARD_Y + 58, 84, 108]],
    cow: [[48, YARD_Y + 62, 40, 54]],
  };
  let farm = null, decor = [];
  const sprOf = (spot, id) => { const o = id && G.farmItem(spot, id); return o && o.spr; };
  function drawSpr(r, cx, by) {
    ctx.drawImage(A.img.tiles, r[0], r[1], r[2], r[3], Math.round(cx - r[2] / 2), Math.round(by - r[3]), r[2], r[3]);
  }
  const artCache = new Map();
  const artOf = o => { if (!artCache.has(o)) artCache.set(o, G.pixelArtCanvas(o.art)); return artCache.get(o); };
  function buildDecor() {
    decor = [];
    for (const k of ['hut', 'well', 'bush']) {
      const r = sprOf(k, farm[k]);
      if (r) decor.push({ k, r, x: SPOTS[k].x, y: SPOTS[k].y });
    }
    const pp = farm.poop && G.farmItem('poop', farm.poop);
    if (pp) decor.push({ k: 'poop', it: pp, img: artOf(pp), x: SPOTS.poop.x, y: SPOTS.poop.y });
  }
  // 똥: 누르면 꾹 눌렸다가 돌아오고 파리가 놀라 크게 돈다. 보통 똥엔 파리 두 마리, 황금 똥은 한 점씩 반짝
  let poopHit = -9;
  const SHINE = [[-2, 7], [2, 4], [-3, 3], [3, 8], [0, 6]];
  function drawPoop(o) {
    const im = o.img, u = (t - poopHit) / 0.35, sq = u >= 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
    const w = Math.round(im.width * (1 + sq * 0.25)), h = Math.round(im.height * (1 - sq * 0.3));
    S.shadow(ctx, o.x, o.y - 1, im.width - 3);
    ctx.drawImage(im, Math.round(o.x - w / 2), Math.round(o.y - h), w, h);
    if (o.it.flies) {
      const fast = t - poopHit < 1.2;
      for (let i = 0; i < 2; i++) {
        const a = t * (fast ? 11 : 4.5) + i * Math.PI, r = fast ? 9 : 5;
        const fx = Math.round(o.x + Math.cos(a) * r), fy = Math.round(o.y - im.height - 3 + Math.sin(a * 1.7 + i) * 2 - (fast ? 3 : 0));
        if (Math.floor(t * 24 + i) % 2) { ctx.fillStyle = '#c0cbdc'; ctx.fillRect(fx, fy - 1, 1, 1); }   // 날개
        ctx.fillStyle = '#181425'; ctx.fillRect(fx, fy, 1, 1);
      }
    }
    if (o.it.shine && (t * 0.8) % 1 < 0.22) {
      const [dx, dy] = SHINE[Math.floor(t * 0.8) % SHINE.length], sx = Math.round(o.x + dx), sy = Math.round(o.y - dy);
      ctx.fillStyle = '#fee761'; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy, 1, 1);
    }
  }
  function buildAnimals() {
    const old = animals;
    animals = [];
    for (const type of farm.animals) {
      PENS[type].forEach(([x, y, x0, x1], i) => {
        const prev = old.find(a => a.type === type && a.pen === i);
        const a = prev || S.makeAnimal(rand, type, x, y, x0, x1);
        a.pen = i;
        a.buddy = farm.buddy === type && i === 0;
        if (!a.buddy && prev && prev.buddy) { a.x = x; a.y = y; }   // 친구에서 풀려나면 제자리로
        animals.push(a);
      });
    }
  }
  function setFarm(f) {
    farm = Object.assign({}, f, { animals: (f.animals || []).slice() });
    buildDecor();
    if (sky) buildAnimals();
  }
  // 동물 친구: 농부 뒤를 졸졸 (농부가 구르면 같이 뛴다)
  function moveBuddy(a, dt) {
    a.at += dt;
    if (a.hop > 0) a.hop -= dt;
    const tx = farmer.x - farmer.facing * 16, ty = farmer.y + 2;
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d > 4) {
      const sp = Math.min(90, 18 + d * 2.2);
      a.x += dx / d * sp * dt; a.y += dy / d * sp * dt;
      if (Math.abs(dx) > 1) a.facing = dx > 0 ? 1 : -1;
      a.wait = 0;
    } else {
      a.wait = 1;
      a.facing = farmer.x >= a.x ? 1 : -1;
    }
    if (farmer.state === 'cheer' && a.hop <= 0) { a.hop = 0.5; hearts.push({ x: a.x, y: a.y - 22, t: 0 }); }
  }

  // ---------------------------------------------------------------- 움직이는 것들
  const PLOTS = [
    { x: 98, y: YARD_Y + 20 }, { x: 114, y: YARD_Y + 20 }, { x: 130, y: YARD_Y + 20 },
    { x: 98, y: YARD_Y + 36 }, { x: 114, y: YARD_Y + 36 }, { x: 130, y: YARD_Y + 36 },
  ];
  const CROP_TYPES = Object.keys(G.CROPS);
  let crops = [], clouds = [], birds = [], animals = [], trees = [], vfx = [], hearts = [];
  let farmer = null, goblin = null, goblinT = 6, birdT = 3, millSpin = 0;

  function reset() {
    t = 0;
    crops = PLOTS.map((p, i) => ({ x: p.x, y: p.y, type: CROP_TYPES[i % CROP_TYPES.length], stage: [5, 3, 5, 2, 4, 1][i], growT: rand(4, 9) }));
    clouds = [];
    const bx = G.Frame.bx;
    for (let i = 0; i < 7 + Math.round(bx / 20); i++) clouds.push(S.makeCloud(rand, rand(-20 - bx, W + 20 + bx), 10, YARD_Y - 50));
    birds = [];
    animals = [];
    buildAnimals();
    trees = [
      // 오른쪽 숲은 버튼 오른쪽 끝(x 112) 밖으로
      { key: 'deco.pine', fw: 28, x: 121, y: YARD_Y - 10, ph: 0 },
      { key: 'deco.tree', fw: 32, x: 135, y: YARD_Y - 5, ph: 1.3 },
      { key: 'deco.pine', fw: 28, x: 146, y: YARD_Y - 14, ph: 2.1 },
      { key: 'deco.tree', fw: 32, x: 38, y: YARD_Y - 7, ph: 0.7 },
      // 화면 밖 띠 (넓은 화면에서만 보인다)
      { key: 'deco.pine', fw: 28, x: -16, y: YARD_Y - 12, ph: 1.6 },
      { key: 'deco.tree', fw: 32, x: -34, y: YARD_Y - 6, ph: 0.3 },
      { key: 'deco.tree', fw: 32, x: 166, y: YARD_Y - 7, ph: 2.6 },
      { key: 'deco.pine', fw: 28, x: 184, y: YARD_Y - 13, ph: 0.9 },
    ];
    vfx = []; hearts = [];
    farmer = { x: 56, y: YARD_Y + 30, facing: 1, state: 'idle', st: 1.5, anim: 'idle', at: 0, task: null, vx: 0, vy: 0 };
    goblin = null;
    goblinT = rand(5, 8);
  }

  function addVfx(name, x, y, o) {
    const v = A.vfx(name);
    vfx.push(Object.assign({ img: v.img, n: v.n, x, y, t: 0, fps: 24, a: 1, back: false }, o || {}));
  }

  // ---------------------------------------------------------------- 농부
  const FARMER_FPS = { idle: 8, walk: 10, roll: 16, water: 7, jump: 12, hurt: 10 };
  const setState = (s, st) => { farmer.state = s; farmer.st = st || 0; };
  const setAnim = a => { if (farmer.anim !== a) { farmer.anim = a; farmer.at = 0; } };

  function nextFarmerTask() {
    const thirsty = crops.filter(c => c.stage < 5 && !c.taken);
    if (thirsty.length && rng() < 0.55) {
      const c = pick(thirsty);
      farmer.task = { kind: 'water', crop: c };
      farmer.tx = c.x - 13; farmer.ty = c.y + 3;
    } else {
      farmer.task = null;
      farmer.tx = rand(22, 82); farmer.ty = rand(YARD_Y + 12, H - 16);
    }
    setState('walk');
  }

  function updateFarmer(dt) {
    const f = farmer;
    f.at += dt;
    f.st -= dt;
    switch (f.state) {
      case 'idle':
        setAnim('idle');
        if (f.st <= 0) nextFarmerTask();
        break;
      case 'walk': {
        setAnim('walk');
        const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy);
        if (d < 1.5) {
          if (f.task && f.task.kind === 'water') { f.facing = 1; setState('water', 2.4); }
          else setState('idle', rand(1.2, 3));
        } else {
          const sp = 20;
          f.x += dx / d * sp * dt; f.y += dy / d * sp * dt;
          if (Math.abs(dx) > 0.5) f.facing = dx > 0 ? 1 : -1;
        }
        break;
      }
      case 'water':
        setAnim('water');
        if (Math.floor(f.st * 3) !== Math.floor((f.st + dt) * 3)) addVfx('Magic/Water Splash', f.x + 12, f.y - 2, { fps: 30, a: 0.8 });
        if (f.st <= 0) {
          const c = f.task.crop;
          if (!c.taken && c.stage < 5) {
            c.stage++;
            addVfx('Pickups and UI/Item Glow', c.x, c.y - 6, { a: 0.9 });
          }
          f.task = null;
          setState('idle', rand(1, 2.5));
        }
        break;
      case 'alert':
        setAnim('idle');
        if (f.st <= 0) setState('chase');
        break;
      case 'chase':
      case 'rollTo': {
        setAnim('roll');
        const chase = f.state === 'chase';
        const tx = chase ? goblin.x - 4 : f.tx, ty = chase ? goblin.y : f.ty;
        const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
        const sp = chase ? 150 : 110;
        if (Math.abs(dx) > 0.5) f.facing = dx > 0 ? 1 : -1;
        rollTrail(dt);
        if (chase && d < 8) { hitGoblin(); break; }
        if (d < 2) { setState(chase ? 'idle' : 'skid', chase ? 1 : 0.25); f.vx = dx / (d || 1) * 40; f.vy = 0; break; }
        f.x += dx / d * Math.min(sp * dt, d); f.y += dy / d * Math.min(sp * dt, d);
        break;
      }
      case 'skid':
        setAnim('idle');
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.vx *= Math.pow(0.02, dt); f.vy *= Math.pow(0.02, dt);
        if (f.st <= 0) { const n = f.next; f.next = null; setState(n || 'idle', n === 'cheer' ? 0.75 : rand(1, 2)); }
        break;
      case 'cheer':
        setAnim('jump');
        if (f.st <= 0) setState('idle', rand(1.5, 3));
        break;
    }
    f.x = Math.max(10, Math.min(W - 10, f.x));
    f.y = Math.max(YARD_Y + 8, Math.min(H - 14, f.y));
  }

  let trailT = 0;
  function rollTrail(dt) {
    trailT -= dt;
    if (trailT > 0) return;
    trailT = trailVfx ? 0.06 : 0.1;
    if (trailVfx) addVfx(trailVfx, farmer.x + rand(-2, 2), farmer.y - 6 + rand(-2, 2), { fps: 32, a: 0.95, back: true });
    else addVfx('Smoke and Dust/Dust Cloud', farmer.x, farmer.y + 2, { fps: 30, a: 0.55, back: true });
  }

  // ---------------------------------------------------------------- 고블린
  function spawnGoblin() {
    const ripe = crops.filter(c => c.stage >= 5 && !c.taken);
    if (!ripe.length || !['idle', 'walk', 'water'].includes(farmer.state)) { goblinT = 2; return; }
    const c = ripe.sort((a, b) => a.x - b.x || a.y - b.y)[0];   // 가장 안쪽 작물 → 농부가 쫓아가 잡을 시간이 있다
    goblin = { x: W + 12, y: c.y + 2, crop: c, state: 'sneak', at: 0, st: 0, facing: -1, vx: 0, vy: 0, rot: 0 };
  }

  function updateGoblin(dt) {
    const g = goblin;
    g.at += dt; g.st -= dt;
    switch (g.state) {
      case 'sneak': {
        const tx = g.crop.x + 9, dx = tx - g.x;
        if (Math.abs(dx) < 1) { g.state = 'grab'; g.st = 0.5; g.at = 0; break; }
        g.x += Math.sign(dx) * 22 * dt;
        break;
      }
      case 'grab':
        if (g.st <= 0) {
          g.crop.taken = true;
          g.has = g.crop.type;
          g.state = 'flee'; g.facing = 1; g.at = 0;
          addVfx('Smoke and Dust/Smoke Puff', g.crop.x, g.crop.y - 4, { a: 0.8 });
          // 농부가 알아차린다
          farmer.task = null;
          farmer.facing = g.x > farmer.x ? 1 : -1;
          setState('alert', 0.5);
        }
        break;
      case 'flee':
        g.x += 20 * dt;
        if (g.x > W + 16) {   // 놓쳤다
          g.crop.taken = false; g.crop.stage = 0;
          goblin = null; goblinT = rand(9, 14);
          if (farmer.state === 'chase' || farmer.state === 'alert') setState('idle', 1);
        }
        break;
      case 'fly':
        g.vy += 420 * dt;
        g.x += g.vx * dt; g.y += g.vy * dt;
        g.rot += 14 * dt;
        if (g.y > H + 40 || g.x > W + 40) { goblin = null; goblinT = rand(9, 15); }
        break;
    }
  }

  function hitGoblin() {
    const g = goblin, f = farmer;
    g.state = 'fly'; g.at = 0;
    g.vx = 70 + rand(0, 30); g.vy = -200; g.rot = 0;
    addVfx('Hit Sparks/Heavy Hit', (g.x + f.x) / 2, g.y - 8);
    addVfx('Pickups and UI/Star Burst', g.x, g.y - 12);
    // 훔친 작물은 밭으로 돌아온다
    const c = g.crop;
    c.taken = false; c.stage = 5; c.pop = 0.4;
    addVfx('Pickups and UI/Coin Sparkle', c.x, c.y - 6);
    g.has = null;
    f.vx = -50; f.vy = 0;
    f.next = 'cheer';
    setState('skid', 0.3);
  }

  // ---------------------------------------------------------------- 그 밖의 것들
  function updateWorld(dt) {
    const bx = G.Frame.bx;
    S.moveClouds(clouds, dt, W + bx * 2, rand, 10, YARD_Y - 50, -bx);
    birdT -= dt;
    if (birdT <= 0) { birdT = rand(8, 16); birds.push(...S.flock(rand, W + bx * 2, 20, YARD_Y - 60, -bx)); }
    for (const b of birds) b.x += b.vx * dt;
    birds = birds.filter(b => b.x > -60 - bx && b.x < W + 60 + bx);

    for (const c of crops) {
      if (c.pop > 0) c.pop -= dt;
      if (c.taken || c.stage >= 5) continue;
      c.growT -= dt;
      if (c.growT <= 0) { c.stage++; c.growT = rand(6, 11); }
    }

    for (const a of animals) { if (a.buddy) moveBuddy(a, dt); else S.moveAnimal(a, dt, rand); }

    millSpin = Math.max(0, millSpin - dt);
    for (const h of hearts) h.t += dt;
    hearts = hearts.filter(h => h.t < 1.2);
    for (const v of vfx) v.t += dt;
    vfx = vfx.filter(v => v.t * v.fps < v.n);

    goblinT -= dt;
    if (!goblin && goblinT <= 0) spawnGoblin();
    if (goblin) updateGoblin(dt);
    updateFarmer(dt);
  }

  // ---------------------------------------------------------------- 그리기
  function drawRays() {
    const [cx, cy] = SUN, n = 14, R = 110 + Math.max(G.Frame.bx, G.Frame.by), rot = t * 0.12;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#fffbe0';
    for (let i = 0; i < n; i++) {
      const a0 = rot + i / n * Math.PI * 2, a1 = a0 + Math.PI / n;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
      ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // 해 (로고 뒤로 살짝)
    S.disc(ctx, cx, cy, 33, 'rgba(255,240,170,0.25)');
    S.disc(ctx, cx, cy, 24, 'rgba(255,236,150,0.35)');
  }

  function drawCrop(c) {
    if (c.taken) return;
    const im = A.img[`crop.${c.type}.${c.stage}`];
    const bob = c.pop > 0 ? -Math.round(Math.sin((0.4 - c.pop) / 0.4 * Math.PI) * 4) : 0;
    ctx.drawImage(im, Math.round(c.x - im.width / 2), Math.round(c.y - im.height + 3 + bob));
    if (c.stage >= 5) {
      const gl = A.img.glint, gf = Math.floor(t * 8 + c.x) % 12;
      if (gf < 6) ctx.drawImage(gl, gf * (gl.width / 6), 0, gl.width / 6, gl.height, Math.round(c.x - 2), Math.round(c.y - im.height - 2), gl.width / 6, gl.height);
    }
  }

  function drawFarmer() {
    const f = farmer, sh = sheets[f.anim];
    const fps = FARMER_FPS[f.anim] || 8;
    let fr = Math.floor(f.at * fps);
    fr = f.anim === 'jump' ? Math.min(fr, sh.n - 1) : fr % sh.n;
    S.shadow(ctx, f.x, f.y + 5, 10);
    S.drawChar(ctx, sh.img, fr, f.x, f.y + 6, f.facing < 0);
    if (f.state === 'alert') {
      const ic = A.img['icon.alert'];
      ctx.drawImage(ic, Math.round(f.x - ic.width / 2), Math.round(f.y - 20 - Math.abs(Math.sin(t * 12)) * 2));
    }
  }

  function drawGoblin() {
    const g = goblin;
    let im, n, fps = 10;
    if (g.state === 'fly') { const s = A.sheets.goblin.none.hurt; im = s.img; n = s.n; }
    else if (g.state === 'flee') { im = A.img['goblin.carry']; n = 8; fps = 12; }
    else if (g.state === 'grab') { const s = A.sheets.goblin.none.idle; im = s.img; n = s.n; }
    else { const s = A.sheets.goblin.none.walk; im = s.img; n = s.n; }
    const fr = g.state === 'fly' ? Math.min(n - 1, Math.floor(g.at * fps)) : Math.floor(g.at * fps) % n;
    if (g.state !== 'fly') S.shadow(ctx, g.x, g.y + 5, 10);
    S.drawChar(ctx, im, fr, g.x, g.y + 6, g.facing < 0, g.state === 'fly' ? g.rot : 0);
    if (g.has) {   // 머리 위로 든 작물
      const ci = A.img[`crop.${g.has}.5`];
      ctx.drawImage(ci, Math.round(g.x - ci.width / 2), Math.round(g.y - 14 - ci.height + Math.round(Math.sin(g.at * 18))));
    }
  }

  function drawVfx(back) {
    for (const v of vfx) {
      if (v.back !== back) continue;
      ctx.globalAlpha = v.a;
      ctx.drawImage(v.img, Math.floor(v.t * v.fps) * 32, 0, 32, 32, Math.round(v.x - 16), Math.round(v.y - 16), 32, 32);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    const { bx, by } = G.Frame;
    ctx.setTransform(1, 0, 0, 1, bx, by);
    ctx.drawImage(sky, -bx, -by);
    drawRays();
    for (const c of clouds) if (c.far) S.drawCloud(ctx, c);
    for (const b of birds) S.drawBird(ctx, b, t);
    for (const c of clouds) if (!c.far) S.drawCloud(ctx, c);
    if (landExt) ctx.drawImage(landExt, -bx, -by);
    ctx.drawImage(land, 0, 0);
    // 풍차 날개 (원본이 큰 탑용이라 반으로 줄여 그린다)
    const mill = A.img['deco.windmill'];
    const mfr = Math.floor(t * (millSpin > 0 ? 30 : 7)) % 9;
    ctx.drawImage(mill, mfr * 112, 0, 112, 112, HUB[0] - 28, HUB[1] - 28, 56, 56);
    for (const tr of trees) S.drawTree(ctx, tr, t);
    // 바닥에 깐 꽃
    const fl = sprOf('flower', farm.flower);
    if (fl) { drawSpr(fl, SPOTS.flower.x, SPOTS.flower.y); drawSpr(fl, FLOWER2.x, FLOWER2.y); }
    // 마당: 뒤에서 앞으로 (y 순)
    drawVfx(true);
    const things = [
      ...crops.map(c => ({ y: c.y, d: () => drawCrop(c) })),
      ...decor.map(o => ({ y: o.y, d: o.img ? () => drawPoop(o) : () => { S.shadow(ctx, o.x, o.y - 1, o.r[2] - 6); drawSpr(o.r, o.x, o.y); } })),
      ...animals.map(a => ({ y: a.y, d: () => S.drawAnimal(ctx, a) })),
      { y: farmer.y + 4, d: drawFarmer },
    ];
    if (goblin && goblin.state !== 'fly') things.push({ y: goblin.y + 4, d: drawGoblin });
    things.sort((a, b) => a.y - b.y).forEach(o => o.d());
    if (goblin && goblin.state === 'fly') drawGoblin();
    drawVfx(false);
    S.drawHearts(ctx, hearts);
  }

  // ---------------------------------------------------------------- 입력: 마당 누르기
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * canvas.width - G.Frame.bx, (e.clientY - r.top) / r.height * canvas.height - G.Frame.by];
  }
  canvas.addEventListener('pointerdown', e => { const [x, y] = toLogical(e); tap(x, y); });
  function tap(x, y) {
    if (!sky) return;
    // 동물: 깡충 + 하트
    if (S.poke(animals, hearts, x, y)) return;
    // 풍차: 빙글빙글
    if (Math.hypot(x - HUB[0], y - HUB[1]) < 20) { millSpin = 2.5; return; }
    // 똥: 꾹
    const pp = decor.find(o => o.k === 'poop');
    if (pp && Math.abs(x - pp.x) < 8 && y < pp.y + 3 && y > pp.y - 13) { poopHit = t; if (G.Sound) G.Sound.dig(0); return; }
    // 마당: 농부가 굴러간다
    if (y > YARD_Y && !['chase', 'alert'].includes(farmer.state)) {
      farmer.task = null;
      farmer.tx = Math.max(10, Math.min(W - 10, x));
      farmer.ty = Math.max(YARD_Y + 8, Math.min(H - 14, y));
      setState('rollTo');
    }
  }

  // ---------------------------------------------------------------- 루프
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (sky && canvas.offsetParent) {
      t += dt;
      updateWorld(dt);
      draw();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  G.Frame.on(() => { G.Frame.fit(canvas, W, H); if (sky) { sky = buildSky(); landExt = buildLandExt(); } });

  // 타이틀을 열 때마다 부른다. 내 농부 모습·내 농장이 바뀌었으면 다시 칠한다.
  function show(l, f) {
    if (f) setFarm(f);
    if (!farm) setFarm(G.DEFAULT_FARM);
    if (!sky) { sky = buildSky(); land = buildLand(); landExt = buildLandExt(); reset(); }
    look = l;
    sheets = A.farmerSheets(l);
    trailVfx = G.lookItem('trail', l.trail).vfx || null;
  }

  // 내 농장 화면이 쓰는 것: 자리 위치(빈 자리 망치·화살표), 놓을 때 반짝, 동물 깡충
  function spotInfo(k) {
    if (k === 'animal') return null;
    const s = SPOTS[k], o = farm[k] && G.farmItem(k, farm[k]);
    return { x: s.x, y: s.y, h: o ? (o.spr ? o.spr[3] : o.art.length) : 0 };
  }
  function burst(k, type) {
    if (k === 'animal' || k === 'buddy') {
      const a = animals.find(o => o.type === type && (k !== 'buddy' || o.buddy)) || animals.find(o => o.type === type);
      if (!a) return;
      a.hop = 0.5;
      hearts.push({ x: a.x, y: a.y - 22, t: 0 });
      if (G.AnimalSfx) G.AnimalSfx.play(a.type);
      if (k === 'animal') addVfx('Pickups and UI/Coin Sparkle', a.x, a.y - 10);
      return;
    }
    const s = SPOTS[k];
    addVfx('Smoke and Dust/Smoke Puff', s.x, s.y - 4, { a: 0.85 });
    addVfx('Pickups and UI/Coin Sparkle', s.x, s.y - 14);
    if (k === 'flower') addVfx('Pickups and UI/Coin Sparkle', FLOWER2.x, FLOWER2.y - 6);
  }
  const animalAt = type => { const a = animals.find(o => o.type === type && !o.buddy) || animals.find(o => o.type === type); return a && { x: a.x, y: a.y }; };

  G.Lobby = {
    show, setFarm, tap, spot: spotInfo, burst, animalAt, canvas, YARD_Y,
    // 테스트용: 지금 상태 보기, 고블린 바로 부르기
    peek: () => ({ farmer: farmer && { state: farmer.state, x: Math.round(farmer.x), y: Math.round(farmer.y) },
                   goblin: goblin && { state: goblin.state, x: Math.round(goblin.x), y: Math.round(goblin.y) },
                   crops: crops.map(c => c.taken ? 'X' : c.stage).join('') }),
    goblinNow: () => { goblinT = 0; },
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) { t += dt; updateWorld(dt); } draw(); },
  };
})();
