// 굴러라 농부 — 전투: 게임 루프, 물리, 렌더링, 입력, 전투 HUD
// 화면 전환(타이틀·스테이지 선택·출전 준비·결과)은 screens.js 가 맡는다.
(function () {
  const C = G.CFG, A = G.Assets, DEFS = G.ENEMY_DEFS, S = G.Sound, SK = G.SKILLS;
  // 효과음 크기 (dB, musa/audio.js 기본값에서 더함): 동물 울음(50ms 최대 세기 약 -23dB)만큼 들리게.
  // 2026-12-15 잰 값 → 맞춘 값: 부딪힘 hit -37.7 → -23.5, 쿵 heavy -32 → -23, 호박 잃음 hurt -34 → -24,
  // 팅 ting -38 → -26, 찌릿 zap -30 → -24, 휙 whiff -35 → -27, 통 jump -39 → -28, 코인·수확·알림 -40 안팎 → -28.
  // 단추 톡 click -30, 두목 "두-둥" -18. 폭발 boom 은 이미 -19 라 그대로. 음악은 그대로 (판 곡 평소 세기 약 -25dB).
  S.setLevels({ hit: 15, heavy: 9, hurt: 10, ting: 12, zap: 5.5, whiff: 8, jump: 11, coin: 15, harvest: 12,
                fever: 11, milestone: 12, newEnemy: 12, wind: 14, gameover: 8, click: 10, pop: 8 });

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
    flash: $('flash'), floaters: $('floaters'), boss: $('bossBar'), bossFill: $('bossFill'), stamp: $('stamp'), goCall: $('goCall'),
    dock: $('dock'), dockBtn: $('dockSkill'), basket: $('dockBasket'), dockCoinN: $('dockCoinN'), dockCoins: $('dockCoins'),
    hand: $('tutHand'),
    loading: $('loading'), loadText: $('loadText'), over: $('over'), overStats: $('overStats'),
    pause: $('pause'), mute: $('btnMute'), gear: $('btnGear'), pauseConds: $('pauseConds'), pauseStage: $('pauseStage'),
    optSound: $('optSound'), optMusic: $('optMusic'), optShake: $('optShake'),
  };

  let state = 'loading';   // loading | menu | play | result
  let paused = false;
  let run = null;
  let fieldBg = null;      // 잔디·울타리·마당·패널 바닥 (고정)
  let fieldKey = null;     // 화면 크기가 바뀌면 바닥을 다시 그릴 때 쓰는 [seed, theme]
  let waveLayer = null;    // 연못·바위·지면 (웨이브마다)
  let time = 0;
  let aim = null;          // 드래그 중인 조준

  // ---------------------------------------------------------------- 화면 크기
  // 크기는 style.css 가 정한다(--u). 화면 비율이 144:296 과 달라 남는 띠(논리 px bx·by, 한쪽 폭)는
  // 화면마다 배경을 이어 그려 채운다: G.Frame.fit 으로 캔버스를 띠까지 넓히고, G.Frame.on 으로 바뀔 때 다시 그린다.
  // 놀이 범위·그림 크기는 그대로다 (띠에는 울타리 밖 풍경만).
  const Frame = G.Frame = { bx: 0, by: 0, subs: [] };
  Frame.on = fn => { Frame.subs.push(fn); fn(Frame.bx, Frame.by); };
  // 논리 w×h 그림을 (left, top)u 자리에 두는 캔버스를 sides('lrtb') 쪽으로 띠만큼 넓힌다. k = 캔버스 1px 이 논리 몇 px.
  // 돌려주는 ox, oy = 캔버스 안에서 원래 (0, 0) 자리
  Frame.fit = (cv, w, h, o) => {
    o = o || {};
    const k = o.k || 1, sides = o.sides || 'lrtb', ex = Math.ceil(Frame.bx / k), ey = Math.ceil(Frame.by / k);
    const l = sides.includes('l') ? ex : 0, r = sides.includes('r') ? ex : 0, t = sides.includes('t') ? ey : 0, b = sides.includes('b') ? ey : 0;
    const cw = w + l + r, chh = h + t + b;
    if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
    const st = cv.style, U = n => `calc(var(--u) * ${n})`;
    st.left = U((o.left || 0) - l * k); st.top = U((o.top || 0) - t * k); st.width = U(cw * k); st.height = U(chh * k);
    cv.getContext('2d').imageSmoothingEnabled = false;
    return { ox: l, oy: t };
  };
  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width) return;
    const u = r.width / C.W;
    stage.classList.toggle('compact', r.height < 460);
    const bx = Math.min(320, Math.max(0, Math.ceil(r.left / u - 0.02))), by = Math.min(320, Math.max(0, Math.ceil(r.top / u - 0.02)));
    if (bx === Frame.bx && by === Frame.by) return;
    Frame.bx = bx; Frame.by = by;
    for (const fn of Frame.subs) fn(bx, by);
  }
  addEventListener('resize', resize);
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  if (window.ResizeObserver) { const ro = new ResizeObserver(resize); ro.observe(stage); ro.observe(document.documentElement); }
  resize();
  Frame.on(() => {
    Frame.fit(canvas, C.W, C.H);
    if (fieldKey) fieldBg = buildField(...fieldKey);
    if (waveLayer) waveLayer = buildWaveLayer();
  });

  // ---------------------------------------------------------------- 배경
  function tileFn(x, theme) {
    const T = theme === 'autumn' ? autumnTiles() : A.img.tiles;
    return (col, row, dx, dy) => x.drawImage(T, col * 16, row * 16, 16, 16, dx, dy, 16, 16);
  }
  // 3장 가을 들판: 타일 그림의 풀빛 네 가지만 같은 밝기의 마른 풀빛으로 바꾼 한 장 (처음 쓸 때 만든다)
  let autumnImg = null;
  const GRASS_TO_AUTUMN = [['#63c74d', '#dca24a'], ['#5fc14c', '#d69c46'], ['#87cf5e', '#ecbf68'], ['#51ac69', '#b9813f']];
  function autumnTiles() {
    if (autumnImg) return autumnImg;
    const im = A.img.tiles, [c, x] = G.Scene.makeCanvas(im.width, im.height);
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const map = GRASS_TO_AUTUMN.map(([a, b]) => [hex(a), hex(b)]);
    for (let i = 0; i < p.length; i += 4)
      for (const [a, b] of map) if (p[i] === a[0] && p[i + 1] === a[1] && p[i + 2] === a[2]) { p[i] = b[0]; p[i + 1] = b[1]; p[i + 2] = b[2]; break; }
    x.putImageData(d, 0, 0);
    return (autumnImg = c);
  }

  function pixelCircle(x, cx, cy, r, color) {
    x.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      x.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2, 1);
    }
  }

  // ---------------------------------------------------------------- 경기장 넓히기
  // 화면이 144×296 보다 넓거나 길면 남는 띠(G.Frame)만큼 울타리를 밖으로 민다 — 그림 크기는 그대로, 경기장만 넓어진다.
  // 옆은 8px 단위(울타리 타일 16px 이 양쪽에 고르게 — 화면 끝에서 3px 까지는 잘려도 기둥은 보인다),
  // 데스크톱처럼 아주 넓은 화면은 GROW 까지만 넓히고 그 밖은 풀밭. 판을 시작할 때 정해서 그 판 동안은 그대로.
  // 위 HUD·아래 패널도 같은 만큼 화면 끝으로 (--fx, --fy)
  // 넓어진 만큼 구르기 세기도 키운다: 세기 = 원래 × (경기장 넓이 비율)^0.4 — 구르는 거리는 세기에 거의 비례하고
  // 넓이는 길이의 제곱이라 √ 근처. 봇(24판, 힘 1·0.8·0.6)으로 0.3·0.4·0.5 를 재 보니 0.4 가 원래 경기장과 가장 비슷했다
  // (원래 이김 22·18·18 별 51·40·35 / 390×662 21·19·16 49·41·34 / 360×900 22·19·19 51·43·37 / 태블릿 22·21·17 50·48·36)
  const BASE = { L: C.L, R: C.R, T: C.T, B: C.B, PANEL_Y: C.PANEL_Y, MAX_SPEED: C.MAX_SPEED };
  const GROW_X = 48, GROW_Y = 64;
  function growField() {
    const ex = Math.min(GROW_X, Math.floor((Frame.bx + 3) / 8) * 8), ey = Math.min(GROW_Y, Frame.by);
    C.L = BASE.L - ex; C.R = BASE.R + ex; C.T = BASE.T - ey; C.B = BASE.B + ey; C.PANEL_Y = BASE.PANEL_Y + ey;
    const area = (C.R - C.L) * (C.B - C.T), base = (BASE.R - BASE.L) * (BASE.B - BASE.T);
    C.MAX_SPEED = Math.round(BASE.MAX_SPEED * Math.pow(area / base, 0.4));
    stage.style.setProperty('--fx', Math.min(ex, Frame.bx)); stage.style.setProperty('--fy', ey);
  }

  // 로비·지도·내 농장의 모서리 단추(설정·뒤로·소리)와 별·코인 표시도 화면 끝으로 — 경기장과 같은 한도까지 (--ex, --ey 논리 px)
  Frame.on((bx, by) => { stage.style.setProperty('--ex', Math.min(GROW_X, bx)); stage.style.setProperty('--ey', Math.min(GROW_Y, by)); });

  // theme: farm(1장 텃밭) | cave(2장 동굴 — 돌바닥, 울타리 대신 바위 벽, 벽에 횃불)
  // 화면 밖 띠까지 한 장으로 그린다. 캔버스의 (ox, oy) 가 논리 (0, 0) — 그릴 때 (-ox, -oy) 에 놓는다
  const PAD = 8;   // 화면이 흔들려도 가장자리가 비지 않게
  function bigCanvas() {
    const ox = Frame.bx + PAD, oy = Frame.by + PAD;
    const [c, x] = G.Scene.makeCanvas(C.W + ox * 2, C.H + oy * 2);
    c.ox = ox; c.oy = oy;
    x.translate(ox, oy);
    return [c, x];
  }
  function buildField(seed, theme) {
    const rng = G.makeRng((seed ^ 0x2468ace) >>> 0);
    const [c, x] = bigCanvas(), ox = c.ox, oy = c.oy;
    const tile = tileFn(x, theme), cave = theme === 'cave';
    const x0 = -Math.ceil(ox / 16) * 16, y0 = -Math.ceil(oy / 16) * 16, x1 = C.W + ox;
    const fl = C.L - 11, fr = C.R - 5, ft = C.T - 11, fb = C.B - 1;   // 울타리 타일 자리 (왼·오른 기둥, 위·아래 줄)
    if (cave) G.Scene.stoneFloor(x, x0, y0, x1 - x0, C.PANEL_Y - y0, seed);
    else for (let ty = y0; ty < C.PANEL_Y; ty += 16)
      for (let tx = x0; tx < x1; tx += 16)
        rng.chance(0.72) ? tile(1, 1, tx, ty) : tile(rng.int(1, 6), 2, tx, ty);
    if (theme === 'autumn') {   // 떨어진 단풍잎 (울타리 안 밭에만)
      const LEAF = ['#e43b44', '#f77622', '#be4a2f', '#feae34'];
      for (let i = 0; i < 70; i++) {
        const lx = Math.round(rng.range(C.L + 2, C.R - 3)), ly = Math.round(rng.range(C.T + 2, C.STEAL_Y - 4));
        x.fillStyle = rng.pick(LEAF);
        if (rng.chance(0.5)) { x.fillRect(lx, ly, 2, 1); x.fillRect(lx + 1, ly + 1, 1, 1); }
        else { x.fillRect(lx, ly, 1, 2); x.fillRect(lx + 1, ly, 1, 1); }
      }
    }
    // 마당 (방어선 아래, 아래 울타리까지)
    for (let tx = fl; tx < fr + 16; tx += 16)
      for (let ty = C.STEAL_Y; ty < fb; ty += 16)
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
      x.fillRect(-ox, -oy, C.W + ox * 2, C.STEAL_Y + oy);
      for (let i = 0; i < 10; i++) {
        x.fillStyle = `rgba(14,10,26,${(0.05 * (10 - i) / 10).toFixed(3)})`;
        x.fillRect(C.L + i, C.T, 1, C.B - C.T); x.fillRect(C.R - 1 - i, C.T, 1, C.B - C.T); x.fillRect(C.L, C.T + i, C.R - C.L, 1);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);   // 바위 무더기는 캔버스 칸으로 고른다
      G.Scene.rocks(x, (cx, cy) => { const gx = cx - ox, gy = cy - oy;
        return gy < C.PANEL_Y - 4 && (gx < C.L - 5 || gx > C.R + 5 || gy < C.T - 7 || gy > C.B + 6); }, seed & 1023, 7);
      x.translate(ox, oy);
      for (const [tx, ty] of caveTorches()) G.Scene.torchPost(x, tx, ty);
    } else {
      // 울타리
      for (let ty = ft; ty < C.B; ty += 16) { tile(40, 3, fl, ty); tile(40, 3, fr, ty); }
      for (let tx = fl; tx <= fr; tx += 16) { tile(39, 2, tx, ft); tile(39, 2, tx, fb); }
      for (const [cx, cy] of [[fl, ft], [fr, ft], [fl, fb], [fr, fb]]) tile(40, 2, cx, cy);
    }
    // 아래 패널 바닥 (화면 끝까지)
    x.fillStyle = '#2a1d12';
    x.fillRect(-ox, C.PANEL_Y, C.W + ox * 2, C.H + oy - C.PANEL_Y);
    x.fillStyle = '#3b2a1e';
    x.fillRect(-ox, C.PANEL_Y + 1, C.W + ox * 2, C.H + oy - C.PANEL_Y - 1);
    return c;
  }
  function setField(seed, theme) {
    fieldBg = buildField(seed, theme);
    fieldKey = [seed, theme];
  }

  // 동굴 벽 횃불 자리 [x, 밑동 y] — 양옆 벽 속 (불꽃은 매 프레임 그린다)
  const caveTorches = () => [[C.L - 5, 80], [C.R + 5, 80], [C.L - 5, 160], [C.R + 5, 160]];
  function drawTorches() {
    if (run.theme !== 'cave') return;
    const v = A.vfx('Fire/Torch');
    for (const [tx, ty] of caveTorches()) {
      ctx.globalAlpha = 0.1;
      pixelCircle(ctx, tx, ty - 14, 13 + Math.round(Math.sin(time * 9 + tx) * 1), '#feae34');
      ctx.globalAlpha = 1;
      ctx.drawImage(v.img, (Math.floor(time * 14 + tx) % v.n) * 32, 0, 32, 32, tx - 16, ty - 41, 32, 32);
    }
  }

  function buildWaveLayer() {
    const [c, x] = bigCanvas();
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
      pixelCircle(x, p.x, p.y + 1, p.r + 1, run.theme === 'cave' ? '#262b44' : run.theme === 'autumn' ? '#9a5a2a' : '#3d7a31');   // 동굴 웅덩이는 돌 테두리, 가을은 흙
      pixelCircle(x, p.x, p.y, p.r, '#2a7fc0');
      pixelCircle(x, p.x, p.y + 1, p.r - 2, '#4fb5f0');
      x.fillStyle = '#b6ecff';
      x.fillRect(Math.round(p.x - p.r * 0.4), Math.round(p.y - p.r * 0.35), 4, 1);
      x.fillRect(Math.round(p.x + p.r * 0.2), Math.round(p.y + p.r * 0.3), 3, 1);
    }
    // 개울: 물가 흙(1px) · 가장자리 짙은 물 · 가운데 맑은 물. 물결은 매 프레임 drawStreams 가 흘린다
    for (const st of run.streams) {
      const y0 = st.y - st.hw, y1 = st.y + st.hw, w = C.R - C.L;
      x.fillStyle = run.theme === 'autumn' ? '#9a5a2a' : '#3d7a31'; x.fillRect(C.L, y0 - 1, w, y1 - y0 + 2);
      x.fillStyle = '#2a7fc0'; x.fillRect(C.L, y0, w, y1 - y0);
      x.fillStyle = '#4fb5f0'; x.fillRect(C.L, y0 + 2, w, y1 - y0 - 3);
      x.fillStyle = 'rgba(24,20,37,0.18)'; x.fillRect(C.L, y1 + 1, w, 1);   // 아래 물가 그늘
      for (let gx = C.L + 3; gx < C.R - 3; gx += rng.int(9, 15)) {   // 물가 조약돌
        x.fillStyle = rng.chance(0.5) ? '#e4a672' : '#c28569';
        x.fillRect(gx, rng.chance(0.5) ? y0 - 1 : y1, rng.int(2, 3), 1);
      }
    }
    const tile = tileFn(x, run.theme);
    for (const r of run.rocks) if (!r.crystal && !r.keg && !r.hay) tile(31, 4, Math.round(r.x - 8), Math.round(r.y - 9));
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
        case 'clear': return A.icon({ rescue: 'chicken', survive: 'timer' }[st && st.goal] || 'sword');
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
        case 'clear': return { rescue: '닭 모두 구하기', boss: '두목 쓰러뜨리기', survive: `${st.turns}턴 버티기` }[st.goal] || '몬스터 모두 물리치기';
        case 'safe': return '호박 지키기';
        case 'shots': return `${c.n}발 안에 깨기`;
        case 'kills': return `${c.n}마리 물리치기`;
        case 'harvest': return `작물 ${c.n}개 거두기`;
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
             hp, maxHp: hp, hitCD: 0, bumpCD: 0, hurtT: 0, dead: false, deathT: 0, facing: 1, animT: Math.random() * 2,
             under: !!def.burrow, tx: null, ty: null, popT: 1, wobT: 0, over: false, digT: 0,   // 두더지는 땅속에서 시작
             turnY: spec.y };   // 내 차례가 시작될 때 서 있던 줄 (어질어질: 이보다 DAZE_DROP 넘게 밀려 내려왔나)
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
             skillKey, gauge: C.GAUGE_START, armed: false, skill: null, bounces: 0, pierced: null, quakeDone: true,
             carry: null, carryDone: true, big: false,   // 이번 발에 쥔 작물 (G.CROPS)
             popT: 0, bumpT: 0, sunk: false, sinkT: 0 };
  }

  // cfg: { mode: 'stage', stage: 번호, skill } | { mode: 'endless' | 'daily', seed }
  function startRun(cfg) {
    S.init();
    growField();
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
      enemies: [], rocks: [], ponds: [], streams: [], crops: [], animals: [], chickens: [], projectiles: [], vfx: [],
      cagesTotal: 0, cagesBroken: 0, boss: null, extraShot: false,
      shotCombo: 0, rollT: 0, stillT: 0, advT: 0, clearT: 0, dyingT: 0, trailT: 0, dustT: 0, wallSndT: 0,
      hitstop: 0, shake: 0, seen: new Set(), hand: null, tutSkill: false, result: null,
      basket: [], pick: -1, cropFx: [], parts: [], bolts: [], stars: [], fullShown: false, pulls: [], newMons: [], newCrops: [], thieves: [], spuds: [],   // 바구니 {type, in}, pick = 쥔 칸
      slowT: 0, slowX: 0, slowY: 0, slams: 0, stampT: 0, finisher: false,
    };
    run.theme = !st ? 'farm' : st.ch === 2 ? 'cave' : st.ch === 3 ? 'autumn' : 'farm';
    // 내 농장의 동물 친구: 호박 옆에서 응원 (꾸밈뿐, 판에는 영향 없음)
    const pal = G.Save.farm().buddy;
    run.buddy = pal ? { type: pal, x: 50, y: 238, at: 0, hop: 0, wait: 1, facing: 1, hearts: [] } : null;
    setField(seed, run.theme);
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
    ui.goCall.className = ''; ui.goCall.textContent = '';   // 지난 판의 '시작!' (HUD 가 다시 보일 때 애니메이션이 처음부터 다시 돈다)
    ui.banner.className = ''; ui.banner.innerHTML = '';     // 지난 판의 배너도 같은 까닭으로
    buildDock();
    nextWave();
    // 장 음악: 지도에서 들어오면 메인 곡을 줄이고 잠깐 쉬었다가 시작한다. 다음 판·다시 하기로 같은 곡이면 그대로 이어서.
    // 첫 웨이브부터 두목이면 판 곡 없이 조용히 기다렸다가 등장 연출이 두목 곡을 튼다
    if (run.boss) G.Music.stop(0.5); else G.Music.play(run.theme, null, { delay: 1.0 });
  }

  function nextWave() {
    run.wave++;
    run.shotsThisWave = 0;
    run.extraShot = false;
    let spec = run.stage ? run.stage.waves[run.wave - 1] : null;
    if (spec) spec = Object.assign({ cropTypes: run.stage.cropTypes, cropPool: G.cropPool(run.stage.ch) }, spec);
    const w = run.gen.make(run.wave, [[run.farmer.x, run.farmer.y]], spec);
    run.enemies = w.enemies.map(makeEnemy);
    run.rocks = w.rocks;
    run.ponds = w.ponds;
    run.crops = w.crops;
    run.ground = w.ground;
    run.slopes = w.slopes || [];
    run.tunnels = w.tunnels || [];
    run.streams = w.streams || [];
    run.animals = w.animals.map(makeAnimal);
    run.chickens = [];
    run.projectiles = []; run.spuds = [];
    run.cagesTotal += run.animals.filter(a => a.type === 'cage').length;
    run.boss = run.enemies.find(e => e.def.boss) || null;
    for (const e of run.enemies) if (e.def.pond) toadHome(e);
    waveLayer = buildWaveLayer();
    resolveOverlaps();
    planMoles();

    // 처음 보는 적: 설명 대신 머리 위에 "!" 가 잠깐 뜬다. 어떤 녀석인지는 맞아 보며 알게 된다.
    const fresh = [...new Set(run.enemies.map(e => e.type))].filter(t => !run.seen.has(t));
    fresh.forEach(t => run.seen.add(t));
    const show = fresh.filter(t => t !== 'goblin' && !G.Save.tut('seen.' + t));
    if (show.length) {
      for (const e of run.enemies) if (show.includes(e.type)) e.alertT = 99;   // 첫 발을 쏠 때까지
      show.forEach(t => G.Save.setTut('seen.' + t));
    }
    startReady(run.wave === 1, show.length > 0 && !run.boss);   // 두목 웨이브는 "두-둥" 이 새 적 소리를 대신한다
    updateHud(true);
  }

  // 웨이브가 차려지는 짧은 틈 (phase 'ready'): 몬스터가 위에서 하나씩 톡 떨어져 내려앉고(두더지는 흙을 튀기며 솟고),
  // 다 내려앉으면 쏠 수 있다. 두목 웨이브는 그다음 두목 등장 연출.
  // 판을 누르자마자 쏠 수 있으면 '누르자마자 시작'이라 성급하게 느껴져서, 화면이 밝아지는 동안 판이 차려지는 걸 보여 준다.
  const READY = { first: 0.42, next: 0.15, gap: 0.07, fall: 0.24, drop: 26, after: 0.22 };
  function startReady(first, newSnd) {
    const t0 = first ? READY.first : READY.next;
    const list = run.enemies.filter(e => !e.def.boss).sort((a, b) => a.y - b.y || a.x - b.x);
    list.forEach((e, k) => { e.inAt = t0 + k * READY.gap; e.introHide = true; });
    if (run.boss) run.boss.introHide = true;
    run.ready = { t: 0, end: t0 + Math.max(0, list.length - 1) * READY.gap + READY.fall + READY.after,
                  bannerAt: first ? 0.32 : 0.05, banner: false, newSnd };
    run.phase = 'ready';
  }
  function updateReady(dt) {
    const r = run.ready;
    r.t += dt; run.readyT = r.t;
    if (!r.banner && r.t >= r.bannerAt) { r.banner = true; waveBanner(); }
    for (const e of run.enemies) {
      if (e.inAt == null || r.t < e.inAt) continue;
      e.introHide = false;
      if (e.under) { e.inAt = null; addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 2, { alpha: 0.9 }); S.pop(); continue; }
      const u = Math.min(1, (r.t - e.inAt) / READY.fall);
      e.introY = READY.drop * (1 - u * u);
      if (u >= 1) { e.inAt = null; e.introY = 0; addVfx('Smoke and Dust/Smoke Puff', e.x, e.y - 2, { front: false }); S.pop(); }
    }
    if (r.t < r.end) return;
    run.ready = null;
    if (run.boss) { run.phase = 'intro'; startBossIntro(); }
    else { if (r.newSnd) S.newEnemy(); beginPlay(); }
    updateHud(true);
  }

  // 판의 첫 웨이브: 판이 다 차려지면 '준비' → '시작!' 이 차례로 크게 뜨고, '시작!' 과 함께 쏠 수 있다 (다음 웨이브는 바로)
  // 판 이름 배너가 아직 떠 있으면 다 읽을 만큼 기다렸다가 배너를 걷고 띄운다
  const GO = { bannerMin: 1.95, ready: 0.62 };   // 배너(판 이름 + 목표 한 줄)는 0.32초에 떠서 '준비' 까지 약 1.6초
  function beginPlay() {
    if (run.wave === 1 && !run.goDone) { run.goDone = true; run.go = { t: 0, wait: Math.max(0, GO.bannerMin - (run.readyT || 0)), said: false }; run.phase = 'go'; return; }
    run.phase = 'aim'; onTurnStart();
  }
  function updateGo(dt) {
    const g = run.go;
    g.t += dt;
    if (g.t < g.wait) return;
    if (!g.said) { g.said = true; ui.banner.classList.remove('show'); goCall('준비', 'ready'); S.ready(); return; }
    if (g.t < g.wait + GO.ready) return;
    run.go = null;
    goCall('시작!', 'start'); S.go(); shake(2.5);
    run.phase = 'aim'; onTurnStart(); updateHud(true);
  }
  // 다 뜨고 나면 글자·클래스를 지운다 — 남겨 두면 HUD 가 숨었다 다시 보일 때(결과 화면 → 다음 판) 애니메이션이 또 돈다
  ui.goCall.addEventListener('animationend', () => { ui.goCall.className = ''; ui.goCall.textContent = ''; });
  function goCall(text, cls) {
    const el = ui.goCall;
    el.textContent = text; el.className = '';
    void el.offsetWidth;
    el.className = cls;
  }
  // 웨이브 배너: 판의 첫 웨이브는 판 이름 + 목표 한 줄(결과 판넬 별 ① 과 같은 말), 다음 웨이브는 번호만.
  // 지면·기믹은 글로 알려 주지 않고 플레이로 알게 한다. 두목 웨이브는 등장 연출이 알린다
  function waveBanner() {
    if (!run.stage) { banner(`웨이브 ${run.wave}`, '#ffe066', ''); return; }
    if (run.wave === 1) banner(stageLabel(), '#ffe066', run.stage.name, 'stage', goalLine());
    else if (!run.boss) banner(`${run.wave}/${run.stage.waves.length}`, '#ffe066', '');
  }

  // 두목 등장 (약 2.3초, 그동안은 쏠 수 없다): 판 음악을 끊고 낮은 북 "두-둥" + 빨간 번쩍 → 화면이 어두워지고
  // → 두목이 하늘에서 쿵 내려앉는다 (두더지 대장은 땅을 뚫고 솟는다) → 크게 흔들림·'두목 등장!'·체력 막대 → 두목 곡이 바로 확.
  // 이전까지와 다른 판이라는 걸 소리·화면 둘 다로 느끼게.
  const INTRO = { land: 1.05, music: 1.5, end: 2.3, drop: 160 };
  function startBossIntro() {
    const b = run.boss;
    run.intro = { t: 0, dim: 0, landed: false, music: false, rise: !!(b.def.burrow || b.def.pond) };
    b.introHide = run.intro.rise;
    if (!run.intro.rise) b.introY = INTRO.drop;
    ui.boss.classList.add('hidden');
    G.Music.stop(0.35);
    S.bossWarn();
    ui.flash.classList.remove('go', 'warn');
    void ui.flash.offsetWidth;
    ui.flash.classList.add('warn');
  }
  function updateBossIntro(dt) {
    const it = run.intro, b = run.boss;
    it.t += dt;
    if (!it.landed) {
      it.dim = Math.min(0.5, it.t / 0.7 * 0.5);
      if (!it.rise) { const u = Math.min(1, Math.max(0, (it.t - 0.7) / (INTRO.land - 0.7))); b.introY = INTRO.drop * (1 - u * u); }
      if (it.t >= INTRO.land) {
        it.landed = true; b.introY = 0; b.introHide = false;
        shake(7); hitstop(0.12); S.heavy(); S.bossStab();
        addVfx('Smoke and Dust/Landing Dust', b.x, b.y + 4, { alpha: 0.95 });
        if (it.rise) for (const dx of [-9, 0, 9]) addVfx(b.def.pond ? 'Magic/Water Splash' : 'Smoke and Dust/Dirt Kick', b.x + dx, b.y + 2, { alpha: 0.9 });
        banner('두목 등장!', '#ff6a50', b.def.name, 'boss');
        ui.boss.querySelector('.nm').textContent = b.def.name; ui.boss.classList.remove('hidden'); updateBossBar();
      }
    } else it.dim = Math.max(0, 0.5 - (it.t - INTRO.land) / 1.1 * 0.5);
    if (!it.music && it.t >= INTRO.music) { it.music = true; G.Music.play('boss', run.theme, { fadeIn: 0.12 }); }
    if (it.t >= INTRO.end) { run.intro = null; run.readyT = 9; beginPlay(); updateHud(true); }
  }

  // ---------------------------------------------------------------- 차례
  // 차례가 시작될 때: 1-1 첫 발에만 당기는 손 모양을 보여 준다 (글 없음)
  // 농부가 위로 멀리 가 있으면: 아래 당기기 자리에서 당기는 손 (거기서 한 번 쏘면 다시 안 나옴)
  // 1-1 첫 발: 다음 차례에 방어선을 넘을 몬스터가 있으면 그 반대쪽으로 당기는 손 (쏘면 그 몬스터로 간다)
  function onTurnStart() {
    if (run.stage && run.stage.tutorial && run.shots === 0) {
      const f = run.farmer, d = alive().find(e => nextY(e) >= C.STEAL_Y);
      const dx = d ? f.x - d.x : 0, dy = d ? f.y - d.y : 1, l = Math.hypot(dx, dy) || 1;
      run.hand = { mode: 'drag', dir: { x: dx / l, y: dy / l }, len: d ? l : 999 };
      return;
    }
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

  function floater(text, x, y, cls, color) {
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || '');
    if (color) el.style.color = color;
    el.textContent = text;
    // 데미지 숫자는 좌우로 조금씩 흩어져 떨어진다
    if (/\bdmg\b/.test(cls || '')) el.style.setProperty('--dx', `${Math.round((Math.random() * 2 - 1) * 8)}`);
    el.style.left = (x / C.W * 100) + '%';
    el.style.top = (y / C.H * 100) + '%';
    el.addEventListener('animationend', () => el.remove());
    ui.floaters.appendChild(el);
    return el;
  }

  function banner(text, color, small, cls, extra) {
    ui.banner.innerHTML = text + (small ? `<span class="small">${small}</span>` : '') + (extra || '');
    ui.banner.style.color = color || '#fff';
    ui.banner.classList.remove('show', 'boss', 'stage');
    if (cls) ui.banner.classList.add(cls);
    void ui.banner.offsetWidth;
    ui.banner.classList.add('show');
  }

  // 판 시작 배너 셋째 줄: 이 판에서 할 일
  function goalLine() {
    const c = { t: 'clear' }, st = run.stage;
    return `<span class="goal"><img src="${G.StarCond.icon(c, st)}" alt="">${G.StarCond.label(c, st)}</span>`;
  }

  function flashRed() {
    ui.flash.classList.remove('go', 'warn');
    void ui.flash.offsetWidth;
    ui.flash.classList.add('go');
  }

  // ---------------------------------------------------------------- 발사
  // 힘은 세 칸 (C.POWER_TIERS). tier 0 = 취소 칸, 1 살살 · 2 보통 · 3 세게. 올라갈 땐 at 에서, 내려갈 땐 TIER_BACK 더 와야
  function tierOf(len, cur) {
    const T = C.POWER_TIERS;
    let t = cur || 0;
    while (t < T.length && len >= T[t].at) t++;
    while (t > 0 && len < T[t - 1].at - (t > 1 ? C.TIER_BACK : 0)) t--;
    return t;
  }
  function pullVec() {
    if (!aim) return null;
    const dx = aim.sx - aim.cx, dy = aim.sy - aim.cy, len = Math.hypot(dx, dy), tier = aim.tier || 0;
    return { dx, dy, len, tier, power: tier ? C.POWER_TIERS[tier - 1].power : 0 };
  }
  // 칸이 오르면: 고무줄 '끽'(칸마다 높게) + 폰 떨림 + 농부가 한 번 더 웅크림(tierT), 세게 칸이면 발밑 먼지
  function setTier(t) {
    if (t === aim.tier) return;
    const up = t > aim.tier;
    aim.tier = t;
    if (!up || !t) return;
    aim.tierT = 0.16;
    S.tension(t);
    buzz([0, 6, 10, 18][t]);
    if (t === 3) addVfx('Smoke and Dust/Landing Dust', run.farmer.x, run.farmer.y + 4, { front: false, alpha: 0.6 });
  }
  const buzz = ms => { try { if (ms && navigator.vibrate) navigator.vibrate(ms); } catch (_) { /* 떨림을 못 쓰는 기기 */ } };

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
    // 쥔 작물을 바구니에서 꺼내 이번 발에 들고 간다
    f.carry = null;
    if (run.pick >= 0 && run.basket[run.pick]) f.carry = run.basket.splice(run.pick, 1)[0].type;
    run.pick = -1;
    const pw = f.carry ? G.CROPS[f.carry].power : null;
    const sp = C.MAX_SPEED * (0.2 + 0.8 * power);
    f.vx = dx / len * sp;
    f.vy = dy / len * sp;
    f.fire = pw === 'burn';
    // 왕 양배추: 이번 발은 큰 양배추 공 — 몸이 커지고 무거워진다 (endShot 에서 되돌림)
    f.big = pw === 'big';
    f.r = f.big ? C.BIG_R : C.FARMER_R; f.m = f.big ? C.BIG_M : 1;
    f.carryDone = !(pw === 'zap' || pw === 'boom' || pw === 'pull' || pw === 'spud');
    f.bounces = 0; f.cushion = 0; f.tunN = 0; f.tunOut = null;
    f.pierced = new Set();
    f.quakeDone = f.skill !== 'quake';
    run.fullShown = false;
    run.phase = 'roll';
    run.rollT = 0; run.stillT = 0; run.shotCombo = 0; run.shotHits = new Set(); run.slams = 0; run.shotCushions = 0; run.shotDrowns = 0; run.shotKills = 0;
    run.firstTouch = null; run.shotClashes = 0; run.shotKegs = 0; run.physAcc = 0;
    run.shots++; run.shotsThisWave++;
    f.popT = 0.3; f.bumpT = 0;
    for (const e of run.enemies) if (e.alertT > 0.4) e.alertT = 0.4;
    if (f.skill) castSkill(f);
    if (f.carry) { const d = G.CROPS[f.carry]; floater(d.label + '!', f.x, f.y - 24, 'crop', d.color); spark(f.x, f.y - 16, d.color, 6, 45); }
    if (f.big) { spark(f.x, f.y, '#63c74d', 10, 60); spark(f.x, f.y, '#3e8948', 6, 50); addVfx('Smoke and Dust/Landing Dust', f.x, f.y + 6, { front: false }); }
    addVfx('Smoke and Dust/Dust Cloud', f.x, f.y + 3, { front: false });
    // 센 칸일수록 '휙' 이 크고 먼지가 양옆으로, 세게 칸은 화면이 살짝 흔들린다
    const tier = power >= 0.99 ? 3 : power >= 0.5 ? 2 : 1;
    S.jump(); S.launch(tier); buzz(tier * 8);
    if (tier >= 2) { addVfx('Smoke and Dust/Dust Cloud', f.x - 7, f.y + 4, { front: false, alpha: 0.7 }); addVfx('Smoke and Dust/Dust Cloud', f.x + 7, f.y + 4, { front: false, alpha: 0.7 }); }
    if (tier === 3) { shake(2); spark(f.x, f.y + 2, '#fee761', 6, 70); }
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

  // 손 뗄 때 떨림 걸러내기: 떼기 직전 RELEASE_MS 동안 조금만 움직였으면 그 전에 잡고 있던 자리(조준선을 보고 맞춘 자리)로 쏜다.
  // 크게 움직였으면 일부러 고친 것이라 마지막 자리 그대로. pointermove 는 움직일 때만 오니 '그때 자리' = 그 전 마지막 기록
  function steadyPull() {
    const p = pullVec();
    if (!p || !aim.hist) return p;
    const now = performance.now(), hs = aim.hist;
    let old = null;
    for (let i = hs.length - 1; i >= 0; i--) if (now - hs[i].t >= C.RELEASE_MS) { old = hs[i]; break; }
    if (!old) return p;
    const dx = aim.sx - old.x, dy = aim.sy - old.y, len = Math.hypot(dx, dy);
    if (len < C.MIN_PULL || Math.abs(len - p.len) > C.RELEASE_LEN) return p;
    if (Math.abs(Math.atan2(dx * p.dy - dy * p.dx, dx * p.dx + dy * p.dy)) > C.RELEASE_TURN) return p;
    const tier = tierOf(len, p.tier);
    return { dx, dy, len, tier, power: tier ? C.POWER_TIERS[tier - 1].power : 0 };
  }

  function releaseAim() {
    const p = steadyPull(), pulled = aim && aim.maxLen >= C.MIN_PULL;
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

  function nearestEnemy(x, y) {
    let best = null, bd = 1e9;
    for (const e of solid()) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function integrate(b, h) {
    const sp = speedOf(b);
    if (sp > 0) {
      let mult = G.GROUNDS[run.ground].friction *
        (b.kind === 'farmer' || b.kind === 'spud' ? 1 : b.kind === 'animal' ? C.COW_FRICTION_MULT : C.ENEMY_FRICTION_MULT);
      if (b.kind !== 'farmer' && inPond(b)) mult *= C.POND_FRICTION_MULT;
      if (run.rollT > C.LATE_ROLL) mult *= 1 + (run.rollT - C.LATE_ROLL) * 2;   // 오래 구르면 점점 멈추게
      const ns = Math.max(0, sp - (C.FRICTION_K * sp + C.FRICTION_C) * mult * h);
      b.vx *= ns / sp; b.vy *= ns / sp;
    }
    b.x += b.vx * h; b.y += b.vy * h;
    const bottom = b.kind === 'farmer' ? C.B : C.STEAL_Y;   // 적·동물은 굴려도 방어선을 넘지 않는다 (적은 걸어서만 넘음)
    if (b.x - b.r < C.L) { b.x = C.L + b.r; if (b.vx < 0) { const i = -b.vx; b.vx = i * C.E_WALL; wallHit(b, i, C.E_WALL); } }
    if (b.x + b.r > C.R) { b.x = C.R - b.r; if (b.vx > 0) { const i = b.vx; b.vx = -i * C.E_WALL; wallHit(b, i, C.E_WALL); } }
    if (b.y - b.r < C.T) { b.y = C.T + b.r; if (b.vy < 0) { const i = -b.vy; b.vy = i * C.E_WALL; wallHit(b, i, C.E_WALL); } }
    if (b.y + b.r > bottom) { b.y = bottom - b.r; if (b.vy > 0) { const i = b.vy; b.vy = -i * C.E_WALL; wallHit(b, i, C.E_WALL); } }
  }

  // 두더지 굴 통로: 구멍에 들어가면 잠깐 땅속(화면 밖에 치워 둬서 아무것도 안 부딪힌다) → 짝 구멍에서 같은 쪽으로 튀어나온다.
  // 방금 나온 구멍은 한 번 벗어날 때까지 다시 안 들어간다
  function tunnelEnter(f) {
    if (run.phase !== 'roll' || f.tunN >= C.TUNNEL_MAX || speedOf(f) < C.TUNNEL_MIN) return;
    if (f.tunOut) { if (Math.hypot(f.x - f.tunOut.x, f.y - f.tunOut.y) < C.HOLE_R + 6) return; f.tunOut = null; }
    for (const t of run.tunnels) for (const [a, b] of [[t.a, t.b], [t.b, t.a]]) {
      if (Math.hypot(f.x - a.x, f.y - a.y) >= C.HOLE_R) continue;
      f.tun = { to: b, t: C.TUNNEL_T, vx: f.vx, vy: f.vy };
      f.tunN++; f.vx = f.vy = 0; f.x = -999; f.y = -999;
      a.pulse = 0.35; b.pulse = 0.5;
      addVfx('Smoke and Dust/Dirt Kick', a.x, a.y + 2, { alpha: 0.9 });
      S.dig(1);
      return;
    }
  }
  function tunnelExit(f) {
    const tn = f.tun, b = tn.to;
    f.tun = null; f.tunOut = b;
    f.x = b.x; f.y = b.y; f.vx = tn.vx * C.TUNNEL_KEEP; f.vy = tn.vy * C.TUNNEL_KEEP;
    f.popT = 0.3; b.pulse = 0.35;
    addVfx('Smoke and Dust/Dirt Kick', b.x, b.y + 2, { alpha: 0.95 });
    addVfx('Smoke and Dust/Smoke Puff', b.x, b.y - 2, { alpha: 0.7 });
    spark(b.x, b.y - 2, '#b86f50', 6, 50);
    S.pop(); shake(1);
  }

  // 비탈: 칸 안에서 구르는 것을 화살표 쪽으로 민다 (거의 멈춘 건 안 민다)
  const slopeK = sp => Math.max(0, Math.min(1, (sp - C.SLOPE_MIN) / 60));
  const slopeAt = (x, y) => run.slopes.find(z => x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h);
  function slopePush(b, h) {
    const sp = speedOf(b), k = slopeK(sp);
    if (!k || (b.kind === 'farmer' && run.phase !== 'roll')) return;
    const z = slopeAt(b.x, b.y);
    if (!z) return;
    b.vx += z.dx * C.SLOPE_A * k * h; b.vy += z.dy * C.SLOPE_A * k * h;
    const cap = C.MAX_SPEED * 1.15, ns = speedOf(b);
    if (ns > cap) { b.vx *= cap / ns; b.vy *= cap / ns; }
  }

  // 개울: 가로 물길 { y, hw, dir }. pad 만큼 안쪽까지 들어와 있으면 그 개울
  const streamAt = (x, y, pad = 0) => run.streams.find(st => Math.abs(y - st.y) < st.hw - pad && x > C.L - 6 && x < C.R + 6);
  // 구르는 농부를 물살 쪽으로 민다 (비탈과 같은 빠르기 문턱 — 조준선 drawAimLine 도 같은 식)
  function streamPush(b, h) {
    if (run.phase !== 'roll') return;
    const k = slopeK(speedOf(b)), st = k ? streamAt(b.x, b.y) : null;
    if (!st) return;
    b.vx += st.dir * C.STREAM_A * k * h;
    const cap = C.MAX_SPEED * 1.15, ns = speedOf(b);
    if (ns > cap) { b.vx *= cap / ns; b.vy *= cap / ns; }
  }
  // 맞아서 개울에 빠진 몬스터: 물살을 타고 떠내려간다 (물에 선 몬스터를 치면 그 녀석도 빠짐)
  function startFloat(e, st) {
    e.float = st; e.floatT = 0; e.daze = false;
    addVfx('Magic/Water Splash', e.x, e.y - 2);
    spark(e.x, e.y - 1, '#b6ecff', 6, 45);
    S.wind();
  }
  function floatStep(e, h) {
    const st = e.float;
    e.floatT += h;
    e.vx = st.dir * C.FLOAT_SPEED; e.vy = (st.y - e.y) * 5;
    e.x += e.vx * h; e.y += e.vy * h;
    if (e.y - e.r < C.T) e.y = C.T + e.r;
    // 울타리 밑으로 흘러 나가면 풍덩 (바위 따위에 걸려 오래 머물러도)
    if ((st.dir > 0 ? e.x > C.R - 2 : e.x < C.L + 2) || e.floatT > 3.5) drown(e);
  }
  // 개울 안에서 멈춘 농부: 가까운 물가로 밀려 나온다 (호박은 안 잃는다)
  function bankFarmer(f) {
    const st = streamAt(f.x, f.y);
    if (!st) return;
    const up = st.y - st.hw - f.r - 1, down = st.y + st.hw + f.r + 1;
    const toUp = (f.y < st.y && up > C.T + f.r) || down > C.B - f.r;
    addVfx('Magic/Water Splash', f.x, f.y - 2, { alpha: 0.8 });
    f.y = toUp ? up : down; f.popT = 0.3;
    S.dig(0);
    resolveOverlaps();
  }

  // e: 쿠션이 되는 벽(울타리·바위·수정)이면 그 반발 계수, 양·닭장은 없음
  function wallHit(b, impact, e) {
    if (b.kind === 'spud') { if (impact > 80) spark(b.x, b.y, '#e4a672', 2, 30); return; }
    if (b.kind === 'enemy') {
      if (b.charge) b.charge = 0;
      // 벽꿍: 세게 날아가 울타리·바위·농부에 부딪힌 적은 SLAM_DMG. 농부에게 막 맞은 적도 바로 벽꿍한다
      // (hitCD 는 농부 찌르기용, bumpCD 는 박치기·벽꿍용 — 다닥다닥 붙은 무리를 쳐도 연쇄가 나게)
      if (!b.dead && impact >= C.WALL_SLAM_SPEED && b.bumpCD <= 0) {
        b.bumpCD = 0.15;
        addVfx('Hit Sparks/Punch Impact', b.x, b.y - 3);
        hitstop(0.03);
        shake(1.5);
        run.slams++;
        floater(run.slams > 1 ? `벽꿍 ×${run.slams}` : '벽꿍!', b.x, b.y - 18, `gold slam s${Math.min(run.slams, 4)}`);
        damage(b, C.SLAM_DMG);
      }
      return;
    }
    if (b.kind === 'animal') {
      if (impact > 90) addVfx('Smoke and Dust/Landing Dust', b.x, b.y + 2, { front: false, alpha: 0.7 });
      return;
    }
    // 농부
    if (impact > 40 && b === run.farmer && run.phase === 'roll') onFarmerBounce(b);
    if (e && b === run.farmer && run.phase === 'roll' && impact >= C.CUSHION_MIN) cushion(b, impact, e);
    if (speedOf(b) > 70 && run.wallSndT <= 0) {
      run.wallSndT = 0.08;
      addVfx('Smoke and Dust/Landing Dust', b.x, b.y + 2, { front: false, alpha: 0.8 });
      S.whiff();
    }
  }

  function onFarmerBounce(f) {
    f.bounces++;
    if (f.popT <= 0) f.bumpT = 0.2;
  }

  // 쿠션: 벽에 세게 튕기면 힘을 잃지 않고 오히려 빨라지고, 다음에 맞는 몬스터에게 튕긴 수만큼 + 데미지.
  // 튕길 때는 빛·소리·농부 둘레 빛 고리만, '쿠션!' 외침은 쿠션으로 맞힐 때 (튕길 때마다 글자가 뜨면 시끄럽다)
  // 튕기기 전 빠르기 = 튕긴 뒤 빠르기에서 벽 쪽 성분만 되돌려 구한다
  const CUSH_COL = ['#ffffff', '#fee761', '#feae34', '#f77622'];
  const CUSH_WORD = ['', '쿠션!', '투 쿠션!', '쓰리 쿠션!'];
  function cushion(f, impact, e) {
    const sp = speedOf(f), pre = Math.sqrt(Math.max(0, sp * sp - (impact * e) ** 2 + impact * impact));
    const want = Math.min(C.MAX_SPEED * 1.15, pre * C.CUSHION_E);
    if (sp > 1 && want > sp) { f.vx *= want / sp; f.vy *= want / sp; }
    f.cushion = Math.min(C.CUSHION_MAX, (f.cushion || 0) + 1);
    const n = f.cushion, col = CUSH_COL[n];
    ring(f.x, f.y - 2, col, 9 + n * 2);
    spark(f.x, f.y - 2, col, 5 + n * 3, 55 + n * 10);
    addVfx('Hit Sparks/Hit Spark', f.x, f.y - 3);
    hitstop(0.025 + n * 0.01); shake(1 + n * 0.6);
    S.cushion(n);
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
  function collideStatic(b, s, e, onHit, cush) {
    const dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy), min = b.r + s.r;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    b.x = s.x + nx * min; b.y = s.y + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      const cap = C.MAX_SPEED * 1.15, sp = speedOf(b);
      if (sp > cap) { b.vx *= cap / sp; b.vy *= cap / sp; }
      wallHit(b, -vn, cush ? e : 0);
      if (onHit) onHit(-vn, b);
    }
  }

  function farmerHitDamage(f, impact) {
    const heavy = impact >= C.HEAVY_HIT_SPEED;
    return { dmg: 1 + (heavy ? 1 : 0), heavy, crit: false };
  }

  function onFarmerHit(e, impact, mx, my) {
    if (run.firstTouch == null && impact >= 25) run.firstTouch = e.id;   // 이번 발에 농부가 처음 맞힌 몬스터 (조준선 미리보기와 견주는 테스트용)
    if (impact < 25 || e.hitCD > 0 || e.dead) return;
    e.hitCD = 0.12;
    const f = run.farmer;
    cropTouch(e, mx, my);
    if (e.dead) return;
    let { dmg, heavy, crit } = farmerHitDamage(f, impact);
    let cls = crit ? 'boom' : dmg > 1 ? 'gold' : '';
    const cush = f.cushion || 0;
    f.cushion = 0;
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
    if (cush) {   // 쿠션 강타: 튕긴 수만큼 더 아프게, 게이지도 한 번 더
      dmg += cush; heavy = true; cls = 'cush';
      floater(CUSH_WORD[cush], e.x, e.y - 31 - (e.def.boss ? 12 : 0), `gold cush c${cush}`);
      run.shotCushions++;
      addVfx('Hit Sparks/Critical Star', mx, my - 8);
      ring(mx, my - 3, CUSH_COL[cush], 12);
      if (run.phase === 'roll') chargeGauge();
    }
    addVfx(f.fire ? 'Hit Sparks/Fire Hit' : heavy || crit ? 'Hit Sparks/Heavy Hit' : 'Hit Sparks/Hit Spark', mx, my - 3);
    if (crit) addVfx('Hit Sparks/Critical Star', mx, my - 8);
    hitstop(heavy || crit ? 0.06 : 0.035);
    shake(heavy || crit ? 3 : 1.2);
    if (heavy || crit) S.heavy();
    damage(e, dmg, cls);
    if (e.def.charge && !e.dead) startCharge(e);
  }

  // 돌격 고블린: 맞은 쪽(맞고 튕겨 가는 쪽)으로 CHARGE_SPEED 로 곧게 내달린다. 몬스터에 세게 닿으면 박치기(onClash),
  // 울타리·바위·양에 닿으면 벽꿍(wallHit) — 어느 쪽이든 거기서 돌격이 끝난다. 개울·연못에 들어서도 끝 (떠내려가거나 빠진다)
  function startCharge(e) {
    const sp = speedOf(e);
    if (sp < 1) return;
    const k = Math.max(sp, C.CHARGE_SPEED) / sp;
    e.vx *= k; e.vy *= k;
    e.charge = C.CHARGE_T; e.bumpCD = 0; e.dustT = 0;
  }
  function chargeStep(e, h) {
    e.charge -= h;
    if (e.charge <= 0 || e.float || e.dead || inPond(e)) { e.charge = 0; return; }
    const sp = speedOf(e);
    if (sp > 1 && sp < C.CHARGE_SPEED) { e.vx *= C.CHARGE_SPEED / sp; e.vy *= C.CHARGE_SPEED / sp; }
    e.dustT -= h;
    if (e.dustT <= 0 && sp > 1) {
      e.dustT = 0.07;
      addVfx('Smoke and Dust/Dirt Kick', e.x - e.vx / sp * 4, e.y + 5, { front: false, alpha: 0.55 });
    }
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

  const beingPulled = e => run.pulls.some(pl => pl.t < C.PULL_T && pl.ids.has(e.id));
  function onClash(a, b, impact, mx, my) {
    if (impact >= 60) { if (a.charge) a.charge = 0; if (b.charge) b.charge = 0; }   // 돌격 고블린은 들이받으면 멈춘다
    if (impact < C.CLASH_SPEED || a.dead || b.dead || a.bumpCD > 0 || b.bumpCD > 0) return;
    if (beingPulled(a) || beingPulled(b)) return;   // 끌려와 옹기종기 모이는 건 박치기가 아니다
    a.bumpCD = b.bumpCD = 0.12;
    addVfx('Hit Sparks/Punch Impact', mx, my - 3);
    hitstop(0.04); shake(1.5);
    floater('박치기!', mx, my - 16, 'gold slam s2');
    run.shotClashes = (run.shotClashes || 0) + 1;
    damage(a, C.CLASH_DMG);
    damage(b, C.CLASH_DMG);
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
    moo(c);
    damage(e, impact > 200 ? 2 : 1);
  }
  // 소: 몬스터를 들이받거나 농부가 세게 부딪히면 '음메!' (소리는 1.2초에 한 번)
  function moo(c) {
    if (c.mooT > 0) return;
    floater('음메!', c.x, c.y - 16, 'gold'); c.mooT = 1.2;
    G.AnimalSfx.play('cow');
  }
  function onFarmerCow(c, impact) { if (impact >= 40) moo(c); }

  function onSheepHit(sh, b, impact) {
    if (impact < 30) return;
    sh.hitT = 0.3;
    addVfx('Hit Sparks/Blunt Thud', sh.x, sh.y - 4, { alpha: 0.7 });
    if (sh.mooT <= 0) { floater('메에~', sh.x, sh.y - 16, 'good'); sh.mooT = 1.5; G.AnimalSfx.play('sheep'); }
    S.jump();
  }

  function onCageHit(cg, b, impact) {
    if (cg.broken || cg.hitCD > 0) return;
    let dmg = 0;
    if (b.kind === 'farmer' && impact > 25) { dmg = farmerHitDamage(b, impact).dmg; cropTouch(null, cg.x, cg.y); }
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
    G.AnimalSfx.play('chicken');
    updateHud(true);
  }

  function chargeGauge() {
    const f = run.farmer;
    const was = f.gauge >= 100;
    f.gauge = Math.min(100, f.gauge + C.GAUGE_PER_HIT);
    if (!was && f.gauge >= 100) { addVfx('Pickups and UI/Level Up', f.x, f.y - 10); S.milestone(); skillReady(); }
    updateDock();
  }

  // 필살기 게이지가 다 찬 순간: 농부 둘레에 빛 고리·불똥, 별똥 다섯이 아래 농부 칸으로 날아가 닿으면 칸이 번쩍
  function skillReady() {
    const f = run.farmer;
    ring(f.x, f.y - 6, '#fee761', 16);
    spark(f.x, f.y - 6, '#fee761', 10, 70);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.6;
      run.stars.push({ x: f.x, y: f.y - 6, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, t: -i * 0.05, last: i === 4 });
    }
  }
  function updateStars(dt) {
    if (!run.stars.length) return;
    const [tx, ty] = logicalOf(ui.dockBtn);
    for (const p of run.stars) {
      p.t += dt;
      if (p.t < 0) continue;
      if (p.t < 0.25) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; continue; }
      if (p.sx == null) { p.sx = p.x; p.sy = p.y; }
      const k = Math.min(1, (p.t - 0.25) / 0.45), e = k * k;
      p.x = p.sx + (tx - p.sx) * e; p.y = p.sy + (ty - p.sy) * e;
      if (k >= 1) {
        p.done = true;
        if (p.last) {
          ui.dockBtn.classList.remove('pop'); void ui.dockBtn.offsetWidth; ui.dockBtn.classList.add('pop');
          floater('필살기 준비!', tx, ty - 12, 'ready');
          S.coin();
        }
      }
    }
    run.stars = run.stars.filter(p => !p.done);
  }
  function drawStars() {
    for (const p of run.stars) {
      if (p.t < 0) continue;
      const x = Math.round(p.x), y = Math.round(p.y);
      ctx.fillStyle = '#fee761';
      ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1);
    }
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
    noteCatch(e);   // 갈라 놓은 것도 슬라임을 잡은 것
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
    run.slowT = run.slowDur = 0.9; run.slowX = x; run.slowY = y;
    hitstop(0.08);
  }

  // 한 발에 여럿: 구르는 동안 셋째부터 'N마리!' 가 점점 크게, 셋째 순간엔 슬로모션(그 자리로 살짝 당겨 보기)
  function chainKill(e) {
    if (run.phase !== 'roll') return;
    const n = run.shotKills = (run.shotKills || 0) + 1;
    if (n < 3) return;
    if (run.multiEl) run.multiEl.remove();   // 한꺼번에 여럿 쓰러지면 숫자만 올라가게 (3마리!·4마리! 가 겹치지 않게)
    run.multiEl = floater(`${n}마리!`, e.x, e.y - 22, `shotbonus t${Math.min(3, n - 1)} multi`);
    ring(e.x, e.y - 6, '#fee761', 12 + n * 2);
    spark(e.x, e.y - 8, '#fee761', 8 + n * 2, 70);
    shake(2 + Math.min(3, n - 3));
    if (n === 3) { S.fever(); if (!run.finisher && run.slowT <= 0) { run.slowT = run.slowDur = 0.55; run.slowX = e.x; run.slowY = e.y; } }
    else S.milestone();
  }

  // 몬스터 도감: 잡을 때마다 센다. 처음 잡은 종류면 '도감 등록!' (결과 판넬에 카드, 도감에선 NEW)
  function noteCatch(e) {
    if (!G.Save.catchMon(e.type)) return;
    run.newMons.push(e.type);
    floater('도감 등록!', e.x, e.y - 26 - (e.def.boss ? 12 : 0), 'gold');
    addVfx('Pickups and UI/Item Glow', e.x, e.y - 6);
  }

  function kill(e) {
    if (e.dead) return;
    e.dead = true; e.deathT = 0; e.vx = e.vy = 0;
    if (run.stage && ((run.goal === 'clear' && run.wave >= run.stage.waves.length && !alive().length) ||
                      (run.goal === 'boss' && e === run.boss))) lastHit(e.x, e.y);
    run.kills++;
    chainKill(e);
    noteCatch(e);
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
    if (e.def.squirt) squirt(e.x, e.y);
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

  // 화약 통: 불이 붙으면 delay 초 뒤 쾅 (0이면 바로). 그동안 하얗게 깜빡이며 떤다
  function lightKeg(k, delay) {
    if (k.lit) return;
    k.lit = true; k.fuse = delay;
    run.shotKegs = (run.shotKegs || 0) + 1;
    if (delay > 0) { S.fuse(); spark(k.x, k.y - 12, '#fee761', 4, 30); }
    else kegBoom(k);
  }
  function kegBoom(k) {
    k.gone = true;
    run.rocks = run.rocks.filter(o => o !== k);
    spark(k.x, k.y - 5, '#b86f50', 8, 80); spark(k.x, k.y - 5, '#733e39', 6, 60);   // 통 조각
    explode(k.x, k.y - 2, C.KEG_R, C.KEG_DMG);
  }
  // 짚단: 세게 맞으면 한 칸 부서지고 지푸라기가 날린다. 다 부서지면 사라진다 (그 자리로 지나갈 수 있다)
  function hitHay(k, b, imp) {
    if (imp < C.HAY_HIT || (k.hitCD || 0) > 0) return;
    if (b.kind === 'animal' && imp < C.COW_HIT_SPEED) return;
    k.hitCD = 0.15; k.hitT = 0.25; k.hp--;
    if (k.hp <= 0) { breakHay(k, imp); return; }
    strawBurst(k, 5);
    S.dig(1); shake(1);
  }
  function breakHay(k, imp) {
    if (k.gone) return;
    k.gone = true;
    run.rocks = run.rocks.filter(o => o !== k);
    strawBurst(k, 14);
    addVfx('Smoke and Dust/Smoke Puff', k.x, k.y - 3, { alpha: 0.8 });
    if (imp) hitstop(0.04);
    shake(2); S.dig(2); S.hit(1);
    if (run.phase === 'roll') chargeGauge();
  }
  function strawBurst(k, n) {
    const cave = run.theme === 'cave';
    spark(k.x, k.y - 4, cave ? '#b86f50' : '#fee761', n, 70);
    spark(k.x, k.y - 4, cave ? '#733e39' : '#feae34', Math.ceil(n / 2), 55);
  }
  function updateKegs(dt) {
    for (const k of run.rocks) if (k.hay) { k.hitCD = Math.max(0, (k.hitCD || 0) - dt); k.hitT = Math.max(0, (k.hitT || 0) - dt); }
    for (const k of run.rocks.slice()) if (k.keg && k.lit && !k.gone && (k.fuse -= dt) <= 0) kegBoom(k);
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
    for (const k of run.rocks) if (k.keg && !k.lit && Math.hypot(k.x - x, k.y - y) < rad + k.r) lightKeg(k, C.KEG_CHAIN);   // 둘레 통도 연달아
    for (const k of run.rocks.slice()) if (k.hay && Math.hypot(k.x - x, k.y - y) < rad + k.r) { k.hp -= dmg; if (k.hp <= 0) breakHay(k, 0); else k.hitT = 0.25; }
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
    chainKill(e);
    if (run.phase === 'roll') run.shotDrowns = (run.shotDrowns || 0) + 1;
    noteCatch(e);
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

  // ---------------------------------------------------------------- 작물 바구니·몬스터 골탕
  // 다 익은 작물을 밟으면 바구니로: 그 자리에서 통 튀어 오르고(번쩍·고리·불꽃), 아래 패널 바구니 칸으로 날아가 담긴다.
  // 바구니가 꽉 차 있으면 밟아도 그대로 (한 발에 한 번 '가득!')
  function harvestCrop(c) {
    if (run.basket.length >= C.BASKET) {
      if (!run.fullShown) { run.fullShown = true; basketFull(); }
      return;
    }
    const def = G.CROPS[c.type];
    run.crops.splice(run.crops.indexOf(c), 1);
    run.harvested++;
    if (G.Save.harvest(c.type)) run.newCrops.push(c.type);   // 채소 도감 (처음 거둔 종류는 결과 판넬에 카드)
    const item = { type: c.type, in: false };
    run.basket.push(item);
    run.cropFx.push({ item, x: c.x, y: c.y - 4, x0: c.x, y0: c.y - 4, t: 0, s: 1 });
    addVfx('Pickups and UI/Star Burst', c.x, c.y - 4);
    ring(c.x, c.y - 4, def.color, 15);
    spark(c.x, c.y - 4, def.color, 10, 70);
    // 이 작물을 처음 거두면 이름 옆에 하는 일을 붙여 한 번 크게 (그 뒤로는 이름만)
    if (!G.Save.tut('got.' + c.type)) {
      G.Save.setTut('got.' + c.type);
      floater(`${def.name} · ${def.label}`, Math.max(40, Math.min(104, c.x)), c.y - 14, 'crop first', def.color);
    } else floater(def.name + '!', c.x, c.y - 16, 'crop', def.color);
    hitstop(0.05);
    run.score += 30;
    S.harvest();
    updateDock();
    updateHud();
  }

  function basketFull() {
    const [x, y] = logicalOf(ui.basket);
    floater('가득!', x, y - 8, 'miss');
    ui.basket.classList.remove('nope'); void ui.basket.offsetWidth; ui.basket.classList.add('nope');
    S.whiff();
  }

  // 바구니 칸 i 의 가운데 (논리 좌표)
  function slotTarget(i) {
    const el = ui.basket.children[Math.max(0, Math.min(i, ui.basket.children.length - 1))];
    if (!el) return [C.W / 2, C.H - 12];
    const r = el.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    if (!sr.width) return [C.W / 2, C.H - 12];
    return [(r.left + r.width / 2 - sr.left) / sr.width * C.W, (r.top + r.height / 2 - sr.top) / sr.height * C.H];
  }

  // 담기는 작물: 0.32초 위로 통 (커졌다가) → 0.5초 동안 바구니 칸으로 포물선. 닿으면 칸이 통 튀고 반짝
  function updateCropFx(dt) {
    for (const c of run.cropFx) {
      c.t += dt;
      if (c.t < 0.32) {
        const k = c.t / 0.32;
        c.x = c.x0; c.y = c.y0 - Math.sin(k * Math.PI / 2) * 14;
        c.s = 1 + 0.8 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) - 0.3 * k;
        continue;
      }
      if (c.sx == null) { c.sx = c.x; c.sy = c.y; }
      const i = run.basket.indexOf(c.item), [tx, ty] = slotTarget(i);
      const k = Math.min(1, (c.t - 0.32) / 0.5), e = k * k * (3 - 2 * k);
      c.x = c.sx + (tx - c.sx) * e;
      c.y = c.sy + (ty - c.sy) * e - Math.sin(k * Math.PI) * 16;
      c.s = 1.5 - 0.5 * k;
      if (k >= 1) {
        c.done = true;
        c.item.in = true;
        const el = ui.basket.children[i];
        if (el) { el.classList.remove('got'); void el.offsetWidth; el.classList.add('got'); }
        S.ting();
        updateDock();
      }
    }
    run.cropFx = run.cropFx.filter(c => !c.done);
  }

  function drawCropFx() {
    for (const c of run.cropFx) {
      const im = A.img[`crop.${c.item.type}.5`];
      const w = Math.round(im.width * c.s), h = Math.round(im.height * c.s);
      ctx.drawImage(im, Math.round(c.x - w / 2), Math.round(c.y - h / 2), w, h);
      if (c.t < 0.08) {   // 뽑히는 순간 하얗게 번쩍
        ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffffff';
        pixelCircle(ctx, c.x, c.y, Math.round(6 * c.s), '#ffffff');
        ctx.globalAlpha = 1;
      }
    }
  }

  // 쥐고 굴린 작물이 몬스터에 닿았을 때 (e = null 이면 닭장)
  function cropTouch(e, x, y) {
    const f = run.farmer;
    if (!f.carry || run.phase !== 'roll') return;
    const pw = G.CROPS[f.carry].power;
    if (pw === 'burn') { if (e) setBurn(e); }
    else if (pw === 'big') return;   // 왕 양배추는 몸이 커지는 것뿐
    else if (!f.carryDone) { f.carryDone = true; cropBurst(pw, x, y, e); }
  }
  // 쾅·찌릿·끌어모으기: 처음 부딪힌 자리 (아무것도 안 맞으면 멈춘 자리, endShot)
  function cropBurst(pw, x, y, first) {
    if (pw === 'boom') explode(x, y, C.BOOM_R, C.BOOM_DMG);
    else if (pw === 'zap') zap(x, y, first);
    else if (pw === 'pull') pull(x, y);
    else if (pw === 'spud') spudBurst(x, y);
  }

  // 감자: 알감자 셋이 농부가 오던 쪽으로 부채꼴로 굴러 나간다 (농부와는 부딪히지 않는다)
  function spudBurst(x, y) {
    const f = run.farmer;
    let vx = f.pvx || 0, vy = f.pvy || 0;
    if (Math.hypot(vx, vy) < 1) { vx = 0; vy = -1; }
    const a0 = Math.atan2(vy, vx);
    for (let k = 0; k < C.SPUD_N; k++) {
      const a = a0 + (k - (C.SPUD_N - 1) / 2) * C.SPUD_FAN, cx = Math.cos(a), cy = Math.sin(a);
      run.spuds.push({ kind: 'spud', x: Math.max(C.L + 4, Math.min(C.R - 4, f.x + cx * (f.r + 2))), y: Math.max(C.T + 4, Math.min(C.STEAL_Y - 4, f.y + cy * (f.r + 2))),
                       vx: cx * C.SPUD_SPEED, vy: cy * C.SPUD_SPEED, r: C.SPUD_R, m: C.SPUD_M, t: 0, hit: new Set(), spin: k * 2 });
    }
    addVfx('Smoke and Dust/Dirt Kick', x, y + 2);
    spark(x, y - 2, '#e4a672', 8, 60); spark(x, y, '#b86f50', 5, 45);
    S.pop(); shake(1.5); hitstop(0.04);
  }
  // 알감자는 몬스터에 맞고 튕겨 나오며(바위처럼) 그 몬스터를 밀어낸다 — 같은 무게끼리 부딪혀 그 자리에 서 버리지 않게
  function spudHit(s, e, impact) {
    if (s.hit.has(e) || impact < 30) return;
    s.hit.add(e);
    const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy) || 1, k = Math.min(170, impact * 0.7) / Math.max(0.6, e.m);
    if (!e.def.burrow) { e.vx += dx / d * k; e.vy += dy / d * k; }
    addVfx('Hit Sparks/Blunt Thud', (s.x + e.x) / 2, (s.y + e.y) / 2 - 2, { alpha: 0.9 });
    hitstop(0.02);
    damage(e, C.SPUD_DMG);
  }
  function spudStep(h, es) {
    for (const s of run.spuds) {
      if (s.dead) continue;
      s.t += h; s.spin += speedOf(s) * h * 0.25;
      integrate(s, h);
      for (const e of es) if (!e.dead) collideStatic(s, e, 0.8, imp => spudHit(s, e, imp));
      for (const r of run.rocks) {
        if (r.gone) continue;
        collideStatic(s, r, C.E_WALL, r.keg ? imp => { if (imp >= C.KEG_HIT) lightKeg(r, 0.04); } : null);
      }
      for (const a of sheeps()) collideStatic(s, a, C.E_SHEEP, null);
      for (const a of cages()) collideStatic(s, a, C.E_WALL, () => { if (!s.hit.has(a)) { s.hit.add(a); damageCage(a, 1); } });
      if (inPond(s)) { s.dead = true; addVfx('Magic/Water Splash', s.x, s.y - 2, { alpha: 0.7 }); continue; }
      if (s.t > C.SPUD_LIFE || speedOf(s) < 25) { s.dead = true; addVfx('Smoke and Dust/Dirt Kick', s.x, s.y + 1, { front: false, alpha: 0.7 }); }
    }
    run.spuds = run.spuds.filter(s => !s.dead);
  }
  function drawSpuds() {
    for (const s of run.spuds) {
      const x = Math.round(s.x), y = Math.round(s.y), eye = Math.floor(s.spin) % 3;
      ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.fillRect(x - 3, y + 3, 6, 1);
      ctx.fillStyle = '#181425'; ctx.fillRect(x - 2, y - 3, 4, 6); ctx.fillRect(x - 3, y - 2, 6, 4);
      ctx.fillStyle = '#b86f50'; ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#e4a672'; ctx.fillRect(x - 2, y - 2, 3, 2); ctx.fillRect(x - 1, y, 2, 1);
      ctx.fillStyle = '#733e39'; ctx.fillRect(x - 1 + eye, y + (eye === 1 ? -1 : 0), 1, 1);
    }
  }

  // 끌어모으기 (빨간 무): 그 자리에 큰 무가 쑥 솟고, 둘레 몬스터가 PULL_T 동안 무 쪽으로 끌려온다.
  // 무거운 몬스터(두목·슬라임)는 덜 끌리고, 끌려오다 연못에 들어가면 풍덩.
  // 두더지(대장 포함)는 끌려오지 않고 그 자리에서 땅 위로 뽑힌다(yank): 숨어 있었으면 쑥 뽑혀 나오며 YANK_DMG,
  // 나와 있었으면 붙잡혀서 — 어느 쪽이든 이번 몬스터 차례 끝에 숨지 못해 다음 발에 칠 수 있다.
  // 2026-12-17 사용자: 한 차례 숨는 동안 아무것도 못 해서 무기력하다, 기존 작물에 숨은 두더지를 치거나 끌어낼 힘을
  const pullTargets = (x, y) => solid().filter(e => !e.def.burrow && Math.hypot(e.x - x, e.y - y) < C.PULL_R + e.r);
  const yankTargets = (x, y) => alive().filter(e => e.def.burrow && Math.hypot(e.x - x, e.y - y) < C.PULL_R + e.r);
  function yank(e) {
    if (e.under) { molePop(e); floater('쑥!', e.x - 8, e.y - 14 * (e.def.scale || 1), 'good'); damage(e, C.YANK_DMG); }
    if (!e.yank) e.statusT = 0;
    e.yank = true;
    addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 2);
    spark(e.x, e.y - 4, '#e43b44', 4, 40); spark(e.x, e.y - 2, '#b86f50', 5, 50);
  }
  function pull(x, y) {
    x = Math.max(C.L + 8, Math.min(C.R - 8, x)); y = Math.max(C.T + 8, Math.min(C.STEAL_Y - 8, y));
    const ts = pullTargets(x, y);
    run.pulls.push({ x, y, t: 0, ids: new Set(ts.map(e => e.id)) });
    for (const e of yankTargets(x, y)) yank(e);
    addVfx('Smoke and Dust/Dirt Kick', x, y + 2, { front: false });
    addVfx('Smoke and Dust/Dust Cloud', x, y + 2, { front: false, alpha: 0.8 });
    spark(x, y - 6, '#e43b44', 6, 50); spark(x, y - 10, '#63c74d', 5, 40);
    S.dig(0); S.wind();
    shake(2); hitstop(0.05);
  }
  // 물리 한 걸음마다: 끌리는 몬스터의 속도를 무 쪽으로 (가까워질수록 느리게 → 무 둘레에 옹기종기)
  function pullStep(h) {
    for (const pl of run.pulls) {
      if (pl.t >= C.PULL_T) continue;
      for (const e of solid()) {
        if (!pl.ids.has(e.id)) continue;
        const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
        const want = Math.min(C.PULL_SPEED, Math.max(0, d - e.r - 3) * 5) * Math.min(1, 1.6 / e.m);
        const k = Math.min(1, h * 12);
        e.vx += (dx / d * want - e.vx) * k; e.vy += (dy / d * want - e.vy) * k;
      }
    }
  }

  // 찌릿을 맞을 몬스터: 처음 맞은 몬스터에서 바로 곁(ZAP_R 안)의 몬스터로 옮아가며 모두 ZAP_TARGETS 마리까지.
  // 곁에 아무도 없으면 거기서 끊긴다 (예전엔 거리와 상관없이 가장 가까운 둘이라 화면 반대편 몬스터까지 맞았다 — 사용자).
  // 아무것도 못 맞히고 멈췄으면 멈춘 자리 곁부터. 조준선 미리보기도 같은 걸 쓴다
  function zapTargets(x, y, first) {
    const out = first ? [first] : [], pool = solid().filter(e => e !== first);
    let cx = first ? first.x : x, cy = first ? first.y : y;
    while (out.length < C.ZAP_TARGETS) {
      let best = null, bd = C.ZAP_R;
      for (const e of pool) {
        if (out.includes(e)) continue;
        const d = Math.hypot(e.x - cx, e.y - cy) - e.r;
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      out.push(best); cx = best.x; cy = best.y;
    }
    return out;
  }
  function zap(x, y, first) {
    const ts = zapTargets(x, y, first);
    if (!ts.length) return;
    run.bolts.push({ pts: [[x, y], ...ts.map(t => [t.x, t.y - 4])], t: 0 });
    addVfx('Lightning/Chain Lightning', x, y - 4);
    for (const t of ts) { strike(t); setStun(t); }
    S.zap(); shake(2.5); hitstop(0.06);
  }

  // 몬스터 골탕 상태 (머리 위 아이콘 · 몸에 이펙트). 숫자 = 남은 몬스터 차례
  function setBurn(e) {
    if (e.dead) return;
    if (!(e.burn > 0)) { e.statusT = 0; addVfx('Hit Sparks/Fire Hit', e.x, e.y - 4); S.crumble(); }
    e.burn = C.BURN_TURNS;
  }
  function setStun(e) {
    if (e.dead) return;
    if (!(e.stun > 0)) e.statusT = 0;
    e.stun = Math.max(e.stun || 0, C.STUN_TURNS);
  }
  const hasStatus = e => e.burn > 0 || e.stun > 0;

  // 몬스터 차례 앞: 골탕이 듣는 걸 천천히 보여 준다 (불 → 1 데미지, 찌릿 → 이번엔 못 움직임)
  function startTick() {
    run.phase = 'tick'; run.tickT = 0;
    let zapped = false;
    for (const e of alive()) {
      if (e.stun > 0) {
        e.stun--; e.frozen = true; zapped = true;
        floater('찌릿!', e.x, e.y - 20 - (e.def.boss ? 12 : 0), 'zap');
        addVfx('Lightning/Thunder Impact', e.x, e.y - 3, { alpha: 0.8 });
      }
    }
    for (const e of alive()) if (e.burn > 0) { e.burn--; burnHit(e); }
    if (zapped) S.zap();
  }
  function burnHit(e) {
    addVfx('Fire/Fire Puff', e.x, e.y - 6);
    addVfx('Hit Sparks/Fire Hit', e.x, e.y - 4);
    e.hp -= 1; e.hurtT = 0.25;
    floater('1', e.x, e.y - 12 - (e.def.boss ? 12 : 0), 'dmg d1 burn');
    S.hit(1);
    if (e.def.boss) updateBossBar();
    if (e.hp <= 0) kill(e);
  }

  // ---------------------------------------------------------------- 작은 이펙트 (픽셀 불꽃·퍼지는 고리·번개 줄)
  function spark(x, y, color, n, sp) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.5 + Math.random() * 0.6);
      run.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, t: 0, life: 0.35 + Math.random() * 0.25, color });
    }
  }
  function ring(x, y, color, r) { run.parts.push({ ring: true, x, y, r, t: 0, life: 0.32, color }); }
  function updateParts(dt) {
    for (const p of run.parts) {
      p.t += dt;
      if (!p.ring) { p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; }
    }
    run.parts = run.parts.filter(p => p.t < p.life);
    for (const b of run.bolts) b.t += dt;
    run.bolts = run.bolts.filter(b => b.t < 0.3);
  }
  function drawParts() {
    for (const p of run.parts) {
      const k = p.t / p.life;
      if (p.ring) {
        ctx.globalAlpha = 1 - k;
        pixelRingLine(p.x, p.y, Math.max(2, Math.round(p.r * (0.25 + 0.75 * Math.sqrt(k)))), p.color);
      } else {
        ctx.globalAlpha = Math.min(1, 2 * (1 - k));
        ctx.fillStyle = p.color;
        const sz = k < 0.5 ? 2 : 1;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
      }
    }
    ctx.globalAlpha = 1;
    for (const b of run.bolts) {
      ctx.globalAlpha = 1 - b.t / 0.3;
      for (let i = 1; i < b.pts.length; i++) zigzag(b.pts[i - 1], b.pts[i], Math.floor(time * 30) % 2 ? '#fee761' : '#ffffff', b.t * 97 + i);
    }
    ctx.globalAlpha = 1;
  }
  // 1px 픽셀 원 (테두리만)
  function pixelRingLine(cx, cy, r, color) {
    ctx.fillStyle = color;
    const n = Math.max(12, Math.round(r * 6.3));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
    }
  }
  // 두 점 사이 번개 줄 (지그재그, seed 로 모양 고정)
  function zigzag([x0, y0], [x1, y1], color, seed) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(d / 6));
    const nx = -(y1 - y0) / (d || 1), ny = (x1 - x0) / (d || 1);
    let px = x0, py = y0;
    ctx.fillStyle = color;
    for (let i = 1; i <= n; i++) {
      const k = i / n, off = i === n ? 0 : (Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453 % 1) * 4;
      const qx = x0 + (x1 - x0) * k + nx * off, qy = y0 + (y1 - y0) * k + ny * off;
      const m = Math.max(Math.abs(qx - px), Math.abs(qy - py));
      for (let j = 0; j <= m; j++) ctx.fillRect(Math.round(px + (qx - px) * j / (m || 1)), Math.round(py + (qy - py) * j / (m || 1)), 1, 1);
      px = qx; py = qy;
    }
  }

  // ---------------------------------------------------------------- 연못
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
    f.sunk = true; f.sinkT = 0; f.fire = false; f.quakeDone = true;
    f.big = false; f.r = C.FARMER_R; f.m = 1;   // 양배추 공은 물에 빠지면 풀린다   // 물에 빠지면 땅울림도 없음
    f.x += (p.x - f.x) * 0.25; f.y += (p.y - f.y) * 0.25;
    for (const b of [f, ...run.enemies, ...run.animals]) b.vx = b.vy = 0;
    run.projectiles = []; run.spuds = [];
    run.hand = null;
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
    noteCatch(e);
    dropCoins(e.x, e.y - 6, e.def.boss ? G.COINS.boss : G.COINS.kill);
    addVfx('Magic/Water Splash', e.x, e.y - 3);
    floater('풍덩!', e.x, e.y - 12, 'gold');
    S.wind();
    if (e.def.explode) explode(e.x, e.y, 30, 2);
  }

  // 물리는 고정 걸음(PHYS_H 초, 늦춘 시간)으로 쌓아 가며 — 화면 빠르기(60·120Hz, 버벅임)와 상관없이 늘 같은 길을 가고,
  // 조준선(drawAimLine 이 같은 걸음·같은 식으로 미리 굴려 봄)과 맞는다. 구른 시간(rollT)도 걸음마다
  function physics(dt) {
    const h = C.PHYS_H;
    run.physAcc = (run.physAcc || 0) + dt;
    const SUB = Math.min(48, Math.floor(run.physAcc / h + 1e-6));
    run.physAcc -= SUB * h;
    const f = run.farmer;
    for (let s = 0; s < SUB; s++) {
      run.rollT += h;
      const es = solid(), cs = cows(), sh = sheeps(), cg = cages();
      pullStep(h);
      if (!f.tun) integrate(f, h);
      f.pvx = f.vx; f.pvy = f.vy;   // 부딪히기 전 빠르기 (알감자가 굴러 나갈 쪽)
      if (run.tunnels.length && !f.tun) tunnelEnter(f);
      for (const e of es) e.float ? floatStep(e, h) : integrate(e, h);
      for (const e of es) if (e.charge > 0) chargeStep(e, h);
      for (const c of cs) integrate(c, h);
      if (run.slopes.length) for (const b of [f, ...es.filter(e => !e.float), ...cs]) slopePush(b, h);
      if (run.streams.length) streamPush(f, h);
      for (const e of es) {
        if (f.skill === 'pierce') pierceHit(f, e);
        else collide(f, e, e.def.bouncy ? 1.25 : C.E_ENEMY, (imp, mx, my) => onFarmerHit(e, imp, mx, my));   // 슬라임은 통 튕겨 낸다
      }
      for (let i = 0; i < es.length; i++)
        for (let j = i + 1; j < es.length; j++)
          collide(es[i], es[j], C.E_ENEMY_ENEMY, (imp, mx, my) => onClash(es[i], es[j], imp, mx, my));
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        collide(f, c, 0.7, imp => onFarmerCow(c, imp));
        for (const e of es) collide(c, e, 0.8, (imp, mx, my) => onCowHit(c, e, imp, mx, my));
        for (let j = i + 1; j < cs.length; j++) collide(c, cs[j], 0.8, noop);
      }
      if (run.spuds.length) spudStep(h, es);
      // 움직이지 않는 것들: 바위, 양(범퍼), 닭장
      for (const m of [f, ...es, ...cs]) {
        for (const r of run.rocks) {
          if (r.gone) continue;
          if (r.keg) {   // 농부는 통을 뚫고 지나가며 터뜨리고, 몬스터·소는 튕기다가 세게 부딪히면 터뜨린다
            if (m === f) { if (run.phase === 'roll' && Math.hypot(f.x - r.x, f.y - r.y) < f.r + r.r) lightKeg(r, 0); }
            else collideStatic(m, r, C.E_WALL, imp => { if (imp >= C.KEG_HIT) lightKeg(r, 0.04); });
            continue;
          }
          if (r.hay) {   // 짚단: 마지막 한 칸을 농부가 세게 치면 부수며 뚫고 지나간다
            const dx = m.x - r.x, dy = m.y - r.y, d = Math.hypot(dx, dy);
            if (m === f && r.hp <= 1 && d < m.r + r.r && d > 0 && -(m.vx * dx + m.vy * dy) / d >= C.HAY_HIT) { breakHay(r, -(m.vx * dx + m.vy * dy) / d); continue; }
            collideStatic(m, r, C.E_WALL, imp => hitHay(r, m, imp), true);
            continue;
          }
          if (r.crystal) collideStatic(m, r, 1, imp => onCrystalHit(r, m, imp), true);
          else collideStatic(m, r, C.E_WALL, null, true);
        }
        for (const a of sh) collideStatic(m, a, C.E_SHEEP, imp => onSheepHit(a, m, imp));
        for (const a of cg) collideStatic(m, a, C.E_WALL, imp => onCageHit(a, m, imp));
      }

      // 연못: 적은 빠지면 즉사, 농부는 크게 느려짐
      for (const e of es) if (!e.dead && !e.def.noDrown && speedOf(e) > 4 && inPond(e)) drown(e);
      for (const e of es) if (e.def.pond && !e.dead && !e.under && speedOf(e) > 4 && (inPond(e, 4) || streamAt(e.x, e.y, 2))) toadHide(e);
      // 개울: 맞아서 들어온 몬스터는 떠내려가기 시작 (걸어 들어간 건 그냥 서 있다 — 빠르기 0)
      if (run.streams.length) for (const e of es) {
        if (e.dead || e.float || speedOf(e) <= 4) continue;
        const st = streamAt(e.x, e.y, 2);
        if (st && !e.def.noDrown) startFloat(e, st);
      }
      // 두더지: 나와 있으면 구멍에 박혀 안 밀리고, 땅속이면 농부가 흙더미 위로 그냥 지나간다
      for (const e of run.enemies) {
        if (e.dead || !e.def.burrow) continue;
        if (!e.under) { e.vx = e.vy = 0; continue; }
        const on = Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r;
        if (on && !e.over) { e.wobT = 0.4; addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 2, { front: false, alpha: 0.8 }); S.dig(0); }
        e.over = on;
      }
      // 농부: 연못에 들어가는 순간 풍덩 (마지막 한 방이 이미 들어갔으면 봐준다)
      if (!run.finisher) {
        const p = inPond(f, C.POND_SINK_IN);
        if (p) { if (speedOf(f) >= C.TEETER_SPEED) { sinkFarmer(p); return; } teeter(f, p); }
      }

      // 작물: 다 자란 걸 밟으면 바구니로 (왕 양배추면 몸이 큰 만큼 넓게)
      for (const c of run.crops.slice())
        if (c.stage >= 5 && Math.hypot(c.x - f.x, c.y - f.y) < Math.max(8, f.r + 2)) harvestCrop(c);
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
      if (!pr.dead) for (const k of run.rocks) if (k.keg && !k.lit && Math.hypot(k.x - pr.x, k.y - pr.y) < k.r + 3) { lightKeg(k, 0); pr.dead = true; break; }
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
    // 쿠션: 달아오른 만큼 금빛 불똥이 꼬리로 남는다
    if (f.cushion > 0 && sp > 30 && Math.random() < dt * (14 + f.cushion * 10)) spark(f.x, f.y - 2, CUSH_COL[f.cushion], 1, 20);
    // 왕 양배추: 구르는 동안 잎 부스러기가 튄다
    if (f.big && sp > 50 && Math.random() < dt * 30) spark(f.x, f.y + f.r - 2, Math.random() < 0.5 ? '#63c74d' : '#3e8948', 1, 25);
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
    if (f.tun) tunnelExit(f);   // 굴 안에서 시간이 다 되면 짝 구멍으로 꺼내 놓는다
    if (!f.quakeDone) { f.quakeDone = true; quake(f); run.stillT = 0; return; }   // 충격파로 날아간 적이 멈출 때까지 더 본다
    // 쥔 호박·해바라기·무가 아무것도 못 맞혔으면 멈춘 자리에서 터진다 (그냥 버려지지 않게)
    if (f.carry && !f.carryDone) { f.carryDone = true; cropBurst(G.CROPS[f.carry].power, f.x, f.y, null); run.stillT = 0; return; }
    for (const e of alive()) if (e.float) drown(e);   // 아직 떠내려가던 몬스터 (구른 시간이 다 됨)
    for (const b of [run.farmer, ...run.enemies, ...run.animals]) b.vx = b.vy = 0;
    if (run.streams.length) bankFarmer(f);
    swimAshore();
    f.fire = false; f.big = false; f.r = C.FARMER_R; f.m = 1; f.carry = null; f.cushion = 0;
    for (const pl of run.pulls) pl.t = C.PULL_T;   // 무 그림은 조금 더 남았다가 들어간다
    f.skill = null;
    run.projectiles = []; run.spuds = [];
    run.bestShot = Math.max(run.bestShot, run.shotCombo);
    if (run.shotCombo >= 6) run.score += run.shotCombo * 20;
    shotReward(f);
    setTimeout(() => ui.shot.classList.remove('show'), 700);

    if (goalDone()) return;

    if (run.extraShot) {   // 한 번 더 필살기: 적이 내려오지 않고 한 번 더
      run.extraShot = false;
      run.phase = 'aim';
      floater('한 번 더!', f.x, f.y - 16, 'gold');
      updateDock();
      return;
    }
    // 어질어질: 이번 차례에 방어선 쪽으로 밀려 내려와 다음 걸음에 방어선을 넘을 몬스터는 다음 몬스터 차례에 제자리
    // (쳐서 튕긴 게 곧장 서리하러 오지 않게). 밀려 내려왔어도 아직 멀면 그대로 — 다 멈추게 하면 판이 많이 쉬워졌다
    for (const e of alive())
      if (!e.def.burrow && !e.daze && e.turnY != null && e.y - e.turnY > C.DAZE_DROP && e.y + C.STEP * stepsOf(e) >= C.STEAL_Y) { e.daze = true; e.statusT = 0; }
    // 몬스터 차례: 골탕(불·찌릿·미끌)이 걸린 녀석이 있으면 먼저 그게 듣는 걸 보여 준다
    if (alive().some(hasStatus)) { startTick(); return; }
    startAdvance();
  }

  // 잘 쏜 한 발: 한 번에 여러 마리(3 HIT 부터), 쿠션으로 맞히기, 풍덩 → 멈춘 자리에서 보너스 코인이 쏟아져 아래 코인 칸으로
  function shotReward(f) {
    const n = run.shotCombo;
    const coins = Math.max(0, n - 2) * G.COINS.shotHit + ((run.shotCushions || 0) + (run.shotDrowns || 0)) * G.COINS.shotTrick;
    if (coins <= 0) return;
    const tier = n >= 8 ? 3 : n >= 5 ? 2 : 1;
    floater(`${['', '좋아!', '나이스!', '대박!'][tier]} +${coins}`, f.x, f.y - 18, `shotbonus t${tier}`);
    dropCoins(f.x, f.y - 6, coins);
    ring(f.x, f.y - 6, '#fee761', 10 + tier * 4);
    spark(f.x, f.y - 8, '#fee761', 6 + tier * 4, 60 + tier * 12);
    if (tier >= 2) addVfx('Pickups and UI/Item Glow', f.x, f.y - 8);
    if (tier === 3) { S.fever(); shake(3); } else S.milestone();
  }

  // 목표 달성? (이뤘으면 다음 단계로 넘기고 true)
  function goalDone() {
    if (run.goal === 'rescue' && run.cagesTotal > 0 && run.cagesBroken >= run.cagesTotal) { stageClear(); return true; }
    if (run.goal === 'boss' && run.boss && run.boss.dead) { stageClear(); return true; }
    const clearGoal = run.goal === 'clear' || run.goal === 'endless' || run.goal === 'boss';
    if (clearGoal && alive().length === 0) { waveClear(); return true; }
    return false;
  }

  function startAdvance() {
    const f = run.farmer;
    run.phase = 'advance';
    run.advT = 0;
    for (const e of alive()) {
      e.ax0 = e.ax1 = e.x; e.ay0 = e.y;
      if (e.frozen || e.daze) e.ay1 = e.y;                            // 찌릿·어질어질: 이번엔 못 움직인다
      else if (e.def.burrow && e.under) { e.ax1 = e.tx; e.ay1 = e.ty; }   // 땅속: 정해 둔 자리로 파고 간다
      else if (e.def.hop) { e.hopping = !!e.hopReady; e.ay1 = e.y + stepsOf(e) * C.STEP; e.hopReady = !e.hopReady; }   // 작은 두꺼비: 쉬고 · 두 칸 폴짝
      else if (e.def.pond) toadMove(e);                                // 두꺼비 대왕: 연못 ↔ 땅 위로 뛴다
      else e.ay1 = e.y + C.STEP * e.def.steps;                       // 나와 있는 두더지는 제자리에서 숨는다 (steps 0)
      e.facing = f.x >= e.x ? 1 : -1;
    }
    for (const e of run.enemies) e.over = false;
  }

  // 적 턴 뒤 같은 줄에 설 자리 (방어선 경고 화살표용). 찌릿한 녀석은 제자리
  // 이번 몬스터 차례에 내려올 칸 수 (작은 두꺼비는 웅크렸으면 2, 쉴 차례면 0)
  const stepsOf = e => e.def.hop ? (e.hopReady ? 2 : 0) : e.def.steps;
  const nextY = e => e.stun > 0 ? e.y : e.def.burrow ? (e.under ? e.ty : e.y) : e.y + C.STEP * stepsOf(e);

  // ---------------------------------------------------------------- 두더지
  // 땅속 턴 → 적 턴에 정해 둔 자리로 파고 가서 튀어나옴 → 땅 위 턴(이때만 맞는다) → 적 턴에 제자리에서 숨음 → …
  // 다음에 나올 자리는 숨는 순간 정하고, 땅속 턴 동안 그 자리 흙이 들썩여서 미리 보여 준다.
  // 갈 곳: 아래쪽 가까운 작물 옆. 없으면 곧장 두 칸 아래.
  function moleTarget(e) {
    // 대장은 몸이 커서 넓게 비우고, 한 번에 한 칸만 내려온다
    const big = e.r > 6, reach = big ? 1 : 3, down = big ? 1 : 2, pad = e.r + 2, gap = big ? 12 : 6;
    const others = run.enemies.filter(o => o !== e && !o.dead).map(o => (o.under && o.tx != null ? { x: o.tx, y: o.ty, r: o.r } : o));
    const free = (x, y) => x > C.L + pad && x < C.R - pad && y > C.T + 10 + (big ? 10 : 0) &&
      !run.ponds.some(p => Math.hypot(p.x - x, p.y - y) < p.r + e.r + 1) && !streamAt(x, y, -e.r) &&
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
    run.result = { win: true, stage: run.stageIdx, stars, n, conds, skills: rec.skills, coins, score: run.score, newMons: run.newMons.slice(), newCrops: run.newCrops.slice(),
                   kept: livesLeft(), lives: C.LIFE_XS.length };
    // 클리어 도장: 크게 떨어져 쾅 찍힌다 (찍히는 순간 흔들림·소리는 update 의 stampT)
    ui.stamp.classList.remove('go'); void ui.stamp.offsetWidth; ui.stamp.classList.add('go');
    run.stampT = 0.22;
    addVfx('Pickups and UI/Level Up', run.farmer.x, run.farmer.y - 10);
    S.fever();
    ui.boss.classList.add('hidden');
    updateHud(true);
  }

  // 방어선을 넘은 몬스터: 가까운 호박으로 뛰어가 머리에 이고 옆으로 달아난다 (호박이 곧 목숨이라는 걸 눈으로)
  function steal(e) {
    e.dead = true; e.stolen = true;
    let n = e.def.boss ? 3 : 1, first = null;
    while (n-- > 0) {
      const l = stealTarget(e);
      if (!l) break;
      l.alive = false; l.stolenT = 0;
      run.livesLost++;
      if (!first) { first = l; l.stolenT = null; }   // 첫 호박은 도둑이 들고 간다 (위로 사라지는 그림 대신)
      else addVfx('Smoke and Dust/Smoke Puff', l.x, l.y - 4);
    }
    if (first) {
      const th = Object.assign({}, e, { dead: false, stolen: false, hurtT: 0, under: false, introY: 0, introHide: false, frozen: false, stun: 0, wobT: 0,
                                        hopping: false, hopReady: false, jumpOut: false, jumpHome: false, popT: 9 });
      run.thieves.push({ e: th, x0: e.x, y0: Math.min(e.y, first.y - 14), lx: first.x, ly: first.y, t: 0, got: false,
                         dir: first.x < 72 ? -1 : first.x > 72 ? 1 : (e.x < 72 ? -1 : 1) });
    }
    addVfx('Hit Sparks/Punch Impact', e.x, e.y - 6);
    floater('서리 성공~', e.x, e.y - 14, 'miss');
    flashRed(); shake(4); S.hurt();
  }

  // 이 몬스터가 넘어가면 가져갈 호박 (가장 가까운 것)
  const stealTarget = e => run.lives.filter(o => o.alive).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0] || null;

  // 호박 도둑: 0.25초 호박 자리로 뛰어가서 → 머리에 이고 옆 울타리 밖으로 뛰어간다
  const THIEF = { hop: 0.25, run: 85 };
  function updateThieves(dt) {
    for (const th of run.thieves) {
      th.t += dt;
      const e = th.e;
      if (th.t < THIEF.hop) {
        const k = th.t / THIEF.hop;
        e.x = th.x0 + (th.lx - th.x0) * k; e.y = th.y0 + (th.ly - 4 - th.y0) * k - Math.sin(k * Math.PI) * 6;
        e.facing = th.lx >= th.x0 ? 1 : -1;
        continue;
      }
      if (!th.got) { th.got = true; addVfx('Smoke and Dust/Dirt Kick', th.lx, th.ly + 2, { alpha: 0.9 }); S.pop(); }
      e.facing = th.dir;
      e.x = th.lx + th.dir * (th.t - THIEF.hop) * THIEF.run;
      e.y = th.ly - 4 - Math.abs(Math.sin((th.t - THIEF.hop) * 18)) * 2;
    }
    run.thieves = run.thieves.filter(th => th.e.x > C.L - 40 && th.e.x < C.R + 40);
  }
  function drawThieves() {
    for (const th of run.thieves) {
      const e = th.e, sc = e.def.scale || 1;
      let headY;
      if (e.def.art) headY = drawArtBody(e);
      else {
        const sh = A.sheets[e.def.sheet][e.def.tint || 'none'].walk;
        drawChar(sh.img, Math.floor(th.t * 14) % sh.n, e.x, e.y + 6 * sc, e.facing < 0, null, sc);
        headY = Math.round(e.y - 13 * sc);
      }
      if (!th.got) continue;
      const im = A.img['crop.pumpkin.5'];
      ctx.drawImage(im, Math.round(e.x - im.width / 2), Math.round((headY || e.y - 12) - im.height + 3));
    }
  }

  function reviveLife() {
    const l = run.lives.find(o => !o.alive);
    if (!l) return;
    l.alive = true; l.t = 0; l.stolenT = null;
    addVfx('Pickups and UI/Level Up', l.x, l.y - 8);
    floater('호박 되찾기!', l.x, l.y - 14, 'good');
  }

  // 두목: 양옆에 부하 둘
  // ---------------------------------------------------------------- 독버섯
  // 몬스터 차례 끝에: 아기 버섯은 자라고(SPROUT_GROW 차례 뒤 독버섯), 독버섯은 두 차례마다 곁 빈자리에 아기 버섯을 틔운다.
  // 다음 차례에 틔울 독버섯은 갓에서 포자가 피어오른다 (updateSpores)
  const shroomCount = () => alive().filter(e => e.def.spore || e.def.grow).length;
  function sporeTurn() {
    for (const e of alive()) if (e.def.grow && (e.age = (e.age || 0) + 1) >= C.SPROUT_GROW) growSprout(e);
    for (const e of alive()) {
      if (!e.def.spore) continue;
      e.sporeN = (e.sporeN || 0) + 1;
      if (e.sporeN % 2 || shroomCount() >= C.SHROOM_MAX) continue;
      const at = sporeSpot(e);
      if (at) plantSprout(e, at);
    }
  }
  function sporeSpot(e) {
    const D = 15, offs = [[-D, 0], [D, 0], [0, -D], [-11, -11], [11, -11], [-11, 11], [11, 11], [0, D]];
    for (let i = offs.length - 1; i > 0; i--) { const j = run.rng.int(0, i); [offs[i], offs[j]] = [offs[j], offs[i]]; }
    const R = DEFS.sprout.r;
    for (const [dx, dy] of offs) {
      const x = e.x + dx, y = e.y + dy;
      if (x < C.L + R + 2 || x > C.R - R - 2 || y < C.T + 8 || y > C.STEAL_Y - 30) continue;
      if (inPond({ x, y }, -R - 2) || streamAt(x, y, -R - 3)) continue;
      if ([...alive(), ...run.rocks.filter(o => !o.gone), ...run.animals.filter(a => !a.broken), run.farmer]
        .some(o => Math.hypot(o.x - x, o.y - y) < o.r + R + 2)) continue;
      if (run.tunnels.some(t => [t.a, t.b].some(o => Math.hypot(o.x - x, o.y - y) < 10))) continue;
      return { x, y };
    }
    return null;
  }
  function plantSprout(e, at) {
    const s2 = makeEnemy({ type: 'sprout', x: at.x, y: at.y });
    s2.popT = 0; s2.turnY = at.y;
    run.enemies.push(s2);
    addVfx('Smoke and Dust/Dirt Kick', at.x, at.y, { alpha: 0.8 });
    for (let k = 0; k < 7; k++) spark(e.x + (at.x - e.x) * k / 6, e.y - 8 + (at.y - e.y) * k / 6, k % 2 ? '#ead4aa' : '#f6757a', 1, 18);
    S.pop();
  }
  function growSprout(e) {
    const d = DEFS.toadstool;
    e.type = 'toadstool'; e.def = d; e.r = d.r; e.m = d.mass;
    e.hp = e.maxHp = d.hp; e.age = 0; e.sporeN = 0; e.popT = 0;
    addVfx('Smoke and Dust/Dirt Kick', e.x, e.y + 1, { alpha: 0.8 });
    spark(e.x, e.y - 8, '#f6757a', 5, 30);
    S.pop();
  }
  // 다음 몬스터 차례에 아기 버섯을 틔울 독버섯: 갓 위로 포자가 톡톡
  function updateSpores(dt) {
    if (run.phase !== 'aim' || shroomCount() >= C.SHROOM_MAX) return;
    for (const e of alive()) {
      if (!e.def.spore || (e.sporeN || 0) % 2 !== 1 || Math.random() > dt * 9) continue;
      spark(e.x + (Math.random() - 0.5) * 10, e.y - 12, Math.random() < 0.5 ? '#ead4aa' : '#f6757a', 1, 14);
    }
  }

  // ---------------------------------------------------------------- 두꺼비 대왕
  // 연못(home)에 숨어서 시작한다. plan = 다음에 떨어질 자리 (연못 속 차례에 그림자로 보인다)
  function toadHome(b) {
    let home = run.ponds.slice().sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
    if (!home || Math.hypot(home.x - b.x, home.y - b.y) > home.r + 20) { home = { x: b.x, y: b.y, r: 15 }; run.ponds.push(home); }
    b.home = home; b.x = home.x; b.y = home.y; b.under = true; b.landN = 0;
    toadPlan(b);
  }
  // 떨어질 자리: 연못·개울·바위를 비키고 농부와는 떨어지게, 농부 쪽 줄이면서 몬스터 곁(쿵에 밀려나게)을 좋아한다
  function toadPlan(b) {
    const f = run.farmer, others = alive().filter(o => o !== b && !o.under);
    let best = null, bs = -1e9;
    for (let x = C.L + 16; x <= C.R - 16; x += 8) for (let y = 70; y <= 150; y += 8) {
      if (run.ponds.some(p => Math.hypot(p.x - x, p.y - y) < p.r + 14) || streamAt(x, y, -15)) continue;
      if ([...run.rocks.filter(o => !o.gone), ...run.animals.filter(a => !a.broken)].some(o => Math.hypot(o.x - x, o.y - y) < o.r + 13)) continue;
      if (Math.hypot(f.x - x, f.y - y) < 40 || others.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 12)) continue;
      const near = others.filter(o => Math.hypot(o.x - x, o.y - y) < C.TOAD_LAND_R + o.r).length;
      const sc = near * 10 - Math.abs(x - f.x) * 0.3 - Math.abs(y - 110) * 0.1 + run.rng.range(0, 4);
      if (sc > bs) { bs = sc; best = { x, y }; }
    }
    b.plan = best || { x: 72, y: 110 };
    b.tx = b.plan.x; b.ty = b.plan.y;   // (땅속 두더지처럼 '다음에 나올 자리' — 테스트 봇이 노릴 곳)
  }
  // 몬스터 차례 시작: 연못 속이면 그림자 자리로 뛰어오르고, 땅 위 TOAD_UP 차례가 지났으면 연못으로 돌아간다
  function toadMove(b) {
    b.jumpOut = b.jumpHome = false;
    if (b.under && b.plan) { b.ax1 = b.plan.x; b.ay1 = b.plan.y; b.jumpOut = true; S.whiff(); }
    else if (!b.under && b.landN >= C.TOAD_UP) { b.ax1 = b.home.x; b.ay1 = b.home.y; b.jumpHome = true; S.whiff(); }
    else b.ay1 = b.y;
  }
  function toadAfter(b) {
    if (b.jumpOut) toadLand(b);
    else if (b.jumpHome) toadSplash(b, false);
    else if (!b.under) b.landN++;
    b.jumpOut = b.jumpHome = false;
  }
  // 쿵: 둘레 몬스터를 밀어낸다 — 개울·연못으로 밀린 녀석은 풍덩
  function toadLand(b) {
    b.under = false; b.landN = 0; b.plan = null; b.tx = b.ty = null;
    addVfx('Explosions/Shockwave', b.x, b.y + 6);
    addVfx('Smoke and Dust/Dust Cloud', b.x - 12, b.y + 8, { front: false });
    addVfx('Smoke and Dust/Dust Cloud', b.x + 12, b.y + 8, { front: false });
    floater('쿵!', b.x, b.y - 30, 'boom');
    shake(5); hitstop(0.08); S.heavy();
    for (const o of alive()) {
      if (o === b || o.under) continue;
      const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy), R = C.TOAD_LAND_R + o.r;
      if (d >= R) continue;
      const ux = d ? dx / d : 0, uy = d ? dy / d : 1, push = Math.max(C.TOAD_SHOVE, R - d + 2);
      o.x = Math.max(C.L + o.r, Math.min(C.R - o.r, o.x + ux * push));
      o.y = Math.max(C.T + o.r, Math.min(C.STEAL_Y - o.r - 2, o.y + uy * push));
      o.hurtT = Math.max(o.hurtT, 0.15);
      addVfx('Smoke and Dust/Landing Dust', o.x, o.y + 3, { front: false, alpha: 0.7 });
      if (!o.def.noDrown && (streamAt(o.x, o.y, 1) || inPond(o))) sinkWalker(o);
    }
    const f = run.farmer, fd = Math.hypot(f.x - b.x, f.y - b.y), fR = b.r + f.r + 2;
    if (fd < fR) {   // 농부는 다치지 않고 비켜 선다
      const ux = fd ? (f.x - b.x) / fd : 0, uy = fd ? (f.y - b.y) / fd : 1;
      f.x = Math.max(C.L + f.r, Math.min(C.R - f.r, b.x + ux * fR)); f.y = Math.max(C.T + f.r, Math.min(C.B - f.r, b.y + uy * fR));
      if (run.streams.length) bankFarmer(f);
    }
    resolveOverlaps();
  }
  // 연못으로 돌아간다 (제 차례에 뛰어 들어가거나, 연못·개울로 밀려서). 돌아갈 때마다 작은 두꺼비를 부른다
  function toadSplash(b, pushed) {
    if (pushed) addVfx('Magic/Water Splash', b.x, b.y - 3);
    b.x = b.home.x; b.y = b.home.y; b.vx = b.vy = 0;
    b.under = true; b.landN = 0;
    addVfx('Magic/Water Splash', b.x, b.y - 2);
    addVfx('Magic/Water Splash', b.x - 8, b.y, { alpha: 0.8 });
    addVfx('Magic/Water Splash', b.x + 8, b.y, { alpha: 0.8 });
    S.wind();
    toadPlan(b);
    toadCall(b);
  }
  function toadHide(b) {
    floater('첨벙!', b.x, b.y - 26, 'miss');
    toadSplash(b, true);
  }
  function toadCall(b) {
    if (alive().filter(e => e.type === 'toadlet').length >= C.TOAD_MINIONS) return;
    // 연못 가장자리에서 조금 떨어진 판 가운데 쪽 — 연못에 붙어 있으면 작은 두꺼비를 친 농부가 그대로 연못에 빠진다
    const h = b.home, R = DEFS.toadlet.r, side = h.x < 72 ? 1 : -1;
    for (const [dx, dy] of [[14, 14], [26, 8], [2, 22], [30, 22], [-12, 20]]) {
      const x = Math.max(C.L + R + 2, Math.min(C.R - R - 2, h.x + side * dx)), y = h.y + h.r + R + dy;
      if (run.ponds.some(p => Math.hypot(p.x - x, p.y - y) < p.r + R + 8)) continue;
      if (alive().some(o => !o.under && Math.hypot(o.x - x, o.y - y) < o.r + R + 2) || streamAt(x, y, -R - 2)) continue;
      const t = makeEnemy({ type: 'toadlet', x, y });
      t.popT = 0; t.turnY = y;
      run.enemies.push(t);
      addVfx('Magic/Water Splash', x, y - 2, { alpha: 0.85 });
      floater('개굴!', b.x, b.y - 22, 'boom');
      S.newEnemy();
      return;
    }
  }
  // 연못 속 대왕: 떨어질 자리에 그림자 (커졌다 작아졌다)
  function drawToadMarks() {
    for (const b of alive()) {
      if (!b.def.pond || !b.under || !b.plan || b.introHide || run.phase === 'advance') continue;
      // 둥근 그림자(가로로 납작한 타원)가 숨 쉬듯 커졌다 작아졌다 + 가장자리 점선 고리
      const k = 0.8 + 0.2 * Math.sin(time * 5), rx = Math.round(15 * k), ry = Math.max(3, Math.round(6 * k));
      const cx = Math.round(b.plan.x), cy = Math.round(b.plan.y + 8);
      ctx.fillStyle = 'rgba(24,20,37,0.3)';
      for (let dy = -ry; dy <= ry; dy++) {
        const hw = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
        ctx.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
      }
      ctx.fillStyle = 'rgba(24,20,37,0.45)';
      for (let a = 0; a < 16; a++) {
        if ((a + Math.floor(time * 6)) % 2) continue;
        const t = a / 16 * Math.PI * 2;
        ctx.fillRect(Math.round(cx + Math.cos(t) * (rx + 2)), Math.round(cy + Math.sin(t) * (ry + 2)), 2, 1);
      }
    }
  }
  // 두꺼비 대왕: 연못 속(눈·왕관만, 물결) · 뛰는 중(뛰는 그림, 포물선, 땅에 그림자) · 땅 위(앉은 그림)
  function drawToad(e) {
    const T = A.monsters.toad, foot = Math.round(e.y + e.r);
    const jumping = run.phase === 'advance' && (e.jumpOut || e.jumpHome);
    if (e.under && !jumping && !e.dead) {
      const im = T.idle.im, show = 10, bob = Math.floor(time * 2 + e.id) % 2;
      const y0 = Math.round(e.y + 3 - show + bob);
      ctx.drawImage(im, 0, 0, im.width, show, Math.round(e.x - im.width / 2), y0, im.width, show);
      ctx.fillStyle = '#b6ecff';
      ctx.fillRect(Math.round(e.x - im.width / 2) - 2, y0 + show, 6, 1); ctx.fillRect(Math.round(e.x + im.width / 2) - 4, y0 + show, 6, 1);
      return y0 - 1;
    }
    let im = T.idle, w = im.im.width, h = im.im.height, lift = 0, alpha = 1;
    if (jumping) {
      const u = Math.min(1, run.advT / C.ADVANCE_TIME);
      im = T.jump; w = im.im.width; h = im.im.height; lift = Math.round(Math.sin(u * Math.PI) * 26);
    } else if (e.dead) {
      const k = Math.min(1, e.deathT / 0.35);
      h = Math.max(2, Math.round(h * (1 - k * 0.6))); w += Math.round(k * 6); alpha = Math.max(0, 1 - e.deathT / 0.9);
    } else if (e.hurtT > 0) { w += 4; h -= 3; }
    else if (Math.floor(e.animT * 1.6) % 2) { w += 2; h -= 1; }
    if (!e.dead) {
      ctx.fillStyle = 'rgba(40,25,10,0.3)';
      const sw = lift > 8 ? 16 : 26;
      ctx.fillRect(Math.round(e.x - sw / 2), foot - 1, sw, 2);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(e.hurtT > 0.12 && !e.dead ? im.flash : im.im, Math.round(e.x - w / 2), foot - h - lift, w, h);
    ctx.globalAlpha = 1;
    return foot - h - lift - 1;
  }

  // 연못에 밀려 들어간 작은 두꺼비는 헤엄쳐 판 가운데 쪽 물가로 나온다 (연못 한복판에 남아 농부를 꾀지 않게)
  function swimAshore() {
    let moved = false;
    for (const e of alive()) {
      if (!e.def.hop || e.under) continue;
      const p = inPond(e, -e.r);
      if (!p) continue;
      let dx = 72 - p.x, dy = 150 - p.y;
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      addVfx('Magic/Water Splash', e.x, e.y - 2, { alpha: 0.8 });
      e.x = Math.max(C.L + e.r, Math.min(C.R - e.r, p.x + dx * (p.r + e.r + 3)));
      e.y = Math.max(C.T + e.r, Math.min(C.STEAL_Y - e.r - 2, p.y + dy * (p.r + e.r + 3)));
      e.popT = 0; moved = true;
    }
    if (moved) resolveOverlaps();
  }

  // ---------------------------------------------------------------- 작은 두꺼비
  // 쓰러지며 물을 뿜는다: 둘레 몬스터를 다치지 않게 바깥으로 민다 — 개울 쪽이면 떠내려가고, 울타리·바위 쪽이면 벽꿍
  function squirt(x, y) {
    addVfx('Magic/Water Splash', x, y - 3);
    for (const a of [0.5, 2.6, 4.7]) addVfx('Magic/Water Splash', x + Math.cos(a) * 9, y + Math.sin(a) * 6, { alpha: 0.75 });
    ring(x, y - 1, '#2ce8f5', C.SQUIRT_R);
    spark(x, y - 2, '#b6ecff', 12, 80);
    floater('쏴아!', x, y - 14, 'gold');
    S.wind();
    if (run.phase !== 'roll') return;   // 밀린 몸은 구르는 동안에만 움직인다
    for (const o of [...solid(), ...cows()]) {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d > C.SQUIRT_R + o.r) continue;
      const v = Math.min(C.MAX_SPEED, C.SQUIRT_PUSH / o.m * (1 - 0.35 * d / (C.SQUIRT_R + o.r)));
      o.vx += (d ? dx / d : 0) * v; o.vy += (d ? dy / d : -1) * v;
    }
  }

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
      const x = C.PL + 16 + (C.PR - C.PL - 32) * (n === 1 ? 0.5 : i / (n - 1)) + run.rng.range(-5, 5);
      const y = C.PT + 12 + run.rng.range(0, 10);
      run.enemies.push(makeEnemy({ type: types[i], x, y }));
      addVfx('Smoke and Dust/Smoke Puff', x, y - 2);
    }
    S.newEnemy();
  }

  function afterAdvance() {
    run.turn++;
    for (const e of alive()) if (e.def.pond) toadAfter(e);
    for (const e of alive()) if (e.def.burrow && !e.frozen && !e.yank) e.under ? molePop(e) : moleDive(e);   // 무에 뽑힌 두더지는 이번엔 못 숨는다
    for (const e of alive()) if (e.y >= C.STEAL_Y) steal(e);
    const bossFrozen = run.boss && run.boss.frozen;
    for (const e of run.enemies) { e.frozen = false; e.yank = false; e.daze = false; e.turnY = e.y; e.hopping = false; }
    sporeTurn();
    // 작물 성장 (+ 가끔 새로 심기)
    for (const c of run.crops) {
      if (c.stage < 5) {
        c.stage++;
        if (c.stage === 5) addVfx('Pickups and UI/Item Glow', c.x, c.y - 6, { alpha: 0.9 });
      }
    }
    if (run.crops.length < 8 && run.rng.chance(0.45)) {
      for (let t = 0; t < 20; t++) {
        const x = run.rng.range(C.PL + 10, C.PR - 10), y = run.rng.range(60, 205);
        const ok = [...run.crops, ...run.rocks, ...run.ponds.map(p => ({ x: p.x, y: p.y, r: p.r + 4 })), ...alive(), run.farmer, ...run.animals,
                    ...run.tunnels.flatMap(t => [t.a, t.b]).map(o => ({ x: o.x, y: o.y, r: 8 }))]
          .every(o => Math.hypot(o.x - x, o.y - y) > (o.r || 6) + 10) && !run.streams.some(st => Math.abs(st.y - y) < st.hw + 8);
        if (ok) { run.crops.push({ x, y, type: run.rng.pick((run.stage && run.stage.cropTypes) || G.cropPool(run.stage && run.stage.ch)), stage: 0 }); break; }
      }
    }
    if (run.boss && !run.boss.dead && !bossFrozen && !run.boss.def.pond && run.turn % C.BOSS_SUMMON_EVERY === 0) summon(run.boss);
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
    run.result = { win: false, stage: run.stageIdx, score: run.score, coins, conds: starStates(false), newMons: run.newMons.slice(), newCrops: run.newCrops.slice() };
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
    if (run.slowT > 0) { run.slowT -= dt; dt *= 0.3; }   // 마지막 한 방·한 발에 셋 이상 슬로모션
    if (aim && aim.tierT > 0) aim.tierT -= dt;
    updateCoins(dt);
    updateCropFx(dt);
    updateThieves(dt);
    updateStars(dt);
    for (const pl of run.pulls) pl.vt = (pl.vt || 0) + dt;
    run.pulls = run.pulls.filter(pl => pl.vt < C.PULL_T + 0.7);
    if (run.hitstop > 0) { run.hitstop -= dt; return; }
    updateParts(dt);
    updateKegs(dt);
    updateSpores(dt);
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
      e.bumpCD = Math.max(0, (e.bumpCD || 0) - dt * pace);
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.wobT = Math.max(0, e.wobT - dt);
      if (e.popT < 1) e.popT += dt;
      if (e.alertT > 0) e.alertT -= dt;
      if (e.dead) e.deathT += dt;
      e.statusT = (e.statusT || 0) + dt;
      // 불붙은 몬스터: 몸에서 작은 불꽃이 피어오른다
      if (e.burn > 0 && !e.dead && (e.fxT = (e.fxT || 0) - dt) <= 0) {
        e.fxT = 0.18 + Math.random() * 0.1;
        spark(e.x + (Math.random() - 0.5) * 8, e.y - 6 - (e.def.boss ? 8 : 0), Math.random() < 0.5 ? '#f77622' : '#feae34', 1, 18);
      }
    }
    run.enemies = run.enemies.filter(e => !(e.dead && (e.deathT > 0.9 || e.drowned || e.stolen || e.split || (e.fled && e.deathT > 0.1))));
    for (const a of run.animals) {
      a.animT += dt;
      a.hitT = Math.max(0, a.hitT - dt);
      a.hitCD = Math.max(0, a.hitCD - dt * pace);
      a.mooT -= dt;
    }
    for (const c of run.chickens) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy *= 0.96; }
    run.chickens = run.chickens.filter(c => c.x > -Frame.bx - 20 && c.x < C.W + Frame.bx + 20);   // 화면 밖으로 달아나면
    for (const l of run.lives) { l.t += dt; if (l.stolenT != null) l.stolenT += dt; }

    switch (run.phase) {
      case 'ready': updateReady(dt); break;
      case 'intro': updateBossIntro(dt); break;
      case 'go': updateGo(dt); break;
      case 'roll': {
        dt *= pace;   // 구르는 동안의 시간은 모두 늦춘 시간
        physics(dt);
        const f = run.farmer;
        if (run.phase !== 'roll') break;   // 연못에 빠짐
        if (f.tun && (f.tun.t -= dt) <= 0) tunnelExit(f);
        if (!f.quakeDone && !f.tun && run.rollT > 0.15 && speedOf(f) < 45) { f.quakeDone = true; quake(f); }
        for (const pl of run.pulls) pl.t += dt;
        const moving = speedOf(f) > C.STOP_SPEED || alive().some(e => speedOf(e) > C.STOP_SPEED) ||
          cows().some(c => speedOf(c) > C.STOP_SPEED) || run.projectiles.length > 0 || run.spuds.length > 0 || run.pulls.some(pl => pl.t < C.PULL_T) ||
          run.rocks.some(k => k.lit) || !!f.tun;
        run.stillT = moving ? 0 : run.stillT + dt;
        if (run.stillT > 0.2 || run.rollT > C.MAX_ROLL_TIME || (run.finisher && run.slowT <= 0)) endShot();
        break;
      }
      case 'tick':   // 골탕이 듣는 걸 보여 주는 동안 (불에 마지막 몬스터가 쓰러지면 슬로모션이 끝날 때까지)
        run.tickT += dt;
        if (run.tickT >= C.TICK_TIME && run.slowT <= 0 && !goalDone()) startAdvance();
        break;
      case 'advance': {
        run.advT += dt;
        const u = Math.min(1, run.advT / C.ADVANCE_TIME);
        const k = u * u * (3 - 2 * u);
        for (const e of alive()) {
          e.x = e.ax0 + (e.ax1 - e.ax0) * k;
          e.y = e.ay0 + (e.ay1 - e.ay0) * k;
          if (!e.def.noDrown && !e.under && !(e.hopping && u < 1) && inPond(e)) { sinkWalker(e); continue; }   // 뛰는 두꺼비는 내려앉을 때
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

    // 처음으로 다음 차례에 방어선을 넘을 몬스터가 생기면: 방어선 위에 '호박을 지켜라!' 한 번 (그 뒤로는 깜빡임·떨림만)
    if (run.phase === 'aim' && !ui.goCall.className && !G.Save.tut('guard') && dangerLives().size) {
      G.Save.setTut('guard');
      floater('호박을 지켜라!', 72, C.STEAL_Y - 6, 'guard');
      S.newEnemy();
    }
    // 처음 바구니에 작물이 담기면 손이 그 칸을, 필살기 게이지가 처음 다 차면 농부 칸을 톡톡 (글 없음)
    if (run.phase === 'aim' && !aim && (!run.hand || run.hand.soft)) {
      const ci = run.basket.findIndex(it => it.in);
      if (ci >= 0 && run.pick < 0 && !G.Save.tut('crop')) run.hand = { mode: 'tap', el: ui.basket.children[ci], soft: true };
      else if (!run.tutSkill && !G.Save.tut('skill') && run.farmer.gauge >= 100 && !run.farmer.armed) {
        run.tutSkill = true;
        run.hand = { mode: 'tap', el: ui.dockBtn };
      }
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

  // 풍년을 쥐고 조준하면: 덜 자란 작물 위에 다 자란 모습이 아른아른 (미리보기)
  const bloomPreview = () => run.phase === 'aim' && run.farmer.armed && run.farmer.skillKey === 'bloom';
  function drawCrops() {
    const bp = bloomPreview();
    for (const c of run.crops) {
      ctx.drawImage(A.img.soil, Math.round(c.x - 8), Math.round(c.y - 4));
      const im = A.img[`crop.${c.type}.${c.stage}`];
      const ready = c.stage >= 5;
      const bob = ready ? Math.round(Math.sin(time * 6 + c.x) * 0.8) : 0;
      ctx.drawImage(im, Math.round(c.x - im.width / 2), Math.round(c.y + 5 - im.height + bob));
      if (bp && !ready) {
        const rip = A.img[`crop.${c.type}.5`];
        ctx.globalAlpha = 0.45 + 0.3 * Math.sin(time * 6);
        ctx.drawImage(rip, Math.round(c.x - rip.width / 2), Math.round(c.y + 5 - rip.height));
        ctx.globalAlpha = 1;
      }
      if (ready) {
        const gf = Math.floor(time * 10 + c.x) % 6;
        ctx.drawImage(A.img.glint, gf * 7, 0, 7, 7, Math.round(c.x + 1), Math.round(c.y - im.height + 1), 7, 7);
      }
    }
  }

  // 목숨 호박 3개
  // 다음 몬스터 차례에 방어선을 넘을 몬스터가 있으면: 방어선이 빨갛게 깜빡이고, 가져갈 호박이 부들부들 떤다
  function dangerLives() {
    const set = new Set();
    if (run.phase !== 'aim') return set;
    for (const e of alive()) {
      if (nextY(e) < C.STEAL_Y) continue;
      const near = run.lives.filter(o => o.alive).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x));   // steal() 과 같은 순서
      for (const l of near.slice(0, e.def.boss ? 3 : 1)) set.add(l);
    }
    return set;
  }
  function drawLives() {
    const im = A.img['crop.pumpkin.5'];
    const danger = dangerLives();
    if (danger.size && Math.floor(time * 4) % 2 === 0) {
      ctx.fillStyle = '#ff3b30';
      for (let gx = C.L; gx < C.R; gx += 6) ctx.fillRect(gx, C.STEAL_Y, 3, 1);
      ctx.fillStyle = 'rgba(255,59,48,0.35)';
      ctx.fillRect(C.L, C.STEAL_Y - 1, C.R - C.L, 1); ctx.fillRect(C.L, C.STEAL_Y + 1, C.R - C.L, 1);
    }
    for (const l of run.lives) {
      ctx.drawImage(A.img.soil, Math.round(l.x - 8), Math.round(l.y - 4));
      if (l.alive) {
        const pop = l.t < 0.3 ? 0.4 + 0.6 * (l.t / 0.3) : 1;
        const bob = Math.round(Math.sin(time * 2 + l.x) * 0.5);
        const jx = danger.has(l) ? (Math.floor(time * 16) % 2 ? 1 : -1) : 0;
        ctx.save();
        ctx.translate(Math.round(l.x) + jx, Math.round(l.y + 5 + bob));
        ctx.scale(pop, pop);
        ctx.drawImage(im, -Math.round(im.width / 2), -im.height);
        ctx.restore();
      } else if (bloomPreview() && l === run.lives.find(o => !o.alive)) {   // 풍년: 되찾을 호박이 아른아른
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 6);
        ctx.drawImage(im, Math.round(l.x - im.width / 2), Math.round(l.y + 5 - im.height));
        ctx.globalAlpha = 1;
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
    else if (e.charge > 0) { anim = 'run'; fps = 22; }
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

  // 3장 직접 찍은 몬스터 (독버섯·아기 버섯·작은 두꺼비). 발밑 기준, 맞으면 하얗게 번쩍·납작, 걸을 땐 통통.
  // 작은 두꺼비는 다음 차례에 뛸 참이면 웅크리고(조금 낮고 넓게 + 들썩), 뛸 때는 뛰는 그림으로 포물선
  function drawArt(e) {
    const M = A.monsters, adv = run.phase === 'advance' && !e.frozen && !e.daze, hopNow = e.def.hop && e.hopping && adv;
    const set = e.def.art === 'mushroom' ? M.mushroom.adult : e.def.art === 'mushroomBaby' ? (e.id % 2 ? M.mushroom.baby : M.mushroom.babyB)
      : hopNow ? M.toadlet.hop : M.toadlet.idle;
    const im = set.im, foot = Math.round(e.y + e.r);
    let w = im.width, h = im.height, lift = 0, alpha = 1;
    if (e.dead) {
      const k = Math.min(1, e.deathT / 0.35);
      h = Math.max(2, Math.round(h * (1 - k * 0.6))); w += Math.round(k * 4); alpha = Math.max(0, 1 - e.deathT / 0.9);
    } else if (e.hurtT > 0) { w += 3; h -= 2; }
    else if (e.popT < 0.35) {   // 막 돋았다·막 자랐다: 땅에서 쑥
      const k = e.popT / 0.35, sp = springBack(k, 0.3);
      w = Math.max(1, Math.round(w * Math.min(1, k * 1.4) * (2 - sp))); h = Math.max(1, Math.round(h * Math.min(1, k * 1.2) * sp));
    } else if (adv) {
      const u = Math.min(1, run.advT / C.ADVANCE_TIME);
      if (hopNow) lift = Math.round(Math.sin(u * Math.PI) * 16);
      else if (e.def.steps) { lift = Math.round(Math.abs(Math.sin(u * Math.PI * 2)) * 2); if (lift) { w -= 1; h += 1; } }
    } else if (e.def.hop && e.hopReady) { w += 2; h -= 2; lift = Math.floor(e.animT * 7 + e.id) % 3 === 0 ? 1 : 0; }
    else if (Math.floor(e.animT * 2.2 + e.id) % 2) { w += 2; h -= 1; }
    if (!e.dead) {
      const sw = Math.max(4, Math.round(im.width * 0.7) - (lift > 4 ? 4 : 0));
      ctx.fillStyle = 'rgba(40,25,10,0.28)';
      ctx.fillRect(Math.round(e.x - sw / 2), foot - 1, sw, 2);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(e.hurtT > 0.12 && !e.dead ? set.flash : im, Math.round(e.x - w / 2), foot - h - lift, w, h);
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

  // 두목 등장 중: 숨김(땅속) 또는 하늘에서 떨어지는 중 (그림자가 땅에서 점점 커진다)
  function drawEnemy(e) {
    if (e.introHide) return;
    if (e.introY > 0) {
      const sc = e.def.scale || 1, k = Math.max(0.15, 1 - e.introY / INTRO.drop);
      ctx.fillStyle = `rgba(40,25,10,${(0.4 * k).toFixed(2)})`;
      ctx.fillRect(Math.round(e.x - 7 * sc * k), Math.round(e.y + 5 * sc), Math.max(2, Math.round(14 * sc * k)), 2);
      ctx.save(); ctx.translate(0, -Math.round(e.introY)); drawEnemyBody(e); ctx.restore();
      return;
    }
    if (e.float && !e.dead) {   // 떠내려가는 몬스터는 물결에 까딱까딱
      ctx.save(); ctx.translate(0, Math.round(Math.sin(time * 9 + e.id))); drawEnemyBody(e); ctx.restore();
      if (Math.random() < 0.25) spark(e.x - e.float.dir * 5, e.y + 3, '#b6ecff', 1, 15);
      return;
    }
    drawEnemyBody(e);
  }
  // 개울에 선(반쯤 잠긴) 몬스터: 발목 위까지 물을 덮어 그린다. 떠내려가는 녀석은 더 깊이, 물결이 출렁
  function wade(e, foot, half) {
    const st = streamAt(e.x, e.y);
    if (!st || e.dead) return;
    const deep = e.float ? 6 : 4, y0 = Math.max(st.y - st.hw, foot - deep), y1 = Math.min(st.y + st.hw, foot + 2);
    if (y1 <= y0) return;
    const x0 = Math.round(e.x - half), w = Math.round(half * 2);
    ctx.fillStyle = '#4fb5f0'; ctx.fillRect(x0, y0, w, y1 - y0);
    ctx.fillStyle = '#b6ecff';
    for (let i = 0; i < w; i += 2) if ((i + Math.floor(time * 6 + e.id)) % 4 < 2) ctx.fillRect(x0 + i, y0, 2, 1);
    ctx.fillStyle = 'rgba(42,127,192,0.6)'; ctx.fillRect(x0, y1 - 1, w, 1);
  }

  // 직접 찍은 그림 몬스터 몸 (머리 위 y 를 돌려준다). 호박 도둑도 같은 걸로 그린다
  function drawArtBody(e) {
    const a = e.def.art;
    return a === 'mole' ? drawMole(e) : a === 'toad' ? drawToad(e) : a === 'slime' || a === 'slimeS' ? drawSlime(e) : drawArt(e);
  }

  function drawEnemyBody(e) {
    if (e.drowned || e.stolen || e.fled) return;
    if (e.def.art) {
      const headY = drawArtBody(e);
      if (run.streams.length && e.def.art !== 'mole') wade(e, Math.round(e.y + e.r), e.r + 2);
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
    if (run.streams.length) wade(e, Math.round(e.y + 6 * sc), 6 * sc);
    drawEnemyMarks(e, Math.round(e.y - 13 * sc));
    if (e.charge > 0) {   // 돌격하는 동안 머리 위 성난 표시
      const ic = A.img['icon.attack'];
      if (ic) ctx.drawImage(ic, Math.round(e.x - ic.width / 2), Math.round(e.y - 13 * sc) - 5 - ic.height);
    }
  }

  // 머리 위 체력·"!"·방패, 발밑 경고 화살표
  function drawEnemyMarks(e, headY) {
    if (e.def.pond && e.under) return;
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
    drawStatus(e, headY);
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

  // 몬스터 골탕 표시 (머리 위 작은 그림): 불붙음 · 찌릿 · 뽑힘(빨간 무 — 이번 차례엔 못 숨는 두더지) · 어질어질(밀려 내려와 제자리)
  const STATUS_ART = {
    daze:  [['.kkkkk.', 'kYYYYYk', 'kkkkkYk', 'kYYYkYk', 'kYkkkYk', 'kYYYYYk', '.kkkkk.'],
            ['.kkkkk.', 'kYYYYYk', 'kYkkkYk', 'kYkYYYk', 'kYkkkkk', 'kYYYYYk', '.kkkkk.']],
    yank:  [['.k.k.', 'kvkvk', '.kVk.', 'kphhk', 'khhHk', '.kHk.', '..k..'],
            ['k.k..', 'kvkvk', '.kVk.', 'kphhk', 'khhHk', '.kHk.', '..k..']],
    burn:  [['..k..', '.kyk.', '.kYyk', 'kyYok', 'koYok', 'kxook', '.kkk.'],
            ['.k...', '.kyk.', 'kyYk.', 'kyYyk', 'koYok', 'kooxk', '.kkk.']],
    stun:  [['..kkk', '.kYYk', '.kYk.', 'kYYYk', '.kYk.', '.kk..'],
            ['..kkk', '.kwwk', '.kwk.', 'kwwwk', '.kwk.', '.kk..']],
  };
  const statusImg = {};
  const statusArt = (k, fr) => (statusImg[k + fr] = statusImg[k + fr] || G.pixelArtCanvas(STATUS_ART[k][fr % STATUS_ART[k].length]));
  // 한 칸 그리기 (pop: 새로 걸린 순간 통 커졌다가)
  function drawStatusIcon(k, cx, bottom, pop) {
    const im = statusArt(k, Math.floor(time * (k === 'burn' ? 8 : 5)));
    const sc = pop < 0.25 ? 1 + 0.8 * Math.sin(pop / 0.25 * Math.PI) : 1;
    const w = Math.round(im.width * sc), h = Math.round(im.height * sc);
    ctx.drawImage(im, Math.round(cx - w / 2), Math.round(bottom - h), w, h);
  }
  function drawStatus(e, headY) {
    const ks = ['burn', 'stun', 'yank', 'daze'].filter(k => k === 'yank' || k === 'daze' ? e[k] : e[k] > 0 || (k === 'stun' && e.frozen));
    if (!ks.length) return;
    const top = e.def.boss ? headY - 2 : headY - 4;
    ks.forEach((k, i) => drawStatusIcon(k, e.x + (i - (ks.length - 1) / 2) * 6, top, e.statusT || 1));
    // 찌릿: 머리 둘레에 노란 불똥이 깜빡
    if (e.stun > 0 || e.frozen) {
      ctx.fillStyle = Math.floor(time * 12) % 2 ? '#fee761' : '#ffffff';
      for (let i = 0; i < 3; i++) {
        const a = time * 7 + i * 2.1 + e.id;
        ctx.fillRect(Math.round(e.x + Math.cos(a) * (e.r + 2)), Math.round(e.y - 4 + Math.sin(a) * 4), 1, 1);
      }
    }
  }

  // 쥔 작물: 머리 위에 작물이 통통 (조준할 때 고른 것 · 구르는 동안 들고 간 것)
  function drawCarry(f, y) {
    let type = null;
    if (run.phase === 'aim' && run.pick >= 0 && run.basket[run.pick]) type = run.basket[run.pick].type;
    else if (run.phase === 'roll' && f.carry) {
      const pw = G.CROPS[f.carry].power;
      if (pw !== 'big' && !((pw === 'zap' || pw === 'boom' || pw === 'pull' || pw === 'spud') && f.carryDone)) type = f.carry;   // 왕 양배추는 몸이 곧 양배추
    }
    if (!type) return;
    const im = A.img[`crop.${type}.5`], bob = Math.round(Math.sin(time * 8) * 1);
    const x0 = Math.round(f.x - im.width / 2), y0 = Math.round(y - im.height + bob);
    ctx.globalAlpha = 0.22;
    pixelCircle(ctx, f.x, y0 + im.height / 2, Math.round(im.height / 2) + 1, G.CROPS[type].color);
    ctx.globalAlpha = 1;
    ctx.drawImage(im, x0, y0);
    const gf = Math.floor(time * 10) % 6;
    ctx.drawImage(A.img.glint, gf * 7, 0, 7, 7, x0 + im.width - 4, y0 - 2, 7, 7);
  }
  // 연못에 빠진 농부: 물 위로 보이는 만큼만, 점점 가라앉고 물결이 퍼진다
  function drawSunk(f) {
    const k = Math.min(1, f.sinkT / 0.8), wy = Math.round(f.y + 2);
    const sh = f.sheets.hurt, fr = Math.min(sh.n - 1, Math.floor(f.sinkT * 10));
    ctx.save();
    ctx.beginPath(); ctx.rect(C.L - 40, C.T - 80, C.R - C.L + 80, wy - C.T + 80); ctx.clip();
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

  // 큰 양배추 공 (반지름 BIG_R). back: 잎맥이 구르는 쪽으로 돈다 (rot = 그림 칸). front: 아랫쪽 잎 (농부 다리를 덮음)
  const cabImg = {};
  function cabbageImg(front, rot) {
    const key = (front ? 'f' : 'b') + rot;
    if (cabImg[key]) return cabImg[key];
    const R = C.BIG_R, S = R * 2 + 1, c = document.createElement('canvas');
    c.width = S; c.height = S;
    const x = c.getContext('2d'), P = G.PIXEL_PAL;
    const inside = (i, j) => {
      const dx = i - R, dy = j - R, d = Math.hypot(dx, dy);
      if (d > R + 0.35) return false;
      if (!front) return true;
      return dy > R * 0.12 + ((i + 1) % 4 < 2 ? -1 : 1) * 1.2 - Math.abs(dx) * 0.18;   // 꽃잎처럼 들쭉날쭉한 윗선
    };
    const turn = rot * (Math.PI * 2 / 5) / 8;   // 잎맥 다섯 줄, 8칸에 한 줄씩 돈다
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      if (!inside(i, j)) continue;
      const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
      const dx = i - R, dy = j - R, d = Math.hypot(dx, dy), lit = (-dx * 0.6 - dy * 0.8) / R;
      let col = edge ? P.k : lit > 0.72 && d < R - 2 ? '#9ee36a' : lit > -0.2 ? P.v : lit > -0.65 ? P.V : P.D;
      if (!edge && !front && d > 2 && d < R - 1.5) {
        const a = Math.atan2(dy, dx) + turn;
        if (Math.abs(Math.sin(a * 2.5 + d / R * 1.6)) < 0.16) col = lit > -0.3 ? '#9ee36a' : P.v;   // 잎맥
      }
      if (!edge && front && j > 0 && !inside(i, j - 1)) col = '#9ee36a';   // 앞 잎의 윗가장자리 빛
      x.fillStyle = col; x.fillRect(i, j, 1, 1);
    }
    return (cabImg[key] = c);
  }
  function drawCabbage(cx, cy, front, rot, sx = 1, sy = 1) {
    const im = cabbageImg(front, ((rot % 8) + 8) % 8), R = C.BIG_R;
    const w = Math.round(im.width * sx), h = Math.round(im.height * sy);
    ctx.drawImage(im, Math.round(cx - w / 2), Math.round(cy + R + 1 - h), w, h);   // 바닥에 붙여 찌그러진다
  }

  // 끌어모으기: 땅 위로 줄어드는 흙먼지 고리 (몬스터 밑에 깔린다)
  function drawPullRings() {
    for (const pl of run.pulls) {
      if (pl.t >= C.PULL_T) continue;
      const k = pl.t / C.PULL_T;
      for (let ring = 0; ring < 2; ring++) {
        const kk = (k * 1.6 + ring * 0.5) % 1, R = C.PULL_R * (1 - kk);
        if (R < 4) continue;
        ctx.globalAlpha = Math.min(1, (1 - kk) * 1.4) * (1 - k * 0.5);
        ctx.fillStyle = ring ? '#e4a672' : '#e43b44';
        const n = Math.max(8, Math.round(R * 0.6));
        for (let j = 0; j < n; j++) {
          const a = j / n * Math.PI * 2 + pl.t * 3;
          ctx.fillRect(Math.round(pl.x + Math.cos(a) * R), Math.round(pl.y + Math.sin(a) * R * 0.8), 2, 1);
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  // 큰 무: 0.15초에 쑥 솟아 통 튀고, 끌어당기는 동안 부르르, 끝나면 땅으로 쏙 들어간다
  function drawPull(pl) {
    const t = pl.vt || 0, im = A.img['crop.radish.5'], end = C.PULL_T + 0.2;
    let up = Math.min(1, t / 0.15);
    if (t > end) up = Math.max(0, 1 - (t - end) / 0.45);
    if (up <= 0) return;
    const pop = t < 0.6 ? springBack(Math.min(1, t / 0.6), 0.3) : 1;
    const w = Math.round(im.width * 2 * (2 - pop)), h = Math.round(im.height * 2 * pop * up);
    const wob = pl.t < C.PULL_T ? Math.round(Math.sin(t * 40)) : 0;
    const gx = Math.round(pl.x), gy = Math.round(pl.y + 6);
    ctx.fillStyle = 'rgba(40,25,10,0.35)';
    ctx.fillRect(gx - 9, gy - 1, 18, 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(gx - 20, gy - 40, 40, 40); ctx.clip();   // 땅 밑은 안 보이게
    ctx.drawImage(im, 0, im.height - Math.ceil(im.height * up), im.width, Math.ceil(im.height * up), gx - Math.round(w / 2) + wob, gy - h, w, h);
    ctx.restore();
    // 흙 둔덕
    ctx.fillStyle = '#733e39'; ctx.fillRect(gx - 7, gy - 1, 14, 2);
    ctx.fillStyle = '#b86f50'; ctx.fillRect(gx - 6, gy - 2, 12, 1);
  }

  function drawFarmer(f) {
    if (f.sunk) { drawSunk(f); return; }
    let anim = 'idle', fps = 8, loop = true;
    const sp = speedOf(f);
    if (run.phase === 'dying') { anim = 'death'; fps = 10; loop = false; }
    else if (run.phase === 'roll' && sp > 12) { anim = 'roll'; fps = 8 + sp * (run.pace || 1) / 18; }
    const n = f.sheets[anim].n;
    let fr = Math.floor(f.animT * fps);
    fr = loop ? fr % n : Math.min(fr, n - 1);
    const sw = f.big ? C.BIG_R * 2 - 2 : 11, sy0 = Math.round(f.y + (f.big ? C.BIG_R - 3 : 4));
    ctx.fillStyle = 'rgba(40,25,10,0.3)';
    ctx.fillRect(Math.round(f.x - sw / 2) + 1, sy0, sw - 2, 1);
    ctx.fillRect(Math.round(f.x - sw / 2), sy0 + 1, sw, 1);
    // 필살기 대기: 발밑에 빛 고리 + 위로 오르는 불똥
    if (f.armed) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 10);
      pixelCircle(ctx, f.x, f.y + 5, 7, '#ffb23d');
      ctx.globalAlpha = 1;
      pixelRingLine(f.x, f.y + 5, 8 + Math.floor(time * 6) % 3, '#fee761');
      ctx.fillStyle = '#fee761';
      for (let i = 0; i < 3; i++) {
        const k = (time * 1.6 + i / 3) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.fillRect(Math.round(f.x - 6 + i * 6 + Math.sin(time * 5 + i) * 1), Math.round(f.y + 4 - k * 18), 1, 2);
      }
      ctx.globalAlpha = 1;
    }
    // 당기는 동안: 힘만큼 웅크리고(가로로 넓게), 끝까지 당기면 바들바들. 쏘는 순간 세로로 쭉, 벽에 튕기면 납작
    let sx = 1, sy = 1, jx = 0;
    const p = run.phase === 'aim' ? pullVec() : null;
    if (p && p.len >= C.MIN_PULL) {
      const pop = aim.tierT > 0 ? aim.tierT / 0.16 : 0;   // 칸이 오른 순간 한 번 더 꾹
      sx = 1 + 0.22 * p.power + 0.12 * pop; sy = 1 - 0.2 * p.power - 0.12 * pop;
      if (p.tier >= 3) jx = Math.floor(time * 30) % 2 ? 1 : -1;
      if (Math.abs(p.dx) > 4) f.facing = p.dx > 0 ? -1 : 1;   // 쏠 쪽을 본다
    } else if (f.popT > 0) {
      const k = 1 - f.popT / 0.3, v = springBack(k, 0.3);
      sx = 2 - v; sy = v;
    } else if (f.bumpT > 0) {
      const k = 1 - f.bumpT / 0.2, v = springBack(k, 0.2);
      sx = v; sy = 2 - v;
    }
    if (f.teeterT > 0) {   // 휘청: 좌우로 흔들리며 잦아든다, 머리 위 땀 한 방울
      const k = f.teeterT / 0.8;
      jx += Math.round(Math.sin(f.teeterT * 38) * 2 * k);
      if (k > 0.3) { ctx.fillStyle = '#9fe2ff'; ctx.fillRect(Math.round(f.x) + 5, Math.round(f.y) - 13 + Math.round((1 - k) * 4), 1, 2); }
    }
    // 왕 양배추: 큰 양배추 공 안에서 구른다 (뒤쪽 공 → 농부 → 앞쪽 잎). 조준하며 양배추를 쥐면 공 테두리가 깜빡
    const cabRoll = f.big ? Math.floor(f.animT * fps) : 0;
    if (f.big) drawCabbage(f.x + jx, f.y, false, cabRoll * (f.facing < 0 ? -1 : 1), sx, sy);
    drawChar(f.sheets[anim].img, fr, f.x + jx, f.y + 6, f.facing < 0, null, [sx, sy]);
    if (f.big) drawCabbage(f.x + jx, f.y, true, 0, sx, sy);
    else if (run.phase === 'aim' && run.pick >= 0 && run.basket[run.pick] && G.CROPS[run.basket[run.pick].type].power === 'big') {
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(time * 9);
      pixelRingLine(f.x, f.y, C.BIG_R, '#63c74d');
      ctx.globalAlpha = 1;
    }
    // 쿠션: 튕긴 수만큼 농부 둘레가 금빛 → 주황으로 달아오른다 (다음에 맞히면 꺼짐)
    if (f.cushion > 0 && run.phase === 'roll') {
      ctx.globalAlpha = 0.55 + 0.45 * (Math.floor(time * 16) % 2);
      pixelRingLine(f.x, f.y - 1, f.r + 2 + f.cushion, CUSH_COL[f.cushion]);
      ctx.globalAlpha = 1;
    }
    if (f.fire) {
      const v = A.vfx('Fire/Fire Puff');
      ctx.globalAlpha = 0.7;
      drawStrip(v.img, 32, 32, Math.floor(time * 20) % v.n, f.x - 16, f.y - 20);
      ctx.globalAlpha = 1;
    }
    // 쥔 작물 (당기는 동안은 힘 게이지 위로)
    if (run.phase !== 'dying') drawCarry(f, f.y - 15 - (run.phase === 'aim' && aim ? 5 : 0));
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
    const full = p.tier >= 3, kr = full && Math.floor(time * 12) % 2 ? 5 : 4;
    pixelCircle(ctx, aim.cx, aim.cy, kr, '#181425');
    pixelCircle(ctx, aim.cx, aim.cy, kr - 1, col);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(aim.cx) - 1, Math.round(aim.cy) - 2, 2, 1);
  }

  let aimTrace = null;   // 테스트: 조준선이 따라간 길 (peek 의 trace)
  function drawAimLine() {
    const p = pullVec();
    if (!p || run.phase !== 'aim') return;
    const f = run.farmer;
    const valid = p.len >= C.MIN_PULL;
    if (!valid) return;
    // 당기는 고무줄
    const bx = f.x - p.dx / (p.len || 1) * Math.min(p.len, C.MAX_PULL) * 0.45;
    const by = f.y - p.dy / (p.len || 1) * Math.min(p.len, C.MAX_PULL) * 0.45;
    // 고무줄: 센 칸일수록 굵고 진하게
    ctx.strokeStyle = p.tier >= 2 ? powerColor(p.power) : 'rgba(255,230,140,0.95)';
    ctx.lineWidth = 1;
    for (let k = 0; k < (p.tier >= 3 ? 2 : 1); k++) {
      ctx.beginPath(); ctx.moveTo(Math.round(f.x) + 0.5 + k, Math.round(f.y) + 0.5); ctx.lineTo(Math.round(bx) + 0.5 + k, Math.round(by) + 0.5); ctx.stroke();
    }
    // 힘 칸: 살살·보통·세게 세 칸이 머리 위에 하나씩 켜진다. 방금 켜진 칸은 통 커졌다 돌아온다
    const gx = Math.round(f.x) - 10, gy = Math.round(f.y) - 18;
    for (let i = 0; i < 3; i++) {
      const on = i < p.tier, pop = on && i === p.tier - 1 && aim.tierT > 0 ? 1 : 0, bx2 = gx + i * 7;
      ctx.fillStyle = '#181425'; ctx.fillRect(bx2 - 1 - pop, gy - 1 - pop, 8 + pop * 2, 5 + pop * 2);
      ctx.fillStyle = on ? powerColor(C.POWER_TIERS[i].power) : '#3e2731';
      ctx.fillRect(bx2 - pop, gy - pop, 6 + pop * 2, 3 + pop * 2);
      if (on) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(bx2 - pop, gy - pop, 6 + pop * 2, 1); }
    }

    // 조준선: 실제로 구르는 대로 따라간다 — 마찰로 느려지고, 벽·바위에서 꺾이며 힘을 잃고, 멈추는 곳에서 끝.
    // 첫 적에 닿으면 거기서 끊긴다(맞은 뒤는 안 보여 줌). 끝으로 갈수록 흐려진다.
    // 쥔 작물·필살기가 있으면 그 색으로, 그리고 무슨 일이 날지 미리 보여 준다 (폭발 원·번개 줄·머리 위 골탕 표시…)
    let x = f.x, y = f.y, ux = p.dx / p.len, uy = p.dy / p.len;
    const gf = G.GROUNDS[run.ground].friction, cap = C.MAX_SPEED * 1.15;
    const held = run.pick >= 0 && run.basket[run.pick] ? G.CROPS[run.basket[run.pick].type] : null;
    const pw = held ? held.power : null, pierce = f.armed && f.skillKey === 'pierce';
    const r = pw === 'big' ? C.BIG_R : f.r;   // 왕 양배추면 큰 공이 굴러가는 길
    // 실제 물리(physics)와 같은 고정 걸음 PHYS_H 로 농부만 미리 굴려 본다 — 마찰·울타리(벽 쪽 성분만 E_WALL)·쿠션·바위·수정·짚단·
    // 양·닭장·소·비탈·굴이 다 physics 와 같은 식·같은 차례. 처음 맞는 몬스터에서 끊는다(그 뒤는 몬스터가 움직여서 못 맞춘다).
    // (2026-12-17 사용자: 조준선대로 쐈는데 다르게 간다 — 예전엔 2px 씩 가며 울타리에서 거울처럼 꺾어서, 울타리·수정에 튕긴 뒤 길이 어긋났다)
    const H = C.PHYS_H, EW = C.E_WALL, fm = pw === 'big' ? C.BIG_M : 1;
    let sp = C.MAX_SPEED * (0.2 + 0.8 * p.power), vx = ux * sp, vy = uy * sp;
    let T = 0, dist = 0, nextDot = 0, target = null, splash = null;
    const passed = [];
    const es = solid();
    const kegs = run.rocks.filter(o => o.keg), kegHits = [];
    let tunN = 0, tunOut = null;
    const holes = [];
    const gone = new Set(), hpLeft = new Map();   // 이 미리보기 안에서 부서진 짚단·닭장, 처음 부딪혀 움직이기 시작한 소·몬스터
    // 화약 통: 농부가 뚫고 지나가면 바로 쾅(blast) — 둘레 몬스터는 날아가거나 쓰러지고, 짚단·닭장이 부서지고, 소가 밀리고,
    // 둘레 통은 KEG_CHAIN 뒤 따라 터진다. 그 몬스터들은 그 자리에 없으니 조준선이 그 너머까지 간다
    const booms = [], lit = new Set();
    const lightAt = (k, t) => { if (!lit.has(k)) { lit.add(k); booms.push({ k, t }); } };
    const boomUntil = () => {
      for (let b; (b = booms.find(q => q.t <= T));) {
        booms.splice(booms.indexOf(b), 1);
        const k = b.k, bx = k.x, by = k.y - 2, R = C.KEG_R;
        gone.add(k);
        for (const e of es) if (Math.hypot(e.x - bx, e.y - by) <= R + e.r) gone.add(e);
        for (const c of cows()) if (Math.hypot(c.x - bx, c.y - by) < R + c.r) gone.add(c);
        for (const a of cages()) if (Math.hypot(a.x - bx, a.y - by) < R + a.r) { const left = (hpLeft.has(a) ? hpLeft.get(a) : a.hp) - C.KEG_DMG; hpLeft.set(a, left); if (left <= 0) gone.add(a); }
        for (const o of run.rocks) {
          if (o.gone || gone.has(o) || Math.hypot(o.x - bx, o.y - by) >= R + o.r) continue;
          if (o.keg) lightAt(o, b.t + C.KEG_CHAIN);
          else if (o.hay) { const left = (hpLeft.has(o) ? hpLeft.get(o) : o.hp) - C.KEG_DMG; hpLeft.set(o, left); if (left <= 0) gone.add(o); }
        }
      }
    };
    const blink = Math.floor(time * 8) % 2;
    const dotColor = held ? (pw === 'burn' ? (blink ? '#f77622' : '#feae34') : held.color) : f.armed ? '#ffb23d' : '#ffffff';
    // 쿠션: 벽·바위·수정에 세게 튕기면 빨라지고, 그 뒤 점은 금빛(튕긴 수만큼 주황으로) — cushion() 과 같은 식
    let cush = 0;
    const cushionAt = (imp, e) => {
      if (!e || imp < C.CUSHION_MIN) return;
      const s0 = Math.hypot(vx, vy), pre = Math.sqrt(Math.max(0, s0 * s0 - (imp * e) ** 2 + imp * imp));
      const want = Math.min(cap, pre * C.CUSHION_E);
      if (s0 > 1 && want > s0) { vx *= want / s0; vy *= want / s0; }
      cush = Math.min(C.CUSHION_MAX, cush + 1);
    };
    // collideStatic() 과 같은 식. 부딪혔으면 벽 쪽 빠르기를 돌려준다
    const hitStatic = (o, e, cu) => {
      const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy), min = r + o.r;
      if (d >= min || d === 0) return 0;
      const nx = dx / d, ny = dy / d;
      x = o.x + nx * min; y = o.y + ny * min;
      const vn = vx * nx + vy * ny;
      if (vn >= 0) return 0;
      vx -= (1 + e) * vn * nx; vy -= (1 + e) * vn * ny;
      const s0 = Math.hypot(vx, vy);
      if (s0 > cap) { vx *= cap / s0; vy *= cap / s0; }
      cushionAt(-vn, cu ? e : 0);
      return -vn;
    };
    // collide() 와 같은 식 (움직이는 상대: 소, 살짝 스친 몬스터). 부딪히면 상대는 움직이기 시작해서 그 뒤로는 안 본다
    const hitBody = (o, e, m) => {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy), min = r + o.r;
      if (d >= min || d === 0) return;
      const nx = dx / d, ny = dy / d, ia = 1 / fm, ib = 1 / m, it = ia + ib;
      x -= nx * (min - d) * ia / it; y -= ny * (min - d) * ia / it;
      const rvn = -(vx * nx + vy * ny);
      if (rvn < 0) { const j = -(1 + e) * rvn / it; vx -= j * nx * ia; vy -= j * ny * ia; gone.add(o); }
    };
    for (let n = 0; n < 3200; n++) {
      sp = Math.hypot(vx, vy);
      if (sp <= C.STOP_SPEED) break;
      // integrate()
      T += H;
      const mf = gf * (T > C.LATE_ROLL ? 1 + (T - C.LATE_ROLL) * 2 : 1);
      const ns = Math.max(0, sp - (C.FRICTION_K * sp + C.FRICTION_C) * mf * H);
      vx *= ns / sp; vy *= ns / sp;
      const ox = x, oy = y;
      x += vx * H; y += vy * H;
      if (x - r < C.L) { x = C.L + r; if (vx < 0) { const i = -vx; vx = i * EW; cushionAt(i, EW); } }
      if (x + r > C.R) { x = C.R - r; if (vx > 0) { const i = vx; vx = -i * EW; cushionAt(i, EW); } }
      if (y - r < C.T) { y = C.T + r; if (vy < 0) { const i = -vy; vy = i * EW; cushionAt(i, EW); } }
      if (y + r > C.B) { y = C.B - r; if (vy > 0) { const i = vy; vy = -i * EW; cushionAt(i, EW); } }
      // tunnelEnter(): 짝 구멍으로 건너뛴다 (땅속에 있는 동안도 시간은 간다)
      if (run.tunnels.length && tunN < C.TUNNEL_MAX && Math.hypot(vx, vy) >= C.TUNNEL_MIN) {
        if (tunOut && Math.hypot(x - tunOut.x, y - tunOut.y) >= C.HOLE_R + 6) tunOut = null;
        if (!tunOut) for (const tn of run.tunnels) for (const [a, b] of [[tn.a, tn.b], [tn.b, tn.a]])
          if (!tunOut && Math.hypot(x - a.x, y - a.y) < C.HOLE_R) { x = b.x; y = b.y; tunOut = b; tunN++; vx *= C.TUNNEL_KEEP; vy *= C.TUNNEL_KEEP; T += C.TUNNEL_T; holes.push(a, b); }
      }
      // slopePush()
      if (run.slopes.length) {
        const k = slopeK(Math.hypot(vx, vy)), sz = k ? slopeAt(x, y) : null;
        if (sz) {
          vx += sz.dx * C.SLOPE_A * k * H; vy += sz.dy * C.SLOPE_A * k * H;
          const s0 = Math.hypot(vx, vy);
          if (s0 > cap) { vx *= cap / s0; vy *= cap / s0; }
        }
      }
      // streamPush()
      if (run.streams.length) {
        const k = slopeK(Math.hypot(vx, vy)), st = k ? streamAt(x, y) : null;
        if (st) {
          vx += st.dir * C.STREAM_A * k * H;
          const s0 = Math.hypot(vx, vy);
          if (s0 > cap) { vx *= cap / s0; vy *= cap / s0; }
        }
      }
      // 몬스터: 다가가며 세게(25 넘게) 닿으면 거기서 끝 (onFarmerHit). 살짝 스치면 맞지 않고 튕겨 지나간다
      if (pierce) { for (const e of es) if (!passed.includes(e) && Math.hypot(e.x - x, e.y - y) < r + e.r) passed.push(e); }
      else {
        for (const e of es) {
          if (gone.has(e)) continue;
          const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
          if (d >= r + e.r || d === 0) continue;
          if ((vx * dx + vy * dy) / d >= 25) { target = e; break; }
          hitBody(e, e.def.bouncy ? 1.25 : C.E_ENEMY, e.m);
        }
        if (target) break;
      }
      for (const c of cows()) if (!gone.has(c)) hitBody(c, 0.7, c.m);
      // 움직이지 않는 것들 (physics 와 같은 차례: 바위 목록 → 양 → 닭장)
      for (const o of run.rocks) {
        if (o.gone || gone.has(o)) continue;
        if (o.keg) { if (!lit.has(o) && Math.hypot(o.x - x, o.y - y) < r + o.r) { kegHits.push(o); lightAt(o, T); } continue; }   // 농부는 통을 뚫고 지나가며 터뜨린다
        if (o.hay) {
          const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy), h0 = hpLeft.has(o) ? hpLeft.get(o) : o.hp;
          if (h0 <= 1 && d < r + o.r && d > 0 && -(vx * dx + vy * dy) / d >= C.HAY_HIT) { gone.add(o); continue; }   // 부수고 지나감
          const imp = hitStatic(o, EW, true);
          if (imp >= C.HAY_HIT) { hpLeft.set(o, h0 - 1); if (h0 - 1 <= 0) gone.add(o); }
          continue;
        }
        if (o.crystal) {   // 수정: 거의 처음 빠르기로 다시 튕겨 나간다 (onCrystalHit)
          if (hitStatic(o, 1, true) >= 30) { const s0 = Math.hypot(vx, vy), want = Math.max(s0, C.MAX_SPEED * 0.9); if (s0 > 1) { vx *= want / s0; vy *= want / s0; } }
          continue;
        }
        hitStatic(o, EW, true);
      }
      for (const a of sheeps()) hitStatic(a, C.E_SHEEP, false);
      for (const a of cages()) {
        if (gone.has(a)) continue;
        const imp = hitStatic(a, EW, false);
        if (imp > 25) { const h0 = hpLeft.has(a) ? hpLeft.get(a) : a.hp, left = h0 - (imp >= C.HEAVY_HIT_SPEED ? 2 : 1); hpLeft.set(a, left); if (left <= 0) gone.add(a); }
      }
      if (booms.length) boomUntil();
      sp = Math.hypot(vx, vy);
      if (aimTrace) aimTrace.push([x, y, sp]);
      // 연못: 빠르게 들어가면 빠지는 곳에 빨간 ×, 느리면 가장자리에서 멈춘다
      if (run.ponds.some(pd => Math.hypot(x - pd.x, y - pd.y) < pd.r - C.POND_SINK_IN)) { if (sp >= C.TEETER_SPEED) splash = { x, y }; break; }
      dist += Math.min(4, Math.hypot(x - ox, y - oy));
      if (dist >= nextDot) {
        nextDot += 7;
        ctx.globalAlpha = Math.max(0.25, Math.min(1, sp / 70));
        ctx.fillStyle = 'rgba(30,20,10,0.55)';
        if (cush) {   // 쿠션 뒤: 한 칸 큰 금빛 점
          ctx.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 4);
          ctx.fillStyle = CUSH_COL[cush];
          ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 3);
        } else {
          ctx.fillRect(Math.round(x) - 1, Math.round(y), 2, 2);
          ctx.fillStyle = dotColor;
          ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
        }
      }
    }
    sp = Math.hypot(vx, vy); ux = vx / (sp || 1); uy = vy / (sp || 1);
    ctx.globalAlpha = 1;
    if (splash) {
      const cx = Math.round(splash.x), cy = Math.round(splash.y);
      ctx.fillStyle = '#181425';
      for (let k = -2; k <= 2; k++) { ctx.fillRect(cx + k - 1, cy + k - 1, 3, 3); ctx.fillRect(cx - k - 1, cy + k - 1, 3, 3); }
      ctx.fillStyle = Math.floor(time * 6) % 2 ? '#e43b44' : '#f6757a';
      for (let k = -1; k <= 1; k++) { ctx.fillRect(cx + k, cy + k, 1, 1); ctx.fillRect(cx - k, cy + k, 1, 1); }
    }
    const first = target || passed[0] || null;
    const fx = first ? first.x : x, fy = first ? first.y : y;
    if (cush && target) markCorners(target, CUSH_COL[cush]);   // 쿠션으로 맞힐 몬스터
    if (kegHits.length) previewKegs(kegHits, kegs, es, blink);
    for (const h of holes) { ctx.globalAlpha = 0.5 + 0.5 * blink; pixelRingLine(h.x, h.y, 9, '#fee761'); ctx.globalAlpha = 1; }   // 드나들 구멍
    // 작물 미리보기
    if (pw === 'boom') {
      ctx.globalAlpha = 0.55 + 0.45 * blink;
      pixelRingLine(fx, fy, C.BOOM_R, held.color);
      ctx.globalAlpha = 1;
      for (const e of es) if (Math.hypot(e.x - fx, e.y - fy) < C.BOOM_R + e.r) markCorners(e, held.color);
    } else if (pw === 'zap') {
      const ts = zapTargets(fx, fy, first);
      let prev = [fx, fy - 4];
      for (const e of ts) { const pt = [e.x, e.y - 4]; zigzag(prev, pt, blink ? '#fee761' : '#ffffff', Math.floor(time * 6) + e.id); prev = pt; }
      for (const e of ts) previewStatus(e, 'stun');
    } else if (pw === 'burn') {
      for (const e of pierce ? passed : first ? [first] : []) previewStatus(e, 'burn');
    } else if (pw === 'pull') {
      // 끌어모으기: 무가 솟을 자리 둘레 고리 + 끌려올 몬스터에서 무 쪽으로 점이 흘러간다
      const px = Math.max(C.L + 8, Math.min(C.R - 8, fx)), py = Math.max(C.T + 8, Math.min(C.STEAL_Y - 8, fy));
      ctx.globalAlpha = 0.55 + 0.45 * blink;
      pixelRingLine(px, py, C.PULL_R, held.color);
      ctx.globalAlpha = 1;
      for (const e of yankTargets(px, py)) { markCorners(e, held.color); previewStatus(e, 'yank'); }   // 뽑혀 나올 두더지
      for (const e of pullTargets(px, py)) {
        markCorners(e, held.color);
        const d = Math.hypot(px - e.x, py - e.y);
        if (d < 6) continue;
        ctx.fillStyle = held.color;
        for (let k = 0; k < 3; k++) {
          const q = ((time * 1.5 + k / 3) % 1) * (d - 4) / d;
          ctx.fillRect(Math.round(e.x + (px - e.x) * q) - 1, Math.round(e.y + (py - e.y) * q) - 1, 2, 2);
        }
      }
    } else if (pw === 'spud') {
      // 감자: 알감자 셋이 굴러 나갈 부채꼴 점선 (처음 맞을 몬스터 너머로), 맞을 몬스터 모서리
      const a0 = Math.atan2(uy, ux);
      for (let k = 0; k < C.SPUD_N; k++) {
        const a = a0 + (k - (C.SPUD_N - 1) / 2) * C.SPUD_FAN, cx = Math.cos(a), cy = Math.sin(a);
        for (let t = 8; t <= 50; t += 6) {
          const px = fx + cx * t, py = fy + cy * t;
          if (px < C.L || px > C.R || py < C.T || py > C.STEAL_Y) break;
          const hitE = es.find(e => e !== first && Math.hypot(e.x - px, e.y - py) < e.r + C.SPUD_R);
          if (hitE) { markCorners(hitE, held.color); break; }
          ctx.globalAlpha = (Math.floor(time * 8 - t / 6) % 2 ? 0.6 : 1) * (0.7 + 0.3 * blink);
          ctx.fillStyle = '#181425'; ctx.fillRect(Math.round(px) - 1, Math.round(py), 3, 3);   // 가을 밭에서도 보이게 그림자
          ctx.fillStyle = held.color; ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
        }
      }
      ctx.globalAlpha = 1;
    } else if (pw === 'big') {
      // 왕 양배추: 부딪히는 자리(멈추는 자리)에 큰 공 테두리
      ctx.globalAlpha = 0.6 + 0.4 * blink;
      pixelRingLine(x, y, C.BIG_R, held.color);
      ctx.globalAlpha = 1;
    }
    // 필살기 미리보기
    if (f.armed) {
      if (f.skillKey === 'quake') {
        ctx.globalAlpha = 0.5 + 0.5 * blink;
        pixelRingLine(x, y, 30, '#ffb23d');
        ctx.globalAlpha = 1;
      } else if (f.skillKey === 'again') {
        drawSkillIcon('again', x, y - 12);
      }
      if (pierce) for (const e of passed) markCorners(e, '#ffb23d');
    }
    if (target) markCorners(target, '#ffe066');
    run.pushPreview = target && !pierce && (!pw || pw === 'burn' || pw === 'big') ? previewPush(target, x, y, ux, uy, sp, r, f, cush, blink) : null;
    return target;
  }

  // 연쇄 미리보기: 첫 몬스터가 맞고 어디로·얼마나 밀려갈지 (센 칸일수록 길다). 밀려가다 다른 몬스터·울타리·바위에
  // 세게 부딪히면 금빛 별(박치기·벽꿍 — 둘 다 다친다), 연못에 들어가면 물방울(풍덩), 화약 통에 닿으면 폭발 고리.
  // 맞고 바로 쓰러질 몬스터·안 밀리는 몬스터(두더지·두목)는 안 보여 준다
  // 돌려주는 값: 'clash' | 'slam' | 'drown' | 'keg' | null (봇·테스트가 미리보기와 실제를 맞대 볼 때)
  function previewPush(e, fx, fy, fux, fuy, fsp, fr, f, cush, blink) {
    if (e.def.burrow || e.m >= 50) return null;
    // 조준선은 2px 씩 가서 몬스터에 조금 파묻힌 자리에서 멈춘다 → 막 닿은 자리로 물려야 맞는 방향(밀려갈 쪽)이 맞다
    for (let k = 0; k < 16 && Math.hypot(e.x - fx, e.y - fy) < fr + e.r; k++) { fx -= fux * 0.25; fy -= fuy * 0.25; }
    const dx = e.x - fx, dy = e.y - fy, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    const vn = fsp * (fux * nx + fuy * ny);
    if (vn < 25) return null;
    const dmg = 1 + (vn >= C.HEAVY_HIT_SPEED ? 1 : 0) + (cush || 0);
    if (e.hp <= dmg && !e.def.shield) return null;
    if (!e.def.noDrown && streamAt(e.x, e.y, 2)) {   // 개울에 선 몬스터: 맞으면 그 자리에서 떠내려간다
      ctx.globalAlpha = 0.6 + 0.4 * blink; pixelRingLine(e.x, e.y, 5, '#9fe2ff'); ctx.globalAlpha = 1;
      return 'drown';
    }
    const fm = f.big ? C.BIG_M : 1, ee = e.def.bouncy ? 1.25 : C.E_ENEMY;
    let sp = (1 + ee) * vn / (1 / fm + 1 / e.m) / e.m, ux = nx, uy = ny, x = e.x, y = e.y, dist = 0, slam = false;
    // 돌격 고블린: CHARGE_T 동안 CHARGE_SPEED 로 곧게 내달리다(마찰 없이) 처음 부딪히는 데서 멈춘다 — chargeStep 과 같게
    let charging = !!e.def.charge, ct = 0;
    if (charging) sp = Math.max(sp, C.CHARGE_SPEED);
    const gf = G.GROUNDS[run.ground].friction, st = 2, r = e.r;
    const others = solid().filter(o => o !== e), walls = [...run.rocks.filter(o => !o.keg && !o.gone), ...cages()], kegs = run.rocks.filter(o => o.keg && !o.lit && !o.gone);
    const star = (sx, sy) => {   // 금빛 별: 다칠 자리 (몬스터 그림에 안 묻히게 굵은 테두리)
      const cx = Math.round(sx), cy = Math.round(sy);
      ctx.fillStyle = '#181425';
      ctx.fillRect(cx - 5, cy - 2, 11, 5); ctx.fillRect(cx - 2, cy - 5, 5, 11); ctx.fillRect(cx - 3, cy - 3, 7, 7);
      ctx.fillStyle = blink ? '#fee761' : '#ffffff';
      ctx.fillRect(cx - 4, cy - 1, 9, 3); ctx.fillRect(cx - 1, cy - 4, 3, 9); ctx.fillRect(cx - 2, cy - 2, 5, 5);
      ctx.fillStyle = blink ? '#f77622' : '#fee761'; ctx.fillRect(cx - 1, cy - 1, 3, 3);
    };
    for (let n = 0; n < 400 && sp > 12; n++) {
      const dt = st / sp;
      if (charging && (ct += dt) > C.CHARGE_T) charging = false;
      if (!charging) sp = Math.max(0, sp - (C.FRICTION_K * sp + C.FRICTION_C) * gf * C.ENEMY_FRICTION_MULT * dt);
      x += ux * st; y += uy * st; dist += st;
      if (!e.def.noDrown && (run.ponds.some(pd => Math.hypot(x - pd.x, y - pd.y) < pd.r - 2) || streamAt(x, y, 2))) {   // 풍덩 (개울이면 떠내려감)
        ctx.globalAlpha = 0.6 + 0.4 * blink; pixelRingLine(x, y, 5, '#9fe2ff'); ctx.globalAlpha = 1;
        return 'drown';
      }
      let imp = 0;
      if (x - r < C.L) { x = C.L + r; imp = -ux * sp; ux = -ux; }
      else if (x + r > C.R) { x = C.R - r; imp = ux * sp; ux = -ux; }
      if (y - r < C.T) { y = C.T + r; imp = Math.max(imp, -uy * sp); uy = -uy; }
      else if (y + r > C.STEAL_Y) { y = C.STEAL_Y - r; imp = Math.max(imp, uy * sp); uy = -uy; }
      for (const o of walls) {
        const ox = x - o.x, oy = y - o.y, od = Math.hypot(ox, oy);
        if (od >= r + o.r || od === 0) continue;
        const wx = ox / od, wy = oy / od, un = ux * wx + uy * wy;
        x = o.x + wx * (r + o.r); y = o.y + wy * (r + o.r);
        if (un >= 0) continue;
        imp = Math.max(imp, -un * sp);
        ux -= 2 * un * wx; uy -= 2 * un * wy;
      }
      if (imp) {
        charging = false;
        if (imp >= C.WALL_SLAM_SPEED) { star(x - ux * 3, y - uy * 3); slam = true; }
        sp *= C.E_WALL;
      }
      const k = kegs.find(o => Math.hypot(o.x - x, o.y - y) < r + o.r);
      if (k) {   // 화약 통은 정면으로 받은 속도(법선 성분)가 KEG_HIT 넘어야 터진다 — 게임과 같은 잣대
        const kd = Math.hypot(k.x - x, k.y - y) || 1, kn = sp * (ux * (k.x - x) + uy * (k.y - y)) / kd;
        if (kn >= C.KEG_HIT) { previewKegs([k], run.rocks.filter(o => o.keg), solid(), blink); return 'keg'; }
        return slam ? 'slam' : null;
      }
      const o = others.find(o => Math.hypot(o.x - x, o.y - y) < r + o.r);
      if (o) {
        const od = Math.hypot(o.x - x, o.y - y) || 1, hitSp = sp * Math.max(0, (ux * (o.x - x) + uy * (o.y - y)) / od);
        if (hitSp >= C.CLASH_SPEED) { star((x + o.x) / 2, (y + o.y) / 2); markCorners(o, '#fee761'); return 'clash'; }
        ctx.globalAlpha = 0.5; markCorners(o, '#ffffff'); ctx.globalAlpha = 1;
        return slam ? 'slam' : null;
      }
      if (dist % 5 < st) {   // 밀려갈 길: 테두리 있는 주황 점 (농부 길의 흰 점과 구별)
        ctx.globalAlpha = Math.max(0.45, Math.min(1, sp / 60));
        ctx.fillStyle = '#181425'; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
        ctx.fillStyle = '#ff6a50'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
        ctx.globalAlpha = 1;
      }
    }
    return slam ? 'slam' : null;
  }

  // 조준선이 화약 통을 지나면: 터질 통(연달아 터질 통까지) 둘레에 폭발 고리, 휘말릴 몬스터에 빨간 귀퉁이
  function previewKegs(hits, kegs, es, blink) {
    const boom = hits.slice();
    for (let i = 0; i < boom.length; i++)
      for (const k of kegs) if (!boom.includes(k) && Math.hypot(k.x - boom[i].x, k.y - boom[i].y) < C.KEG_R + k.r) boom.push(k);
    ctx.globalAlpha = 0.5 + 0.5 * blink;
    for (const k of boom) pixelRingLine(k.x, k.y - 2, C.KEG_R, '#e43b44');
    ctx.globalAlpha = 1;
    for (const e of es) if (boom.some(k => Math.hypot(e.x - k.x, e.y - k.y + 2) < C.KEG_R + e.r)) markCorners(e, blink ? '#e43b44' : '#f77622');
  }

  // 화약 통: 빨간 나무통에 불꽃 표시, 위 심지 끝이 반짝. 불붙으면 하얗게 깜빡이며 떨린다
  const KEG_ROWS = [
    '.....k.....',
    '.....kk....',
    '..kkkkkkk..',
    '.kRRRRRRRk.',
    '.kreeeeerk.',
    'kNGGGGGGGNk',
    'khphhYhhhHk',
    'khphYyYhhHk',
    'khphyoyhhHk',
    'khphhyhhhHk',
    'kNGGGGGGGNk',
    'khphhhhhhHk',
    '.kHHHHHHHk.',
    '..kkkkkkk..',
  ];
  let kegImg = null, kegFlash = null;
  function drawKeg(k) {
    if (!kegImg) {
      kegImg = G.pixelArtCanvas(KEG_ROWS);
      kegFlash = G.pixelArtCanvas(KEG_ROWS.map(s => s.replace(/[^.k]/g, 'w')));
    }
    const lit = k.lit && !k.gone, jit = lit ? Math.round((Math.random() - 0.5) * 2) : 0;
    const x = Math.round(k.x) + jit, y = Math.round(k.y);
    ctx.fillStyle = 'rgba(24,20,37,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + 3, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(lit && Math.floor(time * 20) % 2 ? kegFlash : kegImg, x - 5, y + 4 - kegImg.height);
    const t = Math.floor(time * 10 + k.x) % 4, top = y + 4 - kegImg.height - 1;   // 심지 끝 불똥
    ctx.fillStyle = t === 0 ? '#ffffff' : t === 1 ? '#fee761' : '#f77622';
    ctx.fillRect(x, top, 1, 1);
    if (lit || t === 0) { ctx.fillStyle = '#fee761'; ctx.fillRect(x + 1, top - 1, 1, 1); }
  }

  // 짚단(텃밭) / 나무 상자(동굴): 맞을 때마다 덜컹, 한 칸 남으면 헐어 보인다
  const HAY_ROWS = [
    '.kkkkkkkkkkkk.',
    'kEYYYYYYYYYYEk',
    'kYyYYBYYyYBYyk',
    'kyYyYBYyYyBYyk',
    'kYyYYByYYyBYYk',
    'kyYYyBYyYYByYk',
    'kYyYYByYyYBYyk',
    'koyoyBoyoyBoyk',
    'kooooBooooBook',
    '.kkkkkkkkkkkk.',
  ];
  const CRATE_ROWS = [
    'kkkkkkkkkkkk',
    'kRRRRRRRRRRk',
    'kRBrrrrrrBrk',
    'kRrBrrrrBrrk',
    'kRrrBrrBrrrk',
    'kRrrrBBrrrrk',
    'kRrrrBBrrrrk',
    'kRrrBrrBrrrk',
    'kRrBrrrrBrrk',
    'kRBrrrrrrBrk',
    'kBBBBBBBBBBk',
    'kkkkkkkkkkkk',
  ];
  const hayArt = {};
  function drawHay(k) {
    const cave = run.theme === 'cave', key = (cave ? 'c' : 'h') + (k.hp <= 1 ? 1 : 2);
    if (!hayArt[key]) {
      let rows = cave ? CRATE_ROWS : HAY_ROWS;
      // 헌 것: 한 단계 어둡게 + 귀퉁이가 떨어져 나감
      if (key.endsWith('1')) rows = rows.map((s, j) => (cave ? s.replace(/R/g, 'r').replace(/r/g, j % 3 ? 'r' : 'B') : s.replace(/y/g, 'o').replace(/Y/g, 'y'))
        .split('').map((c, i) => (j < 3 && i > s.length - 4 && c !== '.' ? (j === 2 && i === s.length - 3 ? 'k' : '.') : c)).join(''));
      hayArt[key] = G.pixelArtCanvas(rows);
    }
    const im = hayArt[key], jit = k.hitT > 0 ? Math.round(Math.sin(time * 60) * 1) : 0;
    const x = Math.round(k.x) + jit, y = Math.round(k.y);
    ctx.fillStyle = 'rgba(24,20,37,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + 4, 6.5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(im, x - Math.floor(im.width / 2), y + 5 - im.height);
  }

  // 조준선이 닿는 몬스터 둘레 네 귀퉁이
  function markCorners(e, color) {
    ctx.fillStyle = color;
    const tx = Math.round(e.x), ty = Math.round(e.y), o = e.r + 2;
    for (const [ox, oy] of [[-o, -o], [o - 2, -o], [-o, o], [o - 2, o]]) {
      ctx.fillRect(tx + ox, ty + oy, 2, 1);
      ctx.fillRect(tx + ox + (ox < 0 ? 0 : 1), ty + oy + (oy < 0 ? 0 : -1), 1, 2);
    }
  }
  // 걸릴 골탕을 머리 위에 깜빡이며 미리 보여 준다
  function previewStatus(e, k) {
    const top = Math.round(e.y - 13 * (e.def.scale || 1)) - 6;
    ctx.globalAlpha = Math.floor(time * 4) % 2 ? 1 : 0.45;
    drawStatusIcon(k, e.x, top, 1);
    ctx.globalAlpha = 1;
  }
  // 필살기 아이콘 (이펙트 시트 첫 장면을 16px 로)
  function drawSkillIcon(k, x, y) {
    const v = A.vfx(SK[k].icon), fr = Math.floor(time * 10) % v.n;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(v.img, fr * 32, 0, 32, 32, Math.round(x - 8), Math.round(y - 8), 16, 16);
    ctx.globalAlpha = 1;
  }

  // 튜토리얼: 손가락이 농부를 눌러 아래로 당겼다 놓는 동작 (0~2.2초 반복)
  function handDrag() {
    const t = time % 2.2;
    const k = Math.min(1, Math.max(0, (t - 0.35) / 0.8));
    return { t, pull: k * k * (3 - 2 * k) * 40, pressed: t > 0.25 && t < 1.35 };   // 40 = 보통 칸 (살살 칸은 1-1 고블린까지 못 간다)
  }

  function drawTutorialGhost() {
    const h = run.hand;
    if (!h || h.mode !== 'drag' || run.phase !== 'aim' || aim) return;
    const f = run.farmer, g = handDrag();
    if (!g.pressed) return;
    if (h.at) {   // 아래 당기기 자리: 고리에서 손가락까지 고무줄
      pixelRing(h.at.x, h.at.y, C.MIN_PULL, 'rgba(255,255,255,0.8)', 'rgba(24,20,37,0.5)');
      for (let d = C.MIN_PULL + 3; d < g.pull - 3; d += 3) { ctx.fillStyle = powerColor(g.pull / 40 * 0.55); ctx.fillRect(Math.round(h.at.x), Math.round(h.at.y + d), 1, 1); }
    }
    const dir = h.dir || { x: 0, y: 1 }, far = Math.min(10 + g.pull * 3.5, h.len || 999);   // 쏠 쪽 점은 노리는 몬스터까지만
    ctx.strokeStyle = 'rgba(255,230,140,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(f.x) + 0.5, Math.round(f.y) + 0.5);
    ctx.lineTo(Math.round(f.x + dir.x * g.pull * 0.45) + 0.5, Math.round(f.y + dir.y * g.pull * 0.45) + 0.5); ctx.stroke();
    for (let d = 8; d < far; d += 7) {
      const px = Math.round(f.x - dir.x * d), py = Math.round(f.y - dir.y * d);
      ctx.fillStyle = 'rgba(30,20,10,0.5)'; ctx.fillRect(px - 1, py + 1, 2, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py, 2, 2);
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
      const o = h.at || { x: run.farmer.x + 1, y: run.farmer.y + 1 }, dir = h.dir || { x: 0, y: 1 };
      x = o.x + dir.x * g.pull; y = o.y + dir.y * g.pull; closed = g.pressed;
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

  // 비탈: 칸을 살짝 물들이고, 화살표(꺾쇠)가 그쪽으로 천천히 흘러간다. 동굴은 돌빛
  function drawSlopes() {
    if (!run.slopes || !run.slopes.length) return;
    const cave = run.theme === 'cave';
    for (const z of run.slopes) {
      ctx.save();
      ctx.beginPath(); ctx.rect(z.x, z.y, z.w, z.h); ctx.clip();
      ctx.fillStyle = cave ? 'rgba(20,16,36,0.22)' : 'rgba(38,92,66,0.2)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      const horiz = z.dx !== 0, gap = 10, row = 9, sh = Math.floor((time * 14) % gap);
      const along = horiz ? z.w : z.h, across = horiz ? z.h : z.w;
      for (let j = 0; j * row < across + row; j++) {
        const off = (j % 2) * 5;
        for (let i = -1; i * gap < along + gap; i++) {
          const a = i * gap + off + sh * (horiz ? z.dx : z.dy), b = j * row + 4;
          const cx = horiz ? z.x + a : z.x + b, cy = horiz ? z.y + b : z.y + a;
          chevron(cx, cy, z.dx, z.dy, cave);
        }
      }
      ctx.restore();
      // 테두리: 짧은 점선 (칸이 어디까지인지)
      ctx.fillStyle = cave ? 'rgba(139,155,180,0.45)' : 'rgba(190,240,140,0.4)';
      for (let i = 0; i < z.w; i += 4) { ctx.fillRect(z.x + i, z.y, 2, 1); ctx.fillRect(z.x + i, z.y + z.h - 1, 2, 1); }
      for (let i = 0; i < z.h; i += 4) { ctx.fillRect(z.x, z.y + i, 1, 2); ctx.fillRect(z.x + z.w - 1, z.y + i, 1, 2); }
    }
  }
  // 두더지 굴 구멍: 흙 둔덕 + 까만 구멍, 짝마다 같은 색 조약돌 둘. 드나들 때 둔덕이 들썩
  const TUNNEL_COL = ['#fee761', '#2ce8f5', '#f6757a'];
  function drawTunnels() {
    if (!run.tunnels || !run.tunnels.length) return;
    run.tunnels.forEach((t, i) => {
      for (const h of [t.a, t.b]) {
        h.pulse = Math.max(0, (h.pulse || 0) - 1 / 60);
        const x = Math.round(h.x), y = Math.round(h.y), up = h.pulse > 0 ? 1 : 0;
        pixelCircle(ctx, x, y + 1, 8, 'rgba(24,20,37,0.25)');
        pixelCircle(ctx, x, y - up, 7, '#733e39');
        pixelCircle(ctx, x, y - up, 6, '#b86f50');
        pixelCircle(ctx, x, y + 1 - up, 4, '#181425');
        ctx.fillStyle = '#3e2731'; ctx.fillRect(x - 3, y - 3 - up, 6, 1);
        ctx.fillStyle = '#e4a672'; ctx.fillRect(x - 4, y - 6 - up, 3, 1); ctx.fillRect(x + 2, y + 5 - up, 2, 1);
        ctx.fillStyle = '#181425'; ctx.fillRect(x + 4, y - 4 - up, 3, 3); ctx.fillRect(x - 7, y + 2 - up, 3, 3);
        ctx.fillStyle = TUNNEL_COL[i % TUNNEL_COL.length];
        ctx.fillRect(x + 5, y - 3 - up, 1, 1); ctx.fillRect(x - 6, y + 3 - up, 1, 1);
      }
    });
  }

  // 꺾쇠 하나 (5×5): 오른쪽 '>' 를 쪽에 맞춰 돌린다. 1px 그늘 + 밝은 선
  function chevron(cx, cy, dx, dy, cave) {
    const pts = [[-2, -2], [-1, -1], [0, 0], [-1, 1], [-2, 2]];
    const map = ([a, b]) => dx ? [a * dx, b] : [b, a * dy];
    ctx.fillStyle = cave ? 'rgba(24,20,37,0.5)' : 'rgba(38,92,66,0.55)';
    for (const p of pts) { const [px, py] = map(p); ctx.fillRect(Math.round(cx + px), Math.round(cy + py) + 1, 1, 1); }
    ctx.fillStyle = cave ? 'rgba(192,203,220,0.75)' : 'rgba(216,255,160,0.75)';
    for (const p of pts) { const [px, py] = map(p); ctx.fillRect(Math.round(cx + px), Math.round(cy + py), 1, 1); }
  }

  // 개울 물결: 밝은 물결 줄이 흐르는 쪽으로 천천히 흘러간다 (줄마다 빠르기가 달라 물이 흐르는 게 보인다)
  function drawStreams() {
    for (const st of run.streams) {
      const y0 = st.y - st.hw;
      ctx.save(); ctx.beginPath(); ctx.rect(C.L, y0, C.R - C.L, st.hw * 2); ctx.clip();
      [[y0 + 3, 17, 5, 24, 0.6], [st.y, 23, 4, 34, 0.9], [st.y + st.hw - 3, 13, 3, 19, 0.55]].forEach(([ry, gap, len, sp, a], j) => {
        const off = ((time * sp * st.dir) % gap + gap) % gap;
        ctx.fillStyle = `rgba(182,236,255,${a})`;
        for (let gx = C.L - gap + off + j * 7; gx < C.R; gx += gap) ctx.fillRect(Math.round(gx), ry, len, 1);
      });
      ctx.restore();
    }
  }

  // 비 온 뒤 밭: 빗줄기를 직접 그린다 (에셋의 Rain 은 너무 옅어서 바닥 상태가 안 읽힘)
  function drawRain() {
    if (run.ground !== 'slick') return;
    ctx.fillStyle = 'rgba(210,235,255,0.6)';
    const bx = Frame.bx, by = Frame.by, w = C.W + bx * 2, n = Math.round(46 * w / C.W);   // 띠까지 같은 굵기로
    for (let i = 0; i < n; i++) {
      const x = Math.floor((i * 37.3 + time * 30) % w) - bx;
      const y = Math.floor((i * 71.7 + time * (150 + (i % 5) * 12)) % (C.PANEL_Y + by)) - by;
      ctx.fillRect(x, y, 1, 3);
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!fieldBg) { ctx.fillStyle = '#1c2617'; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
    const sh = run ? run.shake : 0, bx = Frame.bx, by = Frame.by;
    ctx.setTransform(1, 0, 0, 1, bx + (sh ? Math.round((Math.random() * 2 - 1) * sh) : 0), by + (sh ? Math.round((Math.random() * 2 - 1) * sh) : 0));
    if (run && run.slowT > 0) {   // 마지막 한 방: 그 자리로 살짝 당겨 보기 (들어갈 때 빠르게, 나올 때 천천히)
      const k = run.slowT / (run.slowDur || 0.9), z = 1 + 0.12 * Math.min(1, (1 - k) * 6) * Math.min(1, k * 2.5);
      ctx.translate(run.slowX, run.slowY); ctx.scale(z, z); ctx.translate(-run.slowX, -run.slowY);
    }
    ctx.drawImage(fieldBg, -fieldBg.ox, -fieldBg.oy);
    if (run) {
      if (waveLayer) ctx.drawImage(waveLayer, -waveLayer.ox, -waveLayer.oy);
      drawTorches();
      drawGroundOverlay();
      drawStreams();
      drawSlopes();
      drawTunnels();
      drawLives();
      drawThieves();
      drawCrops();
      drawPullRings();
      drawCrystals();
      drawMoleMarks();
      drawToadMarks();
      drawVfx(false);
      const list = [
        ...run.enemies.map(e => ({ y: e.y, draw: () => drawEnemy(e) })),
        { y: run.farmer.y, draw: () => drawFarmer(run.farmer) },
        ...(run.buddy ? [{ y: run.buddy.y, draw: () => { G.Scene.drawAnimal(ctx, run.buddy); G.Scene.drawHearts(ctx, run.buddy.hearts); } }] : []),
        ...run.animals.map(a => ({ y: a.y, draw: () => drawAnimal(a) })),
        ...run.rocks.filter(k => k.keg).map(k => ({ y: k.y, draw: () => drawKeg(k) })),
        ...run.rocks.filter(k => k.hay).map(k => ({ y: k.y, draw: () => drawHay(k) })),
      ];
      list.sort((a, b) => a.y - b.y).forEach(o => o.draw());
      drawChickens();
      drawProjectiles();
      drawSpuds();
      drawVfx(true);
      for (const pl of run.pulls) drawPull(pl);   // 큰 무는 맞은 자리의 연기보다 앞에 (끌려오는 몬스터도 무 뒤로)
      drawParts();
      drawTutorialGhost();
      drawAim();
      drawRain();
      drawCoins();
      drawCropFx();
      drawStars();
      // 두목 등장: 화면을 검붉게 덮고 두목만 다시 그려 도드라지게
      if (run.intro && run.intro.dim > 0) {
        ctx.fillStyle = `rgba(22,6,12,${run.intro.dim.toFixed(3)})`;
        ctx.fillRect(-bx - 12, -by - 12, C.W + bx * 2 + 24, C.H + by * 2 + 24);
        if (run.boss) drawEnemy(run.boss);
      }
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
    ui.basket.innerHTML = Array.from({ length: C.BASKET }, (_, i) => `<button class="bslot" data-i="${i}"><img alt=""></button>`).join('');
    for (const b of ui.basket.children) b.addEventListener('click', () => onSlot(+b.dataset.i));
    updateDock();
  }

  // 쥔 작물 이름표: 조준하는 동안 농부 머리 위 작물 바로 위에 '쾅' · '불붙이기' … (쏘거나 내려놓으면 사라짐)
  const holdTag = document.createElement('div');
  holdTag.id = 'holdTag';
  let holdKey = '';
  function updateHoldTag() {
    const f = run && run.farmer, it = run && state === 'play' && run.phase === 'aim' && run.pick >= 0 ? run.basket[run.pick] : null;
    const key = it ? `${it.type}|${Math.round(f.x)}|${Math.round(f.y)}|${aim ? 1 : 0}` : '';
    if (key === holdKey && holdTag.isConnected) return;
    holdKey = key;
    if (!holdTag.isConnected) ui.floaters.appendChild(holdTag);
    if (!it) { holdTag.className = ''; return; }
    const d = G.CROPS[it.type], im = A.img[`crop.${it.type}.5`];
    const top = f.y - 15 - (aim ? 5 : 0) - im.height - 2;   // drawCarry 의 작물 그림 바로 위
    holdTag.textContent = d.label;
    holdTag.style.color = d.color;
    holdTag.style.left = (Math.max(30, Math.min(C.W - 30, f.x)) / C.W * 100) + '%';
    holdTag.style.top = (Math.max(C.T + 8, top) / C.H * 100) + '%';
    if (!holdTag.classList.contains('show')) { holdTag.className = ''; void holdTag.offsetWidth; holdTag.className = 'show'; }
  }

  // 바구니 칸 누르기: 조준 중이면 그 작물을 쥐고(다시 누르면 내려놓음), 아니면 살짝 흔들림
  function onSlot(i) {
    if (state !== 'play' || !run || paused) return;
    S.init();
    const it = run.basket[i], el = ui.basket.children[i];
    if (run.phase !== 'aim' || !it || !it.in) {
      S.whiff();
      if (el) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); }
      return;
    }
    run.pick = run.pick === i ? -1 : i;
    if (run.pick >= 0) {
      const f = run.farmer;
      S.ting(); f.popT = 0.3;
      spark(f.x, f.y - 18, G.CROPS[it.type].color, 6, 40);
      if (run.hand && run.hand.soft) run.hand = null;
      G.Save.setTut('crop');
    } else S.whiff();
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
    if (rd) rd.textContent = f.armed ? '발동!' : '준비!';
    [...ui.basket.children].forEach((b, i) => {
      const it = run.basket[i], has = !!(it && it.in), img = b.firstElementChild, t = has ? it.type : '';
      b.classList.toggle('has', has);
      b.classList.toggle('on', run.pick === i);
      b.classList.toggle('can', has && run.phase === 'aim' && run.pick !== i);
      if (img.dataset.t !== t) {
        img.dataset.t = t;
        if (has) {   // 작물 그림을 1.5배로 (1 그림 픽셀 = 1.5u) — 1배는 작고, 2배는 해바라기가 패널을 가린다
          img.onload = () => { img.style.width = `calc(var(--u) * ${img.naturalWidth * 1.5})`; img.style.height = `calc(var(--u) * ${img.naturalHeight * 1.5})`; };
          img.src = A.cropIcon(t);
        } else img.removeAttribute('src');
      }
    });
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
    setField(G.todaySeed());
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
    const panel = ui.pause.querySelector('.panel'), opts = $('opts');
    if (opts.parentNode !== panel) panel.appendChild(opts);   // 로비 설정 창에 가 있었으면 다시 이리로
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

  // 소리 단추는 그림만 (켬 = 물결, 끔 = 빨간 X). 글은 눌러 보는 사람용 이름표로만
  const refreshMute = () => {
    const off = S.isMuted();
    ui.mute.textContent = '';
    ui.mute.classList.toggle('off', off);
    ui.mute.title = off ? '소리 끔 (M)' : '소리 켬 (M)';
    ui.mute.setAttribute('aria-label', off ? '소리 켜기' : '소리 끄기');
  };

  // ---------------------------------------------------------------- 입력
  function toLogical(e) {
    const r = stage.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * C.W, (e.clientY - r.top) / r.height * C.H];
  }

  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a, input, .panel')) return;
    S.init();
    if (state !== 'play' || paused) return;   // 설정 창이 열려 있으면 창의 버튼으로만
    if (run.phase !== 'aim') return;
    const [x, y] = toLogical(e);
    aim = { id: e.pointerId, sx: x, sy: y, cx: x, cy: y, maxLen: 0, tier: 0, tierT: 0, hist: [{ t: performance.now(), x, y }] };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 등 */ }
    e.preventDefault();
  });
  stage.addEventListener('pointermove', e => {
    if (!aim || e.pointerId !== aim.id) return;
    [aim.cx, aim.cy] = toLogical(e);
    aim.hist.push({ t: performance.now(), x: aim.cx, y: aim.cy });
    if (aim.hist.length > 24) aim.hist.shift();
    const len = Math.hypot(aim.sx - aim.cx, aim.sy - aim.cy);
    aim.maxLen = Math.max(aim.maxLen, len);
    if (state === 'play' && run.phase === 'aim') setTier(tierOf(len, aim.tier));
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
  // 다시·지도·홈은 화면을 어둡게 덮었다가 넘어간다 (G.Fade, screens.js)
  $('btnPauseRetry').addEventListener('click', () => G.Fade.to(() => {
    if (!run) return;
    paused = false; ui.pause.classList.add('hidden');
    if (run.stage) startRun({ mode: 'stage', stage: run.stageIdx, skill: run.farmer.skillKey }); else retryEndless();
  }));
  $('btnPauseMap').addEventListener('click', () => G.Fade.to(() => { paused = false; ui.pause.classList.add('hidden'); G.Screens.stages(); }));
  $('btnPauseHome').addEventListener('click', () => G.Fade.to(() => { paused = false; ui.pause.classList.add('hidden'); G.Screens.title(); }));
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
  // 단추 소리: 누른 단추가 따로 소리를 내지 않았으면 나무 단추 '톡'. 누르는 순간·누른 뒤 이미 다른 효과음이 났으면 겹치지 않게 건너뛴다
  let fxMark = -1;
  const markFx = e => { if (fxMark < 0 && e.target.closest && e.target.closest('button')) fxMark = S.fxCount(); };
  addEventListener('pointerdown', markFx, true);
  addEventListener('click', markFx, true);
  addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'), mark = fxMark;
    fxMark = -1;
    if (!b || b.disabled || mark < 0 || S.fxCount() > mark) return;
    S.init(); S.click();
  });

  // ---------------------------------------------------------------- 메인 루프
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    if (state === 'play' && !paused) update(dt);
    render();
    if (state === 'play') updateHud();
    updateHoldTag();
    updateHand();
    requestAnimationFrame(frame);
  }

  // 이미지가 캐시에서 먼저 다 뜨면 screens.js 가 실행되기 전에 끝날 수 있어서, 스크립트가 다 돈 뒤에 시작한다
  const boot = () => A.load(p => { ui.loadText.textContent = `에셋 불러오는 중… ${Math.round(p * 100)}%`; })
    .then(() => { ui.loading.classList.add('hidden'); refreshMute(); toMenu(); G.Screens.title(true); })
    .catch(err => { ui.loadText.textContent = err.message + ' — 로컬 서버로 열었는지 확인해 주세요.'; console.error(err); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  requestAnimationFrame(frame);

  G.game = {
    get run() { return run; }, get state() { return state; },
    startStage(i, skill) { startRun({ mode: 'stage', stage: i, skill }); },
    startEndless, toMenu, best: getBest, bestKey, refreshOpts,
    // 테스트·디버그용 핸들
    alive,
    shoot(dx, dy, power) { if (state === 'play' && run.phase === 'aim') launchWith(dx, dy, power); },
    // 연쇄를 노리는 봇: (dx,dy) 쪽으로 tier 칸 힘으로 당겼을 때 조준선 미리보기 — kind 'clash'|'slam'|'drown'|'keg'|null, target 처음 맞을 몬스터
    peek(dx, dy, tier, trace) {
      if (state !== 'play' || run.phase !== 'aim' || aim) return null;
      const f = run.farmer, d = Math.hypot(dx, dy) || 1, len = C.POWER_TIERS[tier - 1].at + 2;
      aim = { id: -1, sx: f.x, sy: f.y, cx: f.x - dx / d * len, cy: f.y - dy / d * len, maxLen: len, tier, tierT: 0 };
      aimTrace = trace ? [] : null;
      run.pushPreview = null; const target = drawAimLine(); aim = null;
      const path = aimTrace; aimTrace = null;
      return { kind: run.pushPreview, target: target || null, path };
    },
    arm() { if (run && run.phase === 'aim') { run.farmer.gauge = 100; onDock(); } },
    pick(i) { if (run && run.phase === 'aim' && run.basket[i]) { run.basket[i].in = true; run.pick = i; updateDock(); } },   // 테스트 봇: 바구니 칸 쥐기
    jumpToWave(n) { if (state === 'play' && !run.stage) { run.wave = n - 1; nextWave(); } },
    step(dt, n) {
      for (let i = 0; i < (n || 1); i++) { time += dt; if (state === 'play' && !paused) update(dt); }
      render();
      if (state === 'play') updateHud();
    },
  };
})();
