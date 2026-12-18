// 굴러라 농부 — 장 별 상자
// 장마다 그 장 별의 1/3 · 2/3 · 전부를 모으면 하나씩 연다 (지도 머리 아래 줄). 마지막 상자는 그 장 전용 꾸미기.
window.G = window.G || {};

(function () {
  const Save = G.Save;

  // ---------------------------------------------------------------- 장 별 상자
  const CHEST_REWARDS = {
    1: [{ coins: 100 }, { coins: 200 }, { item: ['trail', 'coinspark'] }],
    2: [{ coins: 150 }, { farm: ['hut', 'purple'] }, { item: ['shirt', 'miner'] }],
    3: [{ coins: 200 }, { coins: 300 }, { item: ['hairColor', 'maple'] }],
  };
  const chapterStars = ch => {
    const c = G.CHAPTERS[ch - 1];
    let s = 0;
    for (let i = c.from; i < c.from + c.count; i++) s += Save.stars(i);
    return s;
  };

  function chests(ch) {
    const c = G.CHAPTERS[ch - 1];
    if (!c) return [];
    const max = c.count * 3, have = chapterStars(ch), b = Save.bag('chests');
    return (CHEST_REWARDS[ch] || []).map((r, k) => {
      const key = `${ch}-${k}`, need = Math.round(max * (k + 1) / 3);
      return Object.assign({}, r, { ch, k, key, need, have, max, opened: !!b[key], ready: have >= need && !b[key] });
    });
  }
  function openChest(ch, k) {
    const it = chests(ch)[k];
    if (!it || !it.ready) return null;
    Save.bag('chests')[it.key] = true;
    Save.flush();
    if (it.coins) Save.addCoins(it.coins);
    if (it.item) Save.grant(it.item[0], it.item[1]);
    if (it.farm) Save.grantFarm(it.farm[0], it.farm[1]);
    return it;
  }
  const anyChest = () => G.CHAPTERS.some(c => chests(c.n).some(x => x.ready));

  // 보상이 바뀌기 전에 이미 연 상자(2장 가운데 상자 = 예전 250 코인): 새 보상인 농장 꾸미기도 넣어 준다
  for (const [ch, list] of Object.entries(CHEST_REWARDS)) list.forEach((r, k) => {
    if (r.farm && Save.bag('chests')[`${ch}-${k}`] && !Save.ownsFarm(r.farm[0], r.farm[1])) Save.grantFarm(r.farm[0], r.farm[1]);
  });

  G.Chests = { list: chests, open: openChest, any: anyChest, stars: chapterStars };
})();
