// 굴러라 농부 — 전투: 게임 루프, 물리, 렌더링, 입력, 전투 HUD
// 화면 전환(타이틀·스테이지 선택·출전 준비·결과)은 screens.js 가 맡는다.
(function () {
  const C = G.CFG, A = G.Assets, DEFS = G.ENEMY_DEFS, S = G.Sound, SK = G.SKILLS;

  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('debug');
  const FORCED_SEED = params.has('seed') ? (parseInt(params.get('seed'), 10) || 1) : null;

  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const ui = {
    hud: $('hud'), score: $('score'), stageN: $('stageN'), goalN: $('goalN'), starGoal: $('starGoal'),
    shot: $('shotCombo'), shotN: $('shotCombo').querySelector('.n'), banner: $('banner'),
    flash: $('flash'), floaters: $('floaters'), boss: $('bossBar'), bossFill: $('bossFill'), stamp: $('stamp'),
    dock: $('dock'), dockBtn: $('dockSkill'), dockCoinN: $('dockCoinN'), dockCoins: $('dockCoins'),
    hand: $('tutHand'),
    loading: $('loading'), loadText: $('loadText'), over: $('over'), overStats: $('overStats'),
    pause: $('pause'), mute: $('btnMute'), gear: $('btnGear'), pauseConds: $('pauseConds'), pauseStage: $('pauseStage'),
    optSound: $('optSound'), optMusic: $('optMusic'), optShake: $('optShake'),
  };

  let state = 'loading';   // loading | menu | play | result
  let paused = false;
  let run = null;
  let fieldBg = null;      // 잔디·울타리·마당·패널 바닥 (고정)
  let waveLayer = null;    // 연못·바위·지면 (웨이브마다)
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
    stage.classList.toggle('compact', C.H * s < 460);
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

  // theme: farm(1장 텃밭) | cave(2장 동굴 — 돌바닥, 울타리 대신 바위 벽, 벽에 횃불)
  function buildField(seed, theme) {
    const rng = G.makeRng((seed ^ 0x2468ace) >>> 0);
    const c = document.createElement('canvas');
    c.width = C.W; c.height = C.H;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const tile = tileFn(x), cave = theme === 'cave';
    if (cave) G.Scene.stoneFloor(x, 0, 0, C.W, C.PANEL_Y, seed);
    else for (let ty = 0; ty < C.PANEL_Y; ty += 16)
      for (let tx = 0; tx < C.W; tx += 16)
        rng.chance(0.72) ? tile(1, 1, tx, ty) : tile(rng.int(1, 6), 2, tx, ty);
    // 마당 (방어선 아래)
    for (let tx = 0; tx < C.W; tx += 16)
      for (const ty of [C.STEAL_Y, C.STEAL_Y + 16, C.STEAL_Y + 32])
        rng.chance(0.55) ? tile(3, 1, tx, ty) : tile(rng.pick([9, 10, 11]), 7, tx, ty);
    // 방어선
    x.fillStyle = 'rgba(70,110,40,0.6)';
    x.fillRect(C.L, C.STEAL_Y - 1, C.R - C.L, 1);
    for (let gx = C.L; gx < C.R; gx += 6) {
      x.fillStyle = '#c0392b'; x.fillRect(gx, C.STEAL_Y, 3, 1);
    }
    if (cave) {
      // 바위 벽 (울타리 자리). 바닥은 조금 어둡게, 벽 쪽으로 갈수록 더
      x.fillStyle = 'rgba(14,10,26,0.2)';
      x.fillRect(0, 0, C.W, C.STEAL_Y);
      for (let i = 0; i < 10; i++) {
        x.fillStyle = `rgba(14,10,26,${(0.05 * (10 - i) / 10).toFixed(3)})`;
        x.fillRect(C.L + i, C.T, 1, C.B - C.T); x.fillRect(C.R - 1 - i, C.T, 1, C.B - C.T); x.fillRect(C.L, C.T + i, C.R - C.L, 1);
      }
      G.Scene.rocks(x, (cx, cy) => cy < C.PANEL_Y - 4 && (cx < 6 || cx > C.W - 6 || cy < 22 || cy > C.B + 6), seed & 1023, 7);
      for (const [tx, ty] of CAVE_TORCHES) G.Scene.torchPost(x, tx, ty);
    } else {
      // 울타리
      for (let ty = 18; ty < C.B; ty += 16) { tile(40, 3, 0, ty); tile(40, 3, C.W - 16, ty); }
      for (let tx = 0; tx < C.W; tx += 16) { tile(39, 2, tx, 18); tile(39, 2, tx, C.B - 1); }
      for (const [cx, cy] of [[0, 18], [C.W - 16, 18], [0, C.B - 1], [C.W - 16, C.B - 1]]) tile(40, 2, cx, cy);
    }
    // 파티 패널 바닥
    x.fillStyle = '#2a1d12';
    x.fillRect(0, C.PANEL_Y, C.W, C.H - C.PANEL_Y);
    x.fillStyle = '#3b2a1e';
    x.fillRect(0, C.PANEL_Y + 1, C.W, C.H - C.PANEL_Y - 1);
    return c;
  }

  // 동굴 벽 횃불 자리 [x, 밑동 y] (불꽃은 매 프레임 그린다)
  const CAVE_TORCHES = [[6, 80], [138, 80], [6, 160], [138, 160]];
  function drawTorches() {
    if (run.theme !== 'cave') return;
    const v = A.vfx('Fire/Torch');
    for (const [tx, ty] of CAVE_TORCHES) {
      ctx.globalAlpha = 0.1;
      pixelCircle(ctx, tx, ty - 14, 13 + Math.round(Math.sin(time * 9 + tx) * 1), '#feae34');
      ctx.globalAlpha = 1;
      ctx.drawImage(v.img, (Math.floor(time * 14 + tx) % v.n) * 32, 0, 32, 32, tx - 16, ty - 41, 32, 32);
    }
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
      pixelCircle(x, p.x, p.y + 1, p.r + 1, run.theme === 'cave' ? '#262b44' : '#3d7a31');   // 동굴 웅덩이는 돌 테두리
      pixelCircle(x, p.x, p.y, p.r, '#2a7fc0');
      pixelCircle(x, p.x, p.y + 1, p.r - 2, '#4fb5f0');
      x.fillStyle = '#b6ecff';
      x.fillRect(Math.round(p.x - p.r * 0.4), Math.round(p.y - p.r * 0.35), 4, 1);
      x.fillRect(Math.round(p.x + p.r * 0.2), Math.round(p.y + p.r * 0.3), 3, 1);
    }
    const tile = tileFn(x);
    for (const r of run.rocks) if (!r.crystal) tile(31, 4, Math.round(r.x - 8), Math.round(r.y - 9));
    return c;
  }

  // ---------------------------------------------------------------- 런·웨이브
  function bestKey(mode, seed) { return mode === 'daily' ? `roll.best.daily.${seed}` : 'roll.best.endless'; }
  function getBest(mode, seed) { return parseInt(localStorage.getItem(bestKey(mode, seed)) || '0', 10); }
  const stageLabel = () => G.stageLabel(run.stageIdx);

  // 별 조건 정의 (판 데이터 stars: [②, ③], 없으면 호박 지키기 + 기준 발사 수 / 버티기는 처치 수)
  G.StarCond = {
    list(st) {
      const rest = st.stars || [{ t: 'safe' }, st.goal === 'survive' ? { t: 'kills', n: st.kills } : { t: 'shots', n: st.par }];
      return [{ t: 'clear' }, ...rest];
    },
    icon(c, st) {
      switch (c.t) {
        case 'clear': return A.icon({ rescue: 'chicken', survive: 'timer' }[st && st.goal] || 'attack');
        case 'safe': return A.icon('pumpkin');
        case 'shots': return A.icon('shot');
        case 'kills': return A.icon('attack');
        case 'harvest': return A.icon('basket');
        case 'combo': return G.UIArt.iconSrc('burst');
        case 'drown': return G.UIArt.iconSrc('drop');
      }
      return '';
    },
    label(c, st) {
      switch (c.t) {
        case 'clear': return { rescue: '닭 모두 구하기', boss: '두목 쓰러뜨리기', survive: `${st.turns}턴 버티기` }[st.goal] || '모두 물리치기';
        case 'safe': return '호박 지키기';
        case 'shots': return `${c.n}발 안에 깨기`;
        case 'kills': return `${c.n}마리 물리치기`;
        case 'harvest': return `다 자란 작물 ${c.n}번 밟기`;
        case 'combo': return `한 번에 ${c.n}마리 맞히기`;
        case 'drown': return `연못에 ${c.n}마리 풍덩`;
      }
      return '';
    },
    hud(c) {
      if (c.t === 'shots') return String(Math.max(0, c.need - c.got));
      return `${c.got}/${c.need}`;
    },
    value(c) {
      if (c.t === 'clear') return '';
      if (c.t === 'shots') return `${c.got}발`;
      return `${c.got}/${c.need}`;
    },
    // 판넬 안 조건 줄 (결과·설정 창). live = 아직 판이 진행 중
    rows(st, states, live) {
      return states.map((c, k) => {
        const cls = c.ok ? 'ok' : (live ? (c.fail ? 'fail' : '') : 'fail');
        return `<div class="crow ${cls}" style="--k:${k}"><i class="cst"></i><img src="${this.icon(c, st)}" alt="">` +
          `<span class="lb">${this.label(c, st)}</span><b>${live && c.t === 'clear' ? '' : this.value(c)}</b></div>`;
      }).join('');
    },
  };

  let uid = 0;
  function makeEnemy(spec) {
    const def = DEFS[spec.type];
    const hp = (spec.hp || def.hp) + (spec.hpBonus || 0);
    return { kind: 'enemy', id: ++uid, type: spec.type, def, x: spec.x, y: spec.y, vx: 0, vy: 0, r: def.r, m: def.mass,
             hp, maxHp: hp, hitCD: 0, hurtT: 0, dead: false, deathT: 0, facing: 1, animT: Math.random() * 2,
             under: !!def.burrow, tx: null, ty: null, popT: 1, wobT: 0, over: false, digT: 0 };   // 두더지는 땅속에서 시작
  }

  function makeAnimal(a) {
    const d = G.ANIMALS[a.type];
    return { kind: 'animal', id: ++uid, type: a.type, x: a.x, y: a.y, vx: 0, vy: 0, r: d.r, m: d.mass || 99,
             hp: a.hp || d.hp || 0, maxHp: a.hp || d.hp || 0, hitCD: 0, hitT: 0, mooT: 0, broken: false,
             animT: Math.random() * 2, facing: Math.random() < 0.5 ? -1 : 1 };
  }

  // 내 농부 한 명. look = 꾸민 모습, skillKey = 이번에 들고 간 필살기
  function makeFarmer(look, skillKey) {
    return { kind: 'farmer', x: C.FARMER_X, y: C.FARMER_Y, vx: 0, vy: 0, r: C.FARMER_R, m: 1,
             facing: 1, fire: false, inPond: false, animT: 0, look, sheets: A.farmerSheets(look),
             trail: G.lookItem('trail', look.trail).vfx || null,
             skillKey, gauge: C.GAUGE_START, armed: false, skill: null, bounces: 0, pierced: null, quakeDone: true, chainLeft: 0,
             popT: 0, bumpT: 0, jumps: 0, airT: 0, sunk: false, sinkT: 0 };
  }

  // cfg: { mode: 'stage', stage: 번호, skill } | { mode: 'endless' | 'daily', seed }
  function startRun(cfg) {
    S.init();
    const st = cfg.mode === 'stage' ? G.STAGES[cfg.stage] : null;
    const seed = st ? 7001 + cfg.stage * 977 : cfg.seed;
    run = {
      mode: cfg.mode, stageIdx: cfg.stage, stage: st, goal: st ? st.goal : 'endless', seed,
      gen: G.WaveGen(seed), rng: G.makeRng((seed ^ 0xabcdef) >>> 0),
      wave: 0, turn: 0, score: 0, kills: 0, drowned: 0, bestShot: 0, shots: 0, shotsThisWave: 0,
      harvested: 0, shotHits: new Set(), bestHits: 0,
      phase: 'aim', ground: 'normal',
      farmer: makeFarmer(G.Save.look(), cfg.skill || G.Save.skill()),
      coins: 0, coinsShown: 0, coinFx: [], coinSndT: 0,
      lives: C.LIFE_XS.map(x => ({ x, y: C.LIFE_Y, alive: true, t: 9, stolenT: null })), livesLost: 0, sinks: 0,
      enemies: [], rocks: [], ponds: [], crops: [], animals: [], chickens: [], projectiles: [], vfx: [],
      cagesTotal: 0, cagesBroken: 0, boss: null, extraShot: false,
      shotCombo: 0, rollT: 0, stillT: 0, advT: 0, clearT: 0, dyingT: 0, trailT: 0, dustT: 0, wallSndT: 0,
      hitstop: 0, shake: 0, seen: new Set(), hand: null, tutSkill: false, result: null,
      slowT: 0, slowX: 0, slowY: 0, slams: 0, stampT: 0, finisher: false,
    };
    run.theme = st && st.ch === 2 ? 'cave' : 'farm';
    // 내 농장의 동물 친구: 호박 옆에서 응원 (꾸밈뿐, 판에는 영향 없음)
    const pal = G.Save.farm().buddy;
    run.buddy = pal ? { type: pal, x: 50, y: 238, at: 0, hop: 0, wait: 1, facing: 1, hearts: [] } : null;
    fieldBg = buildField(seed, run.theme);
    G.Music.play(run.theme);   // 장 음악 (두목이 나오면 boss)
    state = 'play';
    paused = false;
    aim = null;
    G.Screens.hideAll();
    ui.over.classList.add('hidden');
    ui.pause.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    ui.dock.classList.remove('hidden');
    ui.mute.classList.add('hidden');
    ui.boss.classList.add('hidden');
    ui.floaters.innerHTML = '';   // 지난 판에서 결과 화면에 가려 멈춰 있던 글자들
    ui.stamp.classList.remove('go');
    buildDock();
    nextWave();
  }

  function nextWave() {
    run.wave++;
    run.shotsThisWave = 0;
    run.extraShot = false;
    const spec = run.stage ? run.stage.waves[run.wave - 1] : null;
    const w = run.gen.make(run.wave, [[run.farmer.x, run.farmer.y]], spec);
    run.enemies = w.enemies.map(makeEnemy);
    run.rocks = w.rocks;
    run.ponds = w.ponds;
    run.crops = w.crops;
    run.ground = w.ground;
    run.animals = w.animals.map(makeAnimal);
    run.chickens = [];
    run.projectiles = [];
    run.cagesTotal += run.animals.filter(a => a.type === 'cage').length;
    run.boss = run.enemies.find(e => e.def.boss) || null;
    waveLayer = buildWaveLayer();
    resolveOverlaps();
    planMoles();
    for (const e of run.enemies) addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 2, { front: false });

    // 시작 배너는 이름만. 목표·지면은 글로 알려 주지 않고 플레이로 알게 한다.
    if (run.stage) {
      const total = run.stage.waves.length;
      if (run.wave === 1) banner(stageLabel(), '#ffe066', run.stage.name);
      else if (run.boss) banner('두목 등장!', '#ff7a5a', '');
      else banner(`${run.wave}/${total}`, '#ffe066', '');
    } else {
      banner(`웨이브 ${run.wave}`, '#ffe066', '');
    }
    if (run.boss) {
      ui.boss.querySelector('.nm').textContent = run.boss.def.name; ui.boss.classList.remove('hidden'); updateBossBar();
      G.Music.play('boss', run.theme);
    }

    // 처음 보는 적: 설명 대신 머리 위에 "!" 가 잠깐 뜬다. 어떤 녀석인지는 맞아 보며 알게 된다.
    const fresh = [...new Set(run.enemies.map(e => e.type))].filter(t => !run.seen.has(t));
    fresh.forEach(t => run.seen.add(t));
    const show = fresh.filter(t => t !== 'goblin' && !G.Save.tut('seen.' + t));
    if (show.length) {
      for (const e of run.enemies) if (show.includes(e.type)) e.alertT = 99;   // 첫 발을 쏠 때까지
      show.forEach(t => G.Save.setTut('seen.' + t));
      S.newEnemy();
    }
    run.phase = 'aim';
    onTurnStart();
    updateHud(true);
  }

  // ---------------------------------------------------------------- 차례
  // 차례가 시작될 때: 1-1 첫 발에만 당기는 손 모양을 보여 준다 (글 없음)
  // 농부가 위로 멀리 가 있으면: 아래 당기기 자리에서 당기는 손 (거기서 한 번 쏘면 다시 안 나옴)
  function onTurnStart() {
    if (run.stage && run.stage.tutorial && run.shots === 0) { run.hand = { mode: 'drag' }; return; }
    if (padFar() && !G.Save.tut('pad')) run.hand = { mode: 'drag', at: { x: C.PAD_X, y: C.PAD_Y } };
  }
  const padFar = () => Math.hypot(run.farmer.x - C.PAD_X, run.farmer.y - C.PAD_Y) > C.PAD_SHOW_DIST;

  // ---------------------------------------------------------------- 연출 유틸
  function addVfx(name, x, y, o) {
    o = o || {};
    const v = A.vfx(name);
    run.vfx.push({ img: v.img, n: v.n, x, y, t: 0, fps: o.fps || 24, alpha: o.alpha == null ? 1 : o.alpha,
                   front: o.front !== false, rot: o.rot || 0, loop: o.loop || 0 });
  }
  const hitstop = s => { run.hitstop = Math.max(run.hitstop, s); };
  let shakeOn = localStorage.getItem('roll.shake') !== '0';   // 설정 창에서 끌 수 있다
  const shake = a => { if (shakeOn) run.shake = Math.max(run.shake, a); };

  // ---------------------------------------------------------------- 별 조건
  // ① 은 늘 클리어, ②③ 은 판마다 (G.StarCond.list). 진행 중에도 HUD 칩에 보여 준다.
  // 한 번 굴러서 맞힌 적 수 (몸통·알까기·폭발·필살기 모두)
  function countShotHit(e) {
    run.shotHits.add(e.id);
    run.bestHits = Math.max(run.bestHits, run.shotHits.size);
  }
  function starStates(won) {
    const st = run.stage;
    if (!st) return [];
    const lives = C.LIFE_XS.length;
    return G.StarCond.list(st).map(c => {
      let got = 0, need = c.n || 0, ok = false, fail = false;
      switch (c.t) {
        case 'clear': ok = won; break;
        case 'safe': got = lives - run.livesLost; need = lives; ok = run.livesLost === 0 && won; fail = run.livesLost > 0; break;
        case 'shots': got = run.shots; ok = won && run.shots <= need; fail = run.shots > need || (!won && run.shots >= need && run.phase === 'aim'); break;
        case 'kills': got = run.kills; ok = got >= need; break;
        case 'harvest': got = run.harvested; ok = got >= need; break;
        case 'combo': got = run.bestHits; ok = got >= need; break;
        case 'drown': got = run.drowned; ok = got >= need; break;
      }
      return Object.assign({}, c, { got, need, ok, fail: fail && !ok });
    });
  }

  function floater(text, x, y, cls) {
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || '');
    el.textContent = text;
    // 데미지 숫자는 좌우로 조금씩 흩어져 떨어진다
    if (/\bdmg\b/.test(cls || '')) el.style.setProperty('--dx', `${Math.round((Math.random() * 2 - 1) * 8)}`);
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

  function flashRed() {
    ui.flash.classList.remove('go');
    void ui.flash.offsetWidth;
    ui.flash.classList.add('go');
  }

  // ---------------------------------------------------------------- 발사
  function pullVec() {
    if (!aim) return null;
    const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, len = Math.hypot(dx, dy);
    return { dx, dy, len, power: Math.pow(Math.min(1, len / C.MAX_PULL), C.PULL_CURVE) };
  }

  // 구르는 중 화면 속 시간 배율: 가장 빠른 것(농부·적·소)이 빠를수록 느리게. 물리는 같은 길을 가고 보이는 빠르기만 준다
  function rollPace() {
    let v = speedOf(run.farmer);
    for (const e of solid()) v = Math.max(v, speedOf(e));
    for (const c of cows()) v = Math.max(v, speedOf(c));
    if (v <= C.PACE_FROM) return 1;
    return (C.PACE_FROM + (v - C.PACE_FROM) * C.PACE_RATE) / v;
  }

  // 동물 친구가 폴짝 (heart: 머리 위 하트)
  function buddyCheer(heart) {
    const b = run.buddy;
    if (!b || b.hop > 0) return;
    b.hop = 0.5;
    if (heart) b.hearts.push({ x: b.x, y: b.y - 22, t: 0 });
  }

  function launchWith(dx, dy, power) {
    buddyCheer(false);
    const f = run.farmer;
    const len = Math.hypot(dx, dy) || 1;
    f.skill = f.armed ? f.skillKey : null;
    f.armed = false;
    let sp = C.MAX_SPEED * (0.2 + 0.8 * power);
    if (f.skill === 'blaze') sp = C.MAX_SPEED * 1.15;
    f.vx = dx / len * sp;
    f.vy = dy / len * sp;
    f.fire = f.skill === 'blaze';
    f.bounces = 0;
    f.pierced = new Set();
    f.quakeDone = f.skill !== 'quake';
    f.chainLeft = f.skill === 'chain' ? 6 : 0;
    run.phase = 'roll';
    run.rollT = 0; run.stillT = 0; run.shotCombo = 0; run.shotHits = new Set(); run.slams = 0;
    run.shots++; run.shotsThisWave++;
    f.popT = 0.3; f.bumpT = 0;
    for (const e of run.enemies) if (e.alertT > 0.4) e.alertT = 0.4;
    if (f.skill) castSkill(f);
    addVfx('Smoke and Dust/Dust Cloud', f.x, f.y + 3, { front: false });
    S.jump();
    run.hand = null;
    updateDock();
    updateHud(true);
  }

  function castSkill(f) {
    f.gauge = 0;
    banner(`${SK[f.skill].name}!`, '#ffb23d', '');
    addVfx('Magic/Buff Up', f.x, f.y - 6);
    S.fever();
    if (f.skill === 'again') run.extraShot = true;
    if (f.skill === 'bloom') {
      for (const c of run.crops) if (c.stage < 5) { c.stage = 5; addVfx('Pickups and UI/Item Glow', c.x, c.y - 6, { alpha: 0.9 }); }
      reviveLife();
      S.harvest();
    }
  }

  function releaseAim() {
    const p = pullVec(), pulled = aim && aim.maxLen >= C.MIN_PULL;
    aim = null;
    if (!p || p.len < C.MIN_PULL || run.phase !== 'aim') {
      if (pulled && run.phase === 'aim') S.whiff();   // 되돌려서 취소
      if (run.stage && run.stage.tutorial && run.shots === 0) onTurnStart();   // 튜토리얼 다시 보여주기
      return;
    }
    if (run.hand && run.hand.at) { run.hand = null; G.Save.setTut('pad'); }
    launchWith(p.dx, p.dy, p.power);
  }

  // ---------------------------------------------------------------- 물리
  const alive = () => run.enemies.filter(e => !e.dead);
  const solid = () => run.enemies.filter(e => !e.dead && !e.under);   // 땅속 두더지는 맞지도 막지도 않는다
  const speedOf = b => Math.hypot(b.vx, b.vy);
  const cows = () => run.animals.filter(a => a.type === 'cow');
  const sheeps = () => run.animals.filter(a => a.type === 'sheep');
  const cages = () => run.animals.filter(a => a.type === 'cage' && !a.broken);
  const livesLeft = () => run.lives.filter(l => l.alive).length;
  const noop = () => {};

  function inPond(b, inset = 2) {
    for (const p of run.ponds) if (Math.hypot(b.x - p.x, b.y - p.y) < p.r - inset) return p;
    return null;
  }
  // 지금 속도 그대로 within 초 안에 농부가 빠지는 곳(연못 안쪽)에 들어가나
  function pondAhead(f, within) {
    const a = f.vx * f.vx + f.vy * f.vy;
    if (a < 25) return null;
    for (const p of run.ponds) {
      const R = p.r - C.POND_SINK_IN, ox = f.x - p.x, oy = f.y - p.y;
      const b = 2 * (ox * f.vx + oy * f.vy), c = ox * ox + oy * oy - R * R, disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t > 0 && t < within) return p;
    }
    return null;
  }

  function nearestEnemy(x, y) {
    let best = null, bd = 1e9;
    for (const e of solid()) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function integrate(b, h) {
    const sp = speedOf(b);
    if (sp > 0) {
      let mult = G.GROUNDS[run.ground].friction *
        (b.kind === 'farmer' ? 1 : b.kind === 'animal' ? C.COW_FRICTION_MULT : C.ENEMY_FRICTION_MULT);
      if (b.kind === 'farmer') { if (b.airT > 0) mult *= 0.3; }   // 공중에서는 거의 안 느려진다
      else if (inPond(b)) mult *= C.POND_FRICTION_MULT;
      if (run.rollT > C.LATE_ROLL) mult *= 1 + (run.rollT - C.LATE_ROLL) * 2;   // 오래 구르면 점점 멈추게
      const ns = Math.max(0, sp - (C.FRICTION_K * sp + C.FRICTION_C) * mult * h);
      b.vx *= ns / sp; b.vy *= ns / sp;
    }
    b.x += b.vx * h; b.y += b.vy * h;
    const bottom = b.kind === 'farmer' ? C.B : C.STEAL_Y;   // 적·동물은 굴려도 방어선을 넘지 않는다 (적은 걸어서만 넘음)
    if (b.x - b.r < C.L) { b.x = C.L + b.r; if (b.vx < 0) { const i = -b.vx; b.vx = i * C.E_WALL; wallHit(b, i); } }
    if (b.x + b.r > C.R) { b.x = C.R - b.r; if (b.vx > 0) { const i = b.vx; b.vx = -i * C.E_WALL; wallHit(b, i); } }
    if (b.y - b.r < C.T) { b.y = C.T + b.r; if (b.vy < 0) { const i = -b.vy; b.vy = i * C.E_WALL; wallHit(b, i); } }
    if (b.y + b.r > bottom) { b.y = bottom - b.r; if (b.vy > 0) { const i = b.vy; b.vy = -i * C.E_WALL; wallHit(b, i); } }
  }

  function wallHit(b, impact) {
    if (b.kind === 'enemy') {
      // 벽꿍: 세게 날아가 울타리·바위·농부에 부딪힌 적은 1 데미지
      if (!b.dead && impact >= C.WALL_SLAM_SPEED && b.hitCD <= 0) {
        b.hitCD = 0.15;
        addVfx('Hit Sparks/Punch Impact', b.x, b.y - 3);
        hitstop(0.03);
        shake(1.5);
        run.slams++;
        floater(run.slams > 1 ? `벽꿍 ×${run.slams}` : '벽꿍!', b.x, b.y - 18, `gold slam s${Math.min(run.slams, 4)}`);
        damage(b, 1);
      }
      return;
    }
    if (b.kind === 'animal') {
      if (impact > 90) addVfx('Smoke and Dust/Landing Dust', b.x, b.y + 2, { front: false, alpha: 0.7 });
      return;
    }
    // 농부
    if (impact > 40 && b === run.farmer && run.phase === 'roll') onFarmerBounce(b);
    if (speedOf(b) > 70 && run.wallSndT <= 0) {
      run.wallSndT = 0.08;
      addVfx('Smoke and Dust/Landing Dust', b.x, b.y + 2, { front: false, alpha: 0.8 });
      S.whiff();
    }
  }

  // 번개 튕김 필살기: 튕길 때마다 가까운 적에게 벼락
  function onFarmerBounce(f) {
    f.bounces++;
    if (f.popT <= 0) f.bumpT = 0.2;
    if (f.chainLeft > 0) {
      const t = nearestEnemy(f.x, f.y);
      if (t) { f.chainLeft--; strike(t); S.zap(); }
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

  // 움직이지 않는 것(바위·양·닭장)에 부딪힘. e = 반발 계수 (양은 1보다 커서 더 빨라진다)
  function collideStatic(b, s, e, onHit) {
    const dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy), min = b.r + s.r;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    b.x = s.x + nx * min; b.y = s.y + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      const cap = C.MAX_SPEED * 1.15, sp = speedOf(b);
      if (sp > cap) { b.vx *= cap / sp; b.vy *= cap / sp; }
      wallHit(b, -vn);
      if (onHit) onHit(-vn, b);
    }
  }

  function farmerHitDamage(f, impact) {
    const heavy = impact >= C.HEAVY_HIT_SPEED;
    return { dmg: 1 + (heavy ? 1 : 0) + (f.fire ? 1 : 0), heavy, crit: false };
  }

  function onFarmerHit(e, impact, mx, my) {
    if (impact < 25 || e.hitCD > 0 || e.dead) return;
    e.hitCD = 0.12;
    const f = run.farmer;
    let { dmg, heavy, crit } = farmerHitDamage(f, impact);
    let cls = crit ? 'boom' : dmg > 1 ? 'gold' : '';
    if (e.def.shield) {
      // 두목의 방패: 앞(아래)에서 받으면 1, 옆은 2배, 뒤(위)는 3배
      const ny = (f.y - e.y) / (Math.hypot(f.x - e.x, f.y - e.y) || 1);
      if (ny > C.SHIELD_FRONT) {
        floater('방패!', mx, my - 14, 'miss');
        addVfx('Hit Sparks/Blunt Thud', mx, my - 3);
        S.whiff(); hitstop(0.04); shake(1.5);
        damage(e, 1);
        return;
      }
      const back = ny < -0.3;
      dmg *= back ? 3 : 2;
      floater(back ? '뒤통수!' : '옆구리!', e.x, e.y - 34, 'boom');
      heavy = true; cls = 'boom';
    }
    addVfx(f.fire ? 'Hit Sparks/Fire Hit' : heavy || crit ? 'Hit Sparks/Heavy Hit' : 'Hit Sparks/Hit Spark', mx, my - 3);
    if (crit) addVfx('Hit Sparks/Critical Star', mx, my - 8);
    hitstop(heavy || crit ? 0.06 : 0.035);
    shake(heavy || crit ? 3 : 1.2);
    if (heavy || crit) S.heavy();
    damage(e, dmg, cls);
  }

  // 뚫고 가기 필살기: 적에게 막히지 않고 뚫고 지나가며 옆으로 밀쳐 낸다
  function pierceHit(f, e) {
    if (e.dead || f.pierced.has(e.id)) return;
    if (Math.hypot(e.x - f.x, e.y - f.y) >= f.r + e.r) return;
    f.pierced.add(e.id);
    const sp = speedOf(f) || 1, ux = f.vx / sp, uy = f.vy / sp;
    let px = -uy, py = ux;
    if ((e.x - f.x) * px + (e.y - f.y) * py < 0) { px = -px; py = -py; }
    e.vx += (px * 150 + ux * 60) / e.m;
    e.vy += (py * 150 + uy * 60) / e.m;
    f.vx *= 0.94; f.vy *= 0.94;
    e.hitCD = 0;
    onFarmerHit(e, Math.max(sp, 120), e.x, e.y);
  }

  function onClash(a, b, impact, mx, my) {
    if (impact < C.CLASH_SPEED || a.dead || b.dead || a.hitCD > 0 || b.hitCD > 0) return;
    a.hitCD = b.hitCD = 0.12;
    addVfx('Hit Sparks/Blunt Thud', mx, my - 3);
    hitstop(0.03);
    damage(a, 1);
    damage(b, 1);
  }

  // 수정: 농부가 부딪히면 '팅!' 하고 거의 처음 속도로 다시 튕겨 나간다 (당구 쿠션처럼)
  function onCrystalHit(r, b, impact) {
    if (impact < 30) return;
    r.hitT = 0.35;
    if (b === run.farmer && run.phase === 'roll') {
      const sp = speedOf(b), want = Math.max(sp, C.MAX_SPEED * 0.9);
      if (sp > 1) { b.vx *= want / sp; b.vy *= want / sp; }
      addVfx('Hit Sparks/Critical Star', r.x, r.y - 6);
      if (run.wallSndT <= 0) { S.ting(); run.wallSndT = 0.08; }
    } else if (impact > 60) {
      addVfx('Hit Sparks/Hit Spark', r.x, r.y - 6, { alpha: 0.8 });
    }
  }

  function onCowHit(c, e, impact, mx, my) {
    if (impact < C.COW_HIT_SPEED || e.dead || e.hitCD > 0) return;
    e.hitCD = 0.12;
    addVfx('Hit Sparks/Blunt Thud', mx, my - 3);
    hitstop(0.04);
    shake(2);
    if (c.mooT <= 0) { floater('음메!', c.x, c.y - 16, 'gold'); c.mooT = 1.2; }
    damage(e, impact > 200 ? 2 : 1);
  }

  function onSheepHit(sh, b, impact) {
    if (impact < 30) return;
    sh.hitT = 0.3;
    addVfx('Hit Sparks/Blunt Thud', sh.x, sh.y - 4, { alpha: 0.7 });
    if (sh.mooT <= 0) { floater('메에~', sh.x, sh.y - 16, 'good'); sh.mooT = 1.5; }
    S.jump();
  }

  function onCageHit(cg, b, impact) {
    if (cg.broken || cg.hitCD > 0) return;
    let dmg = 0;
    if (b.kind === 'farmer' && impact > 25) dmg = farmerHitDamage(b, impact).dmg;
    else if (b.kind === 'enemy' && impact > C.WALL_SLAM_SPEED * 0.8) dmg = 1;
    else if (b.kind === 'animal' && impact > C.COW_HIT_SPEED) dmg = 1;
    if (dmg) damageCage(cg, dmg);
  }

  function damageCage(cg, dmg) {
    if (cg.broken) return;
    cg.hitCD = 0.12;
    cg.hitT = 0.25;
    cg.hp -= dmg;
    addVfx('Hit Sparks/Punch Impact', cg.x, cg.y - 4);
    floater(String(dmg), cg.x, cg.y - 14);
    S.hit(1);
    hitstop(0.03);
    shake(1.5);
    if (run.phase === 'roll') chargeGauge();
    if (cg.hp <= 0) breakCage(cg);
  }

  function breakCage(cg) {
    cg.broken = true;
    run.cagesBroken++;
    if (run.goal === 'rescue' && run.cagesBroken >= run.cagesTotal) lastHit(cg.x, cg.y);
    run.score += 150;
    addVfx('Smoke and Dust/Smoke Puff', cg.x, cg.y - 3);
    addVfx('Pickups and UI/Star Burst', cg.x, cg.y - 8);
    floater('구출!', cg.x, cg.y - 18, 'good');
    dropCoins(cg.x, cg.y - 6, G.COINS.cage);
    S.harvest();
    const dir = cg.x < (C.L + C.R) / 2 ? -1 : 1;
    run.chickens.push({ x: cg.x, y: cg.y, vx: dir * 70, vy: -25, t: 0, facing: dir });
    updateHud(true);
  }

  function chargeGauge() {
    const f = run.farmer;
    const was = f.gauge >= 100;
    f.gauge = Math.min(100, f.gauge + C.GAUGE_PER_HIT);
    if (!was && f.gauge >= 100) { addVfx('Pickups and UI/Level Up', f.x, f.y - 10); S.milestone(); }
    updateDock();
  }

  // 코인: 그 자리에서 튀어 올랐다가 아래 패널의 코인 칸으로 날아간다
  function dropCoins(x, y, value) {
    run.coins += value;
    const n = Math.min(value, 6);
    for (let i = 0; i < n; i++) {
      const v = Math.floor(value / n) + (i < value % n ? 1 : 0);
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.45 + (Math.random() - 0.5) * 0.3;
      const sp = 55 + Math.random() * 25;
      run.coinFx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: -i * 0.04, v, fly: false });
    }
  }

  function updateCoins(dt) {
    run.coinSndT -= dt;
    const [tx, ty] = coinTarget();
    for (const c of run.coinFx) {
      c.t += dt;
      if (c.t < 0) continue;
      if (!c.fly) {
        c.vy += 220 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.t > 0.45) { c.fly = true; c.ft = 0; c.sx = c.x; c.sy = c.y; }
      } else {
        c.ft += dt;
        const k = Math.min(1, c.ft / 0.45), e = k * k;
        c.x = c.sx + (tx - c.sx) * e;
        c.y = c.sy + (ty - c.sy) * e - Math.sin(k * Math.PI) * 14;
        if (k >= 1) {
          c.done = true;
          run.coinsShown += c.v;
          ui.dockCoinN.textContent = run.coinsShown;
          ui.dockCoins.classList.remove('bump');
          void ui.dockCoins.offsetWidth;
          ui.dockCoins.classList.add('bump');
          if (run.coinSndT <= 0) { S.coin(); run.coinSndT = 0.06; }
        }
      }
    }
    run.coinFx = run.coinFx.filter(c => !c.done);
  }

  function damage(e, dmg, cls) {
    if (e.dead) return;
    countShotHit(e);
    const split = e.def.split && dmg >= 2;   // 슬라임은 세게 맞으면 체력 대신 갈라진다
    if (!split) e.hp -= dmg;
    e.hurtT = 0.25;
    run.shotCombo++;
    run.score += 10 * run.shotCombo;
    if (run.phase === 'roll') chargeGauge();
    bumpShot();
    if (split) floater('뿅!', e.x, e.y - 12, 'gold');
    else floater(String(dmg), e.x, e.y - 12 - (e.def.boss ? 12 : 0), `dmg d${Math.min(dmg, 3)} ${cls || ''}`);
    S.hit(run.shotCombo);
    if (e.def.boss) updateBossBar();
    if (split) splitSlime(e);
    else if (e.hp <= 0) kill(e);
  }

  // 슬라임이 작은 슬라임 둘로: 맞은 방향의 양옆으로 튀어 나간다 (벽꿍·알까기로 정리)
  function splitSlime(e) {
    e.dead = true; e.split = true; e.deathT = 0;
    const sp = speedOf(e), dx = sp > 5 ? e.vx / sp : 0, dy = sp > 5 ? e.vy / sp : -1;
    const px = -dy, py = dx;
    for (const s of [1, -1]) {
      const c = makeEnemy({ type: 'slimeS', x: e.x + px * s * 7, y: e.y + py * s * 7 });
      c.vx = px * s * 200 + dx * 50; c.vy = py * s * 200 + dy * 50;
      c.hitCD = 0.03;   // 갈라지는 순간 농부에게 바로 맞지 않게만
      run.enemies.push(c);
    }
    e.vx = e.vy = 0;
    addVfx('Explosions/Small Pop', e.x, e.y - 3);
    addVfx('Magic/Water Splash', e.x, e.y - 2, { alpha: 0.85 });
    S.jump();
  }

  // 판을 끝내는 마지막 한 방: 0.9초 동안 느리게, 그 자리로 살짝 당겨 본다
  function lastHit(x, y) {
    if (run.finisher) return;
    run.finisher = true;   // 슬로모션이 끝나면 굴러가는 걸 기다리지 않고 바로 끝낸다
    run.slowT = 0.9; run.slowX = x; run.slowY = y;
    hitstop(0.08);
  }

  function kill(e) {
    if (e.dead) return;
    e.dead = true; e.deathT = 0; e.vx = e.vy = 0;
    if (run.stage && ((run.goal === 'clear' && run.wave >= run.stage.waves.length && !alive().length) ||
                      (run.goal === 'boss' && e === run.boss))) lastHit(e.x, e.y);
    run.kills++;
    run.score += e.def.boss ? 1000 : 50;
    dropCoins(e.x, e.y - 6, e.def.boss ? G.COINS.boss : G.COINS.kill);
    addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 3);
    if (run.shotCombo > 0 && run.shotCombo % 5 === 0) addVfx('Hit Sparks/Critical Star', e.x, e.y - 8);
    if (e.def.boss) {
      addVfx('Explosions/Big Boom', e.x, e.y - 8);
      addVfx('Pickups and UI/Star Burst', e.x, e.y - 14);
      floater('두목 격파!', e.x, e.y - 30, 'boom');
      shake(6); hitstop(0.15); S.boom();
      updateBossBar();
    }
    if (e.def.explode) explode(e.x, e.y, 30, 2);
    updateHud();
  }

  function explode(x, y, rad, dmg) {
    addVfx('Explosions/Big Boom', x, y - 6);
    addVfx('Explosions/Shockwave', x, y);
    shake(5);
    hitstop(0.08);
    S.boom();
    floater('BOOM!', x, y - 16, 'boom');
    blast(x, y, rad, dmg, 180);
  }

  // 범위 안의 적을 밀쳐 내고 데미지, 닭장도 부순다, 소는 밀려난다
  function blast(x, y, rad, dmg, push) {
    for (const o of solid()) {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d > rad + o.r) continue;
      const k = push / o.m;
      o.vx += (d ? dx / d : 0) * k; o.vy += (d ? dy / d : -1) * k;
      damage(o, dmg);
    }
    for (const c of cages()) if (Math.hypot(c.x - x, c.y - y) < rad + c.r) damageCage(c, dmg);
    for (const c of cows()) {
      const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy);
      if (d < rad + c.r && d > 0) { c.vx += dx / d * push / c.m; c.vy += dy / d * push / c.m; }
    }
  }

  // 땅울림 필살기: 멈추는 자리에 충격파
  function quake(f) {
    addVfx('Explosions/Shockwave', f.x, f.y);
    addVfx('Smoke and Dust/Dust Cloud', f.x - 9, f.y + 2, { front: false });
    addVfx('Smoke and Dust/Dust Cloud', f.x + 9, f.y + 2, { front: false });
    shake(5);
    hitstop(0.08);
    S.heavy(); S.boom();
    floater('쿵!', f.x, f.y - 18, 'boom');
    blast(f.x, f.y, 30, 2, 220);
  }

  function strike(t) {
    addVfx('Lightning/Bolt Strike', t.x, t.y - 14);
    addVfx('Lightning/Thunder Impact', t.x, t.y - 3);
    damage(t, 1);
  }

  function drown(e) {
    e.dead = true; e.drowned = true; e.deathT = 0; e.vx = e.vy = 0;
    run.kills++; run.drowned++;
    countShotHit(e);
    run.shotCombo++;
    dropCoins(e.x, e.y - 6, e.def.boss ? G.COINS.boss : G.COINS.kill);
    run.score += 100 + 10 * run.shotCombo;
    if (run.phase === 'roll') chargeGauge();
    bumpShot();
    addVfx('Magic/Water Splash', e.x, e.y - 3);
    floater('풍덩!', e.x, e.y - 12, 'gold');
    S.wind();
    if (e.def.explode) explode(e.x, e.y, 30, 2);
    updateHud();
  }

  function triggerCrop(c) {
    const def = G.CROPS[c.type];
    const f = run.farmer;
    run.crops.splice(run.crops.indexOf(c), 1);
    run.harvested++;
    addVfx('Pickups and UI/Star Burst', c.x, c.y - 4);
    floater(def.label, c.x, c.y - 12, 'good');
    run.score += 30;
    S.harvest();
    switch (def.power) {
      case 'fire':
        f.fire = true;
        addVfx('Fire/Fire Puff', f.x, f.y - 3);
        break;
      case 'thunder': {
        addVfx('Lightning/Chain Lightning', c.x, c.y - 4);
        const targets = solid().sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, 3);
        for (const t of targets) strike(t);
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
      case 'jump':   // 큰 이펙트 없이: 바로 뒤 연못 앞에서 농부가 잘 보여야 한다
        f.jumps = C.JUMPS_PER_CROP;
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

  // ---------------------------------------------------------------- 점프·연못
  // 구르는 중 화면을 톡: 무로 얻은 점프를 하나 써서 폴짝 (공중에서는 연못·작물 위를 그냥 지나간다)
  function jump() {
    const f = run.farmer;
    if (run.phase !== 'roll' || f.jumps <= 0 || f.airT > 0 || f.sunk) return false;
    f.jumps--;
    f.airT = C.JUMP_T;
    f.popT = 0.3; f.bumpT = 0;
    addVfx('Smoke and Dust/Dust Cloud', f.x, f.y + 3, { front: false, alpha: 0.8 });
    S.jump();
    if (run.tutSlow) { run.tutSlow = false; run.hand = null; G.Save.setTut('jump'); }
    return true;
  }
  function land(f) {
    f.airT = 0;
    f.bumpT = 0.2;
    addVfx('Smoke and Dust/Landing Dust', f.x, f.y + 3, { front: false, alpha: 0.8 });
    S.dig(0);
  }
  // 농부가 연못에 빠짐 → 그 판 실패
  // 거의 다 멈춰 가다 연못에 닿으면: 가장자리에 멈춰 서서 팔을 휘젓듯 휘청 (안 빠짐)
  function teeter(f, p) {
    const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1, R = p.r - 1;
    f.x = p.x + dx / d * R; f.y = p.y + dy / d * R; f.vx = f.vy = 0;
    if (f.teeterT > 0) return;
    f.teeterT = 0.8; f.teeterDir = dx / d >= 0 ? 1 : -1;
    addVfx('Magic/Water Splash', p.x + dx / d * (p.r - 4), p.y + dy / d * (p.r - 4), { alpha: 0.45 });
    floater('휘청!', f.x, f.y - 16, 'miss');
    S.whiff();
  }

  function sinkFarmer(p) {
    const f = run.farmer;
    f.sunk = true; f.sinkT = 0; f.airT = 0; f.fire = false; f.quakeDone = true;   // 물에 빠지면 땅울림도 없음
    f.x += (p.x - f.x) * 0.25; f.y += (p.y - f.y) * 0.25;
    for (const b of [f, ...run.enemies, ...run.animals]) b.vx = b.vy = 0;
    run.projectiles = [];
    run.tutSlow = false; run.hand = null;
    addVfx('Magic/Water Splash', f.x, f.y - 3);
    addVfx('Magic/Water Splash', f.x - 6, f.y, { alpha: 0.8 });
    addVfx('Magic/Water Splash', f.x + 6, f.y, { alpha: 0.8 });
    floater('풍덩!', f.x, f.y - 16, 'miss');
    shake(3); hitstop(0.08);
    S.wind();
    ui.shot.classList.remove('show');
    run.sinks = (run.sinks || 0) + 1;
    run.sinkPond = p;
    run.phase = 'sunk';   // 가라앉았다가 물가로 기어 나오며 호박 하나를 잃는다 (그 발은 끝)
    run.sunkT = 0;
  }

  // 빠진 연못에서 가장 가까운, 다른 연못·울타리 밖이 아닌 물가
  function shoreSpot(p, f) {
    const R = C.FARMER_R, base = Math.atan2(f.y - p.y, f.x - p.x) || Math.PI / 2;
    for (let da = 0; da <= 180; da += 15) for (const sg of da ? [1, -1] : [1]) {
      const a = base + sg * da * Math.PI / 180, d = p.r + R + 2;
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (x < C.L + R || x > C.R - R || y < C.T + R || y > C.B - R) continue;
      if (run.ponds.some(o => o !== p && Math.hypot(x - o.x, y - o.y) < o.r + R)) continue;
      if (run.rocks.some(o => Math.hypot(x - o.x, y - o.y) < o.r + R)) continue;
      return { x, y };
    }
    return { x: Math.min(C.R - R, Math.max(C.L + R, p.x)), y: Math.min(C.B - R, p.y + p.r + R + 2) };
  }

  // 물가로 기어 나오기: 가까운 호박 하나가 연기와 함께 사라진다
  function climbOut() {
    const f = run.farmer, p = run.sinkPond, at = shoreSpot(p, f);
    f.sunk = false; f.x = at.x; f.y = at.y; f.vx = f.vy = 0; f.popT = 0.3; f.animT = 0;
    addVfx('Magic/Water Splash', f.x, f.y - 2, { alpha: 0.7 });
    S.dig(0);
    const l = run.lives.filter(o => o.alive).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
    if (l) {
      l.alive = false; l.stolenT = 0;
      run.livesLost++;
      addVfx('Smoke and Dust/Smoke Puff', l.x, l.y - 4);
      floater('호박 -1', l.x, l.y - 14, 'miss');
      flashRed(); S.hurt();
    }
    updateHud(true);
  }
  // 걸어 내려오다 연못에 들어간 적 (날개 달린 적·두목·두더지는 noDrown)
  function sinkWalker(e) {
    e.dead = true; e.drowned = true; e.deathT = 0;
    run.kills++; run.drowned++;
    dropCoins(e.x, e.y - 6, e.def.boss ? G.COINS.boss : G.COINS.kill);
    addVfx('Magic/Water Splash', e.x, e.y - 3);
    floater('풍덩!', e.x, e.y - 12, 'gold');
    S.wind();
    if (e.def.explode) explode(e.x, e.y, 30, 2);
  }

  function physics(dt) {
    const SUB = 4, h = dt / SUB;
    const f = run.farmer;
    for (let s = 0; s < SUB; s++) {
      const es = solid(), cs = cows(), sh = sheeps(), cg = cages();
      integrate(f, h);
      for (const e of es) integrate(e, h);
      for (const c of cs) integrate(c, h);
      for (const e of es) {
        if (f.skill === 'pierce') pierceHit(f, e);
        else collide(f, e, e.def.bouncy ? 1.25 : C.E_ENEMY, (imp, mx, my) => onFarmerHit(e, imp, mx, my));   // 슬라임은 통 튕겨 낸다
      }
      for (let i = 0; i < es.length; i++)
        for (let j = i + 1; j < es.length; j++)
          collide(es[i], es[j], C.E_ENEMY_ENEMY, (imp, mx, my) => onClash(es[i], es[j], imp, mx, my));
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        collide(f, c, 0.7, noop);
        for (const e of es) collide(c, e, 0.8, (imp, mx, my) => onCowHit(c, e, imp, mx, my));
        for (let j = i + 1; j < cs.length; j++) collide(c, cs[j], 0.8, noop);
      }
      // 움직이지 않는 것들: 바위, 양(범퍼), 닭장
      for (const m of [f, ...es, ...cs]) {
        for (const r of run.rocks) {
          if (r.crystal) collideStatic(m, r, 1, imp => onCrystalHit(r, m, imp));
          else collideStatic(m, r, C.E_WALL);
        }
        for (const a of sh) collideStatic(m, a, C.E_SHEEP, imp => onSheepHit(a, m, imp));
        for (const a of cg) collideStatic(m, a, C.E_WALL, imp => onCageHit(a, m, imp));
      }

      // 연못: 적은 빠지면 즉사, 농부는 크게 느려짐
      for (const e of es) if (!e.dead && !e.def.noDrown && speedOf(e) > 4 && inPond(e)) drown(e);
      // 두더지: 나와 있으면 구멍에 박혀 안 밀리고, 땅속이면 농부가 흙더미 위로 그냥 지나간다
      for (const e of run.enemies) {
        if (e.dead || !e.def.burrow) continue;
        if (!e.under) { e.vx = e.vy = 0; continue; }
        const on = f.airT <= 0 && Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r;
        if (on && !e.over) { e.wobT = 0.4; addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 2, { front: false, alpha: 0.8 }); S.dig(0); }
        e.over = on;
      }
      // 농부: 공중이면 내려올 때까지, 땅이면 연못에 들어가는 순간 풍덩 (마지막 한 방이 이미 들어갔으면 봐준다)
      if (f.airT > 0) { f.airT -= h; if (f.airT <= 0) land(f); }
      if (f.airT <= 0 && !run.finisher) {
        const p = inPond(f, C.POND_SINK_IN);
        if (p) { if (speedOf(f) >= C.TEETER_SPEED) { sinkFarmer(p); return; } teeter(f, p); }
      }

      // 작물: 다 자란 걸 밟으면 발동 (공중에서는 못 밟는다)
      if (f.airT <= 0) for (const c of run.crops.slice())
        if (c.stage >= 5 && Math.hypot(c.x - f.x, c.y - f.y) < 8) triggerCrop(c);
    }

    // 탄막
    for (const pr of run.projectiles) {
      pr.t += dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      for (const e of solid()) {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + 3) {
          addVfx('Hit Sparks/Pierce Spark', pr.x, pr.y);
          damage(e, 1);
          pr.dead = true;
          break;
        }
      }
      if (!pr.dead) for (const c of cages()) if (Math.hypot(c.x - pr.x, c.y - pr.y) < c.r + 3) { damageCage(c, 1); pr.dead = true; break; }
      if (!pr.dead && (pr.x < C.L || pr.x > C.R || pr.y < C.T || pr.y > C.STEAL_Y || pr.t > 1.4)) {
        pr.dead = true;
        addVfx('Explosions/Small Pop', pr.x, pr.y, { alpha: 0.8 });
      }
    }
    run.projectiles = run.projectiles.filter(p => !p.dead);

    // 꼬리 이펙트 (+ 꾸미기로 고른 구르기 효과)
    const sp = speedOf(f);
    run.trailT -= dt; run.dustT -= dt; run.wallSndT -= dt; run.lookT = (run.lookT || 0) - dt;
    if (f.trail && sp > 50 && run.lookT <= 0) {
      run.lookT = 0.07;
      addVfx(f.trail, f.x + (Math.random() - 0.5) * 4, f.y - 3 + (Math.random() - 0.5) * 4, { front: false, alpha: 0.95, fps: 32 });
    }
    if (f.fire && sp > 40 && run.trailT <= 0) { run.trailT = 0.04; addVfx('Fire/Fire Puff', f.x, f.y - 2, { front: false, alpha: 0.85 }); }
    if (f.skill === 'pierce' && sp > 40 && run.trailT <= 0) { run.trailT = 0.05; addVfx('Magic/Wind Gust', f.x, f.y - 2, { front: false, alpha: 0.6, fps: 30 }); }
    if (sp > 120 && run.dustT <= 0) {
      run.dustT = run.ground === 'mud' ? 0.07 : 0.12;
      addVfx(run.ground === 'mud' ? 'Smoke and Dust/Dirt Kick' : 'Smoke and Dust/Dust Cloud', f.x, f.y + 3, { front: false, alpha: 0.45 });
    }
    if (Math.abs(f.vx) > 5) f.facing = Math.sign(f.vx);
    for (const c of cows()) if (Math.abs(c.vx) > 8) c.facing = Math.sign(c.vx);
  }

  // ---------------------------------------------------------------- 턴 흐름
  function endShot() {
    const f = run.farmer;
    if (!f.quakeDone) { f.quakeDone = true; quake(f); run.stillT = 0; return; }   // 충격파로 날아간 적이 멈출 때까지 더 본다
    for (const b of [run.farmer, ...run.enemies, ...run.animals]) b.vx = b.vy = 0;
    f.fire = false;
    f.skill = null;
    run.projectiles = [];
    run.bestShot = Math.max(run.bestShot, run.shotCombo);
    if (run.shotCombo >= 6) {
      const bonus = run.shotCombo * 20;
      run.score += bonus;
      floater(`${run.shotCombo} HIT 보너스 +${bonus}`, f.x, f.y - 16, 'gold');
      S.milestone();
    }
    setTimeout(() => ui.shot.classList.remove('show'), 700);

    // 목표 달성?
    if (run.goal === 'rescue' && run.cagesTotal > 0 && run.cagesBroken >= run.cagesTotal) { stageClear(); return; }
    if (run.goal === 'boss' && run.boss && run.boss.dead) { stageClear(); return; }
    const clearGoal = run.goal === 'clear' || run.goal === 'endless' || run.goal === 'boss';
    if (clearGoal && alive().length === 0) { waveClear(); return; }

    if (run.extraShot) {   // 한 번 더 필살기: 적이 내려오지 않고 한 번 더
      run.extraShot = false;
      run.phase = 'aim';
      floater('한 번 더!', f.x, f.y - 16, 'gold');
      updateDock();
      return;
    }
    run.phase = 'advance';
    run.advT = 0;
    for (const e of alive()) {
      e.ax0 = e.ax1 = e.x; e.ay0 = e.y;
      if (e.def.burrow && e.under) { e.ax1 = e.tx; e.ay1 = e.ty; }   // 땅속: 정해 둔 자리로 파고 간다
      else e.ay1 = e.y + C.STEP * e.def.steps;                       // 나와 있는 두더지는 제자리에서 숨는다 (steps 0)
      e.facing = f.x >= e.x ? 1 : -1;
    }
    for (const e of run.enemies) e.over = false;
  }

  // 적 턴 뒤 같은 줄에 설 자리 (방어선 경고 화살표용)
  const nextY = e => e.def.burrow ? (e.under ? e.ty : e.y) : e.y + C.STEP * e.def.steps;

  // ---------------------------------------------------------------- 두더지
  // 땅속 턴 → 적 턴에 정해 둔 자리로 파고 가서 튀어나옴 → 땅 위 턴(이때만 맞는다) → 적 턴에 제자리에서 숨음 → …
  // 다음에 나올 자리는 숨는 순간 정하고, 땅속 턴 동안 그 자리 흙이 들썩여서 미리 보여 준다.
  // 갈 곳: 아래쪽 가까운 작물 옆. 없으면 곧장 두 칸 아래.
  function moleTarget(e) {
    // 대장은 몸이 커서 넓게 비우고, 한 번에 한 칸만 내려온다
    const big = e.r > 6, reach = big ? 1 : 3, down = big ? 1 : 2, pad = e.r + 2, gap = big ? 12 : 6;
    const others = run.enemies.filter(o => o !== e && !o.dead).map(o => (o.under && o.tx != null ? { x: o.tx, y: o.ty, r: o.r } : o));
    const free = (x, y) => x > C.L + pad && x < C.R - pad && y > C.T + 10 + (big ? 10 : 0) &&
      !run.ponds.some(p => Math.hypot(p.x - x, p.y - y) < p.r + e.r + 1) &&
      ![...run.rocks, ...run.animals.filter(a => !a.broken)].some(o => Math.hypot(o.x - x, o.y - y) < o.r + e.r + 2) &&
      !others.some(o => Math.hypot(o.x - x, o.y - y) < o.r + e.r + 2);
    const near = run.crops
      .filter(c => c.y > e.y + 6 && c.y < e.y + C.STEP * reach + 6 && Math.abs(c.x - e.x) < 50)
      .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y));
    for (const c of near) {
      const side = c.x >= e.x ? -1 : 1;   // 두더지가 오는 쪽 옆
      const off = e.r + gap;
      for (const s of [side, -side]) if (free(c.x + s * off, c.y)) return [c.x + s * off, c.y];
    }
    for (const dx of [0, 10, -10, 20, -20, 30, -30]) {
      const x = Math.max(C.L + pad, Math.min(C.R - pad, e.x + dx)), y = e.y + C.STEP * down;
      if (free(x, y)) return [x, y];
    }
    return [e.x, e.y + C.STEP * down];
  }

  // 땅속 두더지 가운데 아직 갈 곳이 없는 것에 자리를 정한다 (차례가 시작될 때)
  function planMoles() {
    for (const e of alive()) if (e.def.burrow && e.under && e.tx == null) [e.tx, e.ty] = moleTarget(e);
  }

  function moleDive(e) {
    e.under = true; e.tx = e.ty = null; e.popT = 1; e.over = false;
    addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 2, { front: false });
  }

  function molePop(e) {
    e.under = false; e.tx = e.ty = null; e.popT = 0;
    addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 1);
    addVfx('Smoke and Dust/Landing Dust', e.x, e.y + 3, { front: false });
    S.dig(1);
    if (e.def.boss) {
      // 대장이 튀어나오면 땅이 울린다
      addVfx('Smoke and Dust/Dust Cloud', e.x - 10, e.y + 4, { front: false });
      addVfx('Smoke and Dust/Dust Cloud', e.x + 10, e.y + 4, { front: false });
      floater('쿵!', e.x, e.y - 30, 'boom');
      shake(4); S.heavy();
    }
  }

  function waveClear() {
    const one = run.shotsThisWave <= 1;
    const bonus = 100 * run.wave + (one ? 300 : 0);
    run.score += bonus;
    run.extraShot = false;
    const last = run.stage && run.wave >= run.stage.waves.length;
    if (!last) {   // 마지막 웨이브는 곧 클리어 도장이 찍히니 여기선 조용히
      banner(run.stage ? '좋아요!' : `웨이브 ${run.wave} 클리어!`, '#9be15d', `${one ? '한 방 클리어! ' : ''}+${bonus}`);
      addVfx('Pickups and UI/Level Up', run.farmer.x, run.farmer.y - 10);
      S.fever();
    }
    if (!run.stage && run.wave % 3 === 0) reviveLife();
    run.phase = 'clear';
    run.clearT = last ? 0.25 : 1.4;
    run.lastWave = last;
  }

  function afterWaveClear() {
    if (run.stage && run.wave >= run.stage.waves.length) stageClear();
    else nextWave();
  }

  function stageClear() {
    if (run.phase === 'won') return;
    const st = run.stage;
    run.phase = 'won';
    run.clearT = 2.0;
    aim = null;
    run.hand = null;
    for (const e of alive()) { e.dead = true; e.fled = true; e.deathT = 0; addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 3); }
    for (const b of [run.farmer, ...run.animals]) b.vx = b.vy = 0;
    const conds = starStates(true);
    const stars = conds.map(c => c.ok);
    const n = stars.filter(Boolean).length;
    run.score += 500 + livesLeft() * 200;
    const rec = G.Save.record(run.stageIdx, n);
    const coins = { kill: run.coins, clear: G.COINS.clear, star: rec.newStars * G.COINS.newStar, newStars: rec.newStars };
    coins.total = coins.kill + coins.clear + coins.star;
    G.Save.addCoins(coins.total);
    run.result = { win: true, stage: run.stageIdx, stars, n, conds, skills: rec.skills, coins, score: run.score,
                   kept: livesLeft(), lives: C.LIFE_XS.length };
    // 클리어 도장: 크게 떨어져 쾅 찍힌다 (찍히는 순간 흔들림·소리는 update 의 stampT)
    ui.stamp.classList.remove('go'); void ui.stamp.offsetWidth; ui.stamp.classList.add('go');
    run.stampT = 0.22;
    addVfx('Pickups and UI/Level Up', run.farmer.x, run.farmer.y - 10);
    S.fever();
    ui.boss.classList.add('hidden');
    updateHud(true);
  }

  function steal(e) {
    e.dead = true; e.stolen = true;
    let n = e.def.boss ? 3 : 1;
    while (n-- > 0) {
      const l = run.lives.filter(o => o.alive).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
      if (!l) break;
      l.alive = false; l.stolenT = 0;
      run.livesLost++;
      addVfx('Smoke and Dust/Smoke Puff', l.x, l.y - 4);
    }
    addVfx('Hit Sparks/Punch Impact', e.x, e.y - 6);
    floater('서리 성공~', e.x, e.y - 14, 'miss');
    flashRed(); shake(4); S.hurt();
  }

  function reviveLife() {
    const l = run.lives.find(o => !o.alive);
    if (!l) return;
    l.alive = true; l.t = 0; l.stolenT = null;
    addVfx('Pickups and UI/Level Up', l.x, l.y - 8);
    floater('호박 되찾기!', l.x, l.y - 14, 'good');
  }

  // 두목: 양옆에 부하 둘
  function summon(b) {
    const type = b.def.minion || 'goblin';
    // 두더지 대장은 땅속에 부하가 둘 넘게 있으면 더 부르지 않는다
    if (type === 'mole' && run.enemies.filter(e => !e.dead && e.type === 'mole').length >= 2) return;
    for (const dx of type === 'mole' ? [-22] : [-24, 24]) {
      const x = Math.max(C.L + 8, Math.min(C.R - 8, b.x + (type === 'mole' && b.x < 72 ? -dx : dx)));
      run.enemies.push(makeEnemy({ type, x, y: b.y + 2 }));
      addVfx(type === 'mole' ? 'Smoke and Dust/Dirt Kick' : 'Smoke and Dust/Smoke Puff', x, b.y);
    }
    floater('얘들아!', b.x, b.y - 34, 'boom');
    S.newEnemy();
  }

  // 위에서 새로 나오는 줄 (버티기·구출)
  function spawnRow(spec) {
    if (!spec) return;
    const types = [];
    for (const [t, n] of Object.entries(spec)) for (let i = 0; i < n; i++) types.push(t);
    for (let i = types.length - 1; i > 0; i--) { const j = run.rng.int(0, i); [types[i], types[j]] = [types[j], types[i]]; }
    const n = types.length;
    for (let i = 0; i < n; i++) {
      const x = C.L + 16 + (C.R - C.L - 32) * (n === 1 ? 0.5 : i / (n - 1)) + run.rng.range(-5, 5);
      const y = C.T + 12 + run.rng.range(0, 10);
      run.enemies.push(makeEnemy({ type: types[i], x, y }));
      addVfx('Smoke and Dust/Smoke Puff', x, y - 2);
    }
    S.newEnemy();
  }

  function afterAdvance() {
    run.turn++;
    for (const e of alive()) if (e.def.burrow) e.under ? molePop(e) : moleDive(e);
    for (const e of alive()) if (e.y >= C.STEAL_Y) steal(e);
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
        const ok = [...run.crops, ...run.rocks, ...run.ponds.map(p => ({ x: p.x, y: p.y, r: p.r + 4 })), ...alive(), run.farmer, ...run.animals]
          .every(o => Math.hypot(o.x - x, o.y - y) > (o.r || 6) + 10);
        if (ok) { run.crops.push({ x, y, type: run.rng.pick(G.cropPool(run.ponds.length > 0)), stage: 0 }); break; }
      }
    }
    if (run.boss && !run.boss.dead && run.turn % C.BOSS_SUMMON_EVERY === 0) summon(run.boss);
    if (run.goal === 'survive' && run.turn < run.stage.turns && run.turn % run.stage.spawnEvery === 0) spawnRow(run.stage.spawn);
    resolveOverlaps();
    updateHud(true);

    if (livesLeft() <= 0) {
      run.phase = 'dying';
      run.dyingT = 1.6;
      run.farmer.animT = 0;
      return;
    }
    if (run.goal === 'survive' && run.turn >= run.stage.turns) { stageClear(); return; }
    if (alive().length === 0) {
      if (run.goal === 'survive' || run.goal === 'rescue') spawnRow(run.stage.spawn);
      else {   // 남은 적이 전부 넘어가 버린 경우: 보너스 없이 다음으로
        banner('놓쳤다…', '#ffb0a0', '');
        run.phase = 'clear';
        run.clearT = 1.4;
        return;
      }
    }
    planMoles();
    run.phase = 'aim';
    onTurnStart();
  }

  function resolveOverlaps() {
    const bodies = [run.farmer, ...solid(), ...cows()];
    const statics = [...run.rocks, ...sheeps(), ...cages()];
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
      for (const b of bodies) for (const r of statics) {
        const dx = b.x - r.x, dy = b.y - r.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < b.r + r.r) { b.x = r.x + dx / d * (b.r + r.r); b.y = r.y + dy / d * (b.r + r.r); }
      }
      for (const b of bodies) {
        b.x = Math.max(C.L + b.r, Math.min(C.R - b.r, b.x));
        b.y = Math.max(C.T + b.r, Math.min((b.kind === 'farmer' ? C.B : C.STEAL_Y) - b.r, b.y));
      }
    }
  }

  function fail() {
    const coins = { kill: run.coins, clear: 0, star: 0, newStars: 0, total: run.coins };
    G.Save.addCoins(coins.total);
    run.result = { win: false, stage: run.stageIdx, score: run.score, coins, conds: starStates(false) };
    showResult();
  }

  function showResult() {
    state = 'result';
    run.hand = null;
    ui.hud.classList.add('hidden');
    ui.dock.classList.add('hidden');
    ui.mute.classList.remove('hidden');
    G.Music.setDuck(0.35);   // 결과 판넬 동안 음악을 낮춘다 (효과음 팡파레가 들리게)
    G.Screens.result(run.result);
  }

  // ---------------------------------------------------------------- 업데이트
  function update(dt) {
    if (run.slowT > 0) { run.slowT -= dt; dt *= 0.3; }   // 마지막 한 방 슬로모션
    if (run.tutSlow) dt *= 0.12;                          // 처음 연못 앞: 거의 멈추고 손가락이 톡톡
    updateCoins(dt);
    if (run.hitstop > 0) { run.hitstop -= dt; return; }
    // 구르는 중에는 물리·맞는 쿨타임을 늦춘 시간으로 (그림·이펙트는 제 빠르기)
    const pace = run.pace = run.phase === 'roll' ? rollPace() : 1;
    run.farmer.animT += dt;
    if (run.farmer.sunk) run.farmer.sinkT += dt;
    run.farmer.popT = Math.max(0, run.farmer.popT - dt);
    if (run.farmer.teeterT > 0) run.farmer.teeterT -= dt;
    if (run.buddy) {
      const b = run.buddy;
      b.at += dt;
      if (b.hop > 0) b.hop -= dt;
      for (const h of b.hearts) h.t += dt;
      b.hearts = b.hearts.filter(h => h.t < 1.2);
      if (Math.abs(run.farmer.x - b.x) > 3) b.facing = run.farmer.x > b.x ? 1 : -1;
      if (run.phase === 'won') buddyCheer(Math.random() < 0.5);   // 클리어: 계속 폴짝폴짝
    }
    run.farmer.bumpT = Math.max(0, run.farmer.bumpT - dt);
    for (const v of run.vfx) v.t += dt;
    run.vfx = run.vfx.filter(v => v.t * v.fps < v.n * (v.loop || 1));
    run.shake = Math.max(0, run.shake - dt * 20);
    for (const e of run.enemies) {
      e.animT += dt;
      e.hitCD = Math.max(0, e.hitCD - dt * pace);
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.wobT = Math.max(0, e.wobT - dt);
      if (e.popT < 1) e.popT += dt;
      if (e.alertT > 0) e.alertT -= dt;
      if (e.dead) e.deathT += dt;
    }
    run.enemies = run.enemies.filter(e => !(e.dead && (e.deathT > 0.9 || e.drowned || e.stolen || e.split || (e.fled && e.deathT > 0.1))));
    for (const a of run.animals) {
      a.animT += dt;
      a.hitT = Math.max(0, a.hitT - dt);
      a.hitCD = Math.max(0, a.hitCD - dt * pace);
      a.mooT -= dt;
    }
    for (const c of run.chickens) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy *= 0.96; }
    run.chickens = run.chickens.filter(c => c.x > -20 && c.x < C.W + 20);
    for (const l of run.lives) { l.t += dt; if (l.stolenT != null) l.stolenT += dt; }

    switch (run.phase) {
      case 'roll': {
        dt *= pace;   // 구르는 동안의 시간은 모두 늦춘 시간
        run.rollT += dt;
        physics(dt);
        const f = run.farmer;
        if (run.phase !== 'roll') break;   // 연못에 빠짐
        if (!f.quakeDone && run.rollT > 0.15 && speedOf(f) < 45) { f.quakeDone = true; quake(f); }
        // 점프할 수 있을 때 연못으로 가는 중: 처음 한 번은 거의 멈추고 손가락이 농부를 톡톡 (테스트 봇은 알아서 뜀)
        if (f.jumps > 0 && f.airT <= 0) {
          if (botJump && pondAhead(f, 0.07)) jump();
          else if (!run.tutSlow && !G.Save.tut('jump') && speedOf(f) > C.TEETER_SPEED + 20 && pondAhead(f, 0.3)) { run.tutSlow = true; run.hand = { mode: 'tapFarmer' }; }
        }
        if (run.tutSlow && !pondAhead(f, 0.5)) { run.tutSlow = false; run.hand = null; }   // 튕겨서 비껴 갔다
        const moving = speedOf(f) > C.STOP_SPEED || alive().some(e => speedOf(e) > C.STOP_SPEED) ||
          cows().some(c => speedOf(c) > C.STOP_SPEED) || run.projectiles.length > 0;
        run.stillT = moving ? 0 : run.stillT + dt;
        if (run.stillT > 0.2 || run.rollT > C.MAX_ROLL_TIME || (run.finisher && run.slowT <= 0)) endShot();
        break;
      }
      case 'advance': {
        run.advT += dt;
        const u = Math.min(1, run.advT / C.ADVANCE_TIME);
        const k = u * u * (3 - 2 * u);
        for (const e of alive()) {
          e.x = e.ax0 + (e.ax1 - e.ax0) * k;
          e.y = e.ay0 + (e.ay1 - e.ay0) * k;
          if (!e.def.noDrown && !e.under && inPond(e)) { sinkWalker(e); continue; }
          // 땅속으로 파고 가는 두더지 뒤로 흙이 튄다
          if (e.def.burrow && e.under && u < 0.95 && (e.digT -= dt) <= 0) {
            e.digT = 0.08;
            addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 3, { front: false, alpha: 0.75 });
          }
        }
        if (u >= 1) afterAdvance();
        break;
      }
      case 'clear':
        run.clearT -= dt;
        // 마지막 웨이브는 쓰러지는 모습을 다 기다리지 않고 도장부터 (쓰러지는 건 그 뒤로도 이어진다)
        if (run.clearT <= 0 && (run.lastWave || !run.enemies.some(e => e.dead && e.deathT < 0.9))) afterWaveClear();
        break;
      case 'won':
        if (run.stampT > 0 && (run.stampT -= dt) <= 0) { shake(4); S.heavy(); addVfx('Smoke and Dust/Landing Dust', C.W / 2, C.H * 0.36, { alpha: 0.8 }); }
        run.clearT -= dt;
        if (run.clearT <= 0) showResult();
        break;
      case 'sunk':
        run.sunkT += dt;
        if (run.farmer.sunk && run.sunkT >= 1.0) climbOut();
        if (!run.farmer.sunk && run.sunkT >= 1.5) {
          if (livesLeft() <= 0) { run.phase = 'dying'; run.dyingT = 1.2; run.farmer.animT = 0; }
          else endShot();
        }
        break;
      case 'dying':
        run.dyingT -= dt;
        if (run.dyingT <= 0) { if (run.stage) fail(); else gameOver(); }
        break;
    }

    // 필살기: 게이지가 처음 다 찼을 때 손이 아래 패널을 톡톡 친다 (글 없음)
    if (run.phase === 'aim' && !run.tutSkill && !G.Save.tut('skill') && run.farmer.gauge >= 100) {
      run.tutSkill = true;
      run.hand = { mode: 'tap', el: ui.dockBtn };
    }
  }

  // ---------------------------------------------------------------- 렌더링
  // scale: 숫자 또는 [가로, 세로] (발밑 기준으로 찌그러짐·늘어남). white: 하얗게 번쩍 (맞은 순간)
  let whiteFrame = null;   // G.Scene 은 game.js 뒤에 실려서, 처음 쓸 때 만든다
  function drawChar(im, frame, x, y, flip, alpha, scale, white) {
    const [sx, sy] = Array.isArray(scale) ? scale : [scale || 1, scale || 1];
    let src = im, fx = frame * A.CHAR_FW;
    if (white) {
      if (!whiteFrame) whiteFrame = G.Scene.makeCanvas(A.CHAR_FW, A.CHAR_FH);
      const [wc, wx] = whiteFrame;
      wx.globalCompositeOperation = 'source-over';
      wx.clearRect(0, 0, A.CHAR_FW, A.CHAR_FH);
      wx.drawImage(im, fx, 0, A.CHAR_FW, A.CHAR_FH, 0, 0, A.CHAR_FW, A.CHAR_FH);
      wx.globalCompositeOperation = 'source-atop';
      wx.fillStyle = '#fff';
      wx.fillRect(0, 0, A.CHAR_FW, A.CHAR_FH);
      src = wc; fx = 0;
    }
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(flip ? -sx : sx, sy);
    ctx.drawImage(src, fx, 0, A.CHAR_FW, A.CHAR_FH, -A.CHAR_AX, -A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // 0 → 1 로 가는 동안 튕기며 1 로 돌아오는 값 (찌그러짐 풀릴 때)
  const springBack = (k, amt) => 1 + amt * Math.exp(-6 * k) * Math.cos(k * 14);

  function drawStrip(im, fw, fh, frame, x, y, rot, flip) {
    if (rot || flip) {
      ctx.save();
      ctx.translate(Math.round(x + fw / 2), Math.round(y + fh / 2));
      if (rot) ctx.rotate(rot);
      if (flip) ctx.scale(-1, 1);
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

  // 목숨 호박 3개
  function drawLives() {
    const im = A.img['crop.pumpkin.5'];
    for (const l of run.lives) {
      ctx.drawImage(A.img.soil, Math.round(l.x - 8), Math.round(l.y - 4));
      if (l.alive) {
        const pop = l.t < 0.3 ? 0.4 + 0.6 * (l.t / 0.3) : 1;
        const bob = Math.round(Math.sin(time * 2 + l.x) * 0.5);
        ctx.save();
        ctx.translate(Math.round(l.x), Math.round(l.y + 5 + bob));
        ctx.scale(pop, pop);
        ctx.drawImage(im, -Math.round(im.width / 2), -im.height);
        ctx.restore();
      } else if (l.stolenT != null && l.stolenT < 0.7) {
        ctx.globalAlpha = 1 - l.stolenT / 0.7;
        ctx.drawImage(im, Math.round(l.x - im.width / 2), Math.round(l.y + 5 - im.height - l.stolenT * 30));
        ctx.globalAlpha = 1;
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

  // 두더지 한 마리. 몸(안전모~앞발)을 흙더미 뒤로 sink px 만큼 내려 그려서 숨기·튀어나오기를 만든다.
  // sink 9 = 흙더미 위로 안전모만 (숨은 그림 down 과 같은 높이)
  function drawMole(e) {
    const M = A.monsters.mole, sc = e.def.scale || 1;
    const cx = Math.round(e.x), foot = Math.round(e.y + 6 * sc);
    let wob = e.wobT > 0 ? (Math.floor(e.wobT * 30) % 2 ? 1 : -1) : 0;
    if (e.hurtT > 0) wob = Math.floor(e.hurtT * 40) % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(cx + wob * sc, foot);
    ctx.scale(e.facing < 0 ? -sc : sc, sc);
    if (e.under && !e.dead) {
      ctx.drawImage(M.down, -9, -M.down.height);
      // 흙더미 옆으로 흙 알갱이가 톡톡 (파는 중)
      pebbles(0, 0, e.id);
    } else {
      let sink = 0, alpha = 1;
      if (e.dead) { sink = Math.min(9, Math.round(e.deathT * 30)); alpha = Math.max(0, 1 - e.deathT / 0.9); }
      else if (run.phase === 'advance') { const u = Math.min(1, run.advT / C.ADVANCE_TIME); sink = Math.round(9 * u * u); }
      else if (e.popT < 0.22) { const k = e.popT / 0.22; sink = Math.round(9 * (1 - k) - Math.sin(k * Math.PI) * 3); }
      else sink = Math.floor(e.animT * 1.6 + e.id) % 2;   // 숨 쉬듯 1px 오르내림
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.beginPath(); ctx.rect(-12, -40, 24, 37); ctx.clip();   // 흙더미 아래로는 안 보이게
      ctx.drawImage(e.hurtT > 0.12 ? M.flash : M.body, -9, -17 + sink);
      ctx.restore();
      ctx.drawImage(M.base, -9, -M.base.height);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    return Math.round(e.y - (e.under ? 4 : 13) * sc);   // 머리 위 표시 높이
  }

  // 수정 범퍼: 은은하게 빛나고, 맞으면 하얗게 번쩍
  const CRYSTAL_ROWS = [
    '....k......',
    '...kwk.....',
    '...kCk..k..',
    '..kCwCk.kwk',
    '..kCCck.kCk',
    'k.kCCck.kck',
    'kwkCCckkkck',
    'kCkCcckCkck',
    'kckCcckckUk',
    '.kkkkkkkkk.',
  ];
  let crystalImg = null, crystalFlash = null;
  function drawCrystals() {
    if (!crystalImg) {
      crystalImg = G.pixelArtCanvas(CRYSTAL_ROWS);
      crystalFlash = G.pixelArtCanvas(CRYSTAL_ROWS.map(r => r.replace(/[cCUk]/g, m => (m === 'k' ? 'k' : 'w'))));
    }
    for (const r of run.rocks) {
      if (!r.crystal) continue;
      r.hitT = Math.max(0, (r.hitT || 0) - 1 / 60);
      const x = Math.round(r.x), y = Math.round(r.y);
      const glow = 0.18 + 0.08 * Math.sin(time * 3 + x);
      ctx.fillStyle = `rgba(44,232,245,${glow + r.hitT})`;
      ctx.beginPath(); ctx.ellipse(x, y + 2, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(r.hitT > 0.15 ? crystalFlash : crystalImg, x - 5, y + 4 - crystalImg.height);
      if (Math.floor(time * 2 + x) % 5 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 4, 1, 1); }
    }
  }

  let bombImg = null;
  const BOMB_IMG = () => bombImg || (bombImg = G.pixelArtCanvas([
    '.....o.',
    '....B..',
    '..kkk..',
    '.kKGKk.',
    '.kKKKk.',
    '.kkKkk.',
    '..kkk..',
  ]));

  // 슬라임: 말랑말랑 숨쉬기, 맞으면 납작, 전진할 때는 통통 뛰어 내려온다. 죽으면 퍼지며 사라짐
  function drawSlime(e) {
    const M = A.monsters.slime, small = e.def.art === 'slimeS';
    const im = small ? M.small : M.big, fl = small ? M.smallFlash : M.bigFlash;
    const foot = Math.round(e.y + e.r);
    let w = im.width, h = im.height, lift = 0, alpha = 1;
    if (e.dead) {
      const k = Math.min(1, e.deathT / 0.35);
      h = Math.max(2, Math.round(h * (1 - k * 0.7))); w += Math.round(k * 4); alpha = Math.max(0, 1 - e.deathT / 0.9);
    } else if (e.hurtT > 0) { w += 4; h -= small ? 2 : 3; }
    else if (run.phase === 'advance') {
      const u = Math.min(1, run.advT / C.ADVANCE_TIME);
      lift = Math.round(Math.sin(u * Math.PI) * (small ? 4 : 6));
      if (lift > 2) { w -= 2; h += 1; }
    } else if (Math.floor(e.animT * 2.2 + e.id) % 2) { w += 2; h -= 1; }
    if (!e.dead) {
      ctx.fillStyle = 'rgba(40,25,10,0.28)';
      ctx.fillRect(Math.round(e.x) - (small ? 3 : 5), foot - 1, small ? 6 : 10, 2);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(e.hurtT > 0.12 && !e.dead ? fl : im, Math.round(e.x - w / 2), foot - h - lift, w, h);
    ctx.globalAlpha = 1;
    return foot - h - lift - 1;
  }

  // 흙 알갱이가 톡톡 튀는 자리 (땅속 두더지 옆, 다음에 나올 자리)
  function pebbles(x, y, seed) {
    for (let i = 0; i < 3; i++) {
      const ph = (time * 2.2 + i * 0.37 + seed * 0.13) % 1;
      if (ph > 0.5) continue;
      const hop = Math.round(Math.sin(ph * 2 * Math.PI) * 4);
      ctx.fillStyle = i === 1 ? '#733e39' : '#b86f50';
      ctx.fillRect(Math.round(x + (i - 1) * 5 + (i === 1 ? 0 : (i - 1) * 2)), Math.round(y - 3 - hop), 1, 1);
    }
  }

  // 땅속 두더지가 다음에 튀어나올 자리: 땅이 갈라지고 흙이 들썩인다 (차례 동안만)
  function drawMoleMarks() {
    if (run.phase !== 'aim' && run.phase !== 'roll') return;
    for (const e of run.enemies) {
      if (e.dead || !e.def.burrow || !e.under || e.tx == null) continue;
      const sc = e.def.scale || 1;
      if (sc > 1) { ctx.save(); ctx.translate(Math.round(e.tx), Math.round(e.ty + 4 * sc)); ctx.scale(sc, sc); ctx.translate(-Math.round(e.tx), -Math.round(e.ty + 4)); }
      const x = Math.round(e.tx), y = Math.round(e.ty + 4);
      const k = Math.floor(time * 5 + e.id) % 2;   // 흙이 들썩들썩
      ctx.fillStyle = '#733e39';
      ctx.fillRect(x - 4, y - k, 9, 2); ctx.fillRect(x - 3, y - 1 - k, 7, 1); ctx.fillRect(x - 3, y + 2 - k, 7, 1);
      ctx.fillStyle = '#b86f50';
      ctx.fillRect(x - 3, y - k, 7, 2); ctx.fillRect(x - 2, y - 1 - k, 5, 1);
      ctx.fillStyle = '#3e2731';   // 갈라진 금
      ctx.fillRect(x - 2, y + 1 - k, 2, 1); ctx.fillRect(x, y - k, 1, 1); ctx.fillRect(x + 1, y - 1 - k, 2, 1);
      pebbles(x, y - 1, e.id + 7);
      if (sc > 1) ctx.restore();
    }
  }

  function drawEnemy(e) {
    if (e.drowned || e.stolen || e.fled) return;
    if (e.def.art) {
      const headY = e.def.art === 'mole' ? drawMole(e) : drawSlime(e);
      if (!e.dead) drawEnemyMarks(e, headY);
      return;
    }
    const [im, f] = enemyFrame(e);
    const sc = e.def.scale || 1;
    if (run.phase === 'roll' && Math.abs(e.vx) > 20) e.facing = Math.sign(e.vx);
    if (!e.dead) {
      ctx.fillStyle = 'rgba(40,25,10,0.28)';
      ctx.fillRect(Math.round(e.x) - 5 * sc, Math.round(e.y + 5 * sc), 10 * sc, 2);
    }
    // 맞은 순간: 하얗게 번쩍(0.07초) + 납작했다가 통 (튕기며 돌아옴)
    const k = e.dead ? 1 : 1 - e.hurtT / 0.25, sq = e.hurtT > 0 && !e.dead ? springBack(k, 0.28) : 1;
    drawChar(im, f, e.x, e.y + 6 * sc, e.facing < 0, e.dead ? Math.max(0, 1 - e.deathT / 0.9) : null,
             [sc * sq, sc * (2 - sq)], !e.dead && e.hurtT > 0.18);
    if (e.dead) return;
    drawEnemyMarks(e, Math.round(e.y - 13 * sc));
  }

  // 머리 위 체력·"!"·방패, 발밑 경고 화살표
  function drawEnemyMarks(e, headY) {
    if (e.def.shield) {
      // 방패 (앞쪽)
      const sx = Math.round(e.x), sy = Math.round(e.y + 1);
      ctx.fillStyle = '#2a1d12'; ctx.fillRect(sx - 6, sy, 12, 10);
      ctx.fillStyle = '#8a5a2b'; ctx.fillRect(sx - 5, sy + 1, 10, 8);
      ctx.fillStyle = '#c9c9c9'; ctx.fillRect(sx - 5, sy + 1, 10, 1); ctx.fillRect(sx - 1, sy + 1, 2, 8);
      ctx.fillStyle = '#6b4220'; ctx.fillRect(sx - 4, sy + 8, 8, 1);
    } else if (!e.def.boss) {
      const n = e.maxHp;
      for (let i = 0; i < n; i++) {
        const px = Math.round(e.x - n * 1.5 + i * 3);
        ctx.fillStyle = '#2a1d12';
        ctx.fillRect(px, headY - 3, 3, 3);
        ctx.fillStyle = i < e.hp ? (e.def.sheet === 'skeleton' ? '#ffffff' : '#ff5a5a') : '#5a4a3a';
        ctx.fillRect(px + 1, headY - 2, 1, 1);
      }
    }
    if (e.alertT > 0 && !e.def.explode) {
      // 처음 보는 적: 머리 위 "!" 가 통통 튄다
      const ic = A.img['icon.alert'];
      const bob = Math.round(-Math.abs(Math.sin(time * 5 + e.id)) * 3);
      ctx.globalAlpha = Math.min(1, e.alertT / 0.4);
      ctx.drawImage(ic, Math.round(e.x - ic.width / 2), headY - 5 - ic.height + bob);
      ctx.globalAlpha = 1;
    }
    if (e.def.carryBomb) {
      // 폭탄 고블린: 머리 위에 든 폭탄, 심지 불꽃이 깜빡
      const bob = Math.round(Math.sin(time * 6 + e.id));
      ctx.drawImage(BOMB_IMG(), Math.round(e.x - 3), headY - 6 + bob);
      ctx.fillStyle = Math.floor(time * 10 + e.id) % 2 ? '#fee761' : '#f77622';
      ctx.fillRect(Math.round(e.x + 2), headY - 7 + bob, 1, 1);
    } else if (e.def.explode) {
      const ic = A.img['icon.alert'];
      ctx.drawImage(ic, Math.round(e.x - ic.width / 2), headY - 4 - ic.height + Math.round(Math.sin(time * 8 + e.id)));
    }
    // 다음 전진에서 방어선을 넘는 적: 발밑에 깜빡이는 빨간 화살표
    if (run.phase === 'aim' && nextY(e) >= C.STEAL_Y && Math.floor(time * 4) % 2 === 0) {
      const ax = Math.round(e.x), ay = Math.round(e.y + e.r + 3);
      ctx.fillStyle = '#ff3b30';
      ctx.fillRect(ax - 3, ay, 7, 1); ctx.fillRect(ax - 2, ay + 1, 5, 1); ctx.fillRect(ax - 1, ay + 2, 3, 1); ctx.fillRect(ax, ay + 3, 1, 1);
    }
  }

  // 남은 점프: 머리 위 작은 빨간 무
  let radishPip = null;
  function drawJumps(f, y) {
    if (!radishPip) radishPip = G.pixelArtCanvas(['.kVk.', 'kkvkk', 'khphk', 'khhhk', '.kHk.', '..k..']);
    const n = f.jumps, x0 = Math.round(f.x - (n * 6 - 1) / 2);
    for (let i = 0; i < n; i++) ctx.drawImage(radishPip, x0 + i * 6, Math.round(y - 6));
  }
  // 연못에 빠진 농부: 물 위로 보이는 만큼만, 점점 가라앉고 물결이 퍼진다
  function drawSunk(f) {
    const k = Math.min(1, f.sinkT / 0.8), wy = Math.round(f.y + 2);
    const sh = f.sheets.hurt, fr = Math.min(sh.n - 1, Math.floor(f.sinkT * 10));
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, C.W, wy); ctx.clip();
    drawChar(sh.img, fr, f.x, f.y + 6 + Math.round(k * 16), f.facing < 0);
    ctx.restore();
    for (let i = 0; i < 2; i++) {
      const t = f.sinkT - i * 0.35;
      if (t < 0) continue;
      const rr = 4 + t * 12, a = Math.max(0, 0.8 - t * 0.7);
      ctx.fillStyle = `rgba(220,245,255,${a.toFixed(2)})`;
      for (let j = 0; j < 20; j++) {
        const ang = j / 20 * Math.PI * 2;
        ctx.fillRect(Math.round(f.x + Math.cos(ang) * rr), Math.round(wy + Math.sin(ang) * rr * 0.4), 1, 1);
      }
    }
  }

  function drawFarmer(f) {
    if (f.sunk) { drawSunk(f); return; }
    let anim = 'idle', fps = 8, loop = true;
    const sp = speedOf(f);
    if (run.phase === 'dying') { anim = 'death'; fps = 10; loop = false; }
    else if (run.phase === 'roll' && sp > 12) { anim = 'roll'; fps = 8 + sp * (run.pace || 1) / 18; }
    // 점프: 구르던 몸을 펴고 폴짝 자세로, 뜰수록 높이·크게(화면 쪽으로 다가오듯). 그림자는 땅에 남아 작아진다
    const airK = f.airT > 0 ? 1 - f.airT / C.JUMP_T : -1;
    const air = airK >= 0 ? Math.sin(airK * Math.PI) : 0, lift = Math.round(air * C.JUMP_H);
    if (airK >= 0 && run.phase !== 'dying') anim = 'jump';
    const n = f.sheets[anim].n;
    let fr = Math.floor(f.animT * fps);
    fr = anim === 'jump' ? Math.min(n - 2, 1 + Math.floor(airK * (n - 2))) : loop ? fr % n : Math.min(fr, n - 1);
    const sw = Math.round(11 - air * 4), sy0 = Math.round(f.y + 4);
    ctx.fillStyle = airK >= 0 ? 'rgba(24,14,6,0.5)' : 'rgba(40,25,10,0.3)';
    ctx.fillRect(Math.round(f.x - sw / 2) + 1, sy0, sw - 2, 1);
    ctx.fillRect(Math.round(f.x - sw / 2), sy0 + 1, sw, 1);
    if (airK >= 0) ctx.fillRect(Math.round(f.x - sw / 2) + 1, sy0 + 2, sw - 2, 1);
    // 필살기 대기: 발밑에 빛
    if (f.armed) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 10);
      pixelCircle(ctx, f.x, f.y + 5, 7, '#ffb23d');
      ctx.globalAlpha = 1;
    }
    // 당기는 동안: 힘만큼 웅크리고(가로로 넓게), 끝까지 당기면 바들바들. 쏘는 순간 세로로 쭉, 벽에 튕기면 납작
    let sx = 1, sy = 1, jx = 0;
    const p = run.phase === 'aim' ? pullVec() : null;
    if (p && p.len >= C.MIN_PULL) {
      sx = 1 + 0.22 * p.power; sy = 1 - 0.2 * p.power;
      if (p.power > 0.95) jx = Math.floor(time * 30) % 2 ? 1 : -1;
      if (Math.abs(p.dx) > 4) f.facing = p.dx > 0 ? -1 : 1;   // 쏠 쪽을 본다
    } else if (f.popT > 0) {
      const k = 1 - f.popT / 0.3, v = springBack(k, 0.3);
      sx = 2 - v; sy = v;
    } else if (f.bumpT > 0) {
      const k = 1 - f.bumpT / 0.2, v = springBack(k, 0.2);
      sx = v; sy = 2 - v;
    }
    if (air > 0) { sx *= 1 + 0.22 * air; sy *= 1 + 0.22 * air; }
    if (f.teeterT > 0) {   // 휘청: 좌우로 흔들리며 잦아든다, 머리 위 땀 한 방울
      const k = f.teeterT / 0.8;
      jx += Math.round(Math.sin(f.teeterT * 38) * 2 * k);
      if (k > 0.3) { ctx.fillStyle = '#9fe2ff'; ctx.fillRect(Math.round(f.x) + 5, Math.round(f.y) - 13 + Math.round((1 - k) * 4), 1, 2); }
    }
    drawChar(f.sheets[anim].img, fr, f.x + jx, f.y + 6 - lift, f.facing < 0, null, [sx, sy]);
    if (f.fire) {
      const v = A.vfx('Fire/Fire Puff');
      ctx.globalAlpha = 0.7;
      drawStrip(v.img, 32, 32, Math.floor(time * 20) % v.n, f.x - 16, f.y - 20 - lift);
      ctx.globalAlpha = 1;
    }
    // 남은 점프 (당기는 동안은 힘 게이지 자리라서 숨김)
    if (f.jumps > 0 && !(run.phase === 'aim' && aim) && run.phase !== 'dying') drawJumps(f, f.y - 13 - lift - Math.round(air * 6));
  }

  function drawCoins() {
    const im = A.coin();
    for (const c of run.coinFx) {
      if (c.t < 0) continue;
      const squash = c.fly ? 1 : Math.abs(Math.cos(c.t * 14));
      const w = Math.max(2, Math.round(8 * squash));
      ctx.drawImage(im, Math.round(c.x - w / 2), Math.round(c.y - 4), w, 8);
    }
  }

  function drawAnimal(a) {
    if (a.type === 'cage') {
      if (a.broken) return;
      const jig = a.hitT > 0 ? Math.round(Math.sin(a.hitT * 60)) : 0;
      const ch = A.img['animal.chicken'];
      drawStrip(ch, 32, 32, Math.floor(a.animT * 4) % 4, a.x - 16 + jig, a.y - 31, 0, a.facing < 0);
      ctx.drawImage(A.img.crate, Math.round(a.x - 8 + jig), Math.round(a.y - 9));
      for (let i = 0; i < a.maxHp; i++) {
        const px = Math.round(a.x - a.maxHp * 1.5 + i * 3);
        ctx.fillStyle = '#2a1d12'; ctx.fillRect(px, Math.round(a.y - 27), 3, 3);
        ctx.fillStyle = i < a.hp ? '#ffe066' : '#5a4a3a'; ctx.fillRect(px + 1, Math.round(a.y - 26), 1, 1);
      }
      return;
    }
    const im = A.img[`animal.${a.type}`];
    ctx.fillStyle = 'rgba(40,25,10,0.28)';
    ctx.fillRect(Math.round(a.x) - 6, Math.round(a.y + 5), 12, 2);
    const moving = speedOf(a) > 10;
    const fr = Math.floor(a.animT * (moving ? 10 : 4)) % 4;
    if (a.hitT > 0) {   // 양: 찌그러졌다 펴짐
      const k = 1 - a.hitT / 0.3 * 0.3;
      ctx.save();
      ctx.translate(Math.round(a.x), Math.round(a.y + 6));
      ctx.scale(a.facing < 0 ? -1 / k : 1 / k, k);
      ctx.drawImage(im, fr * 32, 0, 32, 32, -16, -28, 32, 32);
      ctx.restore();
    } else {
      drawStrip(im, 32, 32, fr, a.x - 16, a.y - 22, 0, a.facing < 0);
    }
  }

  function drawChickens() {
    const im = A.img['animal.chicken'];
    for (const c of run.chickens) drawStrip(im, 32, 32, Math.floor(c.t * 12) % 4, c.x - 16, c.y - 22, 0, c.facing < 0);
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

  // 조준선: 벽·바위·양·닭장에 튕기는 경로를 미리 보여줘서 각도 계산 부담을 줄인다
  function drawAim() {
    drawPadSpot();
    drawAimLine();
    drawPad();
  }

  const powerColor = pw => pw < 1 / 3 ? '#fee761' : pw < 2 / 3 ? '#feae34' : '#f77622';

  // 1px 고리 (아래에 진한 그림자 1px)
  function pixelRing(cx, cy, r, color, shadow) {
    const n = Math.max(12, Math.round(r * 6.3));
    for (const [c, oy] of shadow ? [[shadow, 1], [color, 0]] : [[color, 0]]) {
      ctx.fillStyle = c;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r) + oy, 1, 1);
      }
    }
  }

  // 조준 차례인데 농부가 위로 멀리 있으면: 엄지 닿는 아래 자리에 희미한 고리 (여기서 당겨도 된다)
  function drawPadSpot() {
    if (run.phase !== 'aim' || aim || !padFar()) return;
    ctx.globalAlpha = 0.45 + 0.2 * Math.sin(time * 3);
    pixelRing(C.PAD_X, C.PAD_Y, C.MIN_PULL, '#ffffff', 'rgba(24,20,37,0.6)');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(C.PAD_X - 1, C.PAD_Y - 1, 2, 2);
    ctx.globalAlpha = 1;
  }

  // 손가락 쪽 당기기 고리: 처음 누른 자리가 가운데(= 취소 칸), 거기서 손가락까지 고무줄, 손가락 밑에 손잡이.
  // 한 번 당겼다가 가운데로 되돌리면 칸이 빨간 × — 여기서 놓으면 안 쏘고 취소
  function drawPad() {
    if (!aim || run.phase !== 'aim') return;
    const p = pullVec(), ax = aim.sx, ay = aim.sy;
    const inside = p.len < C.MIN_PULL, cancel = inside && aim.maxLen >= C.MIN_PULL;
    if (cancel) {
      pixelCircle(ctx, ax, ay, C.MIN_PULL - 1, 'rgba(228,59,68,0.35)');
      pixelRing(ax, ay, C.MIN_PULL, '#e43b44', '#181425');
      const cx = Math.round(ax), cy = Math.round(ay);
      ctx.fillStyle = '#181425';
      for (let k = -4; k <= 4; k++) { ctx.fillRect(cx + k - 1, cy + k - 1, 3, 3); ctx.fillRect(cx - k - 1, cy + k - 1, 3, 3); }
      ctx.fillStyle = '#ffffff';
      for (let k = -3; k <= 3; k++) { ctx.fillRect(cx + k, cy + k, 1, 1); ctx.fillRect(cx - k, cy + k, 1, 1); }
      // 엄지가 가운데를 덮으니: 고리 위쪽에 빨간 × 딱지를 하나 더 (손가락에 안 가리는 자리)
      const bx = cx, by = Math.max(C.T + 6, cy - C.MIN_PULL - 9);
      pixelCircle(ctx, bx, by, 6, '#181425');
      pixelCircle(ctx, bx, by, 5, '#e43b44');
      ctx.fillStyle = '#ffffff';
      for (let k = -2; k <= 2; k++) { ctx.fillRect(bx + k, by + k, 1, 1); ctx.fillRect(bx - k, by + k, 1, 1); }
      return;
    }
    pixelRing(ax, ay, C.MIN_PULL, 'rgba(255,255,255,0.8)', 'rgba(24,20,37,0.5)');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(ax) - 1, Math.round(ay) - 1, 2, 2);
    if (inside) return;
    const col = powerColor(p.power), ux = (aim.cx - ax) / p.len, uy = (aim.cy - ay) / p.len;
    for (let d = C.MIN_PULL + 3; d < p.len - 4; d += 3) {
      const x = Math.round(ax + ux * d), y = Math.round(ay + uy * d);
      ctx.fillStyle = 'rgba(24,20,37,0.6)'; ctx.fillRect(x, y + 1, 1, 1);
      ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
    }
    const full = p.power > 0.98, kr = full && Math.floor(time * 12) % 2 ? 5 : 4;
    pixelCircle(ctx, aim.cx, aim.cy, kr, '#181425');
    pixelCircle(ctx, aim.cx, aim.cy, kr - 1, col);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(aim.cx) - 1, Math.round(aim.cy) - 2, 2, 1);
  }

  function drawAimLine() {
    const p = pullVec();
    if (!p || run.phase !== 'aim') return;
    const f = run.farmer;
    const valid = p.len >= C.MIN_PULL;
    if (!valid) return;
    // 당기는 고무줄
    const bx = f.x - p.dx / (p.len || 1) * Math.min(p.len, C.MAX_PULL) * 0.45;
    const by = f.y - p.dy / (p.len || 1) * Math.min(p.len, C.MAX_PULL) * 0.45;
    ctx.strokeStyle = valid ? 'rgba(255,230,140,0.95)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(f.x) + 0.5, Math.round(f.y) + 0.5); ctx.lineTo(Math.round(bx) + 0.5, Math.round(by) + 0.5); ctx.stroke();
    // 힘 게이지: 약·중·강 세 칸 (칸마다 색이 진해진다). 손가락을 되돌리면 줄어든다
    const gx = Math.round(f.x) - 8, gy = Math.round(f.y) - 16;
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(gx - 1, gy - 1, 18, 3);
    ctx.fillStyle = powerColor(p.power);
    ctx.fillRect(gx, gy, Math.round(16 * p.power), 1);
    ctx.fillStyle = '#2a1d12';
    ctx.fillRect(gx + 5, gy - 2, 1, 2); ctx.fillRect(gx + 10, gy - 2, 1, 2);   // 눈금 (위로 1px 튀어나옴)
    ctx.fillRect(gx + 5, gy, 1, 1); ctx.fillRect(gx + 10, gy, 1, 1);

    // 조준선: 실제로 구르는 대로 따라간다 — 마찰로 느려지고, 벽·바위에서 꺾이며 힘을 잃고, 멈추는 곳에서 끝.
    // 첫 적에 닿으면 거기서 끊긴다(맞은 뒤는 안 보여 줌). 끝으로 갈수록 흐려진다
    let x = f.x, y = f.y, ux = p.dx / p.len, uy = p.dy / p.len;
    const r = f.r, st = 2, gf = G.GROUNDS[run.ground].friction, cap = C.MAX_SPEED * 1.15;
    let sp = f.armed && f.skillKey === 'blaze' ? cap : C.MAX_SPEED * (0.2 + 0.8 * p.power);
    let t = 0, dist = 0, target = null, splash = null;
    const es = solid();
    const bumpers = [...run.rocks.map(o => ({ o, e: o.crystal ? 1 : C.E_WALL })), ...sheeps().map(o => ({ o, e: C.E_SHEEP })),
                     ...cages().map(o => ({ o, e: C.E_WALL })), ...cows().map(o => ({ o, e: 0.7 }))];
    for (let n = 0; n < 600 && sp > C.STOP_SPEED; n++) {
      const dt = st / sp; t += dt;
      const m = gf * (t > C.LATE_ROLL ? 1 + (t - C.LATE_ROLL) * 2 : 1);
      sp = Math.max(0, sp - (C.FRICTION_K * sp + C.FRICTION_C) * m * dt);
      x += ux * st; y += uy * st; dist += st;
      if (x - r < C.L) { x = C.L + r; ux = -ux; sp *= C.E_WALL; }
      if (x + r > C.R) { x = C.R - r; ux = -ux; sp *= C.E_WALL; }
      if (y - r < C.T) { y = C.T + r; uy = -uy; sp *= C.E_WALL; }
      if (y + r > C.B) { y = C.B - r; uy = -uy; sp *= C.E_WALL; }
      for (const { o, e } of bumpers) {
        const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
        if (d >= r + o.r || d === 0) continue;
        const nx = dx / d, ny = dy / d, un = ux * nx + uy * ny;
        x = o.x + nx * (r + o.r); y = o.y + ny * (r + o.r);
        if (un >= 0) continue;
        const wx = ux - (1 + e) * un * nx, wy = uy - (1 + e) * un * ny, wl = Math.hypot(wx, wy) || 1;
        ux = wx / wl; uy = wy / wl; sp = Math.min(cap, sp * wl);
        if (o.crystal) sp = Math.max(sp, C.MAX_SPEED * 0.9);
      }
      target = f.armed && f.skillKey === 'pierce' ? null : es.find(e => Math.hypot(e.x - x, e.y - y) < r + e.r);
      if (target) break;
      // 연못: 빠르게 들어가면 빠지는 곳에 빨간 ×(점프로 넘을 수는 있다), 느리면 가장자리에서 멈춘다
      if (run.ponds.some(pd => Math.hypot(x - pd.x, y - pd.y) < pd.r - C.POND_SINK_IN)) { if (sp >= C.TEETER_SPEED) splash = { x, y }; break; }
      if (dist % 7 < st) {
        ctx.globalAlpha = Math.max(0.25, Math.min(1, sp / 70));
        ctx.fillStyle = 'rgba(30,20,10,0.55)';
        ctx.fillRect(Math.round(x) - 1, Math.round(y), 2, 2);
        ctx.fillStyle = f.armed ? '#ffb23d' : '#ffffff';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
    if (splash) {
      const cx = Math.round(splash.x), cy = Math.round(splash.y);
      ctx.fillStyle = '#181425';
      for (let k = -2; k <= 2; k++) { ctx.fillRect(cx + k - 1, cy + k - 1, 3, 3); ctx.fillRect(cx - k - 1, cy + k - 1, 3, 3); }
      ctx.fillStyle = Math.floor(time * 6) % 2 ? '#e43b44' : '#f6757a';
      for (let k = -1; k <= 1; k++) { ctx.fillRect(cx + k, cy + k, 1, 1); ctx.fillRect(cx - k, cy + k, 1, 1); }
    }
    if (target) {
      ctx.fillStyle = '#ffe066';
      const tx = Math.round(target.x), ty = Math.round(target.y), o = target.r + 2;
      for (const [ox, oy] of [[-o, -o], [o - 2, -o], [-o, o], [o - 2, o]]) {
        ctx.fillRect(tx + ox, ty + oy, 2, 1);
        ctx.fillRect(tx + ox + (ox < 0 ? 0 : 1), ty + oy + (oy < 0 ? 0 : -1), 1, 2);
      }
    }
  }

  // 튜토리얼: 손가락이 농부를 눌러 아래로 당겼다 놓는 동작 (0~2.2초 반복)
  function handDrag() {
    const t = time % 2.2;
    const k = Math.min(1, Math.max(0, (t - 0.35) / 0.8));
    return { t, pull: k * k * (3 - 2 * k) * 26, pressed: t > 0.25 && t < 1.35 };
  }

  function drawTutorialGhost() {
    const h = run.hand;
    if (!h || h.mode !== 'drag' || run.phase !== 'aim' || aim) return;
    const f = run.farmer, g = handDrag();
    if (!g.pressed) return;
    if (h.at) {   // 아래 당기기 자리: 고리에서 손가락까지 고무줄
      pixelRing(h.at.x, h.at.y, C.MIN_PULL, 'rgba(255,255,255,0.8)', 'rgba(24,20,37,0.5)');
      for (let d = C.MIN_PULL + 3; d < g.pull - 3; d += 3) { ctx.fillStyle = powerColor(g.pull / 26 * 0.7); ctx.fillRect(Math.round(h.at.x), Math.round(h.at.y + d), 1, 1); }
    }
    ctx.strokeStyle = 'rgba(255,230,140,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(f.x) + 0.5, Math.round(f.y) + 0.5); ctx.lineTo(Math.round(f.x) + 0.5, Math.round(f.y + g.pull * 0.45) + 0.5); ctx.stroke();
    for (let d = 8; d < 10 + g.pull * 3.5; d += 7) {
      ctx.fillStyle = 'rgba(30,20,10,0.5)'; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y - d) + 1, 2, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y - d), 2, 2);
    }
  }

  function logicalOf(el) {
    const r = el.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    return [(r.left + r.width / 2 - sr.left) / sr.width * C.W, (r.top + r.height * 0.35 - sr.top) / sr.height * C.H];
  }

  let handSrc = '';
  function updateHand() {
    const h = run && state === 'play' && !paused ? run.hand : null;
    if (!h || (h.mode === 'drag' && (aim || run.phase !== 'aim'))) { ui.hand.classList.add('hidden'); return; }
    let x, y, closed;
    if (h.mode === 'drag') {
      const g = handDrag();
      const o = h.at || { x: run.farmer.x + 1, y: run.farmer.y + 1 };
      x = o.x; y = o.y + g.pull; closed = g.pressed;
    } else if (h.mode === 'tapFarmer') {
      closed = Math.floor(time * 5) % 2 === 0;
      x = run.farmer.x + 5; y = run.farmer.y + 2 + (closed ? 1 : 0);
    } else {
      [x, y] = logicalOf(h.el);
      closed = Math.floor(time * 3) % 2 === 0;
      y += closed ? 1 : 0;
    }
    const src = A.img[closed ? 'hand.closed' : 'hand.open'].src;
    if (src !== handSrc) { ui.hand.src = src; handSrc = src; }
    ui.hand.style.left = (x / C.W * 100) + '%';
    ui.hand.style.top = (y / C.H * 100) + '%';
    ui.hand.classList.remove('hidden');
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
      const y = Math.floor((i * 71.7 + time * (150 + (i % 5) * 12)) % C.PANEL_Y);
      ctx.fillRect(x, y, 1, 3);
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!fieldBg) { ctx.fillStyle = '#1c2617'; ctx.fillRect(0, 0, C.W, C.H); return; }
    const sh = run ? run.shake : 0;
    ctx.setTransform(1, 0, 0, 1, sh ? Math.round((Math.random() * 2 - 1) * sh) : 0, sh ? Math.round((Math.random() * 2 - 1) * sh) : 0);
    if (run && run.slowT > 0) {   // 마지막 한 방: 그 자리로 살짝 당겨 보기 (들어갈 때 빠르게, 나올 때 천천히)
      const k = run.slowT / 0.9, z = 1 + 0.12 * Math.min(1, (1 - k) * 6) * Math.min(1, k * 2.5);
      ctx.translate(run.slowX, run.slowY); ctx.scale(z, z); ctx.translate(-run.slowX, -run.slowY);
    }
    ctx.drawImage(fieldBg, 0, 0);
    if (run) {
      if (waveLayer) ctx.drawImage(waveLayer, 0, 0);
      drawTorches();
      drawGroundOverlay();
      drawLives();
      drawCrops();
      drawCrystals();
      drawMoleMarks();
      drawVfx(false);
      const list = [
        ...run.enemies.map(e => ({ y: e.y, draw: () => drawEnemy(e) })),
        { y: run.farmer.y, draw: () => drawFarmer(run.farmer) },
        ...(run.buddy ? [{ y: run.buddy.y, draw: () => { G.Scene.drawAnimal(ctx, run.buddy); G.Scene.drawHearts(ctx, run.buddy.hearts); } }] : []),
        ...run.animals.map(a => ({ y: a.y, draw: () => drawAnimal(a) })),
      ];
      list.sort((a, b) => a.y - b.y).forEach(o => o.draw());
      drawChickens();
      drawProjectiles();
      drawVfx(true);
      drawTutorialGhost();
      drawAim();
      drawRain();
      drawCoins();
      if (DEBUG) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, C.PANEL_Y - 9, C.W, 9);
        ctx.fillStyle = '#fff'; ctx.font = '7px monospace';
        ctx.fillText(`w${run.wave} t${run.turn} ${run.ground} e${alive().length} ${run.phase} s${run.shots}`, 2, C.PANEL_Y - 2);
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------- HUD
  // 한 번 굴러 맞힌 수: 2부터 보이고, 3·5·8·12·16·20 에서 크게 쾅 (색도 노랑 → 주황 → 빨강)
  const COMBO_BIG = [3, 5, 8, 12, 16, 20];
  function bumpShot() {
    const n = run.shotCombo, big = COMBO_BIG.includes(n) || (n > 20 && n % 5 === 0);
    ui.shotN.textContent = n;
    ui.shot.querySelector('.l').textContent = n >= 3 ? 'HIT!' : 'HIT';
    ui.shot.classList.toggle('show', n >= 2);
    ui.shot.dataset.tier = n >= 8 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0;
    ui.shot.classList.remove('bump', 'big');
    void ui.shot.offsetWidth;
    ui.shot.classList.add(big ? 'big' : 'bump');
    if (big) { shake(1.5 + Math.min(n, 12) * 0.15); S.milestone(); buddyCheer(true); }
  }

  // 목표 진행: 글 대신 아이콘과 숫자. 전멸·두목 판은 적이 보이니 아무것도 안 띄운다.
  function goalProgress() {
    switch (run.goal) {
      case 'rescue': return `<img src="${A.icon('chicken')}" alt="">${run.cagesBroken}/${run.cagesTotal}`;
      case 'survive': return `<img src="${A.icon('timer')}" alt="">${Math.max(0, run.stage.turns - run.turn)}`;
      default: return '';
    }
  }

  let lastHud = '';
  function updateHud(force) {
    if (!run) return;
    const key = [run.score, run.wave, run.turn, run.shots, run.kills, run.cagesBroken, alive().length, run.phase,
                 run.harvested, run.bestHits, run.drowned, run.livesLost].join('|');
    if (key === lastHud && !force) return;
    lastHud = key;
    ui.score.textContent = run.score.toLocaleString();
    if (run.stage) {
      const st = run.stage, total = st.waves.length;
      ui.stageN.textContent = stageLabel() + (total > 1 ? ` · ${run.wave}/${total}` : '');
      ui.goalN.innerHTML = goalProgress();
      // 별 ②③ 조건: 아이콘 + 숫자 칩 (이루면 초록, 못 이루게 되면 흐리게)
      ui.starGoal.innerHTML = starStates(false).slice(1).map(c =>
        `<span class="chip ${c.ok ? 'ok' : c.fail ? 'fail' : ''}"><i class="st"></i><img src="${G.StarCond.icon(c)}" alt="">${G.StarCond.hud(c)}</span>`).join('');
    } else {
      ui.stageN.textContent = `웨이브 ${run.wave}`;
      const g = G.GROUNDS[run.ground];
      ui.goalN.textContent = g.desc ? `${g.name} · ${g.desc}` : g.name;
      ui.starGoal.innerHTML = '';
    }
  }

  function updateBossBar() {
    const b = run.boss;
    if (!b) { ui.boss.classList.add('hidden'); return; }
    ui.bossFill.style.width = Math.max(0, b.hp) / b.maxHp * 100 + '%';
  }

  // 아래 패널: 내 농부 초상화 + 필살기 게이지 / 이번 판에 번 코인
  function buildDock() {
    const f = run.farmer, sk = SK[f.skillKey];
    ui.dockBtn.innerHTML = `<img class="pt" src="${A.portrait(f.look)}" alt=""><span class="col">` +
      `<span class="g"><i></i></span></span><span class="sk"><img src="${A.vfxIcon(sk.icon)}" alt=""><b>${sk.name}</b></span><span class="rd"></span>`;
    ui.dockCoins.querySelector('img').src = A.coinIcon();
    ui.dockCoinN.textContent = '0';
    updateDock();
  }

  function updateDock() {
    if (!run) return;
    const f = run.farmer, el = ui.dockBtn;
    el.classList.toggle('ready', f.gauge >= 100);
    el.classList.toggle('armed', f.armed);
    const g = el.querySelector('.g i');
    if (g) g.style.width = f.gauge + '%';
    const rd = el.querySelector('.rd');
    if (rd) rd.textContent = '발동!';
  }

  function onDock() {
    if (state !== 'play' || !run || paused) return;
    S.init();
    const f = run.farmer;
    if (run.phase === 'aim' && f.gauge >= 100) {
      f.armed = !f.armed;
      if (f.armed) {
        S.milestone();
        addVfx('Magic/Buff Up', f.x, f.y - 6);
        if (run.tutSkill) { G.Save.setTut('skill'); run.hand = null; }
      } else S.whiff();
      updateDock();
      return;
    }
    // 아직 안 찼으면 패널만 살짝 흔들린다
    S.whiff();
    ui.dockBtn.classList.remove('nope');
    void ui.dockBtn.offsetWidth;
    ui.dockBtn.classList.add('nope');
  }
  ui.dockBtn.addEventListener('click', onDock);

  // 코인이 날아갈 자리 (논리 좌표)
  function coinTarget() {
    const r = ui.dockCoins.querySelector('img').getBoundingClientRect(), sr = stage.getBoundingClientRect();
    if (!sr.width) return [C.W - 14, C.H - 12];
    return [(r.left + r.width / 2 - sr.left) / sr.width * C.W, (r.top + r.height / 2 - sr.top) / sr.height * C.H];
  }

  // ---------------------------------------------------------------- 무한 모드 종료·메뉴
  function gameOver() {
    state = 'result';
    const best = getBest(run.mode, run.seed);
    const isNew = run.score > best;
    if (isNew) localStorage.setItem(bestKey(run.mode, run.seed), String(run.score));
    ui.overStats.innerHTML = [
      ['점수', `${run.score.toLocaleString()}${isNew ? ' <span class="new">NEW!</span>' : ''}`],
      ['최고 점수', Math.max(best, run.score).toLocaleString()],
      ['도달 웨이브', run.wave],
      ['처치', `${run.kills} (풍덩 ${run.drowned})`],
      ['최고 한 방', `${run.bestShot} HIT`],
    ].map(([k, v]) => `<div>${k}</div><div class="v">${v}</div>`).join('');
    G.Save.addCoins(run.coins);
    ui.hud.classList.add('hidden');
    ui.dock.classList.add('hidden');
    ui.over.classList.remove('hidden');
    ui.mute.classList.remove('hidden');
    S.gameover();
  }

  function startEndless(mode) {
    startRun({ mode, seed: mode === 'daily' ? G.todaySeed() : (FORCED_SEED || G.randomSeed()) });
  }

  function retryEndless() {
    if (!run) return;
    startRun({ mode: run.mode, seed: run.mode === 'daily' ? run.seed : (FORCED_SEED || G.randomSeed()) });
  }

  function toMenu() {
    state = 'menu';
    paused = false;
    run = null;
    aim = null;
    waveLayer = null;
    fieldBg = buildField(G.todaySeed());
    ui.hand.classList.add('hidden');
    ui.hud.classList.add('hidden');
    ui.dock.classList.add('hidden');
    ui.over.classList.add('hidden');
    ui.pause.classList.add('hidden');
    ui.boss.classList.add('hidden');
    ui.mute.classList.remove('hidden');
  }

  function setPaused(v) {
    if (state !== 'play') return;
    paused = v;
    G.Music.setDuck(v ? 0.4 : 1);
    aim = null;
    if (v) fillPause();
    ui.pause.classList.toggle('hidden', !v);
  }

  // 설정 창: 이번 판 별 조건(지금까지), 소리·화면 흔들림, 계속·다시·지도
  function fillPause() {
    if (run.stage) {
      ui.pauseStage.textContent = `${stageLabel()} ${run.stage.name}`;
      ui.pauseConds.innerHTML = G.StarCond.rows(run.stage, starStates(false), true);
    } else {
      ui.pauseStage.textContent = `웨이브 ${run.wave}`;
      ui.pauseConds.innerHTML = '';
    }
    refreshOpts();
  }
  function refreshOpts() {
    ui.optSound.classList.toggle('on', !S.isMuted());
    ui.optMusic.classList.toggle('on', G.Music.isOn());
    ui.optShake.classList.toggle('on', shakeOn);
  }

  const refreshMute = () => { ui.mute.textContent = S.isMuted() ? '🔇 소리 끔' : '🔊 소리 켬'; };

  // ---------------------------------------------------------------- 입력
  let botJump = false;
  function toLogical(e) {
    const r = stage.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * C.W, (e.clientY - r.top) / r.height * C.H];
  }

  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a, input, .panel')) return;
    S.init();
    if (state !== 'play' || paused) return;   // 설정 창이 열려 있으면 창의 버튼으로만
    if (run.phase === 'roll') { if (jump()) e.preventDefault(); return; }
    if (run.phase !== 'aim') return;
    const [x, y] = toLogical(e);
    aim = { id: e.pointerId, sx: x, sy: y, cx: x, cy: y, maxLen: 0 };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 등 */ }
    e.preventDefault();
  });
  stage.addEventListener('pointermove', e => {
    if (!aim || e.pointerId !== aim.id) return;
    [aim.cx, aim.cy] = toLogical(e);
    aim.maxLen = Math.max(aim.maxLen, Math.hypot(aim.sx - aim.cx, aim.sy - aim.cy));
  });
  stage.addEventListener('pointerup', e => { if (aim && e.pointerId === aim.id) releaseAim(); });
  stage.addEventListener('pointercancel', () => { aim = null; });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  addEventListener('keydown', e => {
    if (e.repeat || e.target.closest && e.target.closest('input')) return;
    const k = e.key;
    if (k === 'm' || k === 'M') { S.setMuted(!S.isMuted()); refreshMute(); return; }
    if (state === 'play') {
      if (k === 'Escape' || k === 'p' || k === 'P') setPaused(!paused);
      return;
    }
    if (state === 'result' && !run.stage && (k === ' ' || k === 'Enter')) { e.preventDefault(); retryEndless(); return; }
    if (G.Screens.onKey(k)) e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

  // 설정 창 버튼
  ui.gear.addEventListener('click', () => { S.init(); setPaused(true); });
  $('btnResume').addEventListener('click', () => setPaused(false));
  $('btnPauseRetry').addEventListener('click', () => {
    if (!run) return;
    paused = false; ui.pause.classList.add('hidden');
    if (run.stage) startRun({ mode: 'stage', stage: run.stageIdx, skill: run.farmer.skillKey }); else retryEndless();
  });
  $('btnPauseMap').addEventListener('click', () => { paused = false; ui.pause.classList.add('hidden'); G.Screens.stages(); });
  $('btnPauseHome').addEventListener('click', () => { paused = false; ui.pause.classList.add('hidden'); G.Screens.title(); });
  ui.optSound.addEventListener('click', () => { S.init(); S.setMuted(!S.isMuted()); refreshMute(); refreshOpts(); });
  ui.optMusic.addEventListener('click', () => { S.init(); G.Music.setOn(!G.Music.isOn()); refreshOpts(); });
  ui.optShake.addEventListener('click', () => {
    shakeOn = !shakeOn;
    localStorage.setItem('roll.shake', shakeOn ? '1' : '0');
    refreshOpts();
  });
  $('btnRetry').addEventListener('click', retryEndless);
  $('btnTitle').addEventListener('click', () => G.Screens.title());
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
    updateHand();
    requestAnimationFrame(frame);
  }

  // 이미지가 캐시에서 먼저 다 뜨면 screens.js 가 실행되기 전에 끝날 수 있어서, 스크립트가 다 돈 뒤에 시작한다
  const boot = () => A.load(p => { ui.loadText.textContent = `에셋 불러오는 중… ${Math.round(p * 100)}%`; })
    .then(() => { ui.loading.classList.add('hidden'); refreshMute(); toMenu(); G.Screens.title(); })
    .catch(err => { ui.loadText.textContent = err.message + ' — 로컬 서버로 열었는지 확인해 주세요.'; console.error(err); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  requestAnimationFrame(frame);

  G.game = {
    get run() { return run; }, get state() { return state; },
    startStage(i, skill) { startRun({ mode: 'stage', stage: i, skill }); },
    startEndless, toMenu, best: getBest, bestKey,
    // 테스트·디버그용 핸들
    alive,
    shoot(dx, dy, power) { if (state === 'play' && run.phase === 'aim') launchWith(dx, dy, power); },
    jump: () => state === 'play' && jump(),
    get botJump() { return botJump; },
    set botJump(v) { botJump = !!v; },   // 테스트 봇: 연못 바로 앞에서 알아서 점프
    arm() { if (run && run.phase === 'aim') { run.farmer.gauge = 100; onDock(); } },
    jumpToWave(n) { if (state === 'play' && !run.stage) { run.wave = n - 1; nextWave(); } },
    step(dt, n) {
      for (let i = 0; i < (n || 1); i++) { time += dt; if (state === 'play' && !paused) update(dt); }
      render();
      if (state === 'play') updateHud();
    },
  };
})();
