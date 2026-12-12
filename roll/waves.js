// 웨이브 생성기 — 이 게임의 "코드로 만드는 변수".
//
// 맵은 울타리 친 텃밭 한 장으로 고정이고, 웨이브마다 아래 요소를 조합해 새 판을 만든다.
//  - 적 진형: 가로줄 / V자 / 뭉치 / 흩어짐 / 세로줄 / 원형
//  - 적 구성: 웨이브가 오를수록 새 적이 풀리고 수가 늘어남
//  - 지형: 바위(범퍼), 연못(적을 빠뜨리면 즉사), 작물 칸(다 자라면 능력 발동)
//  - 지면: 보통 / 비 온 뒤(미끄러움) / 진흙(안 굴러감) — 색과 비 효과로 미리 보여준다
// 웨이브 배치는 (시드, 웨이브 번호)만으로 정해진다 → 같은 시드면 누구나 같은 판.
window.G = window.G || {};

G.WaveGen = function (seed) {
  const C = G.CFG;

  const FORMATIONS = [
    { id: 'row',     name: '가로 진형', minWave: 1 },
    { id: 'cluster', name: '뭉친 진형', minWave: 1 },
    { id: 'vee',     name: 'V자 진형',  minWave: 2 },
    { id: 'scatter', name: '흩어진 진형', minWave: 2 },
    { id: 'column',  name: '세로 진형', minWave: 3 },
    { id: 'ring',    name: '원형 진형', minWave: 4 },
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
    const cx = (C.L + C.R) / 2 + rng.range(-12, 12);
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
      default: // scatter
        for (let i = 0; i < n; i++) pts.push([rng.range(C.L + 10, C.R - 10), rng.range(40, 125)]);
    }
    return pts.map(([x, y]) => [
      Math.max(C.L + 8, Math.min(C.R - 8, x + rng.range(-2, 2))),
      Math.max(C.T + 9, Math.min(140, y + rng.range(-2, 2))),
    ]);
  }

  // 겹치지 않는 자리 찾기
  function place(rng, placed, r, x0, x1, y0, y1, margin) {
    for (let tries = 0; tries < 60; tries++) {
      const x = rng.range(x0, x1), y = rng.range(y0, y1);
      if (placed.every(p => Math.hypot(p.x - x, p.y - y) >= p.r + r + margin)) {
        const o = { x, y, r };
        placed.push(o);
        return o;
      }
    }
    return null;
  }

  function make(wave, farmer) {
    const rng = G.makeRng((seed * 7919 + wave * 104729) >>> 0);

    // 지면
    let ground = 'normal';
    if (wave >= 2) {
      const opts = [['normal', 5], ['slick', 3]];
      if (wave >= 3) opts.push(['mud', 3]);
      ground = rng.weighted(opts, o => o[1])[0];
    }

    // 적
    const count = Math.min(12, 3 + Math.floor(wave * 0.9));
    const forms = FORMATIONS.filter(f => f.minWave <= wave);
    const form = rng.pick(forms);
    const pts = formationPoints(form.id, count, rng);
    const weights = enemyWeights(wave);
    const hpBonus = Math.floor((wave - 1) / 5);
    const enemies = pts.map(([x, y], i) => {
      let type = rng.weighted(weights, w => w[1])[0];
      if (form.id === 'cluster' && i === 0 && wave >= 4) type = 'bomber';   // 뭉치 한가운데 폭탄
      return { type, x, y, hpBonus };
    });

    // 지형 (농부 자리와 적 자리는 피한다)
    const placed = [{ x: farmer[0], y: farmer[1], r: 16 }, ...enemies.map(e => ({ x: e.x, y: e.y, r: 7 }))];
    const ponds = [];
    if (wave >= 2 && rng.chance(Math.min(0.75, 0.35 + wave * 0.05))) {
      const p = place(rng, placed, rng.int(11, 15), C.L + 18, C.R - 18, 120, 190, 6);
      if (p) ponds.push(p);
    }
    const rocks = [];
    const nRocks = rng.int(0, Math.min(4, 1 + Math.floor(wave / 2)));
    for (let i = 0; i < nRocks; i++) {
      const p = place(rng, placed, 6, C.L + 10, C.R - 10, 95, 200, 8);
      if (p) rocks.push(p);
    }
    const cropTypes = Object.keys(G.CROPS);
    const crops = [];
    const nCrops = rng.int(5, 8);
    for (let i = 0; i < nCrops; i++) {
      const p = place(rng, placed, 7, C.L + 10, C.R - 10, 60, 205, 4);
      if (!p) continue;
      // 웨이브마다 하나는 바로 쓸 수 있게 다 자란 상태로
      crops.push({ x: p.x, y: p.y, type: rng.pick(cropTypes), stage: i === 0 ? 5 : rng.int(0, 4) });
    }

    return { wave, ground, formation: form, enemies, ponds, rocks, crops };
  }

  return { make };
};
