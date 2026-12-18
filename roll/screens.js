// 굴러라 농부 — 화면 전환: 타이틀(로비), 내 농장(내 농부 꾸미기 · 사기), 스테이지 선택, 결과
// 전투 자체는 game.js (G.game) 가 맡는다.
// 스테이지는 누르면 내 농부가 그 칸까지 굴러간 뒤 바로 시작한다(출발 준비 화면 없음). 목표·별 조건을 미리 글로 설명하지 않고, 해 보면서 알게 한다.
// 화면 넘김 (G.Fade.to): 어둡게 덮고(0.28초) → 그 사이에 화면을 바꾸고 → 잠깐 뒤 걷힌다(0.4초).
// 화면이 한 프레임에 탁 바뀌면 성급하게 느껴져서, 로비·지도·판·내 농장 사이를 오갈 때 모두 이걸 거친다.
// 덮여 있는 동안은 다른 단추를 눌러도 먹지 않는다 (두 번 눌러 두 번 넘어가는 일 없게).
window.G = window.G || {};
G.Fade = (function () {
  const el = document.getElementById('fade');
  let busy = false;
  function to(fn, o) {
    o = o || {};
    if (busy) return false;
    busy = true;
    const out = o.out || 0.28, hold = o.hold == null ? 0.1 : o.hold, inn = o.in || 0.4;
    el.style.pointerEvents = 'auto';
    el.style.transition = `opacity ${out}s ease-in`;
    el.style.opacity = '1';
    setTimeout(() => {
      try { fn(); } catch (err) { console.error(err); }
      setTimeout(() => {
        el.style.transition = `opacity ${inn}s ease-out`;
        el.style.opacity = '0';
        setTimeout(() => { el.style.pointerEvents = 'none'; busy = false; }, inn * 1000);
      }, hold * 1000);
    }, out * 1000);
    return true;
  }
  return { to, get busy() { return busy; } };
})();

