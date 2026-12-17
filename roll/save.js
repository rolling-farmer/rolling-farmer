// 굴러라 농부 — 저장 (localStorage 'roll.save' 하나)
// 스테이지별 최고 별, 코인, 산 꾸미기, 내 농부 모습, 고른 필살기, 튜토리얼 완료 여부, 몬스터·채소 도감.
// 열린 필살기는 별 기록에서 계산한다.
window.G = window.G || {};

G.Save = (function () {
  const KEY = 'roll.save';
  const params = new URLSearchParams(location.search);
  // ?debug=1 이면 모든 스테이지·필살기를 열고 꾸미기를 공짜로 (저장된 코인은 안 바꿈)
  const OPEN_ALL = params.has('debug');
  // ?reset=1 이면 저장을 지우고 처음부터
  if (params.has('reset')) { try { localStorage.removeItem(KEY); } catch (_) { /* 무시 */ } }

  let d = normalize(read() || {});

  function normalize(o) {
    o.v = 2;
    o.stars = o.stars || {};
    o.tut = o.tut || {};
    o.coins = o.coins || 0;
    o.owned = o.owned || [];
    o.look = o.look ? Object.assign({}, G.DEFAULT_LOOK, o.look) : null;   // null = 아직 안 만듦
    o.skill = G.SKILLS[o.skill] ? o.skill : 'again';   // 예전 필살기(불꽃 질주·번개 튕김)는 작물로 합쳐졌다
    o.farm = Object.assign({}, G.DEFAULT_FARM, o.farm || {});
    delete o.party;   // 예전 파티 저장
    // 몬스터 도감 { 종류: { n: 처치 수, got: 첫 잡기 코인을 받았나 } }.
    // 도감이 생기기 전에 깬 판의 몬스터는 잡은 걸로 넣어 둔다 (처치 수는 0 부터 다시 센다, 코인은 도감에서 받기)
    if (!o.dex) {
      o.dex = {};
      G.STAGES.forEach((st, i) => { if (o.stars[i] > 0) for (const t of stageMonsters(st)) o.dex[t] = o.dex[t] || { n: 0, got: false }; });
    }
    // 채소 도감 { 작물: { n: 거둔 수, got: 첫 수확 코인을 받았나 } }. 몬스터 도감과 같이, 도감 전에 깬 판의 작물은 거둔 걸로 (수는 0 부터)
    if (!o.crops) {
      o.crops = {};
      G.STAGES.forEach((st, i) => { if (o.stars[i] > 0) for (const t of stageCrops(st)) o.crops[t] = o.crops[t] || { n: 0, got: false }; });
    }
    return o;
  }
  // 그 판에 나오는 작물 종류 (cropTypes · 손 배치 작물, 자동 배치인데 cropTypes 가 없으면 전부)
  function stageCrops(st) {
    const out = new Set(st.cropTypes || []);
    let auto = false;
    for (const w of st.waves) {
      if (w.place && w.place.crops) for (const c of w.place.crops) out.add(c[0]);
      else if (w.crops !== 0) auto = true;
    }
    if (auto && !st.cropTypes) Object.keys(G.CROPS).forEach(t => out.add(t));
    return [...out].filter(t => G.CROPS[t]);
  }
  // 그 판에 나오는 몬스터 종류 (웨이브·손 배치·버티기 지원군·두목이 부르는 부하·갈라지는 작은 슬라임)
  function stageMonsters(st) {
    const out = new Set();
    const add = t => {
      const def = G.ENEMY_DEFS[t];
      if (!def || out.has(t)) return;
      out.add(t);
      if (def.minion) add(def.minion);
      if (def.split) add('slimeS');
    };
    for (const w of st.waves) {
      for (const t of Object.keys(w.e || {})) add(t);
      for (const it of (w.place && w.place.e) || []) add(it[0]);
    }
    for (const t of Object.keys(st.spawn || {})) add(t);
    return [...out];
  }
  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; }
  }
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) { /* 사파리 사생활 보호 모드 등 */ }
  }

  const stars = i => d.stars[i] || 0;
  const cleared = i => stars(i) > 0;
  const stageOpen = i => OPEN_ALL || i === 0 || cleared(i - 1);
  const skillOpen = k => !!G.SKILLS[k] && (OPEN_ALL || !G.SKILLS[k].unlock || cleared(G.SKILLS[k].unlock - 1));
  const openSkills = () => G.SKILL_ORDER.filter(skillOpen);
  const owns = (part, id) => OPEN_ALL || G.lookItem(part, id).price === 0 || d.owned.includes(`${part}.${id}`);
  // 내 농장 꾸미기 (키 'farm.자리.id')
  const ownsFarm = (spot, id) => {
    const o = G.farmItem(spot, id);
    return !!o && (OPEN_ALL || o.price === 0 || d.owned.includes(`farm.${spot}.${id}`));
  };

  return {
    stars, cleared, stageOpen, skillOpen, openSkills, owns, ownsFarm,
    totalStars: () => G.STAGES.reduce((s, _, i) => s + stars(i), 0),

    // 스테이지 기록. 이번에 새로 연 필살기와 새로 받은 별 개수를 돌려준다.
    record(i, n) {
      const before = openSkills(), prev = stars(i);
      d.stars[i] = Math.max(prev, n);
      write();
      return { skills: openSkills().filter(k => !before.includes(k)), newStars: Math.max(0, n - prev) };
    },

    // 코인
    coins: () => OPEN_ALL ? Math.max(d.coins, 9999) : d.coins,
    addCoins(n) { d.coins += Math.max(0, Math.round(n)); write(); },
    // 사기: 코인이 모자라거나 상자 전용이면 false
    buy(part, id) {
      if (owns(part, id)) return true;
      const price = G.lookItem(part, id).price;
      if (price == null || d.coins < price) return false;
      d.coins -= price;
      d.owned.push(`${part}.${id}`);
      write();
      return true;
    },

    // 내 농부
    made: () => !!d.look,
    // 안 가진 꾸미기는 기본으로 되돌려서 준다 (?debug=1 로 입어 본 뒤 등)
    look() {
      const l = Object.assign({}, d.look || G.DEFAULT_LOOK);
      for (const p of G.LOOK_ORDER) if (!G.LOOK_PARTS[p].items.some(o => o.id === l[p]) || !owns(p, l[p])) l[p] = G.DEFAULT_LOOK[p];
      return l;
    },
    setLook(l) { d.look = Object.assign({}, G.DEFAULT_LOOK, l); write(); },

    // 내 농장: 안 가진 건 빼고 준다
    farm() {
      const f = Object.assign({}, G.DEFAULT_FARM, d.farm);
      for (const k of ['hut', 'well', 'bush', 'flower']) if (f[k] && !ownsFarm(k, f[k])) f[k] = G.DEFAULT_FARM[k];
      f.animals = G.FARM.animal.items.map(o => o.id).filter(a => (d.farm.animals || []).includes(a) && ownsFarm('animal', a));
      if (f.buddy && !f.animals.includes(f.buddy)) f.buddy = null;
      return f;
    },
    setFarm(f) { d.farm = Object.assign({}, G.DEFAULT_FARM, f, { animals: (f.animals || []).slice() }); write(); },
    // 코인으로 사기 (상자 전용이거나 모자라면 false)
    buyFarm(spot, id) {
      if (ownsFarm(spot, id)) return true;
      const o = G.farmItem(spot, id);
      if (!o || o.price == null || d.coins < o.price) return false;
      d.coins -= o.price;
      d.owned.push(`farm.${spot}.${id}`);
      write();
      return true;
    },
    grantFarm(spot, id) {
      const k = `farm.${spot}.${id}`;
      if (!d.owned.includes(k)) { d.owned.push(k); write(); }
    },

    // 필살기
    skill: () => skillOpen(d.skill) ? d.skill : 'again',
    setSkill(k) { d.skill = k; write(); },

    // 상자 등에서 받은 꾸미기
    grant(part, id) {
      const k = `${part}.${id}`;
      if (!d.owned.includes(k)) { d.owned.push(k); write(); }
    },
    // 장 상자 기록 등 (rewards.js). 고친 뒤 flush()
    bag(k) { return d[k] || (d[k] = {}); },
    flush: write,

    // 몬스터 도감
    stageMonsters,
    dex: t => d.dex[t] || null,
    dexNew: () => Object.values(d.dex).some(o => !o.got) || Object.values(d.crops).some(o => !o.got),
    monNew: () => Object.values(d.dex).some(o => !o.got),
    cropNew: () => Object.values(d.crops).some(o => !o.got),
    // 잡았다: 처음이면 true (도감에 새 카드)
    catchMon(t) {
      const first = !d.dex[t];
      const o = d.dex[t] || (d.dex[t] = { n: 0, got: false });
      o.n++;
      write();
      return first;
    },
    // 새 카드의 코인 받기 → 받은 코인 (이미 받았으면 0)
    claimDex(t) {
      const o = d.dex[t];
      if (!o || o.got) return 0;
      o.got = true;
      const n = G.ENEMY_DEFS[t].boss ? G.COINS.dexBoss : G.COINS.dex;
      d.coins += n;
      write();
      return n;
    },

    // 채소 도감
    stageCrops,
    crop: t => d.crops[t] || null,
    // 거뒀다: 처음이면 true (도감에 새 카드)
    harvest(t) {
      const first = !d.crops[t];
      const o = d.crops[t] || (d.crops[t] = { n: 0, got: false });
      o.n++;
      write();
      return first;
    },
    claimCrop(t) {
      const o = d.crops[t];
      if (!o || o.got) return 0;
      o.got = true;
      d.coins += G.COINS.dexCrop;
      write();
      return G.COINS.dexCrop;
    },

    tut: k => !!d.tut[k],
    setTut(k) { d.tut[k] = true; write(); },
    reset() { d = normalize({}); write(); },
  };
})();
