// 굴러라 농부 — 몬스터 도감
// 처음 잡은 몬스터가 카드로 모인다. 아직 못 만난 몬스터는 검은 그림자, 새로 잡은 카드를 누르면 코인.
// 위는 고른 몬스터를 크게 (그 장의 바닥 위, 누르면 움찔), 아래는 장마다 카드. 화면 틀(열기·닫기)은 screens.js.
// 기록은 save.js (Save.dex / catchMon / claimDex), 잡는 순간은 game.js noteCatch.
window.G = window.G || {};

G.Dex = (function () {
  const A = G.Assets, Save = G.Save, S = G.Sound;
  const $ = id => document.getElementById(id);

  // 도감 순서 = 판에서 처음 나오는 순서 (장마다)
  let order = null;
  function list() {
    if (order) return order;
    const seen = new Set();
    order = [];
    G.STAGES.forEach(st => {
      for (const t of Save.stageMonsters(st)) if (!seen.has(t)) { seen.add(t); order.push({ t, ch: st.ch }); }
    });
    return order;
  }
  const known = t => !!Save.dex(t);

  // ---------------------------------------------------------------- 그림
  // 몬스터 한 장 (1배, 발밑 기준 안 맞춤). frame: 서 있는 그림 칸, anim: idle | hurt
  const artCache = {};
  const pixel = rows => G.pixelArtCanvas(rows);
  let bomb = null;
  function frameCanvas(t, anim, frame) {
    const def = G.ENEMY_DEFS[t];
    const c = document.createElement('canvas'), x = c.getContext('2d');
    if (def.art === 'mole') {
      const im = artCache.mole || (artCache.mole = pixel(G.MONSTER_ART.mole.up));
      c.width = im.width; c.height = im.height; x.drawImage(im, 0, 0);
      return c;
    }
    if (def.art) {
      const im = def.art === 'slimeS' ? A.monsters.slime.small : A.monsters.slime.big;
      c.width = im.width; c.height = im.height; x.drawImage(im, 0, 0);
      return c;
    }
    const sh = A.sheets[def.sheet][def.tint || 'none'][anim];
    c.width = A.CHAR_FW; c.height = A.CHAR_FH;
    x.drawImage(sh.img, (frame % sh.n) * A.CHAR_FW, 0, A.CHAR_FW, A.CHAR_FH, 0, 0, A.CHAR_FW, A.CHAR_FH);
    if (def.carryBomb) {   // 폭탄 고블린: 머리 위 폭탄 (game.js 와 같은 그림·자리)
      bomb = bomb || pixel(['.....o.', '....B..', '..kkk..', '.kKGKk.', '.kKKKk.', '.kkKkk.', '..kkk..']);
      x.drawImage(bomb, A.CHAR_AX - 3, A.CHAR_AY - 25);
    }
    return c;
  }
  // 그림이 있는 칸만 잘라 낸다 (카드 썸네일용)
  function crop(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      if (d[(y * c.width + x) * 4 + 3] < 20) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return c;
    const o = document.createElement('canvas');
    o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, -x0, -y0);
    return o;
  }
  function shadowOf(c, color) {
    const o = document.createElement('canvas');
    o.width = c.width; o.height = c.height;
    const x = o.getContext('2d');
    x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color; x.fillRect(0, 0, o.width, o.height);
    return o;
  }
  // 카드 썸네일 { src, w, h } (못 만난 건 그림자)
  const thumbs = {};
  function thumb(t, on) {
    const k = t + (on ? '' : '?');
    if (thumbs[k]) return thumbs[k];
    let c = crop(frameCanvas(t, 'idle', 0));
    if (!on) c = shadowOf(c, '#2a1d2e');
    return (thumbs[k] = { src: c.toDataURL(), w: c.width, h: c.height });
  }

  // ---------------------------------------------------------------- 위 그림 (고른 몬스터 크게)
  const CV_W = 144, CV_H = 146, FOOT_Y = 94;
  const cv = $('dexCanvas'), ctx = cv.getContext('2d');
  let fo = { ox: 0, oy: 0 }, bgs = {};
  G.Frame.on(() => { fo = G.Frame.fit(cv, CV_W, CV_H, { sides: 'lrt' }); bgs = {}; });
  // 장 바닥: 1장 하늘·언덕·풀밭, 2장 어두운 돌바닥에 횃불 빛
  function background(ch) {
    if (bgs[ch]) return bgs[ch];
    const { ox, oy } = fo, w = CV_W + ox * 2, h = CV_H + oy;
    const [c, x] = G.Scene.makeCanvas(w, h);
    x.translate(ox, oy);
    if (ch === 2) {
      G.Scene.floorAt(x, -ox, -oy, w, h, 77);
      const [dk, dx] = G.Scene.makeCanvas(w, h);
      dx.fillStyle = 'rgba(10,8,20,0.82)'; dx.fillRect(0, 0, w, h);
      dx.globalCompositeOperation = 'destination-out';
      G.Scene.light(dx, ox + CV_W / 2, oy + FOOT_Y - 14, 62);
      x.drawImage(dk, -ox, -oy);
    } else {
      const top = 46;
      G.Scene.sky(x, w, top, -ox, -oy);
      G.Scene.hills(x, w, top, top - 14, top - 7, -ox);
      G.Scene.grassAt(x, -ox, top, w, h - top, 4242);
      const tile = G.Scene.tileFn(x);
      for (let tx = -Math.ceil(ox / 16) * 16; tx < CV_W + ox; tx += 16) tile(39, 2, tx, top - 12);   // 울타리
    }
    return (bgs[ch] = c);
  }

  let pick = null, t = 0, pokeT = 0, qmark = null;
  const frames = {};
  function draw(dt) {
    t += dt; pokeT = Math.max(0, pokeT - dt);
    const it = list().find(o => o.t === pick) || list()[0];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(background(it.ch), 0, 0);
    ctx.setTransform(1, 0, 0, 1, fo.ox, fo.oy);
    const def = G.ENEMY_DEFS[it.t], on = known(it.t);
    const sc = def.boss ? 4 : def.art === 'slimeS' ? 4 : 3;
    // 그림: 시트 몬스터는 서 있는 그림이 돌고(누르면 움찔), 직접 찍은 몬스터는 통통
    let anim = 'idle', fr = Math.floor(t * 8);
    if (!def.art && pokeT > 0) { anim = 'hurt'; fr = Math.floor((0.3 - pokeT) * 24); }
    const key = `${it.t}.${anim}.${def.art ? 0 : fr % A.sheets[def.sheet][def.tint || 'none'][anim].n}.${on ? 1 : 0}`;
    let im = frames[key];
    if (!im) {
      im = frameCanvas(it.t, anim, fr);
      if (!on) im = shadowOf(im, '#181425');
      frames[key] = im;
    }
    let sx = sc, sy = sc;
    if (def.art) {
      const k = pokeT > 0 ? pokeT / 0.3 : 0, bob = Math.floor(t * 2.2) % 2;
      sx = sc * (1 + 0.25 * k + (bob ? 0.06 : 0)); sy = sc * (1 - 0.2 * k - (bob ? 0.04 : 0));
    }
    // 그림자
    ctx.fillStyle = 'rgba(20,12,6,0.35)';
    const sw = (def.boss ? 30 : 22) + (def.art ? 4 : 0);
    ctx.fillRect(Math.round(CV_W / 2 - sw / 2), FOOT_Y - 1, sw, 3);
    ctx.fillRect(Math.round(CV_W / 2 - sw / 2) + 2, FOOT_Y + 2, sw - 4, 1);
    ctx.save();
    if (!on) ctx.globalAlpha = 0.9;
    if (def.art) {
      const w = Math.round(im.width * sx), h = Math.round(im.height * sy);
      ctx.drawImage(im, Math.round(CV_W / 2 - w / 2), FOOT_Y + 1 - h, w, h);
    } else {
      // 시트 그림의 발밑 = (CHAR_AX, CHAR_AY)
      ctx.translate(CV_W / 2, FOOT_Y + 1);
      ctx.scale(sx, sy);
      ctx.drawImage(im, -A.CHAR_AX, -A.CHAR_AY);
    }
    ctx.restore();
    // 못 만난 몬스터: 머리 위 물음표가 둥실
    if (!on) {
      qmark = qmark || pixel(['.kkkk.', 'kYYYYk', 'kYkkYk', '.k.kYk', '..kYk.', '..kYk.', '..kk..', '..kYk.', '..kk..']);
      const qy = FOOT_Y - (def.boss ? 92 : 66) + Math.round(Math.sin(t * 3) * 2);
      ctx.drawImage(qmark, CV_W / 2 - 6, qy, 12, 18);
    }
  }

  // ---------------------------------------------------------------- 아래 카드
  const coinImg = () => `<img src="${A.coinIcon()}" alt="">`;
  function render() {
    const all = list(), got = all.filter(o => known(o.t)).length;
    $('dexCount').innerHTML = `<b>${got}</b>/${all.length}`;
    $('dexCoins').innerHTML = `${coinImg()}<b>${Save.coins().toLocaleString()}</b>`;
    const it = all.find(o => o.t === pick) || all[0];
    pick = it.t;
    const def = G.ENEMY_DEFS[it.t], rec = Save.dex(it.t);
    $('dexName').className = 'ribbon' + (rec ? '' : ' lose');
    $('dexName').innerHTML = `<span>${rec ? def.name : '???'}</span>`;
    // 이름 아래 쪽지: 잡은 몬스터는 한두 줄 소개와 처치 수, 못 만난 몬스터는 한 줄만
    $('dexNote').className = rec ? '' : 'unk';
    $('dexDesc').textContent = rec ? (def.desc || '').replace(/\. /g, '.\n') : '아직 기록이 없다.';   // 문장마다 한 줄
    $('dexSub').textContent = !rec ? '' : rec.n ? `처치 수 ${rec.n.toLocaleString()}` : '처치한 적 있음';
    const html = [];
    for (const ch of G.CHAPTERS) {
      const mons = all.filter(o => o.ch === ch.n);
      if (!mons.length) continue;
      html.push(`<div class="csec">${ch.n}장 ${ch.name}</div><div class="cgrid">`);
      for (const o of mons) {
        const r = Save.dex(o.t), th = thumb(o.t, !!r), d = G.ENEMY_DEFS[o.t];
        const h = Math.min(16, th.h), w = th.w * h / th.h;
        const fresh = r && !r.got;
        html.push(`<button class="ccard mcard${o.t === pick ? ' on' : ''}${r ? '' : ' unk'}${fresh ? ' fresh' : ''}${d.boss ? ' boss' : ''}" data-t="${o.t}">` +
          `<span class="mface"><img src="${th.src}" alt="" style="width:calc(var(--u) * ${w.toFixed(2)});height:calc(var(--u) * ${h})"></span>` +
          `<span class="nm">${r ? d.name : '???'}</span>` +
          (r && r.n ? `<span class="cnt">×${r.n.toLocaleString()}</span>` : '') +
          (fresh ? `<span class="cost">${coinImg()}+${d.boss ? G.COINS.dexBoss : G.COINS.dex}</span>` : '') +
          `</button>`);
      }
      html.push('</div>');
    }
    const body = $('dexBody'), top = body.scrollTop;
    body.innerHTML = html.join('');
    body.scrollTop = top;
    for (const b of body.querySelectorAll('.mcard')) b.addEventListener('click', () => tap(b));
  }
  function tap(b) {
    const k = b.dataset.t;
    S.init();
    if (k !== pick) { pick = k; pokeT = 0.3; S.click(); }
    else { pokeT = 0.3; S.whiff(); }
    const n = Save.claimDex(k);
    if (n) {
      S.coin(); setTimeout(() => S.coin(), 120);
      // 코인 표시가 날아오른다
      const tag = b.querySelector('.cost');
      if (tag) { tag.classList.add('fly'); setTimeout(render, 380); return; }
    }
    render();
  }

  // type: 처음 고를 몬스터 (없으면 코인을 아직 안 받은 것 → 잡은 것 → 첫 몬스터)
  function open(type) {
    pick = type && G.ENEMY_DEFS[type] ? type : (list().find(o => Save.dex(o.t) && !Save.dex(o.t).got) || list().find(o => known(o.t)) || list()[0]).t;
    pokeT = 0; t = 0;
    render();
    $('dexBody').scrollTop = 0;
  }

  return { list, thumb, open, draw, render };
})();
