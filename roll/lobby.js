// 굴러라 농부 — 타이틀(로비) 배경
// 하늘(빛줄기·구름·새) → 언덕·풍차·나무 → 울타리 친 마당.
// 마당에서는 내 농부가 돌아다니며 작물에 물을 주고, 동물들이 어슬렁거린다.
// 가끔 고블린이 다 익은 작물을 훔쳐 가면 농부가 굴러가서 튕겨 낸다.
// 마당을 누르면 농부가 그쪽으로 구르고, 동물을 누르면 하트가 뜬다.
(function () {
  const A = G.Assets;
  const W = 144, H = 296;
  const YARD_Y = 228;            // 마당이 시작되는 줄 (울타리 바로 아래). 마당 높이 68
  const SUN = [72, 95];          // 로고 뒤 빛줄기 가운데
  const MILL = { x: 15, y: YARD_Y - 10, h: 26 };   // 풍차 탑 밑동과 높이 (날개가 버튼 밑으로 덜 들어가게 낮고 왼쪽에)
  const HUB = [MILL.x, MILL.y - MILL.h - 2];  // 날개 축

  const canvas = document.getElementById('lobby');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  let sky = null, land = null;   // 한 번만 그려 두는 배경
  let look = null, sheets = null, trailVfx = null;
  let t = 0, last = performance.now();
  let rng = Math.random;

  const rand = (a, b) => a + rng() * (b - a);
  const pick = arr => arr[Math.floor(rng() * arr.length)];

  // ---------------------------------------------------------------- 배경 (한 번만)
  function tileFn(x) {
    const T = A.img.tiles;
    return (col, row, dx, dy) => x.drawImage(T, col * 16, row * 16, 16, 16, dx, dy, 16, 16);
  }
  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }

  function buildSky() {
    const [c, x] = makeCanvas();
    // 위는 진하고 지평선으로 갈수록 옅은 하늘
    const g = x.createLinearGradient(0, 0, 0, YARD_Y);
    g.addColorStop(0, '#3a95e6');
    g.addColorStop(0.55, '#6fc2f7');
    g.addColorStop(1, '#c6eafc');
    x.fillStyle = g;
    x.fillRect(0, 0, W, YARD_Y);
    return c;
  }

  function hillY(x, base, amp, f, ph) { return Math.round(base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 1.7) * amp * 0.35); }

  function buildLand() {
    const [c, x] = makeCanvas();
    const tile = tileFn(x);
    // 먼 언덕, 가까운 언덕
    for (let px = 0; px < W; px++) {
      const y1 = hillY(px, YARD_Y - 40, 7, 0.045, 0.6);
      x.fillStyle = '#a9dc7c'; x.fillRect(px, y1, 1, YARD_Y - y1);
      x.fillStyle = '#c4ea98'; x.fillRect(px, y1, 1, 1);
    }
    for (let px = 0; px < W; px++) {
      const y2 = hillY(px, YARD_Y - 22, 5, 0.07, 2.2);
      x.fillStyle = '#76c24f'; x.fillRect(px, y2, 1, YARD_Y - y2);
      x.fillStyle = '#9ad66a'; x.fillRect(px, y2, 1, 1);
      if (px % 7 === 3) { x.fillStyle = '#64ad43'; x.fillRect(px, y2 + 4 + (px % 5), 1, 1); }
    }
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
    // 울타리
    for (let tx = 0; tx < W; tx += 16) tile(39, 2, tx, YARD_Y - 12);
    // 마당 풀
    const r = G.makeRng(4242);
    for (let ty = YARD_Y; ty < H; ty += 16)
      for (let tx = 0; tx < W; tx += 16)
        r.chance(0.7) ? tile(1, 1, tx, ty) : tile(r.int(1, 6), 2, tx, ty);
    // 흙길 (울타리 문 → 아래로)
    for (const [tx, ty] of [[48, YARD_Y], [48, YARD_Y + 16], [64, YARD_Y + 16], [64, YARD_Y + 32], [64, YARD_Y + 48], [64, YARD_Y + 64]])
      tile(3, 1, tx, ty);
    // 밭 흙
    for (const p of PLOTS) x.drawImage(A.img.soil, p.x - 8, p.y - 6);
    return c;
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
    for (let i = 0; i < 7; i++) clouds.push(makeCloud(rand(-20, W + 20)));
    birds = [];
    animals = [
      makeAnimal('sheep', 26, YARD_Y + 14, 14, 40),
      makeAnimal('sheep', 34, YARD_Y + 30, 18, 44),
      makeAnimal('cow', 22, YARD_Y + 50, 14, 42),
      makeAnimal('pig', 84, YARD_Y + 54, 76, 112),
      makeAnimal('chicken', 98, YARD_Y + 47, 84, 132),
      makeAnimal('chicken', 124, YARD_Y + 52, 96, 136),
    ];
    trees = [
      // 오른쪽 숲은 버튼 오른쪽 끝(x 112) 밖으로
      { key: 'deco.pine', fw: 28, x: 121, y: YARD_Y - 10, ph: 0 },
      { key: 'deco.tree', fw: 32, x: 135, y: YARD_Y - 5, ph: 1.3 },
      { key: 'deco.pine', fw: 28, x: 146, y: YARD_Y - 14, ph: 2.1 },
      { key: 'deco.tree', fw: 32, x: 38, y: YARD_Y - 7, ph: 0.7 },
    ];
    vfx = []; hearts = [];
    farmer = { x: 56, y: YARD_Y + 30, facing: 1, state: 'idle', st: 1.5, anim: 'idle', at: 0, task: null, vx: 0, vy: 0 };
    goblin = null;
    goblinT = rand(5, 8);
  }

  function makeCloud(x) {
    const big = rng() < 0.45;
    const n = big ? 4 : 3, parts = [];
    let px = 0;
    for (let i = 0; i < n; i++) {
      const r = big ? rand(5, 9) : rand(3, 6);
      parts.push({ dx: px, dy: -r * 0.5 + rand(-1, 1), r });
      px += r * rand(1.1, 1.5);
    }
    return { x, y: rand(10, YARD_Y - 50), w: px, parts, sp: big ? rand(4, 6) : rand(2, 3.5), far: !big };
  }

  function makeAnimal(type, x, y, x0, x1) {
    return { type, x, y, x0, x1, tx: x, facing: rng() < 0.5 ? -1 : 1, wait: rand(0.5, 3), at: rand(0, 2), hop: 0,
             sp: type === 'chicken' ? 12 : type === 'pig' ? 8 : 5 };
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
    for (const c of clouds) {
      c.x += c.sp * dt;
      if (c.x > W + 10) Object.assign(c, makeCloud(-c.w - rand(5, 30)));
    }
    birdT -= dt;
    if (birdT <= 0) {
      birdT = rand(8, 16);
      const n = 2 + Math.floor(rng() * 3), y = rand(20, YARD_Y - 60), dir = rng() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) birds.push({ x: dir > 0 ? -10 - i * 7 : W + 10 + i * 7, y: y + (i % 2) * 4 - i, vx: dir * rand(16, 20), ph: rng() * 6 });
    }
    for (const b of birds) b.x += b.vx * dt;
    birds = birds.filter(b => b.x > -60 && b.x < W + 60);

    for (const c of crops) {
      if (c.pop > 0) c.pop -= dt;
      if (c.taken || c.stage >= 5) continue;
      c.growT -= dt;
      if (c.growT <= 0) { c.stage++; c.growT = rand(6, 11); }
    }

    for (const a of animals) {
      a.at += dt;
      if (a.hop > 0) a.hop -= dt;
      if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) a.tx = rand(a.x0, a.x1); continue; }
      const dx = a.tx - a.x;
      if (Math.abs(dx) < 0.6) { a.wait = rand(1.5, 5); continue; }
      a.facing = dx > 0 ? 1 : -1;
      a.x += Math.sign(dx) * a.sp * dt;
    }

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
    const [cx, cy] = SUN, n = 14, R = 110, rot = t * 0.12;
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
    disc(cx, cy, 33, 'rgba(255,240,170,0.25)');
    disc(cx, cy, 24, 'rgba(255,236,150,0.35)');
  }

  function disc(cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      ctx.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2, 1);
    }
  }

  function drawCloud(c) {
    const x0 = Math.round(c.x), y0 = Math.round(c.y);
    // 그림자 → 몸통 → 밝은 윗면 순서로 원을 겹친다
    for (const p of c.parts) disc(x0 + p.dx, y0 + p.dy + 1, p.r, c.far ? '#cfe9fb' : '#d4ebfb');
    ctx.fillStyle = c.far ? '#cfe9fb' : '#d4ebfb';
    ctx.fillRect(x0 - 2, y0, Math.round(c.w) + 2, 3);
    for (const p of c.parts) disc(x0 + p.dx, y0 + p.dy - 1, p.r - 1, c.far ? '#f2f9ff' : '#ffffff');
  }

  function drawBird(b) {
    const up = Math.sin(t * 14 + b.ph) > 0;
    const x = Math.round(b.x), y = Math.round(b.y);
    ctx.fillStyle = '#3d5678';
    if (up) { ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); }
    else { ctx.fillRect(x - 2, y, 2, 1); ctx.fillRect(x, y, 2, 1); ctx.fillRect(x - 1, y + 1, 2, 1); }
  }

  function strip(key, fw, frame, x, y, flip, alpha) {
    const im = A.img[key];
    const fh = im.height;
    if (alpha != null) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(Math.round(x) + fw, Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(im, frame * fw, 0, fw, fh, 0, 0, fw, fh);
      ctx.restore();
    } else ctx.drawImage(im, frame * fw, 0, fw, fh, Math.round(x), Math.round(y), fw, fh);
    ctx.globalAlpha = 1;
  }

  function drawChar(im, frame, x, y, flip, rot) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (rot) ctx.rotate(rot);
    ctx.scale(flip ? -1 : 1, 1);
    ctx.drawImage(im, frame * A.CHAR_FW, 0, A.CHAR_FW, A.CHAR_FH, -A.CHAR_AX, -A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
    ctx.restore();
  }

  function shadow(x, y, w) {
    ctx.fillStyle = 'rgba(40,60,20,0.28)';
    ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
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

  function drawAnimal(a) {
    const key = `animal.${a.type}`, moving = a.wait <= 0;
    const fr = Math.floor(a.at * (moving ? 8 : 4)) % 4;
    const hop = a.hop > 0 ? Math.round(Math.sin((0.5 - a.hop) / 0.5 * Math.PI) * 5) : 0;
    shadow(a.x, a.y - 1, a.type === 'chicken' ? 6 : 10);
    strip(key, 32, fr, a.x - 16, a.y - 24 - hop, a.facing > 0);
  }

  function drawFarmer() {
    const f = farmer, sh = sheets[f.anim];
    const fps = FARMER_FPS[f.anim] || 8;
    let fr = Math.floor(f.at * fps);
    fr = f.anim === 'jump' ? Math.min(fr, sh.n - 1) : fr % sh.n;
    shadow(f.x, f.y + 5, 10);
    drawChar(sh.img, fr, f.x, f.y + 6, f.facing < 0);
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
    if (g.state !== 'fly') shadow(g.x, g.y + 5, 10);
    drawChar(im, fr, g.x, g.y + 6, g.facing < 0, g.state === 'fly' ? g.rot : 0);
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
    ctx.drawImage(sky, 0, 0);
    drawRays();
    for (const c of clouds) if (c.far) drawCloud(c);
    for (const b of birds) drawBird(b);
    for (const c of clouds) if (!c.far) drawCloud(c);
    ctx.drawImage(land, 0, 0);
    // 풍차 날개 (원본이 큰 탑용이라 반으로 줄여 그린다)
    const mill = A.img['deco.windmill'];
    const mfr = Math.floor(t * (millSpin > 0 ? 30 : 7)) % 9;
    ctx.drawImage(mill, mfr * 112, 0, 112, 112, HUB[0] - 28, HUB[1] - 28, 56, 56);
    for (const tr of trees) {
      const im = A.img[tr.key], fr = Math.floor(t * 3 + tr.ph) % 4;
      ctx.drawImage(im, fr * tr.fw, 0, tr.fw, im.height, Math.round(tr.x - tr.fw / 2), Math.round(tr.y - im.height), tr.fw, im.height);
    }
    // 마당: 뒤에서 앞으로 (y 순)
    drawVfx(true);
    const things = [
      ...crops.map(c => ({ y: c.y, d: () => drawCrop(c) })),
      ...animals.map(a => ({ y: a.y, d: () => drawAnimal(a) })),
      { y: farmer.y + 4, d: drawFarmer },
    ];
    if (goblin && goblin.state !== 'fly') things.push({ y: goblin.y + 4, d: drawGoblin });
    things.sort((a, b) => a.y - b.y).forEach(o => o.d());
    if (goblin && goblin.state === 'fly') drawGoblin();
    drawVfx(false);
    const love = A.img['icon.love'];
    for (const h of hearts) {
      ctx.globalAlpha = Math.min(1, (1.2 - h.t) * 3);
      ctx.drawImage(love, Math.round(h.x - love.width / 2), Math.round(h.y - h.t * 10));
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- 입력: 마당 누르기
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
  }
  canvas.addEventListener('pointerdown', e => {
    if (!sky) return;
    const [x, y] = toLogical(e);
    // 동물: 깡충 + 하트
    for (const a of animals) {
      if (Math.hypot(a.x - x, a.y - 8 - y) < 11) {
        a.hop = 0.5; a.wait = Math.max(a.wait, 0.6);
        hearts.push({ x: a.x, y: a.y - 22, t: 0 });
        return;
      }
    }
    // 풍차: 빙글빙글
    if (Math.hypot(x - HUB[0], y - HUB[1]) < 20) { millSpin = 2.5; return; }
    // 마당: 농부가 굴러간다
    if (y > YARD_Y && !['chase', 'alert'].includes(farmer.state)) {
      farmer.task = null;
      farmer.tx = Math.max(10, Math.min(W - 10, x));
      farmer.ty = Math.max(YARD_Y + 8, Math.min(H - 14, y));
      setState('rollTo');
    }
  });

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

  // 타이틀을 열 때마다 부른다. 내 농부 모습이 바뀌었으면 다시 칠한다.
  function show(l) {
    if (!sky) { sky = buildSky(); land = buildLand(); reset(); }
    look = l;
    sheets = A.farmerSheets(l);
    trailVfx = G.lookItem('trail', l.trail).vfx || null;
  }

  G.Lobby = {
    show,
    // 테스트용: 지금 상태 보기, 고블린 바로 부르기
    peek: () => ({ farmer: farmer && { state: farmer.state, x: Math.round(farmer.x), y: Math.round(farmer.y) },
                   goblin: goblin && { state: goblin.state, x: Math.round(goblin.x), y: Math.round(goblin.y) },
                   crops: crops.map(c => c.taken ? 'X' : c.stage).join('') }),
    goblinNow: () => { goblinT = 0; },
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) { t += dt; updateWorld(dt); } draw(); },
  };
})();
