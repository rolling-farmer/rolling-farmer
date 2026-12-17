// 조준선 검사: 조준선이 "처음 맞을 몬스터"로 보여 준 것과, 같은 방향·같은 힘 칸으로 실제로 쐈을 때 처음 맞힌 몬스터를 견준다.
// 판마다 봇이 아무 데나(80% 는 몬스터 쪽 ±17°) 쏘면서 판을 진행한다. 손가락 떨림은 빼고 물리만 본다.
//
//   const A = await import('/.claude/skills/roll-playtest/scripts/aimcheck.js?' + Date.now());
//   A.start([1, 2, 4, 5, 9, 13, 16], 25, 4242);   // 판 번호들 × 판마다 발 수, 씨앗. 뒤에서 돈다
//   A.result()   // 끝나면 { n, ok, bad, none, kinds, bad: [...] }, 아직이면 null
//
// ok   예측한 몬스터 = 실제로 처음 맞힌 몬스터 (예측·실제 모두 '안 맞음'은 none)
// bad  다른 몬스터를 맞혔거나, 예측은 맞는다는데 안 맞았거나, 예측은 안 맞는다는데 맞았다. 줄마다 갈린 자리·근처 물건
// kinds  미리보기의 연쇄 종류(박치기·벽꿍·풍덩·화약 통)가 실제로 났는지
// 2026-12-17: 고치기 전 91.5% → 물리를 고정 걸음으로, 조준선을 같은 걸음·같은 식으로 바꾼 뒤 다시 잼 (docs/roll-plan.md)

const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

function untilAim() {
  const g = G.game;
  for (let q = 0; q < 5000; q++) {
    if (g.state !== 'play') return false;
    if (g.run.phase === 'aim') return true;
    g.step(1 / 60, 1);
  }
  return false;
}

function distToPath(path, x, y) {
  let m = 1e9;
  for (let k = 1; k < path.length; k++) {
    const [ax, ay] = path[k - 1], [bx, by] = path[k], vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L));
    m = Math.min(m, Math.hypot(ax + vx * t - x, ay + vy * t - y));
  }
  return m;
}

let rows = [], done = false;

export async function start(stages, shotsPer = 25, seed = 4242) {
  rows = []; done = false;
  let s = seed >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (const i of stages) {
    let n = 0, guard = 0;
    while (n < shotsPer && guard++ < 6) {
      G.game.startStage(i);
      while (n < shotsPer && untilAim()) {
        const r = G.game.run, f = r.farmer, es = G.game.alive().filter(e => !e.under);
        let ang;
        if (es.length && rnd() < 0.8) { const e = es[Math.floor(rnd() * es.length)]; ang = Math.atan2(e.y - f.y, e.x - f.x) + (rnd() - 0.5) * 0.6; }
        else ang = -Math.PI / 2 + (rnd() - 0.5) * 2.6;
        const tier = rnd() < 0.5 ? 3 : rnd() < 0.6 ? 2 : 1, dx = Math.cos(ang), dy = Math.sin(ang);
        const pk = G.game.peek(dx, dy, tier, true);
        if (!pk) { G.game.step(1 / 60, 5); continue; }
        const path = [[f.x, f.y], ...pk.path];
        const snap = [...es.map(e => ['적' + e.id, e.x, e.y, e.r]),
          ...r.rocks.filter(o => !o.gone).map(o => [o.keg ? '통' : o.crystal ? '수정' : o.hay ? '짚단' : '바위', o.x, o.y, o.r]),
          ...r.animals.filter(a => !a.broken).map(a => [a.type, a.x, a.y, a.r])];
        const real = [];
        G.game.shoot(dx, dy, [0.2, 0.55, 1][tier - 1]);
        for (let q = 0; q < 5000 && G.game.state === 'play' && G.game.run.phase === 'roll'; q++) {
          G.game.step(1 / 60, 1);
          if (G.game.run.firstTouch == null) real.push([f.x, f.y]);
        }
        const a = G.game.run;
        const row = { st: G.stageLabel(i), tier, pt: pk.target ? pk.target.id : null, pk: pk.kind, at: a.firstTouch, td: pk.target && pk.target.def.name,
          ev: { clash: a.shotClashes, slam: a.slams, drown: a.shotDrowns, keg: a.shotKegs } };
        if (row.pt !== row.at) {
          const div = real.find(p => distToPath(path, p[0], p[1]) > 2);
          row.div = div ? div.map(v => +v.toFixed(1)) : null;
          if (div) row.near = snap.map(([nm, x, y, rr]) => [nm, Math.hypot(x - div[0], y - div[1]) - rr]).sort((p, q) => p[1] - q[1]).slice(0, 2).map(([nm, d]) => `${nm}:${d.toFixed(1)}`).join(' ');
          row.start = [+path[0][0].toFixed(1), +path[0][1].toFixed(1)];
        }
        rows.push(row); n++;
        await yieldNow();
      }
    }
  }
  done = true;
}

export function result() {
  if (!done) return null;
  const c = { n: rows.length, ok: 0, bad: 0, none: 0, kinds: {} };
  for (const r of rows) {
    if (r.pt == null && r.at == null) c.none++;
    else if (r.pt === r.at) c.ok++;
    else c.bad++;
    if (r.pk && r.pt != null && r.pt === r.at) {
      const k = c.kinds[r.pk] || (c.kinds[r.pk] = { n: 0, ok: 0 });
      k.n++; if (r.ev[r.pk]) k.ok++;
    }
  }
  c.list = rows.filter(r => r.pt !== r.at).map(r => `${r.st} 칸${r.tier} 예측${r.pt}${r.td ? '(' + r.td + ')' : ''} 실제${r.at} 시작(${r.start}) 갈림${r.div ? `(${r.div}) ${r.near}` : '없음'}`);
  return c;
}

export const progress = () => `${rows.length}`;
window.AimCheck = { start, result, progress };
