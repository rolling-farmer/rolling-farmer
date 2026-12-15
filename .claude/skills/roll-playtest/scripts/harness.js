// 굴러라 농부 — 브라우저 테스트 도구 (ES 모듈)
// 테스트용 탭에서만 불러온다. 불러오는 순간 저장을 막아(localStorage 쓰기 무시) 사용자의 진행을 지킨다.
//
//   const T = await import('/.claude/skills/roll-playtest/scripts/harness.js?' + Date.now());
//   await T.ready();
//   T.playAll([1, 0.8, 0.6])
//
// 불러오면 window.T 에도 걸어 두므로, 같은 페이지의 다음 호출에서는 T.play(...) 처럼 바로 써도 된다.

const G = window.G;
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------- 준비
Storage.prototype.setItem = function () {};
Storage.prototype.removeItem = function () {};

export const errors = window.__rollErrors || (window.__rollErrors = []);
if (!window.__rollErrHook) {
  window.__rollErrHook = true;
  addEventListener('error', e => errors.push(e.message));
  addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
}

// 게임이 그림을 다 불러오고 메뉴까지 갈 때까지 기다린다
export async function ready(timeout = 8000) {
  const t0 = performance.now();
  while (!(G.game && G.game.state && G.game.state !== 'loading')) {
    if (performance.now() - t0 > timeout) throw new Error('게임이 메뉴까지 오지 않음');
    await wait(100);
  }
  await wait(300);
  return G.game.state;
}

// 이 페이지가 불러오는 js·css·html 을 캐시 없이 다시 받아 둔다 → 그 뒤 같은 주소로 navigate
export async function refreshCache() {
  const urls = [location.pathname,
    ...[...document.scripts].map(s => s.src).filter(Boolean),
    ...[...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href)];
  await Promise.all(urls.map(u => fetch(u, { cache: 'reload' })));
  return urls.length;
}

// 모든 판 열기 (저장은 막혀 있어서 이 탭 메모리에만)
export function unlockAll(stars = 3) {
  for (let i = 0; i < G.STAGES.length; i++) G.Save.record(i, stars);
}

// ---------------------------------------------------------------- 봇
// 노릴 곳: 두목이 나와 있으면 짝수 발에 두목, 아니면 가장 아래(가까운) 적.
// 구출 판은 닭장을 번갈아, 땅속 두더지만 남으면 두더지가 튀어나올 자리.
// 연못이 있는데 바구니에 빨간 무가 없으면 다 익은 빨간 무부터 (사람도 그렇게 한다).
// 곧게 가다 연못에 빠지는 곳(조준선의 빨간 ×)은 피해서 다음 적을 노린다 (바구니에 빨간 무가 있으면 쥐고 건넌다).
export function crossesPond(r, t) {
  const f = r.farmer, d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
  for (let s = 0; s < d; s += 2) {
    const x = f.x + (t.x - f.x) * s / d, y = f.y + (t.y - f.y) * s / d;
    if (r.ponds.some(p => Math.hypot(x - p.x, y - p.y) < p.r - 2)) return true;
  }
  return false;
}
const hasRadish = r => r.basket.some(it => it.type === 'radish');
export function aimTarget(r, shots) {
  const safe = t => !G.game.botJump || hasRadish(r) || !crossesPond(r, t);
  if (r.ponds.length && !hasRadish(r) && r.basket.length < G.CFG.BASKET && G.game.botJump) {
    const rd = r.crops.filter(c => c.type === 'radish' && c.stage >= 5 && safe(c))
      .sort((a, b) => Math.hypot(a.x - r.farmer.x, a.y - r.farmer.y) - Math.hypot(b.x - r.farmer.x, b.y - r.farmer.y))[0];
    if (rd) return rd;
  }
  const es = r.enemies.filter(e => !e.dead && !e.under).sort((a, b) => b.y - a.y);
  let t = es.find(safe) || es[0];
  if (r.boss && !r.boss.dead && !r.boss.under && (shots % 2 === 0 || !t)) t = r.boss;
  const cages = r.animals.filter(a => a.type === 'cage' && !a.broken);
  if (r.goal === 'rescue' && cages.length && (!t || t.y < 150 || shots % 2)) t = cages[0];
  if (!t) {
    const m = r.enemies.find(e => !e.dead && e.under);
    t = m ? { x: m.tx, y: m.ty } : { x: 72, y: 100 };
  }
  // 어디를 노려도 연못을 지나면: 노릴 쪽에서 가장 덜 꺾인, 연못을 안 지나는 쪽으로 (벽에 튕겨 돌아가기)
  if (!safe(t)) {
    const f = r.farmer, base = Math.atan2(t.y - f.y, t.x - f.x);
    for (let da = 10; da <= 180; da += 10) for (const sg of [1, -1]) {
      const a = base + sg * da * Math.PI / 180, tt = { x: f.x + Math.cos(a) * 60, y: f.y + Math.sin(a) * 60 };
      if (safe(tt)) return tt;
    }
  }
  return t;
}