(function () {
  const $ = id => document.getElementById(id);
  const fade = fn => G.Fade.to(fn);
  const A = G.Assets, Save = G.Save, S = G.Sound, SK = G.SKILLS, PARTS = G.LOOK_PARTS;
  const el = { menu: $('menu'), closet: $('closet'), stages: $('stages'), result: $('result'), dex: $('dex') };
  let current = null;   // menu | closet | stages | result | dex
  let last = null;      // 마지막 결과
  let closet = null;    // { mode: 'create' | 'edit', look: 입어 보는 모습, saved: 저장된 모습, tab, trying: 입어 보는 안 가진 부위 }

  function hideAll() {
    for (const k of Object.keys(el)) el[k].classList.add('hidden');
    current = null;
  }
  function show(k) {
    hideAll();
    el[k].classList.remove('hidden');
    current = k;
  }

  const starRow = n => [0, 1, 2].map(k => `<i class="${k < n ? 'on' : ''}">★</i>`).join('');
  const coinHtml = n => `<img src="${A.coinIcon()}" alt=""><b>${n.toLocaleString()}</b>`;

  // 아직 안 가졌는데 지금 코인으로 살 수 있는 꾸미기가 있나 (결과 판넬 알림)
  const farmBuyable = c => G.FARM_ORDER.some(k => G.FARM[k].items.some(o => !Save.ownsFarm(k, o.id) && o.price != null && o.price <= c));
  function canBuySomething() {
    const c = Save.coins();
    return Save.made() && (farmBuyable(c) || G.LOOK_ORDER.some(p => PARTS[p].items.some(o => !Save.owns(p, o.id) && o.price <= c)));
  }

  // 로비 '내 농장' NEW: 가진 것·살 수 있게 된 것·열린 필살기 중 내 농장에서 아직 못 본 게 있으면.
  // 내 농장에 들어가면 지금 것을 다 본 것으로 적는다.
  function farmKeys() {
    const c = Save.coins(), keys = [];
    for (const p of G.LOOK_ORDER) for (const o of PARTS[p].items)
      if (o.price !== 0 && (Save.owns(p, o.id) || (o.price != null && o.price <= c))) keys.push(`${p}.${o.id}`);
    for (const k of G.SKILL_ORDER) if (SK[k].unlock && Save.skillOpen(k)) keys.push(`skill.${k}`);
    for (const k of G.FARM_ORDER) for (const o of G.FARM[k].items)
      if (o.price !== 0 && (Save.ownsFarm(k, o.id) || (o.price != null && o.price <= c))) keys.push(`farm.${k}.${o.id}`);
    return keys;
  }
  const farmNew = () => Save.made() && farmKeys().some(k => !Save.bag('farmSeen')[k]);
  function farmSeen() {
    const seen = Save.bag('farmSeen');
    for (const k of farmKeys()) seen[k] = 1;
    Save.flush();
  }

  // ---------------------------------------------------------------- 내 농장 미리보기
  // 72×76 그림을 2배로 (144×152u): 하늘·언덕·울타리·나무가 있는 내 농장 한 장면에 내 농부가 서 있다.
  // mode 'roll' 이면 마당을 왔다 갔다 구르며 구르기 효과를 남긴다.
  const FW = 72, FH = 76, YARD = 30, FEET = 58;
  function makeFarmPreview(canvas) {
    const x = canvas.getContext('2d');
    x.imageSmoothingEnabled = false;
    let bg = null;
    const trees = [{ key: 'deco.pine', fw: 28, x: 4, y: YARD + 4, ph: 0 }, { key: 'deco.tree', fw: 32, x: 70, y: YARD + 6, ph: 1 }];
    // 화면 밖 띠(G.Frame)까지: 옆과 위로 넓힌다 (아래는 판넬 뒤 나무색)
    let fo = { ox: 0, oy: 0 };
    G.Frame.on(() => { fo = G.Frame.fit(canvas, FW, FH, { k: 2, sides: 'lrt' }); bg = null; });
    function background() {
      const { ox, oy } = fo, w = FW + ox * 2;
      const [c, y] = G.Scene.makeCanvas(w, FH + oy);
      y.translate(ox, oy);
      G.Scene.sky(y, w, YARD, -ox, -oy);
      G.Scene.hills(y, w, YARD, YARD - 14, YARD - 7, -ox);
      if (ox) G.Scene.grassAt(y, -ox, YARD, w, FH - YARD, 4242);
      G.Scene.grass(y, 0, YARD, FW, FH - YARD, 4242);
      const tile = G.Scene.tileFn(y);
      for (let tx = -Math.ceil(ox / 16) * 16; tx < FW + ox; tx += 16) tile(39, 2, tx, YARD - 12);   // 울타리
      return c;
    }
    const p = { canvas, look: null, sheets: null, mode: 'idle', t: 0, x: FW / 2, dir: 1, parts: [], spawnT: 0, trail: null };
    // 필살기·구매 때 내 농부 자리에서 한 번 터지는 이펙트
    p.burst = name => p.parts.push({ v: A.vfx(name), x: p.x, y: FEET - 10, t: 0, a: 1, still: true });
    p.set = (look, mode) => {
      p.look = look;
      p.sheets = A.farmerSheets(look);
      p.trail = G.lookItem('trail', look.trail).vfx || null;
      if (mode !== p.mode) { p.x = FW / 2; p.dir = 1; p.parts = p.parts.filter(q => q.still); }
      p.mode = mode || 'idle';
    };
    p.draw = dt => {
      if (!p.sheets) return;
      if (!bg) bg = background();
      p.t += dt;
      const rolling = p.mode === 'roll';
      x.setTransform(1, 0, 0, 1, fo.ox, fo.oy);
      x.drawImage(bg, -fo.ox, -fo.oy);
      for (const tr of trees) G.Scene.drawTree(x, tr, p.t);
      if (rolling) {
        p.x += p.dir * 34 * dt;
        if (p.x > FW - 12) { p.x = FW - 12; p.dir = -1; }
        if (p.x < 12) { p.x = 12; p.dir = 1; }
        p.spawnT -= dt;
        if (p.spawnT <= 0) {
          p.spawnT = p.trail ? 0.08 : 0.13;
          p.parts.push({ v: A.vfx(p.trail || 'Smoke and Dust/Dust Cloud'), x: p.x - p.dir * 3 + (Math.random() - 0.5) * 4,
                         y: FEET - (p.trail ? 8 : 3) + (Math.random() - 0.5) * 4, t: 0, a: p.trail ? 0.95 : 0.55 });
        }
      }
      const fps = q => q.still ? 20 : 26;
      for (const q of p.parts) q.t += dt;
      p.parts = p.parts.filter(q => q.t * fps(q) < q.v.n);
      const drawParts = front => {
        for (const q of p.parts) {
          if (!!q.still !== front) continue;
          x.globalAlpha = q.a;
          x.drawImage(q.v.img, Math.floor(q.t * fps(q)) * 32, 0, 32, 32, Math.round(q.x - 16), Math.round(q.y - 16), 32, 32);
        }
        x.globalAlpha = 1;
      };
      drawParts(false);
      const cx = Math.round(p.x);
      x.fillStyle = 'rgba(40,25,10,0.3)';
      x.fillRect(cx - 5, FEET - 1, 10, 2);
      const sh = p.sheets[rolling ? 'roll' : 'idle'];
      const fr = Math.floor(p.t * (rolling ? 14 : 8)) % sh.n;
      x.save();
      x.translate(cx, 0);
      if (p.dir < 0) x.scale(-1, 1);
      x.drawImage(sh.img, fr * A.CHAR_FW, 0, A.CHAR_FW, A.CHAR_FH, -A.CHAR_AX, FEET - A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
      x.restore();
      drawParts(true);
    };
    return p;
  }
  const lookPreview = makeFarmPreview($('lookCanvas'));

  // '농장' 탭: 로비 마당(= 내 농장)을 1배로 그대로 보여 준다. 빈 자리엔 망치 팻말, 놓아 보는 자리엔 흰 화살표.
  const farmCv = $('farmCanvas'), fctx = farmCv.getContext('2d');
  fctx.imageSmoothingEnabled = false;
  const FARM_TOP = 166;   // 로비 그림의 y 166 아래 (언덕·울타리·마당) — 판넬 위로 마당이 끝까지 보이게
  let farmT = 0, fo = { ox: 0, oy: 0 };
  // 화면 밖 띠(G.Frame)까지 옆·위로 넓힌다. 로비 캔버스도 같은 띠만큼 넓어서 같은 자리를 그대로 옮겨 온다
  G.Frame.on(() => { fo = G.Frame.fit(farmCv, 144, 152, { sides: 'lrt' }); });
  function drawFarmView(dt) {
    farmT += dt;
    G.Lobby.step(dt);
    const w = 144 + fo.ox * 2, h = 296 - FARM_TOP + fo.oy;
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.clearRect(0, 0, farmCv.width, farmCv.height);
    fctx.drawImage(G.Lobby.canvas, 0, FARM_TOP, w, h, 0, 0, w, h);
    fctx.setTransform(1, 0, 0, 1, fo.ox, fo.oy);
    for (const k of ['well', 'bush', 'flower', 'poop']) if (!closet.farm[k]) hammerSign(G.Lobby.spot(k));
    const t = closet.ftry;
    if (t) {
      const p = t.spot === 'animal' ? Object.assign({ h: 22 }, G.Lobby.animalAt(t.id)) : G.Lobby.spot(t.spot);
      const ar = A.img['ui.arrowD'], bob = Math.round(-Math.abs(Math.sin(farmT * 5)) * 3);
      if (p && p.x != null) fctx.drawImage(ar, Math.round(p.x - ar.width / 2), Math.round(p.y - p.h - ar.height - 3 - FARM_TOP + bob));
    }
  }
  function hammerSign(s) {
    const bob = Math.round(-Math.abs(Math.sin(farmT * 3 + s.x)) * 2);
    const hx = Math.round(s.x - 8), hy = Math.round(s.y - 25 - FARM_TOP + bob), x = fctx;
    // 바닥 점선
    x.fillStyle = '#fff3dc';
    for (let i = 0; i < 28; i += 2) {
      const a = i / 28 * Math.PI * 2;
      x.fillRect(Math.round(s.x + Math.cos(a) * 9), Math.round(s.y - 3 - FARM_TOP + Math.sin(a) * 3), 1, 1);
    }
    // 말뚝 + 나무 팻말 + 망치
    x.fillStyle = '#743f39'; x.fillRect(Math.round(s.x) - 1, hy + 16, 2, Math.round(s.y - 3 - FARM_TOP) - hy - 16);
    x.fillStyle = '#181425'; x.fillRect(hx - 1, hy - 1, 17, 17);
    x.fillStyle = '#e4a672'; x.fillRect(hx, hy, 15, 15);
    x.fillStyle = '#fff3dc'; x.fillRect(hx, hy, 15, 1);
    x.fillStyle = '#b86f50'; x.fillRect(hx, hy + 14, 15, 1);
    x.drawImage(A.img['ui.hammer'], hx + 1, hy + 1);
  }
  // 농장 그림을 누르면: 자리 근처면 그 칸으로 내려 보여 주고, 아니면 로비처럼 (동물 깡충·농부 구르기)
  farmCv.addEventListener('pointerdown', e => {
    if (current !== 'closet' || closet.tab !== 'farm') return;
    const r = farmCv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * farmCv.width - fo.ox, y = (e.clientY - r.top) / r.height * farmCv.height - fo.oy + FARM_TOP;
    if (y > 296) return;
    for (const k of ['hut', 'well', 'bush', 'flower', 'poop']) {
      const sp = G.Lobby.spot(k), h = Math.max(sp.h, 26);
      if (Math.abs(x - sp.x) < 13 && y < sp.y + 4 && y > sp.y - h) { S.init(); S.ting(); showSec(k); return; }
    }
    G.Lobby.tap(x, y);
  });
  function showSec(k) {
    const sec = $('lookBody').querySelector(`[data-s="${k === 'bush' || k === 'flower' ? 'bush' : k}"]`);
    if (!sec) return;
    $('lookBody').scrollTo({ top: sec.offsetTop - $('lookBody').offsetTop, behavior: 'smooth' });
    const row = sec.nextElementSibling;
    if (row) { row.classList.remove('cflash'); void row.offsetWidth; row.classList.add('cflash'); }
  }

  let lastFrame = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (current === 'closet') { if (closet.tab === 'farm') drawFarmView(dt); else lookPreview.draw(dt); }
    if (current === 'dex') G.Dex.draw(dt);
    requestAnimationFrame(loop);
  })(lastFrame);

  // ---------------------------------------------------------------- 타이틀 (로비)
  // 배경(하늘·마당)은 lobby.js. 여기서는 위 정보 줄과 가운데 버튼만 채운다.
  const logoLine = (el, text, from) => {
    el.innerHTML = [...text].map((ch, i) => `<i data-t="${ch}" style="--i:${from + i}">${ch}</i>`).join('');
  };
  logoLine(document.querySelector('.logo .l1'), '굴러라', 0);
  logoLine(document.querySelector('.logo .l2'), '농부', 3);

  // first: 게임을 켰을 때 한 번만 '화면을 눌러 시작' (휴대폰 웹은 첫 터치 전에 소리를 못 내서,
  // 그 한 번으로 소리를 풀고 나서 로비 단추가 올라오게 한다)
  function title(first) {
    G.game.toMenu();
    show('menu');
    G.Music.play('title');
    const look = Save.look();
    G.Lobby.show(look, Save.farm());
    if (first) document.getElementById('stage').classList.add('splash');
    $('lobbyStars').innerHTML = `<i>★</i>${Save.totalStars()}`;
    $('lobbyCoins').innerHTML = `<img src="${A.coinIcon()}" alt="">${Save.coins().toLocaleString()}`;
    $('farmIcon').outerHTML = G.UIArt.iconImg('house').replace('<img', '<img id="farmIcon"');
    $('farmNew').classList.toggle('hidden', !farmNew());
    $('dexIcon').src = G.Dex.thumb('goblin', true).src;
    $('dexNew').classList.toggle('hidden', !Save.dexNew());
  }

  // ---------------------------------------------------------------- 도감 (몬스터 · 채소, 그림·카드는 dex.js)
  let dexFrom = 'menu';   // 뒤로 가면 돌아갈 곳 (로비 · 결과 판넬)
  function openDex(type) {
    S.init();
    dexFrom = current === 'result' ? 'result' : 'menu';
    show('dex');
    G.Dex.open(type);
  }
  function dexBack() {
    if (dexFrom === 'result' && last) {
      el.result.classList.add('again');   // 별·줄이 다시 하나씩 나오지 않게 (CSS)
      show('result');
      $('resUnlock').querySelectorAll('.dexnote').forEach(b => b.remove());   // 다녀왔으면 알림 카드는 접는다
    } else title();
  }

  const splashOn = () => document.getElementById('stage').classList.contains('splash');
  function endSplash() {
    if (!splashOn()) return;
    S.init();
    document.getElementById('stage').classList.remove('splash');
    S.click();
  }
  el.menu.addEventListener('click', e => { if (splashOn()) { e.stopPropagation(); endSplash(); } }, true);

  // 로비 설정: 판 안 설정 창의 소리·음악·흔들림 단추(#opts)를 이 창으로 옮겨 와서 같이 쓴다
  function openSettings() {
    S.init();
    $('settingsOpts').appendChild($('opts'));
    G.game.refreshOpts();
    $('settings').classList.remove('hidden');
  }
  const closeSettings = () => $('settings').classList.add('hidden');
  const settingsOpen = () => !$('settings').classList.contains('hidden');

  function play() {
    S.init();
    if (Save.made()) stages();
    else openCloset('create');
  }
  const openFarm = () => { S.init(); openCloset(Save.made() ? 'edit' : 'create'); };
  // 코인을 누르거나 결과에서 '살 수 있는 꾸미기' 를 누르면: 지금 살 수 있는 게 있는 탭부터
  const openShop = () => { S.init(); openCloset(Save.made() ? 'edit' : 'create', buyTab()); };

  // ---------------------------------------------------------------- 내 농장: 내 농부 꾸미기
  // create (만들기): 처음 한 번. 공짜 꾸미기만 보이고, 아래 [아무거나] [이 모습으로 시작!].
  // edit (내 농장): 가진 것과 못 가진 것이 한 화면에. 가진 걸 누르면 바로 입고,
  //                 못 가진 걸 누르면 입어 보기 → 아래 [되돌리기] [코인 구매]. 상자 전용은 상자 표시.
  //                 필살기는 설명 없이 이름·아이콘만 — 써 보면 안다.
  // 이름은 따로 정하지 않는다 (화면 어디에도 안 보인다).
  const UI = G.UIArt;
  const TAB = {
    farm:    { label: '농장',   icon: 'house', parts: [] },
    hair:    { label: '머리',   icon: 'head',  parts: ['hair', 'hairColor', 'skin'] },
    clothes: { label: '옷',     icon: 'shirt', parts: ['shirt', 'pants'] },
    trail:   { label: '구르기', icon: 'roll',  parts: ['trail'] },
    skill:   { label: '필살기', icon: 'burst', parts: [] },
  };
  const tabsFor = mode => mode === 'create' ? ['hair', 'clothes'] : ['farm', 'hair', 'clothes', 'trail', 'skill'];
  const tabOf = part => G.FARM[part] || part === 'buddy' ? 'farm'
    : Object.keys(TAB).find(t => t === part || TAB[t].parts.includes(part)) || 'hair';
  const copyFarm = f => Object.assign({}, f, { animals: f.animals.slice() });
  const SEC = { hair: '모양' };   // 칸 이름 (없으면 부위 이름)
  const CARDS = { hair: 4, trail: 5 };   // 카드로 보이는 부위와 한 줄 개수. 나머지는 색 칩
  const itemsFor = part => PARTS[part].items.filter(o => closet.mode !== 'create' || o.price === 0);
  const unowned = part => PARTS[part].items.filter(o => !Save.owns(part, o.id) && o.price != null);
  function buyTab() {
    const c = Save.coins(), p = G.LOOK_ORDER.find(q => unowned(q).some(o => o.price <= c));
    return farmBuyable(c) ? 'farm' : p ? tabOf(p) : 'farm';
  }

  function openCloset(mode, tab) {
    const saved = Save.look();
    const farm = Save.farm();
    closet = { mode, saved, look: Object.assign({}, saved), tab: tabOf(tab || (mode === 'create' ? 'hair' : 'farm')), trying: null,
               farmSaved: farm, farm: copyFarm(farm), ftry: null };
    if (!tabsFor(mode).includes(closet.tab)) closet.tab = 'hair';
    G.Lobby.show(saved, closet.farm);
    G.game.toMenu();
    show('closet');
    G.Music.play('myfarm');   // 내 농장 곡 (없으면 메인 곡 그대로)
    if (mode !== 'create') farmSeen();
    renderCloset();
  }

  // 색 칩 색: 머리 [어두운, 그늘, 기본, 밝은], 피부 [어두운, 그늘, 기본], 옷 [그늘, 기본]
  function chipColors(part, r) {
    if (part === 'hairColor') return [r[1], r[2], r[3]];
    if (part === 'skin') return [r[1], r[2], mix(r[2], '#ffffff', 0.3)];
    return [r[0], r[1], mix(r[1], '#ffffff', 0.3)];
  }
  function mix(a, b, k) {
    const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const [p, q] = [h(a), h(b)];
    return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }

  const costTag = o => o.chest
    ? `<span class="cost chest"><img src="${UI.src('chest')}" alt="">${o.chest}장</span>`
    : `<span class="cost"><img src="${A.coinIcon()}" alt="">${o.price}</span>`;
  const okMark = () => UI.iconImg('check', 'ok');
  const sec = (label, k) => `<div class="csec"${k ? ` data-s="${k}"` : ''}>${label}</div>`;

  // 내 농장 꾸미기 카드 그림: 타일셋에서 오려 낸 물건, 동물은 첫 장면을 그림만큼 오려서
  const faceCache = {};
  function farmThumb(spot, id) {
    const key = `${spot}.${id}`;
    if (faceCache[key]) return faceCache[key];
    let c;
    if (spot === 'animal') {
      const im = A.img[`animal.${id}`], fw = im.height;
      const [c0, x0] = G.Scene.makeCanvas(fw, fw);
      x0.drawImage(im, 0, 0, fw, fw, 0, 0, fw, fw);
      const d = x0.getImageData(0, 0, fw, fw).data;
      let l = fw, t = fw, r = 0, b = 0;
      for (let i = 0; i < fw * fw; i++) if (d[i * 4 + 3]) { const px = i % fw, py = (i / fw) | 0; l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
      const [c1, x1] = G.Scene.makeCanvas(r - l + 1, b - t + 1);
      x1.drawImage(c0, l, t, r - l + 1, b - t + 1, 0, 0, r - l + 1, b - t + 1);
      c = c1;
    } else if (G.farmItem(spot, id).art) {
      c = G.pixelArtCanvas(G.farmItem(spot, id).art);   // 똥처럼 직접 찍은 그림
    } else {
      const sp = G.farmItem(spot, id).spr, [c1, x1] = G.Scene.makeCanvas(sp[2], sp[3]);
      x1.drawImage(A.img.tiles, sp[0], sp[1], sp[2], sp[3], 0, 0, sp[2], sp[3]);
      c = c1;
    }
    return (faceCache[key] = { src: c.toDataURL(), w: c.width, h: c.height });
  }
  function farmFace(spot, id) {
    const th = farmThumb(spot, id), k = Math.min(1, 19 / th.w, 18 / th.h);
    return `<span class="dface"><img src="${th.src}" alt="" style="width:calc(var(--u) * ${+(th.w * k).toFixed(2)});height:calc(var(--u) * ${+(th.h * k).toFixed(2)})"></span>`;
  }
  function farmHtml() {
    const f = closet.farm;
    const card = (spot, o, on, own) => `<button class="ccard dcard${on ? ' on' : ''}" data-f="${spot}" data-id="${o.id}">` +
      `${farmFace(spot === 'buddy' ? 'animal' : spot, o.id)}<span class="nm">${o.name}</span>${own ? (on ? okMark() : '') : costTag(o)}</button>`;
    const one = spot => o => card(spot, o, f[spot] === o.id, Save.ownsFarm(spot, o.id));
    const grid = cards => `<div class="cgrid">${cards.join('')}</div>`;
    const huts = G.FARM.hut.items.map(o => {
      const own = Save.ownsFarm('hut', o.id), on = f.hut === o.id;
      const cost = own ? '' : `<img class="cost${o.chest ? ' chest' : ''}" src="${o.chest ? UI.src('chest') : A.coinIcon()}" alt="">`;
      return `<button class="cchip${on ? ' on' : ''}" data-f="hut" data-id="${o.id}" aria-label="${o.name}"><img src="${UI.chipSrc(...o.ramp)}" alt="">${cost}</button>`;
    }).join('');
    const pals = G.FARM.animal.items.filter(o => closet.farmSaved.animals.includes(o.id));
    return sec('집', 'hut') + `<div class="cchips">${huts}</div>` +
      sec('우물', 'well') + grid(G.FARM.well.items.map(one('well'))) +
      sec('덤불·꽃', 'bush') + grid([...G.FARM.bush.items.map(one('bush')), ...G.FARM.flower.items.map(one('flower'))]) +
      sec('똥', 'poop') + grid(G.FARM.poop.items.map(one('poop'))) +
      sec('동물', 'animal') + grid(G.FARM.animal.items.map(o => card('animal', o, f.animals.includes(o.id), Save.ownsFarm('animal', o.id)))) +
      sec('같이 가는 친구', 'buddy') + grid(pals.map(o => card('buddy', o, f.buddy === o.id, true)));
  }

  function cardFace(part, o) {
    if (part === 'hair') return `<img class="pt" src="${A.portrait(Object.assign({}, closet.look, { hair: o.id }))}" alt="">`;
    return `<span class="fxbg"><img src="${A.vfxIcon(o.vfx || 'Smoke and Dust/Dust Cloud', 0.3)}" alt=""></span>`;
  }
  function partHtml(part) {
    const c = closet;
    if (CARDS[part]) {
      return `<div class="cgrid n${CARDS[part]}">${itemsFor(part).map(o => {
        const own = Save.owns(part, o.id), on = c.look[part] === o.id;
        return `<button class="ccard${on ? ' on' : ''}" data-p="${part}" data-id="${o.id}">${cardFace(part, o)}` +
          `<span class="nm">${o.name}</span>${own ? (on ? okMark() : '') : costTag(o)}</button>`;
      }).join('')}</div>`;
    }
    return `<div class="cchips">${itemsFor(part).map(o => {
      const own = Save.owns(part, o.id), on = c.look[part] === o.id, [lo, mid, hi] = chipColors(part, o.ramp);
      const cost = own ? '' : `<img class="cost${o.chest ? ' chest' : ''}" src="${o.chest ? UI.src('chest') : A.coinIcon()}" alt="">`;
      return `<button class="cchip${on ? ' on' : ''}" data-p="${part}" data-id="${o.id}" aria-label="${o.name || PARTS[part].label}">` +
        `<img src="${UI.chipSrc(lo, mid, hi)}" alt="">${cost}</button>`;
    }).join('')}</div>`;
  }
  function skillHtml() {
    const cur = Save.skill();
    return `<div class="cgrid">${G.SKILL_ORDER.map(k => {
      const d = SK[k], open = Save.skillOpen(k), on = k === cur;
      return `<button class="ccard${on ? ' on' : ''}${open ? '' : ' locked'}" data-skill="${k}"${open ? '' : ' disabled'}>` +
        `<span class="fxbg"><img src="${A.vfxIcon(d.icon)}" alt=""></span><span class="nm">${open ? d.name : G.stageLabel(d.unlock - 1)}</span>` +
        `${on ? okMark() : ''}${open ? '' : UI.iconImg('lock', 'lk')}</button>`;
    }).join('')}</div>`;
  }

  function renderCloset(picked) {
    const c = closet, made = c.mode !== 'create';
    $('closetCoins').innerHTML = made ? coinHtml(Save.coins()) : '';
    $('btnClosetBack').classList.toggle('hidden', !made && !Save.made());
    // 모습이 바뀔 때만 다시 고른다 (필살기 탭에서 터뜨린 이펙트가 안 지워지게)
    const mode = c.tab === 'trail' ? 'roll' : 'idle', key = JSON.stringify(c.look) + mode;
    if (lookPreview.key !== key) { lookPreview.set(c.look, mode); lookPreview.key = key; }
    const farmTab = c.tab === 'farm';
    $('lookCanvas').classList.toggle('hidden', farmTab);
    farmCv.classList.toggle('hidden', !farmTab);
    if (farmTab) G.Lobby.show(c.look, c.farm);

    $('lookTabs').innerHTML = tabsFor(c.mode).map(t =>
      `<button class="ctab${t === c.tab ? ' on' : ''}" data-t="${t}">${UI.iconImg(TAB[t].icon)}<span>${TAB[t].label}</span></button>`).join('');
    for (const b of $('lookTabs').querySelectorAll('button')) b.addEventListener('click', () => pickTab(b.dataset.t));

    const body = $('lookBody'), top = body.scrollTop;
    body.innerHTML = farmTab ? farmHtml() : c.tab === 'skill' ? sec('필살기') + skillHtml()
      : TAB[c.tab].parts.map(p => sec(SEC[p] || PARTS[p].label) + partHtml(p)).join('');
    for (const b of body.querySelectorAll('button[data-p]')) b.addEventListener('click', () => pickItem(b.dataset.p, b.dataset.id));
    for (const b of body.querySelectorAll('button[data-f]')) b.addEventListener('click', () => pickFarm(b.dataset.f, b.dataset.id));
    for (const b of body.querySelectorAll('button[data-skill]')) b.addEventListener('click', () => pickSkill(b.dataset.skill));
    body.scrollTop = picked ? top : 0;
    if (picked) {   // 누른 칸이 뽕
      const b = body.querySelector(`[data-p="${picked[0]}"][data-id="${picked[1]}"], [data-f="${picked[0]}"][data-id="${picked[1]}"], [data-skill="${picked[1]}"]`);
      if (b) b.classList.add('pick');
    }

    // 아래 줄: 만들기 → [아무거나] [시작], 안 가진 걸 입어 보는 중 → [되돌리기] [구매], 그 밖엔 없음
    const bar = $('lookBtns');
    let html = '';
    if (!made) {
      html = `<button class="cream" data-act="dice"><span>아무거나</span></button><button class="yellow" data-act="go"><span>이 모습으로 시작!</span></button>`;
    } else if (c.trying || c.ftry) {
      const it = c.ftry ? G.farmItem(c.ftry.spot, c.ftry.id) : G.lookItem(c.trying, c.look[c.trying]);
      const buy = it.chest ? `<button class="green poor" data-act="buy"><img src="${UI.src('chest')}" alt=""><span>${it.chest}장 별 상자</span></button>`
        : Save.coins() < it.price ? `<button class="green poor" data-act="buy"><span>코인이 모자라요</span></button>`
        : `<button class="green" data-act="buy"><img src="${A.coinIcon()}" alt=""><span>${it.price} 구매</span></button>`;
      html = `<button class="cream" data-act="undo"><span>되돌리기</span></button>${buy}`;
    }
    bar.innerHTML = html;
    bar.classList.toggle('hidden', !html);
    for (const b of bar.querySelectorAll('button')) b.addEventListener('click', () => closetAct(b.dataset.act));
  }

  // 입어 보던(놓아 보던) 안 가진 꾸미기를 벗는다
  function untry() {
    closet.look = Object.assign({}, closet.saved);
    closet.trying = null;
    if (closet.ftry) {
      closet.ftry = null;
      closet.farm = copyFarm(closet.farmSaved);
      G.Lobby.setFarm(closet.farm);
    }
  }

  // 농장 탭: 가진 건 바로 놓고(펑 + 반짝), 안 가진 건 놓아 보기 → [되돌리기] [구매]. 가진 동물은 깡충, 친구는 바로 바꾼다.
  function saveFarm(f) {
    closet.farmSaved = f;
    closet.farm = copyFarm(f);
    Save.setFarm(f);
    G.Lobby.setFarm(closet.farm);
  }
  function pickFarm(spot, id) {
    S.init();
    const c = closet;
    untry();
    if (spot === 'buddy') {
      if (c.farmSaved.buddy !== id) saveFarm(Object.assign(copyFarm(c.farmSaved), { buddy: id }));
      G.Lobby.burst('buddy', id);
      S.jump();
    } else if (Save.ownsFarm(spot, id)) {
      if (spot === 'animal') G.Lobby.burst('animal', id);
      else if (c.farmSaved[spot] !== id) { saveFarm(Object.assign(copyFarm(c.farmSaved), { [spot]: id })); G.Lobby.burst(spot); }
      S.jump();
    } else {
      if (spot === 'animal') c.farm.animals.push(id);
      else c.farm[spot] = id;
      c.ftry = { spot, id };
      G.Lobby.setFarm(c.farm);
      S.ting();
    }
    renderCloset([spot, id]);
  }

  function pickTab(t) {
    if (t === closet.tab) return;
    S.init();
    untry();
    closet.tab = t;
    renderCloset();
  }

  function pickItem(part, id) {
    S.init();
    const c = closet;
    untry();
    if (Save.owns(part, id)) {
      c.saved[part] = id;
      c.look = Object.assign({}, c.saved);
      if (c.mode !== 'create') Save.setLook(c.saved);
      S.jump();
    } else {
      c.look[part] = id;
      c.trying = part;
      S.ting();
    }
    renderCloset([part, id]);
  }

  function pickSkill(k) {
    S.init();
    Save.setSkill(k);
    S.jump();
    lookPreview.burst(SK[k].icon);
    renderCloset(['skill', k]);
  }

  function closetAct(act) {
    const c = closet;
    if (act === 'dice') return rollDice();
    if (act === 'go') {
      Save.setLook(c.saved);
      S.fever();
      fade(stages);
      return;
    }
    if (act === 'undo') { untry(); S.jump(); renderCloset(); return; }
    if (act === 'buy' && c.ftry) {
      const { spot, id } = c.ftry;
      if (!Save.buyFarm(spot, id)) {
        S.whiff();
        const b = $('lookBtns').querySelector('[data-act="buy"]');
        if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
        return;
      }
      const f = copyFarm(c.farmSaved);
      if (spot === 'animal') { if (!f.animals.includes(id)) f.animals.push(id); }
      else f[spot] = id;
      c.ftry = null;
      saveFarm(f);
      G.Lobby.burst(spot, id);
      farmSeen();
      S.harvest();
      renderCloset([spot, id]);
      return;
    }
    if (act === 'buy' && c.trying) {
      const part = c.trying, id = c.look[part];
      if (!Save.buy(part, id)) {   // 코인 모자람·상자 전용
        S.whiff();
        const b = $('lookBtns').querySelector('[data-act="buy"]');
        if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
        return;
      }
      c.saved[part] = id;
      Save.setLook(c.saved);
      c.trying = null;
      farmSeen();
      S.harvest();
      lookPreview.burst('Pickups and UI/Coin Sparkle');
      renderCloset([part, id]);
    }
  }

  // 엔터: 만들기면 시작, 입어 보는 중이면 구매, 아니면 나가기
  function closetAction() {
    if (closet.mode === 'create') return closetAct('go');
    if (closet.trying || closet.ftry) return closetAct('buy');
    closetBack();
  }

  function closetBack() {
    untry();
    if (closet.mode !== 'create') Save.setLook(closet.saved);
    title();
  }

  function rollDice() {
    const c = closet;
    for (const t of tabsFor(c.mode)) for (const p of TAB[t].parts) {
      const items = itemsFor(p);
      c.saved[p] = items[Math.floor(Math.random() * items.length)].id;
    }
    c.look = Object.assign({}, c.saved);
    S.jump();
    renderCloset();
  }

  // ---------------------------------------------------------------- 스테이지 선택
  // c = 보여 줄 장 (없으면 마지막에 한 판이 있는 장, 아직 안 했으면 지금 할 판이 있는 장)
  function stages(c) {
    G.game.toMenu();
    show('stages');
    going = false;
    // 지금 할 칸: 열렸는데 아직 못 깬 첫 칸, 다 깼으면 열린 마지막 칸. 내 농부가 그 앞에 선다.
    const nextOpen = G.STAGES.findIndex((_, i) => Save.stageOpen(i) && !Save.cleared(i));
    let cur = nextOpen;
    if (cur < 0) for (let i = G.STAGES.length - 1; i >= 0 && cur < 0; i--) if (Save.stageOpen(i)) cur = i;
    cur = Math.max(0, cur);
    // 내 농부가 설 칸: 판을 하고 돌아오면 그 판 (2장까지 왔어도 1장 판을 했으면 1장 지도의 그 칸 — 사용자).
    // 막 깬 판 바로 다음 칸이 지금 할 칸이면 그 칸 (지도에서 한 칸 굴러가는 연출, 장 끝이면 다음 장으로 굴러 들어온다)
    const back = played < 0 || (Save.cleared(played) && cur === played + 1) ? cur : played;
    // 내 농부 한마디: 판을 깨고 다음 칸으로 굴러가면 clear, 지고 왔으면 lose, 그 밖엔 open
    const mood = c ? 'open' : lastWin === false ? 'lose' : lastWin && back !== played ? 'clear' : 'open';
    lastWin = null;
    const ch = G.CHAPTERS[(c || G.STAGES[back].ch) - 1], idx = [...Array(ch.count)].map((_, k) => ch.from + k);
    // 지도 음악은 장마다: 1장은 메인 곡, 2장은 동굴 판 곡과 어울리는 지도 곡 (없으면 메인 곡)
    G.Music.play(ch.n === 1 ? 'title' : 'map' + ch.n);   // 곡이 없는 장 지도는 FALLBACK 으로 title
    // 장 이름은 머리에 두지 않고 리본으로만: 처음 지도를 열 때와 다른 장으로 넘어올 때 내려왔다 올라간다
    if (shownCh !== ch.n) chapterCard(ch, false);   // 다른 장으로 넘어올 때 어둠에서 밝아지는 건 G.Fade 가 한다
    shownCh = ch.n;
    $('chapterStars').innerHTML = `<i>★</i>${idx.reduce((n, i) => n + Save.stars(i), 0)}/${ch.count * 3}`;
    // 다 지나온 장이면 내 농부는 마지막 칸 앞 (다음 장으로 가는 길목), 아직 안 온 장이면 첫 칸 앞
    const P = G.StageMap.nodes(ch.n), backCh = G.STAGES[back].ch;
    // 장 끝 문은 다음 장 첫 판이 열려야(= 이 장 12번째 판을 깨야) 열린다. 다음 장이 아직 없으면 늘 잠김 — 모든 장이 같다
    const nx = G.CHAPTERS[ch.n], nxOpen = !!nx && Save.stageOpen(nx.from);
    G.StageMap.show(Save.look(), ch.n, backCh === ch.n ? back - ch.from : backCh > ch.n ? P.length - 1 : 0, ch.count,
      nxOpen ? 'open' : 'locked',
      { next: nextOpen >= ch.from && nextOpen < ch.from + ch.count ? nextOpen - ch.from : -1, mood });
    // 칸은 지도 위 길에 얹는 버튼 (다음 할 칸은 금색으로 두근두근, 화살표는 내 농부가 그 칸 앞에 서 있을 때 농부 머리 위에)
    let html = idx.map(i => {
      const s = G.STAGES[i], open = Save.stageOpen(i), n = Save.stars(i), [x, y] = P[i - ch.from];
      const ic = { boss: 'boss', rescue: 'chicken', survive: 'timer' }[s.goal];
      const tag = ic ? `<img class="tag ${s.goal}" src="${A.icon(ic)}" alt="">` : '';
      const cls = ['node', open ? '' : 'locked', i === nextOpen ? 'next' : '', s.goal === 'boss' ? 'boss' : ''].filter(Boolean).join(' ');
      return `<button class="${cls}" data-i="${i}" style="left:calc(var(--u) * ${x});top:calc(var(--u) * ${y})"${open ? '' : ' disabled'}>` +
        `${tag}<b>${i - ch.from + 1}</b>` +
        `${open ? `<span class="stars">${starRow(n)}</span>` : ''}</button>`;
    }).join('');
    // 장 넘기기: 다음 장이 열렸으면 윗 울타리 길목에 통통 뛰는 위 화살표, 안 열렸으면 닫힌 문(지도 그림)의 자물쇠.
    // 앞 장은 아래 길 입구에 아래 화살표
    const ex = G.StageMap.exit(ch.n), en = G.StageMap.entry(ch.n), gt = G.StageMap.gate(ch.n);
    const at = p => `left:calc(var(--u) * ${p[0]});top:calc(var(--u) * ${p[1]})`;
    if (nx && ex && nxOpen) html += `<button class="chgo up" data-c="${nx.n}" style="${at(ex)}"><i></i><span>${nx.n}장</span></button>`;
    else if (gt) html += `<button class="chlock" style="${at(gt)}" aria-label="${ch.n + 1}장 잠김"></button>`;
    if (ch.n > 1 && en)
      html += `<button class="chgo down" data-c="${ch.n - 1}" style="${at(en)}"><span>${ch.n - 1}장</span><i></i></button>`;
    $('stageNodes').innerHTML = html;
    for (const b of $('stageNodes').querySelectorAll('.node:not(.locked)'))
      b.addEventListener('click', () => pickNode(+b.dataset.i));
    for (const b of $('stageNodes').querySelectorAll('.chgo'))
      b.addEventListener('click', () => { S.init(); if (going) return; if (!G.Fade.busy) S.jump(); fade(() => stages(+b.dataset.c)); });
    for (const b of $('stageNodes').querySelectorAll('.chlock'))
      b.addEventListener('click', () => { S.init(); if (going) return; S.whiff(); G.StageMap.rattle(); });
    renderChests(ch.n);
  }

  // ---------------------------------------------------------------- 장 별 상자 (지도 머리 아래 줄)
  // 별 1/3 · 2/3 · 전부에 상자. 열 수 있으면 통통 튀고, 누르면 열린다.
  // 아직 못 여는 상자를 누르면 안에 든 것을 흐리게 보여 준다 (글 설명 없이 ★숫자 + 보상 그림만)
  let chestCh = 1, chestIt = null;
  function renderChests(chn) {
    chestCh = chn;
    const list = G.Chests.list(chn);
    $('chestBar').classList.toggle('hidden', !list.length);
    if (!list.length) return;
    const { max, have } = list[0];
    $('chestFill').style.width = `${Math.min(100, have / max * 100)}%`;
    $('chestBtns').innerHTML = list.map(o => {
      const st = o.opened ? 'opened' : o.ready ? 'ready' : 'locked';
      return `<button class="mchest ${st}" data-k="${o.k}" style="left:${o.need / max * 100}%">` +
        `<img src="${G.UIArt.src(o.opened ? 'chestOpen' : 'chest')}" alt=""><span>★${o.need}</span></button>`;
    }).join('');
    for (const b of $('chestBtns').querySelectorAll('.mchest')) b.addEventListener('click', () => tapChest(+b.dataset.k));
  }
  function tapChest(k) {
    S.init();
    if (going) return;
    const it = G.Chests.list(chestCh)[k];
    if (!it) return;
    if (it.ready) chestPop(G.Chests.open(chestCh, k), 'open');
    else { S.whiff(); chestPop(it, it.opened ? 'done' : 'peek'); }
  }
  function prizeHtml(it) {
    if (it.coins) return `<img src="${A.coinIcon()}" alt=""><b class="n">+${it.coins.toLocaleString()}</b>`;
    if (it.farm) {
      const o = G.farmItem(it.farm[0], it.farm[1]);
      return `<img src="${o.ramp ? UI.chipSrc(...o.ramp) : farmThumb(it.farm[0], o.id).src}" alt=""><b>${o.name}</b>`;
    }
    const [part, id] = it.item, o = G.lookItem(part, id);
    const face = part === 'trail' ? `<img src="${A.vfxIcon(o.vfx, 0.3)}" alt="">` : `<span class="sw" style="${swatch(part, o)}"></span>`;
    return `${face}<b>${o.name}</b>`;
  }
  function chestPop(it, mode) {
    chestIt = it;
    const pop = $('chestPop'), img = $('chestImg'), prize = $('chestPrize');
    pop.className = `overlay ${mode}`;
    $('chestRibbon').className = 'ribbon' + (mode === 'open' ? '' : ' blue');
    $('chestTitle').textContent = mode === 'open' ? '상자!' : `★ ${it.need}`;
    img.src = G.UIArt.src(mode === 'done' ? 'chestOpen' : 'chest');
    img.className = '';
    $('chestBig').classList.remove('burst');
    prize.innerHTML = prizeHtml(it);
    prize.className = 'cprize';
    $('btnChestWear').classList.add('hidden');
    if (mode !== 'open') return;
    // 덜컹덜컹 → 뚜껑이 열리며 반짝 → 보상이 튀어나온다
    img.className = 'shake';
    S.jump();
    setTimeout(() => {
      if (chestIt !== it) return;
      img.src = G.UIArt.src('chestOpen');
      img.className = 'pop';
      $('chestBig').classList.remove('burst'); void $('chestBig').offsetWidth; $('chestBig').classList.add('burst');
      prize.classList.add('show');
      S.fever();
      if (it.coins) { const n = prize.querySelector('.n'); n.textContent = '+0'; countUp(n, it.coins); }
      $('btnChestWear').classList.toggle('hidden', !it.item && !it.farm);
      $('btnChestWear').querySelector('span').textContent = it.farm ? '놓아 보기' : '입어 보기';
    }, 650);
  }
  function closeChest(wear) {
    $('chestPop').classList.add('hidden');
    const it = chestIt;
    chestIt = null;
    if (wear && it && it.farm) {
      Save.setFarm(Object.assign(Save.farm(), { [it.farm[0]]: it.farm[1] }));
      fade(() => openCloset('edit', it.farm[0]));   // 농장 탭
      return;
    }
    if (wear && it && it.item) {
      Save.setLook(Object.assign({}, Save.look(), { [it.item[0]]: it.item[1] }));
      fade(() => openCloset('edit', it.item[0]));   // 그 부위가 있는 탭
      return;
    }
    renderChests(chestCh);
  }

  let played = -1;   // 마지막에 한 판 (지도로 돌아올 때 그 판이 있는 장·칸으로)
  let lastWin = null;   // 그 판을 이겼나 (결과 창을 거쳐 왔을 때만, 설정 창에서 그만두면 null)
  const go = i => { played = i; lastWin = null; G.game.startStage(i, Save.skill()); };   // 출발 준비 화면 없이 바로
  // 지도에서 내 농부를 누르면 서 있는 칸을 누른 것과 같다
  G.StageMap.onFarmer = (c, k) => {
    const ch = G.CHAPTERS[c - 1];
    if (current === 'stages' && k < ch.count && Save.stageOpen(ch.from + k)) pickNode(ch.from + k);
  };

  // 지도 칸을 누르면: 내 농부가 길을 따라 그 칸까지 굴러가고(앞뒤 어느 쪽이든, 멀어도 0.8초 안), 닿으면 판 시작.
  // 굴러가는 동안 다른 단추는 안 먹고, 칸을 또 누르면 바로 닿는다
  let going = false;
  function pickNode(i) {
    S.init();
    if (G.Fade.busy) return;
    if (going) { G.StageMap.hurry(); return; }
    going = true;
    S.launch(2);
    G.StageMap.goTo(i - G.chapterOf(i).from, () => { if (!fade(() => { going = false; go(i); })) going = false; });
  }

  let shownCh = 0;
  // fade: 다른 장으로 넘어올 때만 지도가 어둠에서 밝아진다 (처음 열 때는 리본만)
  function chapterCard(ch, fade) {
    $('chapterCardT').textContent = `${ch.n}장`;
    $('chapterCardS').textContent = ch.name;
    el.stages.classList.remove('swap');
    for (const n of fade ? [$('chapterCard'), el.stages] : [$('chapterCard')]) {
      n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap');
    }
  }

  // ---------------------------------------------------------------- 결과
  function result(r) {
    last = r;
    lastWin = !!r.win;
    el.result.classList.remove('again');
    show('result');
    const s = G.STAGES[r.stage];
    el.result.classList.toggle('lose', !r.win);
    $('resRibbon').className = 'ribbon' + (r.win ? '' : ' lose');
    $('resTitle').textContent = r.win ? '클리어!' : '실패…';
    $('resStage').textContent = `${G.stageLabel(r.stage)} ${s.name}`;
    // 큰 별 셋: 하나씩 '뽕' 하고 켜진다 (가운데가 조금 크고 높게)
    $('resStars').innerHTML = r.win ? [0, 1, 2].map(k => `<i class="${r.stars[k] ? 'on' : ''}" style="--k:${k}"></i>`).join('') : '';
    // 별 조건 줄: 이룬 것은 별이 켜지고, 못 이룬 것은 흐리게
    $('resConds').innerHTML = G.StarCond.rows(s, r.conds || [], false);

    const c = r.coins || { total: 0, kill: 0, clear: 0, star: 0, newStars: 0 };
    $('resCoins').innerHTML = `<div class="got"><img src="${A.coinIcon()}" alt=""><b data-n="${c.total}">+0</b></div>` +
      `<div class="why">점수 ${r.score.toLocaleString()}${c.star ? ` · 새 별 보너스 ${c.star}` : ''}</div>`;
    countUp($('resCoins').querySelector('b'), c.total);

    // 새 필살기는 바로 들고 가게 한다 (다음 판에서 써 보며 알게)
    if (r.skills && r.skills.length) Save.setSkill(r.skills[r.skills.length - 1]);
    const cards = (r.skills || []).map(k =>
      `<div class="unlock"><img class="fx" src="${A.vfxIcon(SK[k].icon)}" alt=""><div><b>새 필살기!</b><br>${SK[k].name}</div></div>`);
    // 처음 잡은 몬스터·처음 거둔 작물: 도감 카드 하나 (누르면 도감의 그 칸으로)
    const nm = [...(r.newMons || []), ...(r.newCrops || [])];
    if (nm.length) {
      const k = nm[0], crop = !!G.CROPS[k], th = crop ? G.Dex.cropThumb(k, true) : G.Dex.thumb(k, true);
      cards.push(`<button id="btnResDex" class="unlock dexnote"><img src="${th.src}" alt=""${crop ? ` style="height:calc(var(--u) * ${th.h})"` : ''}>` +
        `<div><b>도감 등록!</b><br>${crop ? G.CROPS[k].name : G.ENEMY_DEFS[k].name}${nm.length > 1 ? ` 외 ${nm.length - 1}` : ''}</div></button>`);
    }
    if (canBuySomething()) cards.push(`<button id="btnResCloset" class="unlock shopnote"><img src="${A.portrait(Save.look())}" alt=""><div><b>살 수 있는 꾸미기가 있어요</b></div></button>`);
    $('resUnlock').innerHTML = cards.join('');
    const rc = $('btnResCloset');
    if (rc) rc.addEventListener('click', () => fade(openShop));
    const rd = $('btnResDex');
    if (rd) rd.addEventListener('click', () => fade(() => openDex(nm[0])));

    const hasNext = r.win && r.stage + 1 < G.STAGES.length;
    $('btnNext').classList.toggle('hidden', !hasNext);
    $('btnResRetry').className = hasNext ? 'cream' : 'yellow';
    if (r.win) {
      S.fever();
      r.stars.forEach((on, k) => { if (on) setTimeout(() => current === 'result' && S.coin(), 450 + k * 280); });
    } else S.gameover();
  }

  // 코인 숫자가 0 부터 올라간다
  function countUp(b, n) {
    const t0 = performance.now(), dur = 600, delay = 900;
    const tick = now => {
      if (!b.isConnected) return;
      const k = Math.max(0, Math.min(1, (now - t0 - delay) / dur));
      b.textContent = '+' + Math.round(n * k).toLocaleString();
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function next() {
    if (!last) return;
    go(last.stage + 1);
  }
  function retry() {
    if (!last) return;
    go(last.stage);
  }

  // ---------------------------------------------------------------- 키보드
  function onKey(k) {
    const ok = k === ' ' || k === 'Enter';
    if (G.Fade.busy) return ok || k === 'Escape';
    if (current === 'menu' && splashOn()) { if (ok) { endSplash(); return true; } return false; }
    if (current === 'menu' && settingsOpen()) { if (ok || k === 'Escape') { closeSettings(); return true; } return false; }
    if (current === 'menu' && ok) { fade(play); return true; }
    if (current === 'closet') {
      if (ok) { closetAction(); return true; }
      if (k === 'Escape' && (closet.mode !== 'create' || Save.made())) { fade(closetBack); return true; }
    }
    if (current === 'stages' && !$('chestPop').classList.contains('hidden')) {
      if (ok || k === 'Escape') { closeChest(false); return true; }
    }
    if (current === 'stages' && k === 'Escape') { if (!going) fade(title); return true; }
    if (current === 'dex' && k === 'Escape') { fade(dexBack); return true; }
    if (current === 'result') {
      if (ok) { fade(last.win && last.stage + 1 < G.STAGES.length ? next : retry); return true; }
      if (k === 'Escape') { fade(stages); return true; }
    }
    return false;
  }

  $('btnStages').addEventListener('click', () => fade(play));
  $('btnChestOk').addEventListener('click', () => closeChest(false));
  $('btnChestWear').addEventListener('click', () => closeChest(true));
  $('btnFarm').addEventListener('click', () => fade(openFarm));
  $('btnDex').addEventListener('click', () => fade(() => openDex()));
  $('btnDexBack').addEventListener('click', () => fade(dexBack));
  $('btnSettings').addEventListener('click', openSettings);
  $('btnSettingsOk').addEventListener('click', closeSettings);
  $('lobbyCoins').addEventListener('click', () => fade(openShop));
  $('btnClosetBack').addEventListener('click', () => fade(closetBack));
  $('btnStagesBack').addEventListener('click', () => { if (!going) fade(() => title()); });
  $('btnNext').addEventListener('click', () => fade(next));
  $('btnResRetry').addEventListener('click', () => fade(retry));
  $('btnResList').addEventListener('click', () => fade(() => stages()));

  G.Screens = { hideAll, title, stages, openCloset, openDex, result, onKey };
})();
