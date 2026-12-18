// 웨이브 생성기 — 이 게임의 "코드로 만드는 변수".
//
// 맵은 울타리 친 텃밭 한 장으로 고정이고, 웨이브마다 아래 요소를 조합해 새 판을 만든다.
//  - 적 진형: 가로줄 / V자 / 뭉치 / 흩어짐 / 세로줄 / 원형 / 두목
//  - 적 구성: 무한 모드는 웨이브가 오를수록 새 적이 풀리고 수가 늘어남. 스테이지는 stages.js가 정함
//  - 지형: 바위(범퍼), 연못(적을 빠뜨리면 즉사), 작물 칸(다 자라면 능력 발동)
//  - 동물: 양(핀볼 범퍼), 소(밀려다니는 몸), 닭장(부수면 구출)
//  - 지면: 보통 / 비 온 뒤(미끄러움) / 진흙(안 굴러감) — 색과 비 효과로 미리 보여준다
// 배치는 (시드, 웨이브 번호)만으로 정해진다 → 같은 시드면 누구나 같은 판.
// 스테이지 웨이브에 place 가 있으면 그 자리 그대로 놓는다 (새 기믹을 처음 보여 주는 판은 손으로 배치).
window.G = window.G || {};

G.WaveGen = function (seed) {
  const C = G.CFG;

  const FORMATIONS = [
    { id: 'row',     minWave: 1 },
    { id: 'cluster', minWave: 1 },
    { id: 'vee',     minWave: 2 },
    { id: 'scatter', minWave: 2 },
    { id: 'column',  minWave: 3 },
    { id: 'ring',    minWave: 4 },
  ];

  function enemyWeights(wave) {
    return [
      ['goblin', 6],
      ['runner', wave >= 2 ? 2 + Math.min(3, wave * 0.3) : 0],
      ['skeleton', wave >= 3 ? 2 + Math.min(3, wave * 0.3) : 0],
      ['bomber', wave >= 4 ? 1.5 + Math.min(2, wave * 0.2) : 0],
    ].filter(w => w[1] > 0);
  }

  function formationPoints(id, n, rng) {
    const cx = (C.PL + C.PR) / 2 + rng.range(-12, 12);
    const cy = rng.range(62, 92);
    const pts = [];
    switch (id) {
      case 'row': {
        const perRow = Math.min(6, Math.ceil(n / Math.ceil(n / 6)));
        for (let i = 0; i < n; i++) {
          const row = Math.floor(i / perRow), col = i % perRow;
          const cnt = Math.min(perRow, n - row * perRow);
          pts.push([cx + (col - (cnt - 1) / 2) * 18, cy - 10 + row * 17]);
        }
        break;
      }
      case 'cluster': {
        // 육각 배치로 촘촘하게 → 알까기 연쇄가 잘 난다
        const ring = [[0, 0]];
        for (let k = 1; ring.length < n; k++)
          for (let a = 0; a < 6 * k && ring.length < n; a++) {
            const ang = a / (6 * k) * Math.PI * 2;
            ring.push([Math.cos(ang) * 13 * k, Math.sin(ang) * 13 * k]);
          }
        for (const [dx, dy] of ring) pts.push([cx + dx, cy + 8 + dy]);
        break;
      }
      case 'vee':
        for (let i = 0; i < n; i++) {
          const side = i % 2 ? 1 : -1, k = Math.ceil(i / 2);
          pts.push([cx + side * k * 14, cy + 24 - k * 11]);
        }
        break;
      case 'column': {
        const cols = n > 6 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const c = i % cols, r = Math.floor(i / cols);
          pts.push([cx + (c - (cols - 1) / 2) * 34, cy - 18 + r * 15]);
        }
        break;
      }
      case 'ring': {
        const rad = 20 + n * 1.4;
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2;
          pts.push([cx + Math.cos(a) * rad, cy + 14 + Math.sin(a) * rad * 0.8]);
        }
        break;
      }
      case 'boss': {
        // 첫 자리는 두목(위 가운데), 나머지는 그 앞에 한 줄
        pts.push([(C.PL + C.PR) / 2, 58]);
        const m = n - 1;
        for (let i = 0; i < m; i++) pts.push([(C.PL + C.PR) / 2 + (i - (m - 1) / 2) * 24, 88 + (i % 2) * 6]);
        return pts;
      }
      default: // scatter
        for (let i = 0; i < n; i++) pts.push([rng.range(C.PL + 10, C.PR - 10), rng.range(40, 125)]);
    }
    return pts.map(([x, y]) => [
      Math.max(C.PL + 8, Math.min(C.PR - 8, x + rng.range(-2, 2))),
      Math.max(C.PT + 9, Math.min(140, y + rng.range(-2, 2))),
    ]);
  }

  // 겹치지 않는 자리 찾기
  let bands = [];   // 이번 웨이브의 개울 — 저절로 놓는 지형·동물·작물은 물길을 비켜서
  function place(rng, placed, r, x0, x1, y0, y1, margin) {
    for (let tries = 0; tries < 60; tries++) {
      const x = rng.range(x0, x1), y = rng.range(y0, y1);
      if (placed.every(p => Math.hypot(p.x - x, p.y - y) >= p.r + r + margin) && bands.every(b => Math.abs(b.y - y) >= b.hw + r + margin)) {
        const o = { x, y, r };
        placed.push(o);
        return o;
      }
    }
    return null;
  }

  // 무한 모드: 웨이브 번호로 구성을 정한다 (stages.js 의 웨이브 형식과 같게 만든다)
  function endlessSpec(wave, rng) {
    let ground = 'normal';
    if (wave >= 2) {
      const opts = [['normal', 5], ['slick', 3]];
      if (wave >= 3) opts.push(['mud', 3]);
      ground = rng.weighted(opts, o => o[1])[0];
    }
    const count = Math.min(12, 3 + Math.floor(wave * 0.9));
    const form = rng.pick(FORMATIONS.filter(f => f.minWave <= wave)).id;
    const weights = enemyWeights(wave);
    const types = [];
    for (let i = 0; i < count; i++) types.push(rng.weighted(weights, w => w[1])[0]);
    if (form === 'cluster' && wave >= 4) types[0] = 'bomber';   // 뭉치 한가운데 폭탄
    return {
      types, form, ground,
      ponds: wave >= 2 && rng.chance(Math.min(0.75, 0.35 + wave * 0.05)) ? 1 : 0,
      rocks: rng.int(0, Math.min(4, 1 + Math.floor(wave / 2))), crystals: 0, kegs: 0, slopes: 0, hays: 0, tunnels: 0,
      crops: rng.int(5, 8),
      sheep: wave >= 3 && rng.chance(0.4) ? 1 : 0,
      cows: wave >= 5 && rng.chance(0.3) ? 1 : 0,
      cages: 0,
      hpBonus: Math.floor((wave - 1) / 5),
    };
  }

  // 스테이지 웨이브 명세 → 같은 형식
  function stageSpec(w, rng) {
    const types = [];
    for (const [t, n] of Object.entries(w.e || {})) for (let i = 0; i < n; i++) types.push(t);
    // 두목은 맨 앞, 나머지는 시드로 섞는다
    const boss = types.filter(t => G.ENEMY_DEFS[t].boss);
    const rest = types.filter(t => !G.ENEMY_DEFS[t].boss);
    for (let i = rest.length - 1; i > 0; i--) { const j = rng.int(0, i); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return {
      types: [...boss, ...rest], form: w.form || 'row', ground: w.ground || 'normal',
      ponds: w.ponds || 0, rocks: w.rocks || 0, crystals: w.crystals || 0, kegs: w.kegs || 0, slopes: w.slopes || 0, hays: w.hays || 0, tunnels: w.tunnels || 0, crops: w.crops != null ? w.crops : rng.int(3, 5),
      sheep: w.sheep || 0, cows: w.cows || 0, cages: w.cages || 0, hp: w.hp || {}, hpBonus: w.hpUp || 0,   // hpUp: 두목 말고 모두 +N
      place: w.place || null, cropTypes: w.cropTypes || null, cropPool: w.cropPool || null, streams: w.streams || null,
    };
  }

  // avoid: 피해야 할 자리 [[x, y], ...] (농부들). stageWave 가 있으면 그 명세대로 만든다.
  function make(wave, avoid, stageWave) {
    const rng = G.makeRng((seed * 7919 + wave * 104729) >>> 0);
    const sp = stageWave ? stageSpec(stageWave, rng) : endlessSpec(wave, rng);

    const pl = sp.place || {};
    // 개울: [[y, dir]] (dir 1 = 오른쪽으로 흐름, -1 = 왼쪽)
    const streams = (sp.streams || []).map(([y, dir]) => ({ y, dir: dir || 1, hw: C.STREAM_HW }));
    bands = streams;
    const enemies = pl.e
      ? pl.e.map(([type, x, y, hp]) => ({ type, x, y, hpBonus: G.ENEMY_DEFS[type].boss ? 0 : sp.hpBonus, hp: hp || (sp.hp ? sp.hp[type] : undefined) }))
      : formationPoints(sp.form, sp.types.length, rng).map(([x, y], i) => {
        const type = sp.types[i];
        return { type, x, y, hpBonus: G.ENEMY_DEFS[type].boss ? 0 : sp.hpBonus, hp: sp.hp ? sp.hp[type] : undefined };
      });

    // 지형 (농부 자리와 적 자리는 피한다)
    const placed = [
      ...avoid.map(([x, y]) => ({ x, y, r: 14 })),
      ...enemies.map(e => ({ x: e.x, y: e.y, r: G.ENEMY_DEFS[e.type].r + 1 })),
    ];
    // 손으로 놓은 것부터 (자동 배치가 이 자리를 피하도록 placed 에 넣는다)
    const fixed = (list, r) => (list || []).map(([x, y, rr]) => { const o = { x, y, r: rr || r }; placed.push(o); return o; });
    const ponds = fixed(pl.ponds, 13);
    const rocks = fixed(pl.rocks, 6);
    for (const o of fixed(pl.crystals, 6)) rocks.push(Object.assign(o, { crystal: true }));   // 수정: 튕기면 다시 빨라지는 범퍼
    for (const o of fixed(pl.kegs, 6)) rocks.push(Object.assign(o, { keg: true }));          // 화약 통: 닿으면 쾅
    for (const [x, y, hp] of pl.hay || []) { placed.push({ x, y, r: 6 }); rocks.push({ x, y, r: 6, hay: true, hp: hp || C.HAY_HP }); }   // 짚단: 맞으면 부서지는 벽
    const animals = [];
    for (const type of ['cage', 'sheep', 'cow'])
      for (const [x, y, hp] of pl[type] || []) {
        placed.push({ x, y, r: G.ANIMALS[type].r });
        animals.push({ type, x, y, hp });
      }
    // 없는 작물(예: 빠진 밀)이 배치에 남아 있으면 그 칸은 건너뛴다 (그림이 없어 화면이 멈추지 않게)
    const crops = (pl.crops || []).filter(([type]) => G.CROPS[type]).map(([type, x, y, stage]) => { placed.push({ x, y, r: 7 }); return { x, y, type, stage }; });

    for (let i = 0; i < (pl.ponds ? 0 : sp.ponds); i++) {
      // 출발 자리(72, 225)에서 넉넉히 떨어진 위쪽 가운데쯤에만, 너무 크지 않게 (판이 좁아서 연못 하나가 길을 다 막지 않게)
      const p = place(rng, placed, rng.int(10, 13), C.PL + 18, C.PR - 18, 70, 145, 6);
      if (p) ponds.push(p);
    }
    for (let i = 0; i < (pl.cage ? 0 : sp.cages); i++) {
      const p = place(rng, placed, G.ANIMALS.cage.r, C.PL + 14, C.PR - 14, 60, 165, 8);
      if (p) animals.push({ type: 'cage', x: p.x, y: p.y });
    }
    for (let i = 0; i < (pl.sheep ? 0 : sp.sheep); i++) {
      const p = place(rng, placed, G.ANIMALS.sheep.r, C.PL + 16, C.PR - 16, 100, 195, 10);
      if (p) animals.push({ type: 'sheep', x: p.x, y: p.y });
    }
    for (let i = 0; i < (pl.cow ? 0 : sp.cows); i++) {
      const p = place(rng, placed, G.ANIMALS.cow.r, C.PL + 16, C.PR - 16, 110, 195, 10);
      if (p) animals.push({ type: 'cow', x: p.x, y: p.y });
    }
    for (let i = 0; i < (pl.rocks ? 0 : sp.rocks); i++) {
      const p = place(rng, placed, 6, C.PL + 10, C.PR - 10, 95, 200, 8);
      if (p) rocks.push(p);
    }
    for (let i = 0; i < (pl.crystals ? 0 : sp.crystals); i++) {
      const p = place(rng, placed, 6, C.PL + 14, C.PR - 14, 80, 195, 10);
      if (p) rocks.push(Object.assign(p, { crystal: true }));
    }
    // 화약 통은 몬스터 무리 가까이 (멀리 있으면 터뜨려도 아무도 안 맞는다)
    for (let i = 0; i < (pl.kegs ? 0 : sp.kegs); i++) {
      const p = place(rng, placed, 6, C.PL + 14, C.PR - 14, 70, 150, 6);
      if (p) rocks.push(Object.assign(p, { keg: true }));
    }
    // 짚단 벽: 셋이 가로로 붙은 줄 (가운데는 한 대면 부서지는 헌 짚단). 닭장이 있으면 닭장 바로 앞(아래)을 막는다
    const cageList = animals.filter(a => a.type === 'cage');
    for (let i = 0; i < (pl.hay ? 0 : sp.hays); i++) {
      const cg = cageList[i % (cageList.length || 1)];
      let p = null;
      if (cg) {
        const x = Math.max(C.PL + 20, Math.min(C.PR - 20, cg.x)), y = cg.y + 19;
        if ([-12, 0, 12].every(dx => placed.every(o => o === cg || Math.hypot(o.x - x - dx, o.y - y) >= o.r + 8))) { p = { x, y }; placed.push({ x, y, r: 18 }); }
      }
      p = p || place(rng, placed, 18, C.PL + 22, C.PR - 22, 96, 150, 4);
      if (p) for (const k of [-1, 0, 1]) rocks.push({ x: p.x + k * 12, y: p.y, r: 6, hay: true, hp: k ? C.HAY_HP : 1 });
    }
    // 두더지 굴 통로: [x1, y1, x2, y2] 구멍 짝. 자동이면 한쪽은 아래(농부 가까이), 짝은 위쪽(몬스터 뒤)
    const tunnels = (pl.tunnels || []).map(([x1, y1, x2, y2]) => {
      placed.push({ x: x1, y: y1, r: 8 }, { x: x2, y: y2, r: 8 });
      return { a: { x: x1, y: y1 }, b: { x: x2, y: y2 } };
    });
    for (let i = 0; i < (pl.tunnels ? 0 : sp.tunnels); i++) {
      const a = place(rng, placed, 8, C.PL + 14, C.PR - 14, 150, 185, 8), b = place(rng, placed, 8, C.PL + 14, C.PR - 14, 30, 62, 8);
      if (a && b) tunnels.push({ a: { x: Math.round(a.x), y: Math.round(a.y) }, b: { x: Math.round(b.x), y: Math.round(b.y) } });
    }
    // 비탈: [x, y, 너비, 높이, 쪽(l r u d)] 네모 칸. 자동이면 판 가운데쯤 가로 띠, 왼쪽이나 오른쪽으로
    const slopes = (pl.slopes || []).map(([x, y, w, h, dir]) => ({ x, y, w, h, dir }));
    for (let i = 0; i < (pl.slopes ? 0 : sp.slopes); i++) {
      const w = rng.int(52, 72), h = rng.int(30, 38);
      const x = Math.round(rng.range(C.PL + 6, C.PR - 6 - w));
      let y = Math.round(rng.range(104, 150));
      for (const st of streams) if (y < st.y + st.hw + 2 && y + h > st.y - st.hw - 2) y = st.y + st.hw + 2;   // 개울과 겹치지 않게 그 아래로
      slopes.push({ x, y, w, h, dir: rng.chance(0.5) ? 'l' : 'r' });
    }
    for (const z of slopes) { z.dx = z.dir === 'l' ? -1 : z.dir === 'r' ? 1 : 0; z.dy = z.dir === 'u' ? -1 : z.dir === 'd' ? 1 : 0; }
    const cropTypes = sp.cropTypes || sp.cropPool || G.cropPool();
    for (let i = 0; i < (pl.crops ? 0 : sp.crops); i++) {
      // 연못 웨이브: 첫 작물은 다 익은 빨간 무를 아래쪽(농부 가까이)에 — 먼저 밟아 두면 몬스터를 연못가로 끌어모아 풍덩
      const pondRadish = i === 0 && ponds.length > 0;
      const p = place(rng, placed, 7, C.PL + 10, C.PR - 10, pondRadish ? 180 : 60, 205, 4) || (pondRadish && place(rng, placed, 7, C.PL + 10, C.PR - 10, 60, 205, 4));
      if (!p) continue;
      // 웨이브마다 하나는 바로 쓸 수 있게 다 자란 상태로
      // 판에 처음 나오는 작물(cropTypes 맨 앞)이 그 다 자란 하나
      crops.push({ x: p.x, y: p.y, type: pondRadish ? 'radish' : i === 0 && sp.cropTypes ? sp.cropTypes[0] : rng.pick(cropTypes), stage: i === 0 ? 5 : rng.int(0, 4) });
    }

    return { wave, ground: sp.ground, form: sp.form, enemies, ponds, rocks, crops, animals, slopes, tunnels, streams };
  }

  return { make };
};
