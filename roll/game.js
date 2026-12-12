// 굴러라 농부 — 게임 루프, 물리, 렌더링, 입력
(function () {
  const C = G.CFG, A = G.Assets, DEFS = G.ENEMY_DEFS, S = G.Sound;

  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('debug');
  const FORCED_SEED = params.has('seed') ? (parseInt(params.get('seed'), 10) || 1) : null;

  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const ui = {
    hud: $('hud'), hearts: $('hearts'), score: $('score'), waveN: $('waveN'), groundN: $('groundN'),
    shot: $('shotCombo'), shotN: $('shotCombo').querySelector('.n'), banner: $('banner'), tip: $('tip'),
    aimHint: $('aimHint'), flash: $('flash'), floaters: $('floaters'),
    loading: $('loading'), loadText: $('loadText'), menu: $('menu'), over: $('over'), overStats: $('overStats'),
    pause: $('pause'), bests: $('bests'), legend: $('legend'), mute: $('btnMute'), daily: $('btnDaily'),
  };
  const TINT_COLOR = { goblin: '#6cbf3c', blue: '#3d8bff', gold: '#ffd23a', skeleton: '#e8e8e8' };
  const chipColor = d => d.tint ? TINT_COLOR[d.tint] : (d.sheet === 'skeleton' ? TINT_COLOR.skeleton : TINT_COLOR.goblin);

  let state = 'loading';   // loading | title | play | over
  let paused = false;
  let run = null;
  let fieldBg = null;      // 잔디·울타리·마당 (고정)
  let waveLayer = null;    // 연못·바위 (웨이브마다)
  let time = 0;
  let aim = null;          // 드래그 중인 조준

  // ---------------------------------------------------------------- 화면 크기
  function resize() {
    let s = Math.min(innerWidth / C.W, innerHeight / C.H);
    const fs = Math.floor(s);
    if (fs >= 2 && fs / s >= 0.85) s = fs;   // 정수 배율이 너무 작아지지 않을 때만 정수 배율(픽셀 선명)
    stage.style.width = C.W * s + 'px';
    stage.style.height = C.H * s + 'px';
    stage.style.setProperty('--u', s + 'px');
    stage.classList.toggle('compact', C.H * s < 420);
  }
  addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------- 배경
  function tileFn(x) {
    const T = A.img.tiles;
    return (col, row, dx, dy) => x.drawImage(T, col * 16, row * 16, 16, 16, dx, dy, 16, 16);
  }

  function pixelCircle(x, cx, cy, r, color) {
    x.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      x.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2, 1);
    }
  }

  function buildField(seed) {
    const rng = G.makeRng((seed ^ 0x2468ace) >>> 0);
    const c = document.createElement('canvas');
    c.width = C.W; c.height = C.H;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const tile = tileFn(x);
    for (let ty = 0; ty < C.H; ty += 16)
      for (let tx = 0; tx < C.W; tx += 16)
        rng.chance(0.72) ? tile(1, 1, tx, ty) : tile(rng.int(1, 6), 2, tx, ty);
    // 마당 (방어선 아래)
    for (let tx = 0; tx < C.W; tx += 16)
      for (const ty of [C.STEAL_Y, C.STEAL_Y + 16])
        rng.chance(0.55) ? tile(3, 1, tx, ty) : tile(rng.pick([9, 10, 11]), 7, tx, ty);
    // 방어선
    x.fillStyle = 'rgba(70,110,40,0.6)';
    x.fillRect(C.L, C.STEAL_Y - 1, C.R - C.L, 1);
    for (let gx = C.L; gx < C.R; gx += 6) {
      x.fillStyle = '#c0392b'; x.fillRect(gx, C.STEAL_Y, 3, 1);
    }
    // 울타리
    for (let ty = 18; ty < C.H; ty += 16) { tile(40, 3, 0, ty); tile(40, 3, C.W - 16, ty); }
    for (let tx = 0; tx < C.W; tx += 16) { tile(39, 2, tx, 18); tile(39, 2, tx, C.B - 1); }
    for (const [cx, cy] of [[0, 18], [C.W - 16, 18], [0, C.B - 1], [C.W - 16, C.B - 1]]) tile(40, 2, cx, cy);
    return c;
  }

  function buildWaveLayer() {
    const c = document.createElement('canvas');
    c.width = C.W; c.height = C.H;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const rng = G.makeRng((run.seed * 31 + run.wave) >>> 0);
    if (run.ground === 'slick') {
      for (let i = 0; i < 10; i++) {
        const mx = rng.range(C.L + 8, C.R - 8), my = rng.range(C.T + 8, C.STEAL_Y - 8), w = rng.int(5, 11);
        x.fillStyle = 'rgba(150,205,255,0.45)';
        x.fillRect(Math.round(mx - w / 2), Math.round(my), w, 2);
        x.fillRect(Math.round(mx - w / 2) + 1, Math.round(my) - 1, w - 2, 1);
        x.fillStyle = 'rgba(235,248,255,0.7)';
        x.fillRect(Math.round(mx - w / 2) + 1, Math.round(my), 2, 1);
      }
    }
    if (run.ground === 'mud') {
      for (let i = 0; i < 14; i++) {
        const mx = rng.range(C.L + 6, C.R - 6), my = rng.range(C.T + 6, C.STEAL_Y - 8);
        pixelCircle(x, mx, my, rng.int(3, 7), 'rgba(110,70,35,0.35)');
      }
    }
    for (const p of run.ponds) {
      pixelCircle(x, p.x, p.y + 1, p.r + 1, '#3d7a31');
      pixelCircle(x, p.x, p.y, p.r, '#2a7fc0');
      pixelCircle(x, p.x, p.y + 1, p.r - 2, '#4fb5f0');
      x.fillStyle = '#b6ecff';
      x.fillRect(Math.round(p.x - p.r * 0.4), Math.round(p.y - p.r * 0.35), 4, 1);
      x.fillRect(Math.round(p.x + p.r * 0.2), Math.round(p.y + p.r * 0.3), 3, 1);
    }
    const tile = tileFn(x);
    for (const r of run.rocks) tile(31, 4, Math.round(r.x - 8), Math.round(r.y - 9));
    return c;
  }

  // ---------------------------------------------------------------- 런·웨이브
  function bestKey(mode, seed) { return mode === 'daily' ? `roll.best.daily.${seed}` : 'roll.best.endless'; }
  function getBest(mode, seed) { return parseInt(localStorage.getItem(bestKey(mode, seed)) || '0', 10); }

  let enemyId = 0;
  function makeEnemy(spec) {
    const def = DEFS[spec.type];
    const hp = def.hp + (spec.hpBonus || 0);
    return { id: ++enemyId, type: spec.type, def, x: spec.x, y: spec.y, vx: 0, vy: 0, r: def.r, m: def.mass,
             hp, maxHp: hp, hitCD: 0, hurtT: 0, dead: false, deathT: 0, facing: 1, animT: Math.random() * 2 };
  }

  function startRun(mode, seed) {
    S.init();
    run = {
      mode, seed, gen: G.WaveGen(seed), rng: G.makeRng((seed ^ 0xabcdef) >>> 0),
      wave: 0, hp: C.MAX_HP, score: 0, kills: 0, drowned: 0, bestShot: 0, shots: 0, shotsThisWave: 0,
      phase: 'aim', ground: 'normal',
      farmer: { x: C.START[0], y: C.START[1], vx: 0, vy: 0, r: C.FARMER_R, m: 1, facing: 1, fire: false, inPond: false,
                anim: 'idle', animT: 0, hair: A.HAIRS[Math.floor(Math.random() * A.HAIRS.length)] },
      enemies: [], rocks: [], ponds: [], crops: [], projectiles: [], vfx: [],
      shotCombo: 0, rollT: 0, stillT: 0, advT: 0, clearT: 0, dyingT: 0, trailT: 0, dustT: 0, wallSndT: 0,
      hitstop: 0, shake: 0, seen: new Set(),
    };
    fieldBg = buildField(seed);
    state = 'play';
    paused = false;
    aim = null;
    ui.menu.classList.add('hidden');
    ui.over.classList.add('hidden');
    ui.pause.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    ui.mute.classList.add('hidden');
    nextWave();
  }

  function nextWave() {
    run.wave++;
    run.shotsThisWave = 0;
    const f = run.farmer;
    const w = run.gen.make(run.wave, [f.x, f.y]);
    run.enemies = w.enemies.map(makeEnemy);
    run.rocks = w.rocks;
    run.ponds = w.ponds;
    run.crops = w.crops;
    run.ground = w.ground;
    run.formation = w.formation;
    run.projectiles = [];
    waveLayer = buildWaveLayer();
    for (const e of run.enemies) addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 2, { front: false });
    const g = G.GROUNDS[run.ground];
    banner(`웨이브 ${run.wave}`, '#ffe066', `${w.formation.name}${g.desc ? ' · ' + g.name + ' (' + g.desc + ')' : ''}`);
    const fresh = [...new Set(run.enemies.map(e => e.type))].filter(t => !run.seen.has(t));
    fresh.forEach(t => run.seen.add(t));
    const show = fresh.filter(t => t !== 'goblin');
    if (show.length) {
      const d = DEFS[show[0]];
      tip(`<span class="chip" style="background:${chipColor(d)}"></span><b>${d.name}</b> — ${d.tip}`);
      S.newEnemy();
    }
    run.phase = 'aim';
    updateHud(true);
  }

  // ---------------------------------------------------------------- 연출 유틸
  function addVfx(name, x, y, o) {
    o = o || {};
    const v = A.vfx(name);
    run.vfx.push({ img: v.img, n: v.n, x, y, t: 0, fps: o.fps || 24, alpha: o.alpha == null ? 1 : o.alpha,
                   front: o.front !== false, rot: o.rot || 0, loop: o.loop || 0 });
  }
  const hitstop = s => { run.hitstop = Math.max(run.hitstop, s); };
  const shake = a => { run.shake = Math.max(run.shake, a); };

  function floater(text, x, y, cls) {
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || '');
    el.textContent = text;
    el.style.left = (x / C.W * 100) + '%';
    el.style.top = (y / C.H * 100) + '%';
    el.addEventListener('animationend', () => el.remove());
    ui.floaters.appendChild(el);
  }

  function banner(text, color, small) {
    ui.banner.innerHTML = text + (small ? `<span class="small">${small}</span>` : '');
    ui.banner.style.color = color || '#fff';
    ui.banner.classList.remove('show');
    void ui.banner.offsetWidth;
    ui.banner.classList.add('show');
  }

  let tipTimer = 0;
  function tip(html) {
    ui.tip.innerHTML = html;
    ui.tip.classList.add('show');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => ui.tip.classList.remove('show'), 3200);
  }

  function flashRed() {
    ui.flash.classList.remove('go');
    void ui.flash.offsetWidth;
    ui.flash.classList.add('go');
  }

  // ---------------------------------------------------------------- 발사
  function pullVec() {
    if (!aim) return null;
    const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, len = Math.hypot(dx, dy);
    return { dx, dy, len, power: Math.min(1, len / C.MAX_PULL) };
  }

  function launchWith(dx, dy, power) {
    const f = run.farmer;
    const len = Math.hypot(dx, dy) || 1;
    const sp = C.MAX_SPEED * (0.2 + 0.8 * power);
    f.vx = dx / len * sp;
    f.vy = dy / len * sp;
    f.fire = false;
    run.phase = 'roll';
    run.rollT = 0; run.stillT = 0; run.shotCombo = 0;
    run.shots++; run.shotsThisWave++;
    addVfx('Smoke and Dust/Dust Cloud', f.x, f.y + 3, { front: false });
    S.jump();
  }

  function releaseAim() {
    const p = pullVec();
    aim = null;
    if (!p || p.len < C.MIN_PULL || run.phase !== 'aim') return;
    launchWith(p.dx, p.dy, p.power);
  }

  // ---------------------------------------------------------------- 물리
  const alive = () => run.enemies.filter(e => !e.dead);
  const speedOf = b => Math.hypot(b.vx, b.vy);

  function inPond(b) {
    for (const p of run.ponds) if (Math.hypot(b.x - p.x, b.y - p.y) < p.r - 2) return p;
    return null;
  }

  function integrate(b, h) {
    const sp = speedOf(b);
    if (sp > 0) {
      let mult = G.GROUNDS[run.ground].friction * (b === run.farmer ? 1 : C.ENEMY_FRICTION_MULT);
      if (inPond(b)) mult *= C.POND_FRICTION_MULT;
      if (run.rollT > C.LATE_ROLL) mult *= 1 + (run.rollT - C.LATE_ROLL) * 2;   // 오래 구르면 점점 멈추게
      const ns = Math.max(0, sp - (C.FRICTION_K * sp + C.FRICTION_C) * mult * h);
      b.vx *= ns / sp; b.vy *= ns / sp;
    }
    b.x += b.vx * h; b.y += b.vy * h;
    const bottom = b === run.farmer ? C.B : C.STEAL_Y;   // 적은 굴려도 방어선을 넘지 않는다 (걸어서만 넘음)
    if (b.x - b.r < C.L) { b.x = C.L + b.r; if (b.vx < 0) { const i = -b.vx; b.vx = i * C.E_WALL; wallHit(b, i); } }
    if (b.x + b.r > C.R) { b.x = C.R - b.r; if (b.vx > 0) { const i = b.vx; b.vx = -i * C.E_WALL; wallHit(b, i); } }
    if (b.y - b.r < C.T) { b.y = C.T + b.r; if (b.vy < 0) { const i = -b.vy; b.vy = i * C.E_WALL; wallHit(b, i); } }
    if (b.y + b.r > bottom) { b.y = bottom - b.r; if (b.vy > 0) { const i = b.vy; b.vy = -i * C.E_WALL; wallHit(b, i); } }
  }

  function wallHit(b, impact) {
    if (b !== run.farmer) {
      // 벽꿍: 세게 날아가 울타리·바위에 부딪힌 적은 1 데미지
      if (!b.dead && impact >= C.WALL_SLAM_SPEED && b.hitCD <= 0) {
        b.hitCD = 0.15;
        addVfx('Hit Sparks/Punch Impact', b.x, b.y - 3);
        hitstop(0.03);
        shake(1.5);
        floater('벽꿍!', b.x, b.y - 18, 'gold');
        damage(b, 1);
      }
      return;
    }
    const sp = speedOf(b);
    if (sp > 70 && run.wallSndT <= 0) {
      run.wallSndT = 0.08;
      addVfx('Smoke and Dust/Landing Dust', b.x, b.y + 2, { front: false, alpha: 0.8 });
      S.whiff();
    }
  }

  function collide(a, b, e, onHit) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d, overlap = min - d;
    const ia = 1 / a.m, ib = 1 / b.m, it = ia + ib;
    a.x -= nx * overlap * ia / it; a.y -= ny * overlap * ia / it;
    b.x += nx * overlap * ib / it; b.y += ny * overlap * ib / it;
    const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rvn < 0) {
      const j = -(1 + e) * rvn / it;
      a.vx -= j * nx * ia; a.vy -= j * ny * ia;
      b.vx += j * nx * ib; b.vy += j * ny * ib;
      onHit(-rvn, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }

  function collideStatic(b, s) {
    const dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy), min = b.r + s.r;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    b.x = s.x + nx * min; b.y = s.y + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + C.E_WALL) * vn * nx; b.vy -= (1 + C.E_WALL) * vn * ny; wallHit(b, -vn); }
  }

  function onFarmerHit(e, impact, mx, my) {
    if (impact < 25 || e.hitCD > 0 || e.dead) return;
    e.hitCD = 0.12;
    const heavy = impact >= C.HEAVY_HIT_SPEED;
    const dmg = 1 + (heavy ? 1 : 0) + (run.farmer.fire ? 1 : 0);
    addVfx(run.farmer.fire ? 'Hit Sparks/Fire Hit' : heavy ? 'Hit Sparks/Heavy Hit' : 'Hit Sparks/Hit Spark', mx, my - 3);
    hitstop(heavy ? 0.06 : 0.035);
    shake(heavy ? 3 : 1.2);
    if (heavy) S.heavy();
    damage(e, dmg);
  }

  function onClash(a, b, impact, mx, my) {
    if (impact < C.CLASH_SPEED || a.dead || b.dead || a.hitCD > 0 || b.hitCD > 0) return;
    a.hitCD = b.hitCD = 0.12;
    addVfx('Hit Sparks/Blunt Thud', mx, my - 3);
    hitstop(0.03);
    damage(a, 1);
    damage(b, 1);
  }

  function damage(e, dmg) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hurtT = 0.25;
    run.shotCombo++;
    run.score += 10 * run.shotCombo;
    bumpShot();
    floater(String(dmg), e.x, e.y - 12, dmg > 1 ? 'gold' : '');
    S.hit(run.shotCombo);
    if (e.hp <= 0) kill(e);
  }

  function kill(e) {
    if (e.dead) return;
    e.dead = true; e.deathT = 0; e.vx = e.vy = 0;
    run.kills++;
    run.score += 50;
    addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 3);
    if (run.shotCombo > 0 && run.shotCombo % 5 === 0) addVfx('Hit Sparks/Critical Star', e.x, e.y - 8);
    if (e.def.explode) explode(e.x, e.y, 30, 2);
  }

  function explode(x, y, rad, dmg) {
    addVfx('Explosions/Big Boom', x, y - 6);
    addVfx('Explosions/Shockwave', x, y);
    shake(5);
    hitstop(0.08);
    S.boom();
    floater('BOOM!', x, y - 16, 'boom');
    for (const o of alive()) {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d > rad) continue;
      const k = 180 / o.m;
      o.vx += (d ? dx / d : 0) * k; o.vy += (d ? dy / d : -1) * k;
      damage(o, dmg);
    }
  }

  function drown(e) {
    e.dead = true; e.drowned = true; e.deathT = 0; e.vx = e.vy = 0;
    run.kills++; run.drowned++;
    run.shotCombo++;
    run.score += 100 + 10 * run.shotCombo;
    bumpShot();
    addVfx('Magic/Water Splash', e.x, e.y - 3);
    floater('풍덩!', e.x, e.y - 12, 'gold');
    S.wind();
    if (e.def.explode) explode(e.x, e.y, 30, 2);
  }

  function triggerCrop(c) {
    const def = G.CROPS[c.type];
    const f = run.farmer;
    run.crops.splice(run.crops.indexOf(c), 1);
    addVfx('Pickups and UI/Star Burst', c.x, c.y - 4);
    floater(`${def.name}! ${def.label}`, c.x, c.y - 12, 'good');
    run.score += 30;
    S.harvest();
    switch (def.power) {
      case 'fire':
        f.fire = true;
        addVfx('Fire/Fire Puff', f.x, f.y - 3);
        break;
      case 'thunder': {
        addVfx('Lightning/Chain Lightning', c.x, c.y - 4);
        const targets = alive().sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, 3);
        for (const t of targets) {
          addVfx('Lightning/Bolt Strike', t.x, t.y - 14);
          addVfx('Lightning/Thunder Impact', t.x, t.y - 3);
          damage(t, 1);
        }
        S.zap();
        shake(2);
        break;
      }
      case 'boom':
        explode(c.x, c.y, 32, 2);
        break;
      case 'missiles':
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          run.projectiles.push({ x: c.x, y: c.y - 3, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, a, t: 0 });
        }
        S.zap();
        break;
      case 'boost': {
        const sp = speedOf(f);
        const nx = sp > 1 ? f.vx / sp : 0, ny = sp > 1 ? f.vy / sp : -1;
        f.vx = nx * C.MAX_SPEED; f.vy = ny * C.MAX_SPEED;
        run.rollT = Math.min(run.rollT, 3);
        addVfx('Magic/Wind Gust', f.x, f.y - 3, { fps: 30 });
        addVfx('Magic/Buff Up', f.x, f.y - 6);
        S.wind();
        break;
      }
    }
  }

  function physics(dt) {
    const SUB = 4, h = dt / SUB;
    const f = run.farmer;
    for (let s = 0; s < SUB; s++) {
      const es = alive();
      integrate(f, h);
      for (const e of es) integrate(e, h);
      for (const e of es) collide(f, e, C.E_ENEMY, (imp, mx, my) => onFarmerHit(e, imp, mx, my));
      for (let i = 0; i < es.length; i++)
        for (let j = i + 1; j < es.length; j++)
          collide(es[i], es[j], C.E_ENEMY_ENEMY, (imp, mx, my) => onClash(es[i], es[j], imp, mx, my));
      for (const r of run.rocks) { collideStatic(f, r); for (const e of es) collideStatic(e, r); }

      // 연못: 적은 빠지면 즉사, 농부는 크게 느려짐
      for (const e of es) if (!e.dead && speedOf(e) > 4 && inPond(e)) drown(e);
      const p = inPond(f);
      if (p && !f.inPond) addVfx('Magic/Water Splash', f.x, f.y - 2);
      f.inPond = !!p;

      // 다 자란 작물 밟기
      for (const c of run.crops.slice()) {
        if (c.stage >= 5 && Math.hypot(c.x - f.x, c.y - f.y) < 8) triggerCrop(c);
      }
    }

    // 탄막
    for (const pr of run.projectiles) {
      pr.t += dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      for (const e of alive()) {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + 3) {
          addVfx('Hit Sparks/Pierce Spark', pr.x, pr.y);
          damage(e, 1);
          pr.dead = true;
          break;
        }
      }
      if (!pr.dead && (pr.x < C.L || pr.x > C.R || pr.y < C.T || pr.y > C.STEAL_Y || pr.t > 1.4)) {
        pr.dead = true;
        addVfx('Explosions/Small Pop', pr.x, pr.y, { alpha: 0.8 });
      }
    }
    run.projectiles = run.projectiles.filter(p => !p.dead);

    // 꼬리 이펙트
    const sp = speedOf(f);
    run.trailT -= dt; run.dustT -= dt; run.wallSndT -= dt;
    if (f.fire && sp > 40 && run.trailT <= 0) { run.trailT = 0.04; addVfx('Fire/Fire Puff', f.x, f.y - 2, { front: false, alpha: 0.85 }); }
    if (sp > 120 && run.dustT <= 0) {
      run.dustT = run.ground === 'mud' ? 0.07 : 0.12;
      addVfx(run.ground === 'mud' ? 'Smoke and Dust/Dirt Kick' : 'Smoke and Dust/Dust Cloud', f.x, f.y + 3, { front: false, alpha: 0.45 });
    }
    if (Math.abs(f.vx) > 5) f.facing = Math.sign(f.vx);
  }

  // ---------------------------------------------------------------- 턴 흐름
  function endShot() {
    const f = run.farmer;
    f.vx = f.vy = 0; f.fire = false;
    for (const e of run.enemies) e.vx = e.vy = 0;
    run.projectiles = [];
    run.bestShot = Math.max(run.bestShot, run.shotCombo);
    if (run.shotCombo >= 6) {
      const bonus = run.shotCombo * 20;
      run.score += bonus;
      floater(`${run.shotCombo} HIT 보너스 +${bonus}`, f.x, f.y - 16, 'gold');
      S.milestone();
    }
    setTimeout(() => ui.shot.classList.remove('show'), 700);

    if (alive().length === 0) { waveClear(); return; }
    run.phase = 'advance';
    run.advT = 0;
    for (const e of alive()) {
      e.ay0 = e.y;
      e.ay1 = e.y + C.STEP * e.def.steps;
      e.facing = f.x >= e.x ? 1 : -1;
    }
  }

  function waveClear() {
    const one = run.shotsThisWave <= 1;
    const bonus = 100 * run.wave + (one ? 300 : 0);
    run.score += bonus;
    banner(`웨이브 ${run.wave} 클리어!`, '#9be15d', `${one ? '한 방 클리어! ' : ''}+${bonus}`);
    addVfx('Pickups and UI/Level Up', run.farmer.x, run.farmer.y - 10);
    S.fever();
    if (run.wave % 3 === 0 && run.hp < C.MAX_HP) {
      run.hp++;
      floater('하트 회복 ♥', run.farmer.x, run.farmer.y - 22, 'good');
    }
    run.phase = 'clear';
    run.clearT = 1.4;
  }

  function afterAdvance() {
    const f = run.farmer;
    for (const e of alive()) {
      if (e.y >= C.STEAL_Y) {
        e.dead = true; e.stolen = true;
        run.hp = Math.max(0, run.hp - 1);
        addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 3);
        addVfx('Hit Sparks/Punch Impact', e.x, e.y - 6);
        floater('작물 도둑!', e.x, e.y - 14, 'miss');
        flashRed(); shake(4); S.hurt();
      }
    }
    // 작물 성장 (+ 가끔 새로 심기)
    for (const c of run.crops) {
      if (c.stage < 5) {
        c.stage++;
        if (c.stage === 5) addVfx('Pickups and UI/Item Glow', c.x, c.y - 6, { alpha: 0.9 });
      }
    }
    if (run.crops.length < 8 && run.rng.chance(0.45)) {
      for (let t = 0; t < 20; t++) {
        const x = run.rng.range(C.L + 10, C.R - 10), y = run.rng.range(60, 205);
        const ok = [...run.crops, ...run.rocks, ...run.ponds.map(p => ({ x: p.x, y: p.y, r: p.r + 4 })), ...alive(), f]
          .every(o => Math.hypot(o.x - x, o.y - y) > (o.r || 6) + 10);
        if (ok) { run.crops.push({ x, y, type: run.rng.pick(Object.keys(G.CROPS)), stage: 0 }); break; }
      }
    }
    resolveOverlaps();
    if (run.hp <= 0) {
      run.phase = 'dying';
      run.dyingT = 1.6;
      f.anim = 'death'; f.animT = 0;
      return;
    }
    if (alive().length === 0) {   // 남은 적이 전부 넘어가 버린 경우: 보너스 없이 다음 웨이브
      banner(`웨이브 ${run.wave} 종료`, '#ffb0a0', '작물을 뺏겼지만 버텼다');
      run.phase = 'clear';
      run.clearT = 1.4;
      return;
    }
    run.phase = 'aim';
  }

  function resolveOverlaps() {
    const bodies = [run.farmer, ...alive()];
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < bodies.length; i++)
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i], b = bodies[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = a.r + b.r;
          if (d < min) {
            const push = (min - d) / 2;
            a.x -= dx / d * push; a.y -= dy / d * push;
            b.x += dx / d * push; b.y += dy / d * push;
          }
        }
      for (const b of bodies) for (const r of run.rocks) {
        const dx = b.x - r.x, dy = b.y - r.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < b.r + r.r) { b.x = r.x + dx / d * (b.r + r.r); b.y = r.y + dy / d * (b.r + r.r); }
      }
      for (const b of bodies) {
        b.x = Math.max(C.L + b.r, Math.min(C.R - b.r, b.x));
        b.y = Math.max(C.T + b.r, Math.min((b === run.farmer ? C.B : C.STEAL_Y) - b.r, b.y));
      }
    }
  }

  // ---------------------------------------------------------------- 업데이트
  function update(dt) {
    if (run.hitstop > 0) { run.hitstop -= dt; return; }
    const f = run.farmer;
    f.animT += dt;
    for (const v of run.vfx) v.t += dt;
    run.vfx = run.vfx.filter(v => v.t * v.fps < v.n * (v.loop || 1));
    run.shake = Math.max(0, run.shake - dt * 20);
    for (const e of run.enemies) {
      e.animT += dt;
      e.hitCD = Math.max(0, e.hitCD - dt);
      e.hurtT = Math.max(0, e.hurtT - dt);
      if (e.dead) e.deathT += dt;
    }
    run.enemies = run.enemies.filter(e => !(e.dead && (e.deathT > 0.9 || e.drowned || e.stolen)));

    switch (run.phase) {
      case 'roll': {
        run.rollT += dt;
        physics(dt);
        const moving = speedOf(f) > C.STOP_SPEED || alive().some(e => speedOf(e) > C.STOP_SPEED) || run.projectiles.length > 0;
        run.stillT = moving ? 0 : run.stillT + dt;
        if (run.stillT > 0.2 || run.rollT > C.MAX_ROLL_TIME) endShot();
        break;
      }
      case 'advance': {
        run.advT += dt;
        const u = Math.min(1, run.advT / C.ADVANCE_TIME);
        const k = u * u * (3 - 2 * u);
        for (const e of alive()) e.y = e.ay0 + (e.ay1 - e.ay0) * k;
        if (u >= 1) afterAdvance();
        break;
      }
      case 'clear':
        run.clearT -= dt;
        if (run.clearT <= 0 && !run.enemies.some(e => e.dead && e.deathT < 0.9)) nextWave();
        break;
      case 'dying':
        run.dyingT -= dt;
        if (run.dyingT <= 0) gameOver();
        break;
    }
  }

  // ---------------------------------------------------------------- 렌더링
  function drawChar(im, frame, x, y, flip, alpha) {
    const sx = frame * A.CHAR_FW;
    x = Math.round(x); y = Math.round(y);
    if (alpha != null) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1);
      ctx.drawImage(im, sx, 0, A.CHAR_FW, A.CHAR_FH, -A.CHAR_AX, y - A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
      ctx.restore();
    } else {
      ctx.drawImage(im, sx, 0, A.CHAR_FW, A.CHAR_FH, x - A.CHAR_AX, y - A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
    }
    ctx.globalAlpha = 1;
  }

  function drawStrip(im, fw, fh, frame, x, y, rot) {
    if (rot) {
      ctx.save();
      ctx.translate(Math.round(x + fw / 2), Math.round(y + fh / 2));
      ctx.rotate(rot);
      ctx.drawImage(im, frame * fw, 0, fw, fh, -fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    } else {
      ctx.drawImage(im, frame * fw, 0, fw, fh, Math.round(x), Math.round(y), fw, fh);
    }
  }

  function drawCrops() {
    for (const c of run.crops) {
      ctx.drawImage(A.img.soil, Math.round(c.x - 8), Math.round(c.y - 4));
      const im = A.img[`crop.${c.type}.${c.stage}`];
      const ready = c.stage >= 5;
      const bob = ready ? Math.round(Math.sin(time * 6 + c.x) * 0.8) : 0;
      ctx.drawImage(im, Math.round(c.x - im.width / 2), Math.round(c.y + 5 - im.height + bob));
      if (ready) {
        const gf = Math.floor(time * 10 + c.x) % 6;
        ctx.drawImage(A.img.glint, gf * 7, 0, 7, 7, Math.round(c.x + 1), Math.round(c.y - im.height + 1), 7, 7);
      }
    }
  }

  function enemyFrame(e) {
    let anim, fps, loop = true;
    if (e.dead) { anim = 'death'; fps = 16; loop = false; }
    else if (e.hurtT > 0) { anim = 'hurt'; fps = 24; loop = false; }
    else if (run.phase === 'advance') { anim = 'walk'; fps = 12; }
    else { anim = 'idle'; fps = 8; }
    const sh = A.sheets[e.def.sheet][e.def.tint || 'none'][anim];
    const t = e.dead ? e.deathT : e.hurtT > 0 ? 0.25 - e.hurtT : e.animT;
    let f = Math.floor(t * fps);
    f = loop ? f % sh.n : Math.min(f, sh.n - 1);
    return [sh.img, f];
  }

  function drawEnemy(e) {
    if (e.drowned || e.stolen) return;
    const [im, f] = enemyFrame(e);
    if (run.phase === 'roll' && Math.abs(e.vx) > 20) e.facing = Math.sign(e.vx);
    if (!e.dead) {
      ctx.fillStyle = 'rgba(40,25,10,0.28)';
      ctx.fillRect(Math.round(e.x) - 5, Math.round(e.y + 5), 10, 2);
    }
    drawChar(im, f, e.x, e.y + 6, e.facing < 0, e.dead ? Math.max(0, 1 - e.deathT / 0.9) : null);
    if (e.dead) return;
    const headY = Math.round(e.y - 13);
    const n = e.maxHp;
    for (let i = 0; i < n; i++) {
      const px = Math.round(e.x - n * 1.5 + i * 3);
      ctx.fillStyle = '#2a1d12';
      ctx.fillRect(px, headY - 3, 3, 3);
      ctx.fillStyle = i < e.hp ? (e.def.sheet === 'skeleton' ? '#ffffff' : '#ff5a5a') : '#5a4a3a';
      ctx.fillRect(px + 1, headY - 2, 1, 1);
    }
    if (e.def.explode) {
      const ic = A.img['icon.alert'];
      ctx.drawImage(ic, Math.round(e.x - ic.width / 2), headY - 4 - ic.height + Math.round(Math.sin(time * 8 + e.id)));
    }
    // 다음 전진에서 방어선을 넘는 적: 발밑에 깜빡이는 빨간 화살표
    if (run.phase === 'aim' && e.y + C.STEP * e.def.steps >= C.STEAL_Y && Math.floor(time * 4) % 2 === 0) {
      const ax = Math.round(e.x), ay = Math.round(e.y + 9);
      ctx.fillStyle = '#ff3b30';
      ctx.fillRect(ax - 3, ay, 7, 1); ctx.fillRect(ax - 2, ay + 1, 5, 1); ctx.fillRect(ax - 1, ay + 2, 3, 1); ctx.fillRect(ax, ay + 3, 1, 1);
    }
  }

  function drawFarmer() {
    const f = run.farmer;
    let anim = 'idle', fps = 8, loop = true;
    const sp = speedOf(f);
    if (run.phase === 'dying' || f.anim === 'death') { anim = 'death'; fps = 10; loop = false; }
    else if (run.phase === 'roll' && sp > 12) { anim = 'roll'; fps = 8 + sp / 18; }
    const n = A.humanFrames(anim);
    let fr = Math.floor(f.animT * fps);
    fr = loop ? fr % n : Math.min(fr, n - 1);
    ctx.fillStyle = 'rgba(40,25,10,0.3)';
    ctx.fillRect(Math.round(f.x) - 5, Math.round(f.y + 5), 10, 2);
    for (const layer of ['base', f.hair, 'tools']) drawChar(A.img[`human.${layer}.${anim}`], fr, f.x, f.y + 6, f.facing < 0);
    if (f.fire) {
      const v = A.vfx('Fire/Fire Puff');
      ctx.globalAlpha = 0.7;
      drawStrip(v.img, 32, 32, Math.floor(time * 20) % v.n, f.x - 16, f.y - 20);
      ctx.globalAlpha = 1;
    }
  }

  function drawProjectiles() {
    const v = A.vfx('Projectiles/Magic Missile');
    for (const p of run.projectiles) drawStrip(v.img, 32, 32, Math.floor(p.t * 24) % v.n, p.x - 16, p.y - 16, p.a);
  }

  function drawVfx(front) {
    for (const v of run.vfx) {
      if (v.front !== front) continue;
      const f = Math.floor(v.t * v.fps) % v.n;
      ctx.globalAlpha = v.alpha;
      drawStrip(v.img, 32, 32, f, v.x - 16, v.y - 16, v.rot);
      ctx.globalAlpha = 1;
    }
  }

  // 조준선: 벽·바위에 튕기는 경로를 미리 보여줘서 각도 계산 부담을 줄인다
  function drawAim() {
    const p = pullVec();
    if (!p || run.phase !== 'aim') return;
    const f = run.farmer;
    const valid = p.len >= C.MIN_PULL;
    // 당기는 고무줄
    const bx = f.x - p.dx / (p.len || 1) * Math.min(p.len, C.MAX_PULL) * 0.45;
    const by = f.y - p.dy / (p.len || 1) * Math.min(p.len, C.MAX_PULL) * 0.45;
    ctx.strokeStyle = valid ? 'rgba(255,230,140,0.95)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(f.x) + 0.5, Math.round(f.y) + 0.5); ctx.lineTo(Math.round(bx) + 0.5, Math.round(by) + 0.5); ctx.stroke();
    // 힘 게이지
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(Math.round(f.x) - 9, Math.round(f.y) - 17, 18, 3);
    ctx.fillStyle = p.power > 0.85 ? '#ff7a2a' : '#ffe066';
    ctx.fillRect(Math.round(f.x) - 8, Math.round(f.y) - 16, Math.round(16 * p.power), 1);
    if (!valid) return;

    let x = f.x, y = f.y, vx = p.dx / p.len, vy = p.dy / p.len;
    const r = f.r;
    let remain = 50 + p.power * 130, dist = 0, target = null;
    const es = alive();
    while (remain > 0) {
      const st = 2;
      x += vx * st; y += vy * st; remain -= st; dist += st;
      if (x - r < C.L) { x = C.L + r; vx = -vx; }
      if (x + r > C.R) { x = C.R - r; vx = -vx; }
      if (y - r < C.T) { y = C.T + r; vy = -vy; }
      if (y + r > C.B) { y = C.B - r; vy = -vy; }
      for (const rk of run.rocks) {
        const dx = x - rk.x, dy = y - rk.y, d = Math.hypot(dx, dy);
        if (d < r + rk.r) { const nx = dx / d, ny = dy / d, vn = vx * nx + vy * ny; if (vn < 0) { vx -= 2 * vn * nx; vy -= 2 * vn * ny; } }
      }
      target = es.find(e => Math.hypot(e.x - x, e.y - y) < r + e.r);
      if (target) break;
      if (dist % 7 < st) {
        ctx.globalAlpha = Math.max(0.3, Math.min(1, remain / 50));
        ctx.fillStyle = 'rgba(30,20,10,0.55)';
        ctx.fillRect(Math.round(x) - 1, Math.round(y), 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
    if (target) {
      ctx.fillStyle = '#ffe066';
      const tx = Math.round(target.x), ty = Math.round(target.y);
      for (const [ox, oy] of [[-8, -8], [6, -8], [-8, 6], [6, 6]]) {
        ctx.fillRect(tx + ox, ty + oy, 2, 1);
        ctx.fillRect(tx + ox + (ox < 0 ? 0 : 1), ty + oy + (oy < 0 ? 0 : -1), 1, 2);
      }
    }
  }

  function drawGroundOverlay() {
    if (run.ground === 'slick') {
      ctx.fillStyle = 'rgba(70,120,200,0.2)';
      ctx.fillRect(C.L, C.T, C.R - C.L, C.STEAL_Y - C.T);
    } else if (run.ground === 'mud') {
      ctx.fillStyle = 'rgba(120,72,30,0.16)';
      ctx.fillRect(C.L, C.T, C.R - C.L, C.STEAL_Y - C.T);
    }
  }

  // 비 온 뒤 밭: 빗줄기를 직접 그린다 (에셋의 Rain 은 너무 옅어서 바닥 상태가 안 읽힘)
  function drawRain() {
    if (run.ground !== 'slick') return;
    ctx.fillStyle = 'rgba(210,235,255,0.6)';
    for (let i = 0; i < 46; i++) {
      const x = Math.floor((i * 37.3 + time * 30) % C.W);
      const y = Math.floor((i * 71.7 + time * (150 + (i % 5) * 12)) % C.H);
      ctx.fillRect(x, y, 1, 3);
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!fieldBg) { ctx.fillStyle = '#1c2617'; ctx.fillRect(0, 0, C.W, C.H); return; }
    const sh = run ? run.shake : 0;
    ctx.setTransform(1, 0, 0, 1, sh ? Math.round((Math.random() * 2 - 1) * sh) : 0, sh ? Math.round((Math.random() * 2 - 1) * sh) : 0);
    ctx.drawImage(fieldBg, 0, 0);
    if (run) {
      if (waveLayer) ctx.drawImage(waveLayer, 0, 0);
      drawGroundOverlay();
      drawCrops();
      drawVfx(false);
      const list = [...run.enemies.map(e => ({ y: e.y, draw: () => drawEnemy(e) })), { y: run.farmer.y, draw: drawFarmer }];
      list.sort((a, b) => a.y - b.y).forEach(o => o.draw());
      drawProjectiles();
      drawVfx(true);
      drawAim();
      drawRain();
      if (DEBUG) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, C.H - 9, C.W, 9);
        ctx.fillStyle = '#fff'; ctx.font = '7px monospace';
        ctx.fillText(`w${run.wave} ${run.formation ? run.formation.id : ''} ${run.ground} e${alive().length} ${run.phase}`, 2, C.H - 2);
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0)';
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------- HUD
  function bumpShot() {
    ui.shotN.textContent = run.shotCombo;
    ui.shot.classList.toggle('show', run.shotCombo >= 2);
    ui.shot.classList.remove('bump');
    void ui.shot.offsetWidth;
    ui.shot.classList.add('bump');
  }

  let lastHud = '';
  function updateHud(force) {
    if (!run) return;
    const key = [run.hp, run.score, run.wave, run.ground, run.phase, run.shots < 3].join('|');
    if (key === lastHud && !force) return;
    lastHud = key;
    ui.hearts.innerHTML = Array.from({ length: C.MAX_HP }, (_, i) => `<span class="${i < run.hp ? 'on' : 'off'}">♥</span>`).join('');
    ui.score.textContent = run.score.toLocaleString();
    ui.waveN.textContent = `웨이브 ${run.wave}`;
    const g = G.GROUNDS[run.ground];
    ui.groundN.textContent = g.desc ? `${g.name} · ${g.desc}` : g.name;
    ui.groundN.className = run.ground;
    ui.aimHint.classList.toggle('show', run.phase === 'aim' && run.shots < 3);
  }

  // ---------------------------------------------------------------- 메뉴
  function fmtDaily(seed) { const s = String(seed); return `${parseInt(s.slice(4, 6), 10)}/${parseInt(s.slice(6, 8), 10)}`; }

  function showTitle() {
    state = 'title';
    ui.mute.classList.remove('hidden');
    ui.hud.classList.add('hidden');
    ui.over.classList.add('hidden');
    ui.menu.classList.remove('hidden');
    const ds = G.todaySeed();
    ui.daily.textContent = `오늘의 밭 · ${fmtDaily(ds)}`;
    ui.bests.innerHTML = `최고 — 무한 <b>${getBest('endless').toLocaleString()}</b> · 오늘 <b>${getBest('daily', ds).toLocaleString()}</b>`
      + (FORCED_SEED ? ` · 시드 <b>${FORCED_SEED}</b>` : '');
    if (!fieldBg) fieldBg = buildField(ds);
  }

  function buildLegend() {
    const rows = Object.values(DEFS).map(d => `<div><span class="chip" style="background:${chipColor(d)}"></span><b>${d.name}</b> <span class="tip">${d.tip}</span></div>`);
    const crops = Object.values(G.CROPS).map(c => `${c.name} ${c.label}`).join(' · ');
    ui.legend.innerHTML = rows.join('') + `<div class="tip" style="margin-top:0.3em">작물: ${crops}</div>`;
  }

  function gameOver() {
    state = 'over';
    const best = getBest(run.mode, run.seed);
    const isNew = run.score > best;
    if (isNew) localStorage.setItem(bestKey(run.mode, run.seed), String(run.score));
    ui.overStats.innerHTML = [
      ['점수', `${run.score.toLocaleString()}${isNew ? ' <span class="new">NEW!</span>' : ''}`],
      ['최고 점수', Math.max(best, run.score).toLocaleString()],
      ['도달 웨이브', run.wave],
      ['처치', `${run.kills} (풍덩 ${run.drowned})`],
      ['최고 한 방', `${run.bestShot} HIT`],
      ['발사 횟수', run.shots],
      ['시드', `${run.seed}${run.mode === 'daily' ? ' (오늘의 밭)' : ''}`],
    ].map(([k, v]) => `<div>${k}</div><div class="v">${v}</div>`).join('');
    ui.over.classList.remove('hidden');
    ui.mute.classList.remove('hidden');
    S.gameover();
  }

  function retry() {
    if (!run) return;
    startRun(run.mode, run.mode === 'daily' ? run.seed : (FORCED_SEED || G.randomSeed()));
  }

  function setPaused(v) {
    if (state !== 'play') return;
    paused = v;
    aim = null;
    ui.pause.classList.toggle('hidden', !v);
  }

  const refreshMute = () => { ui.mute.textContent = S.isMuted() ? '🔇 소리 끔' : '🔊 소리 켬'; };

  // ---------------------------------------------------------------- 입력
  function toLogical(e) {
    const r = stage.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * C.W, (e.clientY - r.top) / r.height * C.H];
  }

  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a')) return;
    S.init();
    if (state !== 'play') return;
    if (paused) { setPaused(false); return; }
    if (run.phase !== 'aim') return;
    const [x, y] = toLogical(e);
    aim = { id: e.pointerId, sx: x, sy: y, cx: x, cy: y };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 등 */ }
    e.preventDefault();
  });
  stage.addEventListener('pointermove', e => {
    if (!aim || e.pointerId !== aim.id) return;
    [aim.cx, aim.cy] = toLogical(e);
  });
  stage.addEventListener('pointerup', e => { if (aim && e.pointerId === aim.id) releaseAim(); });
  stage.addEventListener('pointercancel', () => { aim = null; });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'm' || k === 'M') { S.setMuted(!S.isMuted()); refreshMute(); return; }
    if (state === 'play') {
      if (paused) { setPaused(false); return; }
      if (k === 'Escape' || k === 'p' || k === 'P') setPaused(true);
    } else if (state === 'over' && (k === ' ' || k === 'Enter')) { e.preventDefault(); retry(); }
    else if (state === 'title' && (k === ' ' || k === 'Enter')) { e.preventDefault(); startRun('endless', FORCED_SEED || G.randomSeed()); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

  $('btnEndless').addEventListener('click', () => startRun('endless', FORCED_SEED || G.randomSeed()));
  $('btnDaily').addEventListener('click', () => startRun('daily', G.todaySeed()));
  $('btnRetry').addEventListener('click', retry);
  $('btnTitle').addEventListener('click', showTitle);
  ui.mute.addEventListener('click', () => { S.init(); S.setMuted(!S.isMuted()); refreshMute(); });

  // ---------------------------------------------------------------- 메인 루프
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    if (state === 'play' && !paused) update(dt);
    render();
    if (state === 'play') updateHud();
    requestAnimationFrame(frame);
  }

  A.load(p => { ui.loadText.textContent = `에셋 불러오는 중… ${Math.round(p * 100)}%`; })
    .then(() => { ui.loading.classList.add('hidden'); buildLegend(); refreshMute(); showTitle(); })
    .catch(err => { ui.loadText.textContent = err.message + ' — 로컬 서버로 열었는지 확인해 주세요.'; console.error(err); });
  requestAnimationFrame(frame);

  // 테스트·디버그용 핸들
  G.game = {
    get run() { return run; }, get state() { return state; }, startRun, alive,
    shoot(dx, dy, power) { if (state === 'play' && run.phase === 'aim') launchWith(dx, dy, power); },
    jumpToWave(n) { if (state === 'play') { run.wave = n - 1; nextWave(); } },
    step(dt, n) {
      for (let i = 0; i < (n || 1); i++) { time += dt; if (state === 'play' && !paused) update(dt); }
      render();
      if (state === 'play') updateHud();
    },
  };
})();