// 한 판을 끝까지 둔다. power 0~1 (당긴 힘). 필살기는 게이지가 차면 바로 쓴다.
// 바구니 작물도 바로 쓴다: 연못을 건너는 길이면 빨간 무, 아니면 빨간 무가 아닌 첫 작물. jump=false 면 빨간 무를 안 챙김.
export function pickCrop(r, t) {
  const i = G.game.botJump && crossesPond(r, t) ? r.basket.findIndex(it => it.type === 'radish') : -1;
  return i >= 0 ? i : r.basket.findIndex(it => it.type !== 'radish');
}
export function play(i, power = 1, maxShots = 45, jump = true, crops = true) {
  G.game.botJump = jump;
  G.game.startStage(i);
  G.game.step(1 / 60, 60);
  let shots = 0;
  while (G.game.state === 'play' && shots < maxShots) {
    const r = G.game.run;
    if (r.phase === 'aim') {
      if (r.farmer.gauge >= 100) G.game.arm();
      const t = aimTarget(r, shots), ci = crops ? pickCrop(r, t) : -1;
      if (ci >= 0) G.game.pick(ci);
      G.game.shoot(t.x - r.farmer.x, t.y - r.farmer.y, power);
      shots++;
    }
    G.game.step(1 / 60, 20);
  }
  for (let k = 0; k < 800 && G.game.state === 'play'; k++) G.game.step(1 / 60, 5);
  const r = G.game.run, res = r.result || {};
  return {
    stage: G.stageLabel(i), power, win: !!res.win, stars: res.n || 0,
    shots: r.shots, kills: r.kills, livesLost: r.livesLost, stuck: G.game.state === 'play', sinks: r.sinks || 0,
    conds: (res.conds || []).map(c => ({ t: c.t, got: c.got, need: c.need, ok: c.ok })),
  };
}

// 한 줄 요약: "2-4 W★3 5발 safe3/3✓ shots5/6✓ @1"
export const line = o => `${o.stage} ${o.stuck ? '멈춤' : o.win ? 'W' : 'L'}${o.sinks ? '(풍덩' + o.sinks + ')' : ''}★${o.stars} ${o.shots}발 ` +
  o.conds.slice(1).map(c => `${c.t}${c.got}/${c.need}${c.ok ? '✓' : '✗'}`).join(' ') + ` @${o.power}`;

// 여러 판 × 여러 힘. stages 생략 시 전부
export function playAll(powers = [1, 0.8, 0.6], stages) {
  const list = stages || G.STAGES.map((_, i) => i);
  const out = [];
  for (const i of list) for (const p of powers) out.push(line(play(i, p)));
  G.game.toMenu();
  return { out, errors: errors.slice() };
}

// 첫 발 하나: 쏘고 멈출 때까지 돌린 뒤 run 을 돌려준다 (손 배치 판이 '첫 발에 저절로 겪게' 되는지 볼 때)
export function firstShot(i, dx = 0, dy = -1, power = 1, jump = true) {
  G.game.botJump = jump;
  G.game.startStage(i);
  G.game.step(1 / 60, 60);
  const r = G.game.run;
  for (let k = 0; k < 300 && r.phase !== 'aim'; k++) G.game.step(1 / 60, 1);   // 두목 등장 연출(phase 'intro')이 끝날 때까지
  G.game.shoot(dx, dy, power);
  for (let k = 0; k < 400 && r.phase !== 'aim' && G.game.state === 'play'; k++) G.game.step(1 / 60, 2);
  return r;
}

// 첫 발을 각도 × 힘으로 훑어서 measure(run) 값의 분포를 센다 (조건이 이룰 만한지 볼 때)
//   T.sweep(1, r => r.bestHits)  →  { 0: 12, 1: 30, 2: 15, 3: 5 }
export function sweep(i, measure, { from = -60, to = 60, step = 4, powers = [1, 0.75] } = {}) {
  const hist = {};
  for (let a = from; a <= to; a += step) for (const p of powers) {
    const rad = a * Math.PI / 180;
    const v = measure(firstShot(i, Math.sin(rad), -Math.cos(rad), p));
    hist[v] = (hist[v] || 0) + 1;
  }
  G.game.toMenu();
  return hist;
}

// 화면 확인 전 판을 잠깐 진행시켜 둔다 (step 은 그리기까지 한다)
export async function settle(ms = 400) { G.game.step(1 / 60, 30); await wait(ms); }

// 캔버스를 잠깐 숨겨 HTML 판넬만 보이게 (겹침·투명 문제 볼 때)
export function hideCanvas(v = true) { document.getElementById('screen').style.visibility = v ? 'hidden' : ''; }

window.T = { errors, ready, refreshCache, unlockAll, aimTarget, play, line, playAll, firstShot, sweep, settle, hideCanvas };
