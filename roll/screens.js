// 굴러라 농부 — 화면 전환: 타이틀(로비), 내 농부 만들기 · 캐릭터 · 상점, 스테이지 선택, 결과
// 전투 자체는 game.js (G.game) 가 맡는다.
// 스테이지는 누르면 바로 시작한다. 목표·별 조건을 미리 글로 설명하지 않고, 해 보면서 알게 한다.
(function () {
  const $ = id => document.getElementById(id);
  const A = G.Assets, Save = G.Save, S = G.Sound, SK = G.SKILLS, PARTS = G.LOOK_PARTS;
  const el = { menu: $('menu'), closet: $('closet'), stages: $('stages'), result: $('result') };
  let current = null;   // menu | closet | stages | result
  let last = null;      // 마지막 결과
  let closet = null;    // { mode: 'create' | 'edit', look: 입어 보는 모습, saved: 저장된 모습, tab }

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
  const randomName = () => G.NAME_IDEAS[Math.floor(Math.random() * G.NAME_IDEAS.length)];

  // 아직 안 가졌는데 지금 코인으로 살 수 있는 꾸미기가 있나 (타이틀 빨간 점)
  function canBuySomething() {
    const c = Save.coins();
    return Save.made() && G.LOOK_ORDER.some(p => PARTS[p].items.some(o => !Save.owns(p, o.id) && o.price <= c));
  }

  // ---------------------------------------------------------------- 내 농부 미리보기
  // 작은 캔버스에 농부를 그린다. mode 'roll' 이면 잔디가 흘러가며 구르기 효과가 나온다.
  const previews = [];
  function makePreview(canvas, withGround) {
    const x = canvas.getContext('2d');
    x.imageSmoothingEnabled = false;
    const p = { canvas, look: null, sheets: null, mode: 'idle', t: 0, scroll: 0, parts: [], spawnT: 0, trail: null };
    p.burst = name => {
      const W = canvas.width, H = canvas.height;
      p.parts.push({ v: A.vfx(name), x: W / 2, y: H - 17, t: 0, a: 1, still: true });
    };
    p.set = (look, mode) => {
      p.look = look;
      p.sheets = A.farmerSheets(look);
      p.mode = mode || 'idle';
      p.trail = G.lookItem('trail', look.trail).vfx || null;
      p.parts = [];
    };
    p.draw = dt => {
      if (!p.sheets) return;
      p.t += dt;
      const W = canvas.width, H = canvas.height, cx = Math.round(W / 2), feet = H - 7;
      const rolling = p.mode === 'roll';
      x.clearRect(0, 0, W, H);
      if (withGround) {
        if (rolling) p.scroll = (p.scroll + dt * 70) % 16;
        const T = A.img.tiles;
        for (let ty = 0; ty < H; ty += 16)
          for (let tx = -16; tx < W + 16; tx += 16) {
            const variant = ((tx / 16 + ty / 16) & 3) === 1;
            x.drawImage(T, variant ? 16 * 3 : 16, variant ? 32 : 16, 16, 16, Math.round(tx - p.scroll), ty, 16, 16);
          }
      }
      if (rolling) {
        p.spawnT -= dt;
        if (p.spawnT <= 0) {
          p.spawnT = p.trail ? 0.07 : 0.12;
          const name = p.trail || 'Smoke and Dust/Dust Cloud';
          p.parts.push({ v: A.vfx(name), x: cx - 3 + (Math.random() - 0.5) * 4, y: feet - (p.trail ? 8 : 3) + (Math.random() - 0.5) * 4,
                         t: 0, a: p.trail ? 0.95 : 0.5 });
        }
      }
      for (const q of p.parts) { q.t += dt; if (!q.still) q.x -= 70 * dt; }
      const fps = q => q.still ? 20 : 32;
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
      x.fillStyle = 'rgba(40,25,10,0.3)';
      x.fillRect(cx - 5, feet - 1, 10, 2);
      const sh = p.sheets[rolling ? 'roll' : 'idle'];
      const fr = Math.floor(p.t * (rolling ? 14 : 8)) % sh.n;
      x.drawImage(sh.img, fr * A.CHAR_FW, 0, A.CHAR_FW, A.CHAR_FH, cx - A.CHAR_AX, feet - A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
      drawParts(true);
    };
    previews.push(p);
    return p;
  }
  const lookPreview = makePreview($('lookCanvas'), true);

  let lastFrame = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    for (const p of previews) if (p.canvas.offsetParent) p.draw(dt);
    requestAnimationFrame(loop);
  })(lastFrame);

  // ---------------------------------------------------------------- 타이틀 (로비)
  // 배경(하늘·마당)은 lobby.js. 여기서는 위 정보 줄과 가운데 버튼만 채운다.
  const logoLine = (el, text, from) => {
    el.innerHTML = [...text].map((ch, i) => `<i data-t="${ch}" style="--i:${from + i}">${ch}</i>`).join('');
  };
  logoLine(document.querySelector('.logo .l1'), '굴러라', 0);
  logoLine(document.querySelector('.logo .l2'), '농부', 3);

  function title() {
    G.game.toMenu();
    show('menu');
    G.Music.play('title');
    const made = Save.made(), look = Save.look();
    G.Lobby.show(look);
    $('lobbyMe').classList.toggle('hidden', !made);
    $('lobbyFace').src = A.portrait(look);
    $('titleName').textContent = made ? look.name : '';
    $('lobbyStars').innerHTML = `<i>★</i>${Save.totalStars()}`;
    $('lobbyCoins').innerHTML = `<img src="${A.coinIcon()}" alt="">${Save.coins().toLocaleString()}`;
    $('shopIcon').src = A.img['icon.basket'].src;
    $('charIcon').src = A.portrait(look);
    $('btnShop').classList.toggle('dot', canBuySomething());
    $('btnStages').classList.toggle('dot', G.Chests.any());   // 열 수 있는 장 상자
  }

  function play() {
    S.init();
    if (Save.made()) stages();
    else openCloset('create');
  }
  const openChar = () => { S.init(); openCloset(Save.made() ? 'edit' : 'create'); };
  const openShop = () => { S.init(); openCloset(Save.made() ? 'shop' : 'create'); };

  // ---------------------------------------------------------------- 내 농부: 만들기 · 캐릭터 · 상점
  // create (만들기): 처음 한 번. 공짜 꾸미기만 보이고, 이름을 정한다.
  // edit (캐릭터): 가진 꾸미기를 갈아입고, 필살기를 장착한다. 칸 끝의 바구니를 누르면 상점으로.
  //                필살기는 설명 없이 이름·아이콘만 — 써 보면 안다.
  // shop (상점): 코인으로 사는 꾸미기. 입어 보고 사면 바로 입는다.
  const unowned = part => PARTS[part].items.filter(o => !Save.owns(part, o.id) && o.price != null);

  function openCloset(mode, tab) {
    const saved = Save.look();
    if (!saved.name) saved.name = randomName();
    if (!tab && mode === 'shop') {   // 상점은 지금 살 수 있는 게 있는 칸부터
      const c = Save.coins();
      tab = G.LOOK_ORDER.find(p => p !== 'skin' && unowned(p).some(o => o.price <= c));
    }
    closet = { mode, saved, look: Object.assign({}, saved), tab: tab || 'hair' };
    G.game.toMenu();
    show('closet');
    G.Music.play('title');
    $('lookName').value = saved.name;
    renderCloset();
  }

  const tabsFor = () => ({
    create: G.LOOK_ORDER.filter(p => p !== 'trail'),
    edit: [...G.LOOK_ORDER, 'skill'],
    shop: G.LOOK_ORDER.filter(p => p !== 'skin'),   // 피부는 전부 공짜
  })[closet.mode];
  const tabLabel = p => p === 'skill' ? '필살기' : PARTS[p].label;
  const itemsFor = part => PARTS[part].items.filter(o => ({
    create: o.price === 0,
    edit: Save.owns(part, o.id),
    shop: o.price > 0 || !!o.chest,
  })[closet.mode]);

  function swatch(part, o) {
    const r = o.ramp;
    if (part === 'hairColor') return `background:linear-gradient(135deg, ${r[3]} 0 28%, ${r[2]} 28% 66%, ${r[1]} 66%)`;
    if (part === 'skin') return `background:linear-gradient(135deg, ${r[2]} 0 62%, ${r[1]} 62%)`;
    return `background:linear-gradient(135deg, ${r[1]} 0 62%, ${r[0]} 62%)`;
  }

  function itemFace(part, o) {
    if (part === 'hair') return `<img src="${A.portrait(Object.assign({}, closet.look, { hair: o.id }))}" alt="">`;
    if (part === 'trail') return `<img class="fx" src="${A.vfxIcon(o.vfx || 'Smoke and Dust/Dust Cloud', 0.3)}" alt="">`;
    return `<span class="sw" style="${swatch(part, o)}"></span>`;
  }

  function renderSkills() {
    const cur = Save.skill();
    $('lookGrid').className = 'cgrid skill';
    $('lookGrid').innerHTML = G.SKILL_ORDER.map(k => {
      const d = SK[k], open = Save.skillOpen(k);
      return `<button class="it${k === cur ? ' on' : ''}${open ? '' : ' locked'}" data-id="${k}"${open ? '' : ' disabled'}>` +
        `<img class="fx" src="${A.vfxIcon(d.icon)}" alt=""><span class="nm">${open ? d.name : G.stageLabel(d.unlock - 1)}</span>` +
        `${k === cur ? '<span class="tag worn">장착</span>' : ''}</button>`;
    }).join('');
    for (const b of $('lookGrid').querySelectorAll('.it:not(.locked)')) b.addEventListener('click', () => pickSkill(b.dataset.id));
    const btn = $('btnLook');
    btn.classList.remove('buy', 'poor');
    btn.textContent = '완료';
    $('lookNote').textContent = '';
  }

  function pickSkill(k) {
    S.init();
    Save.setSkill(k);
    S.jump();
    lookPreview.burst(SK[k].icon);
    renderCloset();
  }

  function renderCloset() {
    const c = closet, part = c.tab, mine = c.mode !== 'create', shop = c.mode === 'shop';
    $('closetTitle').textContent = { create: '내 농부 만들기', edit: '캐릭터', shop: '상점' }[c.mode];
    $('closetCoins').innerHTML = mine ? coinHtml(Save.coins()) : '';
    $('btnDice').classList.toggle('hidden', mine);
    $('btnClosetBack').classList.toggle('hidden', !mine && !Save.made());
    document.querySelector('#closet .cname').classList.toggle('hidden', shop);
    // 모습이 바뀔 때만 다시 그린다 (필살기 탭에서 터뜨린 이펙트가 안 지워지게)
    const mode = part === 'trail' ? 'roll' : 'idle', key = JSON.stringify(c.look) + mode;
    if (lookPreview.key !== key) { lookPreview.set(c.look, mode); lookPreview.key = key; }

    $('lookTabs').innerHTML = tabsFor().map(p => `<button class="${p === part ? 'on' : ''}" data-p="${p}">${tabLabel(p)}</button>`).join('');
    for (const b of $('lookTabs').querySelectorAll('button')) b.addEventListener('click', () => pickTab(b.dataset.p));
    if (part === 'skill') { renderSkills(); return; }

    $('lookGrid').className = 'cgrid ' + part;
    $('lookGrid').innerHTML = itemsFor(part).map(o => {
      const own = Save.owns(part, o.id), on = c.look[part] === o.id, worn = c.saved[part] === o.id;
      const tag = own ? (worn ? '<span class="tag worn">입는 중</span>' : shop ? '<span class="tag have">보유</span>' : '')
        : o.chest ? `<span class="tag chest"><img src="${G.UIArt.src('chest')}" alt="">${o.chest}장</span>`
        : `<span class="tag price"><img src="${A.coinIcon()}" alt="">${o.price}</span>`;
      return `<button class="it${on ? ' on' : ''}${own ? '' : ' shop'}" data-id="${o.id}">${itemFace(part, o)}` +
        `${o.name ? `<span class="nm">${o.name}</span>` : ''}${tag}</button>`;
    }).join('') +
      // 캐릭터 화면: 아직 안 가진 게 있으면 칸 끝에 상점 바구니
      (c.mode === 'edit' && unowned(part).length
        ? `<button class="it more" data-more="1"><img src="${A.img['icon.basket'].src}" alt=""><span class="nm">상점</span></button>` : '');
    for (const b of $('lookGrid').querySelectorAll('.it')) {
      if (b.dataset.more) b.addEventListener('click', () => { closetBack(true); openCloset('shop', part); });
      else b.addEventListener('click', () => pickItem(b.dataset.id));
    }

    // 아래 버튼: 만들기 → 시작, 안 가진 걸 입어 보는 중 → 사기, 그 밖 → 완료
    const btn = $('btnLook'), cur = G.lookItem(part, c.look[part]), own = Save.owns(part, cur.id);
    btn.classList.remove('buy', 'poor');
    let note = '';
    if (!mine) {
      btn.textContent = '이 모습으로 시작!';
      note = '더 많은 꾸미기는 상점에서 코인으로 살 수 있어요';
    } else if (!own && cur.chest) {
      btn.innerHTML = `<img src="${G.UIArt.src('chest')}" alt="">${cur.chest}장 별 상자`;
      btn.classList.add('poor');
    } else if (!own) {
      const poor = Save.coins() < cur.price;
      btn.innerHTML = poor ? `코인이 모자라요` : `<img src="${A.coinIcon()}" alt="">${cur.price} 사기`;
      btn.classList.add(poor ? 'poor' : 'buy');
      note = poor ? `스테이지에서 코인을 더 모아 오세요 (${(cur.price - Save.coins()).toLocaleString()} 더 필요)` : `${cur.name || PARTS[part].label} 입어 보는 중`;
    } else {
      btn.textContent = '완료';
    }
    $('lookNote').textContent = note;
  }

  function pickTab(p) {
    const c = closet;
    if (c.tab !== 'skill' && !Save.owns(c.tab, c.look[c.tab])) c.look[c.tab] = c.saved[c.tab];   // 안 산 걸 입어 본 건 되돌린다
    c.tab = p;
    renderCloset();
  }

  function pickItem(id) {
    S.init();
    const c = closet, part = c.tab;
    c.look[part] = id;
    if (Save.owns(part, id)) {
      c.saved[part] = id;
      if (c.mode !== 'create') Save.setLook(c.saved);
      S.jump();
    }
    renderCloset();
  }

  function closetAction() {
    const c = closet, part = c.tab;
    c.saved.name = $('lookName').value.trim() || c.saved.name || randomName();
    c.look.name = c.saved.name;
    if (c.mode === 'create') {
      Save.setLook(c.saved);
      S.fever();
      stages();
      return;
    }
    const cur = c.look[part];
    if (part !== 'skill' && !Save.owns(part, cur)) {
      if (!Save.buy(part, cur)) { S.whiff(); return; }
      c.saved[part] = cur;
      Save.setLook(c.saved);
      S.harvest();
      renderCloset();
      return;
    }
    Save.setLook(c.saved);
    title();
  }

  // stay: 저장만 하고 화면은 안 바꾼다 (캐릭터 → 상점으로 건너갈 때)
  function closetBack(stay) {
    if (closet.mode === 'edit') closet.saved.name = $('lookName').value.trim() || closet.saved.name;
    if (closet.mode !== 'create') Save.setLook(closet.saved);
    if (stay !== true) title();
  }

  function rollDice() {
    const c = closet;
    for (const p of tabsFor()) {
      const items = itemsFor(p);
      c.look[p] = items[Math.floor(Math.random() * items.length)].id;
      c.saved[p] = c.look[p];
    }
    const name = randomName();
    $('lookName').value = c.saved.name = c.look.name = name;
    S.jump();
    renderCloset();
  }

  $('lookName').addEventListener('input', () => {
    const v = $('lookName').value.trim();
    if (v) closet.saved.name = closet.look.name = v;
  });
  $('lookName').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });

  // ---------------------------------------------------------------- 스테이지 선택
  // c = 보여 줄 장 (없으면 지금 할 판이 있는 장)
  function stages(c) {
    G.game.toMenu();
    show('stages');
    G.Music.play('title');
    // 지금 할 칸: 열렸는데 아직 못 깬 첫 칸, 다 깼으면 열린 마지막 칸. 내 농부가 그 앞에 선다.
    const nextOpen = G.STAGES.findIndex((_, i) => Save.stageOpen(i) && !Save.cleared(i));
    let cur = nextOpen;
    if (cur < 0) for (let i = G.STAGES.length - 1; i >= 0 && cur < 0; i--) if (Save.stageOpen(i)) cur = i;
    cur = Math.max(0, cur);
    const ch = G.CHAPTERS[(c || G.STAGES[cur].ch) - 1], idx = [...Array(ch.count)].map((_, k) => ch.from + k);
    $('chapterName').textContent = `${ch.n}장 · ${ch.name}`;
    // 머리의 장 화살표: 앞 장 / 다음 장 (아직 안 열린 장은 자물쇠, 없는 장은 숨김)
    const pv = G.CHAPTERS[ch.n - 2], nxc = G.CHAPTERS[ch.n];
    setArrow($('chPrev'), pv, true);
    setArrow($('chNext'), nxc, nxc && Save.stageOpen(nxc.from));
    // 다른 장으로 넘어오면 장 이름 리본이 내려왔다 올라간다
    if (shownCh && shownCh !== ch.n) chapterCard(ch);
    shownCh = ch.n;
    $('chapterStars').innerHTML = `<i>★</i>${idx.reduce((n, i) => n + Save.stars(i), 0)}/${ch.count * 3}`;
    // 다 지나온 장이면 내 농부는 마지막 칸 앞 (다음 장으로 가는 길목), 아직 안 온 장이면 첫 칸 앞
    const P = G.StageMap.nodes(ch.n), curCh = G.STAGES[cur].ch;
    G.StageMap.show(Save.look(), ch.n, curCh === ch.n ? cur - ch.from : curCh > ch.n ? P.length - 1 : 0, ch.count);
    // 칸은 지도 위 길에 얹는 버튼
    const mark = A.img['icon.indicator'].src;
    let html = idx.map(i => {
      const s = G.STAGES[i], open = Save.stageOpen(i), n = Save.stars(i), [x, y] = P[i - ch.from];
      const ic = { boss: 'boss', rescue: 'chicken', survive: 'timer' }[s.goal];
      const tag = ic ? `<img class="tag ${s.goal}" src="${A.icon(ic)}" alt="">` : '';
      const cls = ['node', open ? '' : 'locked', i === nextOpen ? 'next' : '', s.goal === 'boss' ? 'boss' : ''].filter(Boolean).join(' ');
      return `<button class="${cls}" data-i="${i}" style="left:calc(var(--u) * ${x});top:calc(var(--u) * ${y})"${open ? '' : ' disabled'}>` +
        `${i === nextOpen ? `<img class="mark" src="${mark}" alt="">` : ''}${tag}<b>${i - ch.from + 1}</b>` +
        `${open ? `<span class="stars">${starRow(n)}</span>` : ''}</button>`;
    }).join('');
    // 장 넘기기: 다음 장은 윗 울타리 문에, 앞 장은 아래 길 입구에 팻말
    const nx = G.CHAPTERS[ch.n], ex = G.StageMap.exit(ch.n), en = G.StageMap.entry(ch.n);
    if (nx && ex && Save.stageOpen(nx.from))
      html += `<button class="chgo up" data-c="${nx.n}" style="left:calc(var(--u) * ${ex[0]});top:calc(var(--u) * ${ex[1]})"><i></i><span>${nx.n}장</span></button>`;
    if (ch.n > 1 && en)
      html += `<button class="chgo down" data-c="${ch.n - 1}" style="left:calc(var(--u) * ${en[0]});top:calc(var(--u) * ${en[1]})"><i></i><span>${ch.n - 1}장</span></button>`;
    $('stageNodes').innerHTML = html;
    for (const b of $('stageNodes').querySelectorAll('.node:not(.locked)'))
      b.addEventListener('click', () => { S.init(); go(+b.dataset.i); });
    for (const b of $('stageNodes').querySelectorAll('.chgo'))
      b.addEventListener('click', () => { S.init(); stages(+b.dataset.c); });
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
    const it = G.Chests.list(chestCh)[k];
    if (!it) return;
    if (it.ready) chestPop(G.Chests.open(chestCh, k), 'open');
    else { S.whiff(); chestPop(it, it.opened ? 'done' : 'peek'); }
  }
  function prizeHtml(it) {
    if (it.coins) return `<img src="${A.coinIcon()}" alt=""><b class="n">+${it.coins.toLocaleString()}</b>`;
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
      $('btnChestWear').classList.toggle('hidden', !it.item);
    }, 650);
  }
  function closeChest(wear) {
    $('chestPop').classList.add('hidden');
    const it = chestIt;
    chestIt = null;
    if (wear && it && it.item) {
      Save.setLook(Object.assign({}, Save.look(), { [it.item[0]]: it.item[1] }));
      openCloset('edit', it.item[0]);
      return;
    }
    renderChests(chestCh);
  }

  const go = i => G.game.startStage(i, Save.skill());   // 출발 준비 화면 없이 바로

  let shownCh = 0;
  function setArrow(b, chap, open) {
    b.classList.toggle('none', !chap);
    b.classList.toggle('locked', !!chap && !open);
    b.dataset.c = chap ? chap.n : '';
  }
  function chArrow(b) {
    S.init();
    if (!b.dataset.c) return;
    if (b.classList.contains('locked')) {
      b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope');
      S.whiff();
      return;
    }
    S.jump();
    stages(+b.dataset.c);
  }
  function chapterCard(ch) {
    $('chapterCardT').textContent = `${ch.n}장`;
    $('chapterCardS').textContent = ch.name;
    for (const n of [$('chapterCard'), el.stages]) {
      n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap');
    }
  }

  // ---------------------------------------------------------------- 결과
  function result(r) {
    last = r;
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
    if (canBuySomething()) cards.push(`<button id="btnResCloset" class="unlock shopnote"><img src="${A.portrait(Save.look())}" alt=""><div><b>살 수 있는 꾸미기가 있어요</b></div></button>`);
    $('resUnlock').innerHTML = cards.join('');
    const rc = $('btnResCloset');
    if (rc) rc.addEventListener('click', () => openCloset('shop'));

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
    if (current === 'menu' && ok) { play(); return true; }
    if (current === 'closet') {
      if (ok) { closetAction(); return true; }
      if (k === 'Escape' && closet.mode !== 'create') { closetBack(); return true; }
    }
    if (current === 'stages' && !$('chestPop').classList.contains('hidden')) {
      if (ok || k === 'Escape') { closeChest(false); return true; }
    }
    if (current === 'stages' && k === 'Escape') { title(); return true; }
    if (current === 'result') {
      if (ok) { last.win && last.stage + 1 < G.STAGES.length ? next() : retry(); return true; }
      if (k === 'Escape') { stages(); return true; }
    }
    return false;
  }

  $('btnStages').addEventListener('click', play);
  $('btnChestOk').addEventListener('click', () => closeChest(false));
  $('btnChestWear').addEventListener('click', () => closeChest(true));
  $('btnShop').addEventListener('click', openShop);
  $('btnChar').addEventListener('click', openChar);
  $('lobbyMe').addEventListener('click', openChar);
  $('lobbyCoins').addEventListener('click', openShop);
  $('btnClosetBack').addEventListener('click', () => closetBack());
  $('btnLook').addEventListener('click', closetAction);
  $('btnDice').addEventListener('click', rollDice);
  $('btnStagesBack').addEventListener('click', title);
  $('btnNext').addEventListener('click', next);
  $('btnResRetry').addEventListener('click', retry);
  $('btnResList').addEventListener('click', () => stages());
  $('chPrev').addEventListener('click', e => chArrow(e.currentTarget));
  $('chNext').addEventListener('click', e => chArrow(e.currentTarget));

  G.Screens = { hideAll, title, stages, openCloset, result, onKey };
})();
