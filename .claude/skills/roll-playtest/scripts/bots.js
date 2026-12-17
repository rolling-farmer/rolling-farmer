// 굴러라 농부 — 찌르기 봇 vs 연쇄 봇. 판 난이도 잣대: "곧게 찌르면 아슬아슬하게 지고, 연쇄를 노리면 여유 있게 이긴다"
// (핵심 재미 = 연쇄·뚫기, 2026-12-17). 두 봇의 승률 차이가 곧 '생각하는 재미'.
//
//   const B = await import('/.claude/skills/roll-playtest/scripts/bots.js?' + Date.now());
//   B.start([0, 1, 2], 10);   // 판 번호들 × 판마다 판 수 — 오래 걸리니 뒤에서 돌고
//   B.result()                // 끝나면 표 문자열, 아직이면 null (몇 초마다 다시 부른다. 한 번에 40초 넘게 기다리면 도구가 끊긴다)
//
// 찌르기 봇: 하네스 aimTarget(가장 아래 몬스터·두목·닭장)을 ±4° 손떨림(opts.pokeJit)으로, 힘은 세게 75% · 보통 25%. 작물은 담긴 순서대로 바로.
// 연쇄 봇: 손떨림 opts.chainJit(기본 4°), 먼저 사방 1.5° × 보통·세게 칸의 조준선 미리보기(G.game.peek)를 훑어
//   박치기·화약 통·풍덩·벽꿍이 보이는 한 발을 고른다 — 단 처음 맞을 몬스터가 앞줄(가장 아래 몬스터에서 40px 안, opts.band)일 때만.
//   구출 판 홀수 발은 찌르기 봇처럼 닭장.
//   연쇄 한 발을 못 찾으면 찌르기 봇처럼 (작물도 그때만).
// 둘 다 필살기 게이지가 차면 바로 쓴다. 같은 씨앗이면 같은 결과.
import { aimTarget, pickCrop } from './harness.js';

export const lcg = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const DEG = Math.PI / 180;
const KIND = { clash: 3, keg: 3, drown: 2.5, slam: 2 };

// 사방을 1.5° 간격으로 훑어, 같은 연쇄가 이어지는 각도 구간의 가운데를 고른다 (사람은 별이 뜬 채로 손을 멈추니 구간 가운데쯤을 놓는다)
// minY: 처음 맞을 몬스터가 이보다 아래(방어선 쪽)여야 — 앞줄을 치는 연쇄만 (뒷줄만 쓸다 앞줄에 호박을 뺏기지 않게)
function chainShot(r, minY) {
  const STEP = 1.5, N = Math.round(360 / STEP);
  let best = null;
  for (const tier of [3, 2]) {
    const seen = [];
    for (let k = 0; k < N; k++) {
      const a = k * STEP * DEG, pk = G.game.peek(Math.cos(a), Math.sin(a), tier);
      seen.push(pk && pk.kind && pk.target && pk.target.y >= minY ? pk : null);
    }
    for (let k = 0; k < N; k++) {
      const pk = seen[k];
      if (!pk || (seen[(k - 1 + N) % N] && seen[(k - 1 + N) % N].kind === pk.kind && seen[(k - 1 + N) % N].target === pk.target)) continue;   // 구간 시작만
      let len = 1;
      while (len < N && seen[(k + len) % N] && seen[(k + len) % N].kind === pk.kind && seen[(k + len) % N].target === pk.target) len++;
      const width = len * STEP;   // 별이 뜨는 각도 폭 — 좁으면 손이 조금만 떨려도 빗나간다
      const score = KIND[pk.kind] + (pk.target ? pk.target.y / 100 : 0) + Math.min(width, 6) / 3 + (tier === 3 ? 0.1 : 0);
      if (!best || score > best.score) best = { a: (k + (len - 1) / 2) * STEP * DEG, p: tier === 3 ? 1 : 0.55, score, width };
    }
  }
  return best;
}

export function playOne(i, mode, rnd, opts = {}) {
  const maxShots = opts.maxShots || 45, jit = opts.jit != null ? opts.jit : 4, minWidth = opts.minWidth || 0;
  const C = G.CFG;
  G.game.startStage(i);
  G.game.step(1 / 60, 60);
  let shots = 0, chains = 0;
  while (G.game.state === 'play' && shots < maxShots) {
    const r = G.game.run;
    if (r.phase === 'aim') {
      if (r.farmer.gauge >= 100) G.game.arm();
      const f = r.farmer;
      let a = null, p = rnd() < 0.75 ? 1 : 0.55;
      if (mode === 'chain') {
        const front = Math.max(0, ...r.enemies.filter(e => !e.dead && !e.under).map(e => e.y));
        const cageTurn = r.goal === 'rescue' && shots % 2 === 1 && r.animals.some(c => c.type === 'cage' && !c.broken);
        if (!cageTurn) {
          r.pick = -1;
          const c = chainShot(r, front - (opts.band || 40));
          if (c && c.width >= minWidth) { a = c.a; p = c.p; chains++; }
        }
      }
      if (a === null) {
        const t = aimTarget(r, shots), ci = pickCrop(r);
        if (ci >= 0) G.game.pick(ci);
        a = Math.atan2(t.y - f.y, t.x - f.x);
      }
      a += (rnd() * 2 - 1) * jit * DEG;
      G.game.shoot(Math.cos(a) * 50, Math.sin(a) * 50, p);
      shots++;
    }
    G.game.step(1 / 60, 20);
  }
  for (let k = 0; k < 800 && G.game.state === 'play'; k++) G.game.step(1 / 60, 5);
  const r = G.game.run, res = r.result || {};
  return { win: !!res.win, shots: r.shots, lost: r.livesLost || 0, chains };
}

let job = null;
// stages: G.STAGES 번호들, trials: 판마다 봇별 판 수
export function start(stages, trials = 10, seed = 777, opts = {}) {
  job = { done: false, rows: [], stages, trials };
  (async () => {
    for (const i of stages) {
      const row = { i, label: G.stageLabel(i) };
      for (const mode of ['poke', 'chain']) {
        const rnd = lcg(seed + i * 101 + (mode === 'chain' ? 7 : 0));
        let w = 0, sh = 0, ch = 0;
        for (let k = 0; k < trials; k++) {
          const o = playOne(i, mode, rnd, { ...opts, jit: mode === 'chain' ? (opts.chainJit ?? 4) : (opts.pokeJit ?? 4) });
          w += o.win; sh += o.shots; ch += o.chains;
          await yieldNow();
        }
        row[mode] = { win: Math.round(100 * w / trials), shots: +(sh / trials).toFixed(1), chainPct: sh ? Math.round(100 * ch / sh) : 0 };
      }
      job.rows.push(row);
    }
    G.game.toMenu();
    job.done = true;
  })().catch(e => { job.error = String(e && e.stack || e); job.done = true; });
  return 'started';
}

export function progress() { return job ? `${job.rows.length}/${job.stages.length}` : 'idle'; }
export function rows() { return job ? job.rows : []; }
export function result() {
  if (!job || !job.done) return null;
  if (job.error) return job.error;
  return job.rows.map(r => `${r.label}\t찌르기 ${r.poke.win}% ${r.poke.shots}발\t연쇄 ${r.chain.win}% ${r.chain.shots}발 (연쇄 ${r.chain.chainPct}%)\t차이 ${r.chain.win - r.poke.win}`).join('\n');
}
