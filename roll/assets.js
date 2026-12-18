// 굴러라 농부 — 에셋 목록, 로더, 팔레트 틴트 (../assets 의 원본을 그대로 사용)
window.G = window.G || {};

(function () {
  const SS = '../assets/sunnyside/Sunnyside_World_ASSET_PACK_V2.1/Sunnyside_World_Assets/';
  const VX = '../assets/vfx/Spritesheets/';
  const CHAR_FW = 96, CHAR_FH = 64, CHAR_AX = 48, CHAR_AY = 39;

  const HUMAN_ANIMS = { idle: ['IDLE', 'idle', 9], roll: ['ROLL', 'roll', 10], death: ['DEATH', 'death', 13], hurt: ['HURT', 'hurt', 8],
                        walk: ['WALKING', 'walk', 8], water: ['WATERING', 'watering', 5], jump: ['JUMP', 'jump', 9] };
  const HAIRS = ['shorthair', 'longhair', 'curlyhair', 'bowlhair', 'mophair', 'spikeyhair'];
  const GOBLIN_ANIMS = { idle: 'spr_idle_strip9', walk: 'spr_walk_strip8', hurt: 'spr_hurt_strip8', death: 'spr_death_strip13', run: 'spr_run_strip8' };
  const SKELETON_ANIMS = { idle: 'skeleton_idle_strip6', walk: 'skeleton_walk_strip8', hurt: 'skeleton_hurt_strip7', death: 'skeleton_death_strip10' };

  const VFX_LIST = [
    'Hit Sparks/Hit Spark', 'Hit Sparks/Heavy Hit', 'Hit Sparks/Critical Star', 'Hit Sparks/Punch Impact',
    'Hit Sparks/Fire Hit', 'Hit Sparks/Pierce Spark', 'Hit Sparks/Blunt Thud',
    'Explosions/Big Boom', 'Explosions/Blast', 'Explosions/Shockwave', 'Explosions/Small Pop',
    'Lightning/Bolt Strike', 'Lightning/Chain Lightning', 'Lightning/Thunder Impact',
    'Fire/Fire Puff', 'Fire/Torch', 'Projectiles/Magic Missile', 'Magic/Wind Gust', 'Magic/Buff Up', 'Magic/Water Splash',
    'Smoke and Dust/Smoke Puff', 'Smoke and Dust/Dust Cloud', 'Smoke and Dust/Landing Dust', 'Smoke and Dust/Dirt Kick',
    'Pickups and UI/Coin Sparkle', 'Pickups and UI/Star Burst', 'Pickups and UI/Level Up', 'Pickups and UI/Item Glow',
    'Ambient/Rain', 'Ambient/Bubbles',
    // 구르기 효과 (꾸미기)
    'Ambient/Falling Leaves', 'Ambient/Sparkles Ambient', 'Fire/Ember Rise', 'Ambient/Fireflies',
    'Lightning/Spark Trail', 'Ambient/Stars Twinkle',
  ];

  const manifest = {};
  manifest.tiles = SS + 'Tileset/spr_tileset_sunnysideworld_16px.png';
  for (const [anim, [dir, name, n]] of Object.entries(HUMAN_ANIMS))
    for (const layer of ['base', 'tools', ...HAIRS])
      manifest[`human.${layer}.${anim}`] = `${SS}Characters/Human/${dir}/${layer}_${name}_strip${n}.png`;
  for (const [a, f] of Object.entries(GOBLIN_ANIMS)) manifest[`goblin.${a}`] = `${SS}Characters/Goblin/PNG/${f}.png`;
  for (const [a, f] of Object.entries(SKELETON_ANIMS)) manifest[`skeleton.${a}`] = `${SS}Characters/Skeleton/PNG/${f}.png`;
  for (const v of VFX_LIST) manifest[`vfx.${v}`] = `${VX}${v}.png`;
  for (const c of Object.keys(G.CROPS)) for (let i = 0; i <= 5; i++) manifest[`crop.${c}.${i}`] = `${SS}Elements/Crops/${c}_0${i}.png`;
  manifest.soil = SS + 'Elements/Crops/soil_01.png';
  manifest.glint = SS + 'Elements/VFX/Glint/spr_deco_glint_01_strip6.png';
  manifest['icon.alert'] = SS + 'UI/expression_alerted.png';
  manifest['icon.pointer'] = SS + 'UI/indicator.png';
  manifest['icon.timer'] = SS + 'UI/sandtimer.png';
  manifest['icon.attack'] = SS + 'UI/expression_attack.png';
  manifest['hand.open'] = SS + 'UI/hand_open_01.png';
  manifest['hand.closed'] = SS + 'UI/hand_closed_01.png';
  manifest.crate = SS + 'Elements/Crops/crate_base.png';
  for (const a of ['sheep_01', 'cow', 'chicken_01', 'pig_01', 'duck_01']) manifest[`animal.${a.replace('_01', '')}`] = `${SS}Elements/Animals/spr_deco_${a}_strip4.png`;
  // 타이틀 마당
  manifest['goblin.carry'] = `${SS}Characters/Goblin/PNG/spr_carry_strip8.png`;
  manifest['goblin.run'] = `${SS}Characters/Goblin/PNG/spr_run_strip8.png`;
  manifest['deco.windmill'] = `${SS}Elements/Other/spr_deco_windmill_strip9.png`;
  manifest['deco.tree'] = `${SS}Elements/Plants/spr_deco_tree_01_strip4.png`;
  manifest['deco.pine'] = `${SS}Elements/Plants/spr_deco_tree_02_strip4.png`;
  manifest['deco.mushroom'] = `${SS}Elements/Plants/spr_deco_mushroom_red_01_strip4.png`;
  manifest['deco.mushroomBlue'] = `${SS}Elements/Plants/spr_deco_mushroom_blue_01_strip4.png`;   // 2장 동굴
  manifest['icon.love'] = SS + 'UI/expression_love.png';
  manifest['icon.basket'] = SS + 'UI/basket.png';
  manifest['icon.sword'] = SS + 'UI/sword.png';
  manifest['icon.shot'] = SS + 'UI/arrow_up.png';
  manifest['ui.arrowL'] = SS + 'UI/arrow_left.png';
  manifest['ui.arrowR'] = SS + 'UI/arrow_right.png';
  manifest['ui.arrowD'] = SS + 'UI/arrow_up-1.png';   // 이름과 달리 아래 화살표
  manifest['ui.hammer'] = SS + 'UI/hammer.png';
  manifest['icon.indicator'] = SS + 'UI/indicator.png';

  const img = {};
  const sheets = { goblin: {}, skeleton: {} };
  const TINTS = { gray: ['#808080', 'saturation'], gold: ['#ffd23a', 'multiply'], red: ['#ff3b2f', 'hue'], orange: ['#ff8a1a', 'hue'] };

  function tint(src, color, mode) {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = mode;
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(src, 0, 0);
    return c;
  }

  function buildDerived() {
    for (const [name, anims] of [['goblin', GOBLIN_ANIMS], ['skeleton', SKELETON_ANIMS]]) {
      sheets[name].none = {};
      for (const a of Object.keys(anims)) {
        const im = img[`${name}.${a}`];
        sheets[name].none[a] = { img: im, n: Math.round(im.width / CHAR_FW) };
      }
      for (const [t, [color, mode]] of Object.entries(TINTS)) {
        sheets[name][t] = {};
        for (const a of Object.keys(anims)) {
          const b = sheets[name].none[a];
          sheets[name][t][a] = { img: tint(b.img, color, mode), n: b.n };
        }
      }
    }
  }

  // 새 몬스터 (monster-art.js 의 직접 찍은 픽셀). 두더지는 몸과 흙더미를 나눠서
  // 몸만 흙더미 뒤로 내려 숨기·튀어나오기를 그린다.
  const monsters = {};
  function silhouette(src, color) {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function buildMonsters() {
    const M = G.MONSTER_ART, px = rows => G.pixelArtCanvas(rows);
    const body = px(M.mole.up.slice(0, 13));   // 안전모 ~ 앞발
    monsters.mole = { body, base: px(M.mole.up.slice(13)), down: px(M.mole.down), flash: silhouette(body, '#ffffff') };
    const big = px(M.slime.big), small = px(M.slime.small);
    monsters.slime = { big, small, bigFlash: silhouette(big, '#ffffff'), smallFlash: silhouette(small, '#ffffff') };
    // 3장: 그림 한 장마다 { im, flash }
    const art = rows => { const im = px(rows); return { im, flash: silhouette(im, '#ffffff') }; };
    monsters.mushroom = { adult: art(M.mushroom.adult), baby: art(M.mushroom.baby), babyB: art(M.mushroom.babyB) };
    monsters.toad = { idle: art(M.toad.idle), jump: art(M.toad.jump) };
    monsters.toadlet = { idle: art(M.toadlet.idle), hop: art(M.toadlet.hop) };
  }
  // 직접 찍은 몬스터의 서 있는 그림 한 장 (도감·카드용). def.art 이름으로
  function artIdle(key) {
    const M = monsters;
    return { slime: M.slime.big, slimeS: M.slime.small, mushroom: M.mushroom.adult.im, mushroomBaby: M.mushroom.baby.im,
             toad: M.toad.idle.im, toadlet: M.toadlet.idle.im }[key] || null;
  }

  function load(onProgress) {
    const keys = Object.keys(manifest);
    let done = 0;
    // 모바일 망·터널에서는 그림 200장을 한꺼번에 받다가 몇 장씩 끊겨서: 한 번에 8장씩만 받고,
    // 실패한 그림은 조금 쉬었다 세 번까지 다시 받는다
    const TRIES = 4, AT_ONCE = 8;
    const loadOne = k => new Promise((resolve, reject) => {
      const src = encodeURI(manifest[k]);
      const attempt = n => {
        const im = new Image();
        im.onload = () => { img[k] = im; done++; onProgress && onProgress(done / keys.length); resolve(); };
        im.onerror = () => n + 1 < TRIES
          ? setTimeout(() => attempt(n + 1), 400 * (n + 1))
          : reject(new Error('에셋을 불러오지 못했어요: ' + manifest[k]));
        im.src = n ? `${src}?retry=${n}` : src;
      };
      attempt(0);
    });
    let next = 0;
    const worker = () => next < keys.length ? loadOne(keys[next++]).then(worker) : Promise.resolve();
    return Promise.all(Array.from({ length: AT_ONCE }, worker)).then(() => { buildDerived(); buildMonsters(); });
  }

  const humanFrames = anim => Math.round(img[`human.base.${anim}`].width / CHAR_FW);
  const vfx = name => { const im = img[`vfx.${name}`]; return { img: im, n: Math.round(im.width / 32) }; };

  // ---------------------------------------------------------------- 내 농부 색 바꾸기
  // 원본 스프라이트의 피부·윗옷·멜빵 색을 골라 둔 색으로 바꾸고, 머리카락은 밝기 단계별로 새 색을 칠한다.
  const SRC = {
    skin:  ['#bb6d53', '#c87f5b', '#e8ad7d'],
    shirt: ['#a51f33', '#e93245'],
    pants: ['#252c43', '#374464'],
  };
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const isOutline = (r, g, b) => r < 0x20 && g < 0x1a && b < 0x2a;

  function bodyPairs(look) {
    const pairs = [];
    for (const part of ['skin', 'shirt', 'pants']) {
      const ramp = G.lookItem(part, look[part]).ramp;
      SRC[part].forEach((h, i) => pairs.push([rgb(h), rgb(ramp[i])]));
    }
    return pairs;
  }

  // 머리 모양마다 가장 많이 쓴 색(기준 밝기)을 한 번만 계산
  const hairRef = {};
  function hairLum(hair) {
    if (hairRef[hair]) return hairRef[hair];
    const im = img[`human.${hair}.idle`];
    const d = pixels(im, 0, 0, im.width, im.height).data, count = {};
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128 || isOutline(d[i], d[i + 1], d[i + 2])) continue;
      const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      count[k] = (count[k] || 0) + 1;
    }
    const top = +Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return (hairRef[hair] = lum(top >> 16, (top >> 8) & 255, top & 255));
  }

  function pixels(src, sx, sy, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.drawImage(src, sx, sy, w, h, 0, 0, w, h);
    return x.getImageData(0, 0, w, h);
  }

  function recolor(data, layer, look) {
    const d = data.data;
    if (layer === 'base' || layer === 'tools') {
      const pairs = bodyPairs(look);
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        for (const [s, t] of pairs) {
          if (Math.abs(d[i] - s[0]) + Math.abs(d[i + 1] - s[1]) + Math.abs(d[i + 2] - s[2]) < 8) {
            d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2];
            break;
          }
        }
      }
    } else {
      const ramp = G.lookItem('hairColor', look.hairColor).ramp.map(rgb), ref = hairLum(layer);
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3] || isOutline(d[i], d[i + 1], d[i + 2])) continue;
        const k = lum(d[i], d[i + 1], d[i + 2]) / ref;
        const t = ramp[k < 0.62 ? 0 : k < 0.9 ? 1 : k <= 1.12 ? 2 : 3];
        d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2];
      }
    }
    return data;
  }

  const layersOf = look => ['base', ...(look.hair === 'none' ? [] : [look.hair]), 'tools'];
  const lookKey = look => G.LOOK_ORDER.filter(p => p !== 'trail').map(p => look[p]).join('.');

  // 동작 하나(idle·roll·death·hurt)의 시트를 모습대로 칠해서 한 장으로 합친다
  const sheetCache = new Map();
  function farmerSheet(look, anim) {
    const key = lookKey(look) + '|' + anim;
    if (sheetCache.has(key)) return sheetCache.get(key);
    const w = img[`human.base.${anim}`].width, h = CHAR_FH;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    for (const layer of layersOf(look)) {
      const data = recolor(pixels(img[`human.${layer}.${anim}`], 0, 0, w, h), layer, look);
      const t = document.createElement('canvas');
      t.width = w; t.height = h;
      t.getContext('2d').putImageData(data, 0, 0);
      x.drawImage(t, 0, 0);
    }
    const sh = { img: c, n: Math.round(w / CHAR_FW) };
    if (sheetCache.size > 60) sheetCache.clear();
    sheetCache.set(key, sh);
    return sh;
  }
  const farmerSheets = look => {
    const o = {};
    for (const a of Object.keys(HUMAN_ANIMS)) o[a] = farmerSheet(look, a);
    return o;
  };

  // 초상화: 대기 동작 첫 프레임의 머리·몸통 (HTML <img> 용)
  const portraitCache = new Map();
  function portrait(look) {
    const key = lookKey(look);
    if (portraitCache.has(key)) return portraitCache.get(key);
    const P = 18, sx = CHAR_AX - P / 2, sy = CHAR_AY - 22;
    const c = document.createElement('canvas');
    c.width = P; c.height = P;
    const x = c.getContext('2d');
    for (const layer of layersOf(look)) {
      const t = document.createElement('canvas');
      t.width = P; t.height = P;
      t.getContext('2d').putImageData(recolor(pixels(img[`human.${layer}.idle`], sx, sy, P, P), layer, look), 0, 0);
      x.drawImage(t, 0, 0);
    }
    const url = c.toDataURL();
    if (portraitCache.size > 80) portraitCache.clear();
    portraitCache.set(key, url);
    return url;
  }

  // 이펙트 시트의 한 프레임을 아이콘으로 (필살기·구르기 효과)
  const iconCache = {};
  function vfxIcon(name, frac) {
    const k = name + '|' + (frac == null ? 0.5 : frac);
    if (iconCache[k]) return iconCache[k];
    const v = vfx(name), f = Math.min(v.n - 1, Math.floor(v.n * (frac == null ? 0.5 : frac)));
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    c.getContext('2d').drawImage(v.img, f * 32, 0, 32, 32, 0, 0, 32, 32);
    return (iconCache[k] = c.toDataURL());
  }

  // 스프라이트 한 프레임을 빈 테두리를 잘라 아이콘으로 (HUD·결과·스테이지 목록용)
  function spriteIcon(key, fw, frame) {
    const k = 'sp|' + key + '|' + (frame || 0);
    if (iconCache[k]) return iconCache[k];
    const im = img[key], w = fw || im.width, h = im.height;
    const d = pixels(im, (frame || 0) * w, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const c = document.createElement('canvas');
    c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
    c.getContext('2d').drawImage(im, (frame || 0) * w + x0, y0, c.width, c.height, 0, 0, c.width, c.height);
    return (iconCache[k] = c.toDataURL());
  }
  const ICONS = {
    chicken: () => spriteIcon('animal.chicken', 32, 0),
    timer: () => spriteIcon('icon.timer'),
    pumpkin: () => spriteIcon('crop.pumpkin.5'),
    boss: () => spriteIcon('icon.attack'),
    attack: () => spriteIcon('icon.attack'),
    shot: () => spriteIcon('icon.shot'),
    basket: () => spriteIcon('icon.basket'),
    sword: () => spriteIcon('icon.sword'),
  };
  const icon = name => ICONS[name]();
  const cropIcon = t => spriteIcon(`crop.${t}.5`);   // 바구니 칸 (다 자란 작물)

  // 코인 (직접 그린 8×8 픽셀)
  const COIN_ART = [
    '..aaaa..',
    '.abbbba.',
    'abccebda',
    'abcbebda',
    'abbbebda',
    'abbbedda',
    '.adddda.',
    '..aaaa..',
  ];
  const COIN_COLORS = { a: '#7a4a12', b: '#ffd23a', c: '#fff3a0', d: '#e09a1e', e: '#c98a14' };
  let coinCanvas = null, coinUrl = '';
  function coin() {
    if (coinCanvas) return coinCanvas;
    coinCanvas = document.createElement('canvas');
    coinCanvas.width = 8; coinCanvas.height = 8;
    const x = coinCanvas.getContext('2d');
    COIN_ART.forEach((row, y) => [...row].forEach((ch, cx) => {
      if (ch === '.') return;
      x.fillStyle = COIN_COLORS[ch];
      x.fillRect(cx, y, 1, 1);
    }));
    coinUrl = coinCanvas.toDataURL();
    return coinCanvas;
  }
  const coinIcon = () => { coin(); return coinUrl; };

  G.Assets = { load, manifest, img, sheets, monsters, artIdle, vfx, humanFrames, farmerSheets, farmerSheet, portrait, vfxIcon, icon, cropIcon, coin, coinIcon,
                HAIRS, CHAR_FW, CHAR_FH, CHAR_AX, CHAR_AY };
})();
