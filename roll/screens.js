// 굴러라 농부 — 화면 전환: 타이틀(로비), 내 농장(내 농부 꾸미기 · 사기), 스테이지 선택, 결과
// 전투 자체는 game.js (G.game) 가 맡는다.
// 스테이지는 누르면 바로 시작한다. 목표·별 조건을 미리 글로 설명하지 않고, 해 보면서 알게 한다.
(function () {
  const $ = id => document.getElementById(id);
  const A = G.Assets, Save = G.Save, S = G.Sound, SK = G.SKILLS, PARTS = G.LOOK_PARTS;
  const el = { menu: $('menu'), closet: $('closet'), stages: $('stages'), result: $('result') };
  let current = null;   // menu | closet | stages | result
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
  function canBuySomething() {
    const c = Save.coins();
    return Save.made() && G.LOOK_ORDER.some(p => PARTS[p].items.some(o => !Save.owns(p, o.id) && o.price <= c));
  }

  // 로비 '내 농장' NEW: 가진 것·살 수 있게 된 것·열린 필살기 중 내 농장에서 아직 못 본 게 있으면.
  // 내 농장에 들어가면 지금 것을 다 본 것으로 적는다.
  function farmKeys() {
    const c = Save.coins(), keys = [];
    for (const p of G.LOOK_ORDER) for (const o of PARTS[p].items)
      if (o.price !== 0 && (Save.owns(p, o.id) || (o.price != null && o.price <= c))) keys.push(`${p}.${o.id}`);
    for (const k of G.SKILL_ORDER) if (SK[k].unlock && Save.skillOpen(k)) keys.push(`skill.${k}`);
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
    function background() {
      const [c, y] = G.Scene.makeCanvas(FW, FH);
      G.Scene.sky(y, FW, YARD);
      G.Scene.hills(y, FW, YARD, YARD - 14, YARD - 7);
      G.Scene.grass(y, 0, YARD, FW, FH - YARD, 4242);
      const tile = G.Scene.tileFn(y);
      for (let tx = 0; tx < FW; tx += 16) tile(39, 2, tx, YARD - 12);   // 울타리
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
      x.drawImage(bg, 0, 0);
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

  let lastFrame = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (current === 'closet') lookPreview.draw(dt);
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
    $('lobbyStars').innerHTML = `<i>★</i>${Save.totalStars()}`;
    $('lobbyCoins').innerHTML = `<img src="${A.coinIcon()}" alt="">${Save.coins().toLocaleString()}`;
    $('farmIcon').outerHTML = G.UIArt.iconImg('house').replace('<img', '<img id="farmIcon"');
    $('farmNew').classList.toggle('hidden', !farmNew());
    $('btnStages').classList.toggle('dot', G.Chests.any());   // 열 수 있는 장 상자
  }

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
    hair:    { label: '머리',   icon: 'head',  parts: ['hair', 'hairColor', 'skin'] },
    clothes: { label: '옷',     icon: 'shirt', parts: ['shirt', 'pants'] },
    trail:   { label: '구르기', icon: 'roll',  parts: ['trail'] },
    skill:   { label: '필살기', icon: 'burst', parts: [] },
  };
  const tabsFor = mode => mode === 'create' ? ['hair', 'clothes'] : ['hair', 'clothes', 'trail', 'skill'];
  const tabOf = part => Object.keys(TAB).find(t => t === part || TAB[t].parts.includes(part)) || 'hair';
  const SEC = { hair: '모양' };   // 칸 이름 (없으면 부위 이름)
  const CARDS = { hair: 4, trail: 5 };   // 카드로 보이는 부위와 한 줄 개수. 나머지는 색 칩
  const itemsFor = part => PARTS[part].items.filter(o => closet.mode !== 'create' || o.price === 0);
  const unowned = part => PARTS[part].items.filter(o => !Save.owns(part, o.id) && o.price != null);
  function buyTab() {
    const c = Save.coins(), p = G.LOOK_ORDER.find(q => unowned(q).some(o => o.price <= c));
    return p ? tabOf(p) : 'hair';
  }

  function openCloset(mode, tab) {
    const saved = Save.look();
    closet = { mode, saved, look: Object.assign({}, saved), tab: tabOf(tab || 'hair'), trying: null };
    if (!tabsFor(mode).includes(closet.tab)) closet.tab = 'hair';
    G.game.toMenu();
    show('closet');
    G.Music.play('title');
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
  const sec = label => `<div class="csec">${label}</div>`;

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
    return `<div class="cgrid n3">${G.SKILL_ORDER.map(k => {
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

    $('lookTabs').innerHTML = tabsFor(c.mode).map(t =>
      `<button class="ctab${t === c.tab ? ' on' : ''}" data-t="${t}">${UI.iconImg(TAB[t].icon)}<span>${TAB[t].label}</span></button>`).join('');
    for (const b of $('lookTabs').querySelectorAll('button')) b.addEventListener('click', () => pickTab(b.dataset.t));

    const body = $('lookBody'), top = body.scrollTop;
    body.innerHTML = c.tab === 'skill' ? sec('필살기') + skillHtml()
      : TAB[c.tab].parts.map(p => sec(SEC[p] || PARTS[p].label) + partHtml(p)).join('');
    for (const b of body.querySelectorAll('button[data-id]')) b.addEventListener('click', () => pickItem(b.dataset.p, b.dataset.id));
    for (const b of body.querySelectorAll('button[data-skill]')) b.addEventListener('click', () => pickSkill(b.dataset.skill));
    body.scrollTop = picked ? top : 0;
    if (picked) {   // 누른 칸이 뽕
      const b = body.querySelector(`[data-p="${picked[0]}"][data-id="${picked[1]}"], [data-skill="${picked[1]}"]`);
      if (b) b.classList.add('pick');
    }

    // 아래 줄: 만들기 → [아무거나] [시작], 안 가진 걸 입어 보는 중 → [되돌리기] [구매], 그 밖엔 없음
    const bar = $('lookBtns');
    let html = '';
    if (!made) {
      html = `<button class="cream" data-act="dice"><span>아무거나</span></button><button class="yellow" data-act="go"><span>이 모습으로 시작!</span></button>`;
    } else if (c.trying) {
      const it = G.lookItem(c.trying, c.look[c.trying]);
      const buy = it.chest ? `<button class="green poor" data-act="buy"><img src="${UI.src('chest')}" alt=""><span>${it.chest}장 별 상자</span></button>`
        : Save.coins() < it.price ? `<button class="green poor" data-act="buy"><span>코인이 모자라요</span></button>`
        : `<button class="green" data-act="buy"><img src="${A.coinIcon()}" alt=""><span>${it.price} 구매</span></button>`;
      html = `<button class="cream" data-act="undo"><span>되돌리기</span></button>${buy}`;
    }
    bar.innerHTML = html;
    bar.classList.toggle('hidden', !html);
    for (const b of bar.querySelectorAll('button')) b.addEventListener('click', () => closetAct(b.dataset.act));
  }

  // 입어 보던 안 가진 꾸미기를 벗는다
  function untry() {
    closet.look = Object.assign({}, closet.saved);
    closet.trying = null;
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
      stages();
      return;
    }
    if (act === 'undo') { untry(); S.jump(); renderCloset(); return; }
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
    if (closet.trying) return closetAct('buy');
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
      openCloset('edit', it.item[0]);   // 그 부위가 있는 탭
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
    if (rc) rc.addEventListener('click', openShop);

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
      if (k === 'Escape' && (closet.mode !== 'create' || Save.made())) { closetBack(); return true; }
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
  $('btnFarm').addEventListener('click', openFarm);
  $('lobbyMe').addEventListener('click', openFarm);
  $('lobbyCoins').addEventListener('click', openShop);
  $('btnClosetBack').addEventListener('click', () => closetBack());
  $('btnStagesBack').addEventListener('click', title);
  $('btnNext').addEventListener('click', next);
  $('btnResRetry').addEventListener('click', retry);
  $('btnResList').addEventListener('click', () => stages());
  $('chPrev').addEventListener('click', e => chArrow(e.currentTarget));
  $('chNext').addEventListener('click', e => chArrow(e.currentTarget));

  G.Screens = { hideAll, title, stages, openCloset, result, onKey };
})();
