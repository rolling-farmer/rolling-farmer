// 굴러라 농부 — 스테이지 지도
// 로비처럼 하늘·언덕·풀밭 한 장면. 흙길이 화면 아래에서 들어와 1-1 → 1-12 칸을 차례로 지나
// 울타리 문을 넘어 언덕 너머(다음 장)로 사라진다. 길가에 연못·밭·나무·동물.
// 칸(버튼)은 screens.js가 HTML로 얹고, 여기서는 풍경과 내 농부만 그린다.
// 내 농부는 지금 할 칸 바로 앞 길 위에 서 있고, 새 칸이 열린 뒤 지도로 오면 그 칸까지 굴러간다.
(function () {
  const A = G.Assets, S = G.Scene;
  const W = 144, H = 296, LAND_Y = 64;
  const NODES = [[38, 258], [72, 250], [108, 258], [118, 226], [86, 207], [50, 200],
                 [24, 176], [44, 150], [80, 146], [114, 132], [104, 104], [68, 90]];
  const ROUTE = [[28, 318], [32, 288], ...NODES, [50, 74], [40, 60], [34, 48], [30, 40]];
  const FIRST = 2;     // ROUTE 안에서 첫 칸의 순번
  const BEHIND = 19;   // 농부는 칸보다 이만큼 앞(길 위, 앞 칸과의 사이쯤)에 선다
  const GATE = 32;     // 윗 울타리 문 자리 (16px 칸)
  const POND = { x: 36, y: 229, rx: 19, ry: 9 };
  const PLOTS = [[96, 174], [112, 174], [128, 174], [96, 188], [112, 188], [128, 188]];

  const canvas = document.getElementById('stageMap');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  let sky = null, land = null, route = null;
  let sheets = null, trailVfx = null;
  let t = 0, last = performance.now();
  const rand = (a, b) => a + Math.random() * (b - a);

  let clouds = [], birds = [], birdT = 2, animals = [], trees = [], hearts = [], vfx = [], crops = [], duck = null;
  const farmer = { s: 0, x: 0, y: 0, facing: 1, anim: 'idle', at: 0, node: -1, travel: null, cheer: 0, puff: 0 };

  // ---------------------------------------------------------------- 배경 (한 번만)
  function buildSky() {
    const [c, x] = S.makeCanvas(W, H);
    S.sky(x, W, LAND_Y);
    return c;
  }

  function buildLand() {
    const [c, x] = S.makeCanvas(W, H);
    const tile = S.tileFn(x);
    S.hills(x, W, LAND_Y, LAND_Y - 22, LAND_Y - 9);
    S.grass(x, 0, LAND_Y, W, H - LAND_Y, 777);
    S.paintPond(x, POND.x, POND.y, POND.rx, POND.ry);
    S.paintPath(x, [{ sp: route, width: 13, fade: 26 }], { seed: 5, tuftEvery: 14 });
    // 윗 울타리 (길 지나는 자리는 문)
    for (let tx = 0; tx < W; tx += 16) {
      if (tx === GATE) continue;
      tile(tx === GATE - 16 ? 42 : tx === GATE + 16 ? 38 : 39, 2, tx, LAND_Y - 12);
    }
    for (const [px, py] of PLOTS) x.drawImage(A.img.soil, px - 8, py - 6);
    tile(31, 4, 126, 262);   // 바위
    tile(31, 4, 0, 204);
    // 버섯 무더기
    const mu = A.img['deco.mushroom'], mw = mu.width / 4;
    for (const [mx, my, f] of [[56, 126, 0], [64, 130, 2], [132, 226, 1]])
      x.drawImage(mu, f * mw, 0, mw, mu.height, mx - mw / 2, my - mu.height, mw, mu.height);
    return c;
  }

  function reset() {
    t = 0;
    clouds = [];
    for (let i = 0; i < 5; i++) clouds.push(S.makeCloud(rand, rand(-20, W + 20), 8, 34));
    birds = []; hearts = []; vfx = [];
    animals = [
      S.makeAnimal(rand, 'sheep', 80, 237, 64, 96),
      S.makeAnimal(rand, 'cow', 24, 136, 14, 34),
      S.makeAnimal(rand, 'chicken', 108, 200, 100, 134),
      S.makeAnimal(rand, 'chicken', 126, 203, 104, 136),
    ];
    trees = [
      { key: 'deco.pine', fw: 28, x: 8, y: 140, ph: 0.4 },
      { key: 'deco.tree', fw: 32, x: 24, y: 122, ph: 1.1 },
      { key: 'deco.pine', fw: 28, x: 134, y: 100, ph: 2.3 },
      { key: 'deco.tree', fw: 32, x: 136, y: 294, ph: 0.2 },
    ];
    const types = Object.keys(G.CROPS);
    crops = PLOTS.map(([px, py], i) => ({ x: px, y: py, type: types[i % types.length], stage: [5, 4, 5, 3, 5, 4][i] }));
    duck = { x: POND.x, y: POND.y + 1, tx: POND.x, facing: 1, at: 0, wait: 1 };
  }

  function addVfx(name, x, y, o) {
    const v = A.vfx(name);
    vfx.push(Object.assign({ img: v.img, n: v.n, x, y, t: 0, fps: 24, a: 1, back: false }, o || {}));
  }

  // ---------------------------------------------------------------- 내 농부
  const FPS = { idle: 8, roll: 16, jump: 12 };
  const setAnim = a => { if (farmer.anim !== a) { farmer.anim = a; farmer.at = 0; } };
  const standS = i => Math.max(0, route.knotS[FIRST + i] - BEHIND);

  function place(i) {
    const f = farmer, p = S.along(route, standS(i));
    Object.assign(f, { s: p.s, x: p.x, y: p.y, node: i, travel: null, cheer: 0 });
    f.facing = NODES[i][0] >= p.x ? 1 : -1;
    setAnim('idle');
  }

  function updateFarmer(dt) {
    const f = farmer;
    f.at += dt;
    if (f.travel) {
      const tr = f.travel;
      if (tr.delay > 0) { tr.delay -= dt; return; }
      const px = f.x;
      f.s = Math.min(tr.to, f.s + 90 * dt);
      const p = S.along(route, f.s);
      f.x = p.x; f.y = p.y;
      if (Math.abs(p.x - px) > 0.02) f.facing = p.x > px ? 1 : -1;
      setAnim('roll');
      f.puff -= dt;
      if (f.puff <= 0) {
        f.puff = 0.05;
        if (trailVfx) addVfx(trailVfx, f.x + rand(-2, 2), f.y - 6 + rand(-2, 2), { fps: 32, a: 0.95, back: true });
        else addVfx('Smoke and Dust/Dust Cloud', f.x, f.y + 2, { fps: 30, a: 0.55, back: true });
      }
      if (f.s >= tr.to) {
        f.node = tr.node; f.travel = null; f.cheer = 0.75;
        f.facing = NODES[f.node][0] >= f.x ? 1 : -1;
        setAnim('jump');
        addVfx('Pickups and UI/Star Burst', f.x, f.y - 12);
      }
    } else if (f.cheer > 0) {
      f.cheer -= dt;
      if (f.cheer <= 0) setAnim('idle');
    }
  }

  // ---------------------------------------------------------------- 움직임
  function update(dt) {
    S.moveClouds(clouds, dt, W, rand, 8, 34);
    birdT -= dt;
    if (birdT <= 0) { birdT = rand(9, 18); birds.push(...S.flock(rand, W, 10, 40)); }
    for (const b of birds) b.x += b.vx * dt;
    birds = birds.filter(b => b.x > -60 && b.x < W + 60);
    for (const a of animals) S.moveAnimal(a, dt, rand);
    // 오리: 연못 안에서만 왔다 갔다
    duck.at += dt;
    if (duck.wait > 0) { duck.wait -= dt; if (duck.wait <= 0) duck.tx = rand(POND.x - POND.rx + 7, POND.x + POND.rx - 7); }
    else {
      const dx = duck.tx - duck.x;
      if (Math.abs(dx) < 0.5) duck.wait = rand(1.5, 4);
      else { duck.facing = dx > 0 ? 1 : -1; duck.x += Math.sign(dx) * 4 * dt; }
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

  function drawFarmer() {
    const f = farmer, sh = sheets[f.anim], fps = FPS[f.anim] || 8;
    let fr = Math.floor(f.at * fps);
    fr = f.anim === 'jump' ? Math.min(fr, sh.n - 1) : fr % sh.n;
    S.shadow(ctx, f.x, f.y + 5, 10);
    S.drawChar(ctx, sh.img, fr, f.x, f.y + 6, f.facing < 0);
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
    for (const c of clouds) if (c.far) S.drawCloud(ctx, c);
    for (const b of birds) S.drawBird(ctx, b, t);
    for (const c of clouds) if (!c.far) S.drawCloud(ctx, c);
    ctx.drawImage(land, 0, 0);
    drawDuck();
    drawVfx(true);
    const things = [
      ...trees.map(tr => ({ y: tr.y, d: () => S.drawTree(ctx, tr, t) })),
      ...crops.map(c => ({ y: c.y, d: () => drawCrop(c) })),
      ...animals.map(a => ({ y: a.y, d: () => S.drawAnimal(ctx, a) })),
      { y: farmer.y + 4, d: drawFarmer },
    ];
    things.sort((a, b) => a.y - b.y).forEach(o => o.d());
    drawVfx(false);
    S.drawHearts(ctx, hearts);
  }

  // ---------------------------------------------------------------- 입력: 동물 누르기
  canvas.addEventListener('pointerdown', e => {
    if (!land) return;
    const r = canvas.getBoundingClientRect();
    S.poke(animals, hearts, (e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
  });

  // ---------------------------------------------------------------- 루프
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (land && canvas.offsetParent) { t += dt; update(dt); draw(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 지도를 열 때마다. cur = 지금 할 칸 (농부가 그 앞에 선다)
  function show(look, cur) {
    if (!land) { route = S.spline(ROUTE); sky = buildSky(); land = buildLand(); reset(); }
    sheets = A.farmerSheets(look);
    trailVfx = G.lookItem('trail', look.trail).vfx || null;
    const f = farmer;
    if (f.node >= 0 && cur > f.node && cur - f.node <= 3) f.travel = { to: standS(cur), node: cur, delay: 0.45 };
    else if (cur !== f.node || f.travel) place(cur);
  }

  G.StageMap = {
    NODES, show,
    // 테스트용
    peek: () => ({ node: farmer.node, anim: farmer.anim, x: Math.round(farmer.x), y: Math.round(farmer.y), travel: !!farmer.travel }),
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) { t += dt; update(dt); } draw(); },
  };
})();
