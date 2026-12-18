// 굴러라 농부 — 로비와 스테이지 지도가 함께 쓰는 픽셀 풍경 도구
// 하늘·구름·새·언덕, 풀밭 타일, 흙길·연못(직접 칠함), 나무·동물·캐릭터 그리기.
// 흙길과 연못은 에셋에 이어 붙이는 길 타일이 없어서, 타일셋의 흙 무늬와 풀 테두리 색을 가져와 한 픽셀씩 칠한다.
(function () {
  const A = G.Assets;

  // ---------------------------------------------------------------- 기본
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }
  const tileFn = x => (col, row, dx, dy) => x.drawImage(A.img.tiles, col * 16, row * 16, 16, 16, dx, dy, 16, 16);

  function disc(x, cx, cy, r, color) {
    x.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      x.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2, 1);
    }
  }

  // 0~1 사이 값. 같은 좌표면 늘 같은 값 (테두리를 들쭉날쭉하게, 부스러기 흩뿌리기)
  function hash(px, py, k) {
    let h = Math.imul(px | 0, 374761393) + Math.imul(py | 0, 668265263) + Math.imul(k | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ---------------------------------------------------------------- 하늘·언덕·풀밭
  // x0, y0: 화면 밖 띠까지 칠할 때 왼쪽·위 시작 (색 변화는 늘 0~h 사이, 그 위는 맨 위 색)
  function sky(x, w, h, x0 = 0, y0 = 0) {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3a95e6');
    g.addColorStop(0.55, '#6fc2f7');
    g.addColorStop(1, '#c6eafc');
    x.fillStyle = g;
    x.fillRect(x0, y0, w, h - y0);
  }

  const hillY = (px, base, amp, f, ph) =>
    Math.round(base + Math.sin(px * f + ph) * amp + Math.sin(px * f * 2.3 + ph * 1.7) * amp * 0.35);

  // 먼 언덕(연두)과 가까운 언덕(초록)을 bottom 줄까지 채운다. x0 = 왼쪽 시작 (화면 밖 띠까지 이어 그릴 때 음수)
  const mod = (a, n) => ((a % n) + n) % n;
  function hills(x, w, bottom, farBase, nearBase, x0 = 0) {
    for (let px = x0; px < x0 + w; px++) {
      const y1 = hillY(px, farBase, 7, 0.045, 0.6);
      x.fillStyle = '#a9dc7c'; x.fillRect(px, y1, 1, bottom - y1);
      x.fillStyle = '#c4ea98'; x.fillRect(px, y1, 1, 1);
    }
    for (let px = x0; px < x0 + w; px++) {
      const y2 = hillY(px, nearBase, 5, 0.07, 2.2);
      x.fillStyle = '#76c24f'; x.fillRect(px, y2, 1, bottom - y2);
      x.fillStyle = '#9ad66a'; x.fillRect(px, y2, 1, 1);
      if (mod(px, 7) === 3) { x.fillStyle = '#64ad43'; x.fillRect(px, y2 + 4 + mod(px, 5), 1, 1); }
    }
  }

  function grass(x, x0, y0, w, h, seed) {
    const tile = tileFn(x), r = G.makeRng(seed || 4242);
    for (let ty = y0; ty < y0 + h; ty += 16)
      for (let tx = x0; tx < x0 + w; tx += 16)
        r.chance(0.7) ? tile(1, 1, tx, ty) : tile(r.int(1, 6), 2, tx, ty);
  }
  // 화면 밖 띠용 풀밭·돌바닥: 16칸 눈금을 (0, 0) 에 맞추고, 칸마다 자리로 정해지는 무늬 (넓이가 바뀌어도 그대로)
  function tilesAt(x, x0, y0, w, h, pick) {
    const tile = tileFn(x);
    for (let ty = Math.floor(y0 / 16) * 16; ty < y0 + h; ty += 16)
      for (let tx = Math.floor(x0 / 16) * 16; tx < x0 + w; tx += 16) pick(tile, tx, ty);
  }
  const grassAt = (x, x0, y0, w, h, seed) => tilesAt(x, x0, y0, w, h, (tile, tx, ty) =>
    hash(tx, ty, seed) < 0.7 ? tile(1, 1, tx, ty) : tile(1 + Math.floor(hash(tx, ty, seed + 1) * 6), 2, tx, ty));
  const floorAt = (x, x0, y0, w, h, seed) => tilesAt(x, x0, y0, w, h, (tile, tx, ty) =>
    hash(tx, ty, seed) < 0.72 ? tile(8, 16, tx, ty) : tile(hash(tx, ty, seed + 1) < 0.5 ? 13 : 14, hash(tx, ty, seed + 2) < 0.5 ? 15 : 16, tx, ty));

  // ---------------------------------------------------------------- 흙길
  // 타일셋 색: 흙·자갈은 (9,7)~(10,8) 흙길 타일, 풀 테두리·그늘은 흙/풀 경계 타일에서.
  const PAL0 = {
    dirt: [0xe4, 0xa6, 0x72], pebble: [0xc2, 0x85, 0x69],
    shade: [0xbc, 0x79, 0x5c],                                   // 풀 밑 흙 그늘
    line: [0x54, 0xb2, 0x63], line2: [0x4f, 0xa7, 0x48],          // 풀 가장자리
    lip: [0x7b, 0xcf, 0x5c], grass: [0x63, 0xc7, 0x4d],           // 풀 윗면 밝은 줄, 풀
    water: [0x1e, 0x6d, 0xd5], deep: [0x12, 0x4e, 0x89], foam: [0xff, 0xff, 0xff],
    ripple: [0x5c, 0x9c, 0xe8], sand: [0xe4, 0xd5, 0x72],
  };
  let dirtTex = null;
  function dirtTexture() {
    if (!dirtTex) {
      const [, x] = makeCanvas(32, 32);
      x.drawImage(A.img.tiles, 9 * 16, 7 * 16, 32, 32, 0, 0, 32, 32);
      dirtTex = x.getImageData(0, 0, 32, 32).data;
    }
    return dirtTex;
  }

  // 점들을 지나는 부드러운 곡선 (Catmull-Rom). 0.5px마다 점을 찍고, 길이(s)를 함께 적는다.
  // knotS[i] = 원래 i번째 점까지의 길이 (스테이지 칸이 길 위 어디쯤인지)
  function spline(pts, step) {
    step = step || 0.5;
    const P = [pts[0], ...pts, pts[pts.length - 1]], out = [], knotS = [0];
    let s = 0, prev = null;
    for (let i = 1; i < P.length - 2; i++) {
      const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const u = k / n, u2 = u * u, u3 = u2 * u;
        const cr = j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u3);
        const q = { x: cr(0), y: cr(1), s: 0 };
        if (prev) s += Math.hypot(q.x - prev.x, q.y - prev.y);
        q.s = s;
        out.push(q);
        prev = q;
      }
      knotS.push(s);
    }
    return { pts: out, len: s, knotS };
  }

  // 길이 s 지점의 좌표
  function along(sp, s) {
    const p = sp.pts;
    if (s <= 0) return p[0];
    if (s >= sp.len) return p[p.length - 1];
    let lo = 0, hi = p.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].s < s) lo = m; else hi = m; }
    const a = p[lo], b = p[hi], k = (s - a.s) / ((b.s - a.s) || 1);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s };
  }

  // 흙길 칠하기. paths: [{ pts | sp, width, wobble?, fade? }] — 여러 갈래를 한 번에 칠하면 갈림길이 자연스럽게 이어진다.
  //   wobble: 폭이 들쭉날쭉한 정도, fade: 끝 N px 동안 점점 가늘어짐 (멀리 사라지는 길)
  // 안쪽은 타일셋 흙길 무늬, 가장자리는 풀 테두리 + 풀 밑 그늘(위쪽은 두 줄), 바깥엔 흙 부스러기와 풀 포기.
  function paintPath(x, paths, o) {
    o = o || {};
    const PAL = Object.assign({}, PAL0, o.pal);   // o.pal: 동굴처럼 가장자리 색을 바꿀 때
    const W = x.canvas.width, H = x.canvas.height;
    const OX = o.ox || 0, OY = o.oy || 0;   // 화면 밖 띠까지 넓힌 캔버스: 원래 (0, 0) 자리 — 무늬가 화면 안 길과 같게
    const rng = G.makeRng(o.seed || 7);
    const sd = new Float32Array(W * H).fill(99), ny = new Float32Array(W * H);
    const edges = [];
    for (const p of paths) {
      const sp = p.sp || spline(p.pts);
      const half = p.width / 2, wob = p.wobble != null ? p.wobble : 1.2;
      const knots = Array.from({ length: Math.ceil(sp.len / 7) + 3 }, () => rng.next() * 2 - 1);
      const rad = s => {
        const f = s / 7, i = Math.floor(f), u = f - i, k = u * u * (3 - 2 * u);
        let r = half + (knots[i] * (1 - k) + knots[i + 1] * k) * wob;
        if (p.fade) r *= 0.35 + 0.65 * Math.min(1, (sp.len - s) / p.fade);
        return r;
      };
      const R = Math.ceil(half + wob + 7);
      for (const q of sp.pts) {
        const r = rad(q.s);
        const x0 = Math.max(0, Math.floor(q.x - R)), x1 = Math.min(W - 1, Math.ceil(q.x + R));
        const y0 = Math.max(0, Math.floor(q.y - R)), y1 = Math.min(H - 1, Math.ceil(q.y + R));
        for (let py = y0; py <= y1; py++) {
          const dy = py + 0.5 - q.y;
          for (let px = x0; px <= x1; px++) {
            const dx = px + 0.5 - q.x, d = Math.sqrt(dx * dx + dy * dy), v = d - r, i = py * W + px;
            if (v < sd[i]) { sd[i] = v; ny[i] = d > 0.01 ? dy / d : 0; }
          }
        }
      }
      // 풀 포기를 놓을 가장자리 자리
      const n = Math.round(sp.len / (o.tuftEvery || 16));
      for (let k = 0; k < n; k++) {
        const q = along(sp, rng.range(4, sp.len - 4)), q2 = along(sp, Math.min(sp.len, q.s + 1));
        let tx = q2.x - q.x, ty = q2.y - q.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const side = rng.chance(0.5) ? 1 : -1, r = rad(q.s) - 0.5;
        edges.push([Math.round(q.x - ty * side * r), Math.round(q.y + tx * side * r)]);
      }
    }

    const img = x.getImageData(0, 0, W, H), D = img.data, tex = dirtTexture();
    const put = (i, c) => { const j = i * 4; D[j] = c[0]; D[j + 1] = c[1]; D[j + 2] = c[2]; D[j + 3] = 255; };
    const crumbs = o.crumbs != null ? o.crumbs : 0.04;
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const i = py * W + px;
        if (sd[i] > 6) continue;
        const gx = px - OX, gy = py - OY;
        const v = sd[i] + (hash(gx, gy, 1) - 0.5) * 0.9;
        if (v < 0) {
          if (v > -1 || (ny[i] < -0.45 && v > -2)) put(i, PAL.shade);
          else { const t = ((gy & 31) * 32 + (gx & 31)) * 4; D[i * 4] = tex[t]; D[i * 4 + 1] = tex[t + 1]; D[i * 4 + 2] = tex[t + 2]; D[i * 4 + 3] = 255; }
        } else if (v < 1) put(i, hash(gx, gy, 2) < 0.8 ? PAL.line : PAL.line2);
        else if (v < 2) { if (hash(gx, gy, 3) < 0.35) put(i, PAL.lip); }
        else if (hash(gx, gy, 4) < crumbs * (1 - v / 6)) put(i, hash(gx, gy, 5) < 0.55 ? PAL.dirt : PAL.pebble);
      }
    }
    // 길가로 삐져나온 풀 포기 (o.tufts === false 면 없음)
    if (o.tufts !== false) for (const [ex, ey] of edges) {
      for (const [dx, dy, c] of [[0, -2, PAL.lip], [-1, -1, PAL.grass], [0, -1, PAL.grass], [1, -1, PAL.lip], [-1, 0, PAL.line], [0, 0, PAL.grass], [1, 0, PAL.line]]) {
        const px = ex + dx, py = ey + dy;
        if (px >= 0 && py >= 0 && px < W && py < H) put(py * W + px, c);
      }
    }
    x.putImageData(img, 0, 0);
  }

  // 연못: 물 → 옅은 물결 테두리 → 흙 기슭 → 풀 테두리. 위쪽 기슭 밑은 그늘져 진하다.
  function paintPond(x, cx, cy, rx, ry, pal) {
    const PAL = Object.assign({}, PAL0, pal);
    const W = x.canvas.width, H = x.canvas.height;
    const img = x.getImageData(0, 0, W, H), D = img.data;
    const put = (i, c) => { const j = i * 4; D[j] = c[0]; D[j + 1] = c[1]; D[j + 2] = c[2]; D[j + 3] = 255; };
    const m = Math.min(rx, ry);
    for (let py = Math.max(0, Math.floor(cy - ry - 4)); py < Math.min(H, cy + ry + 4); py++) {
      for (let px = Math.max(0, Math.floor(cx - rx - 4)); px < Math.min(W, cx + rx + 4); px++) {
        const dx = (px + 0.5 - cx) / rx, dy = (py + 0.5 - cy) / ry, e = Math.sqrt(dx * dx + dy * dy);
        const v = (e - 1) * m + (hash(px, py, 7) - 0.5) * 0.8, i = py * W + px, up = dy < -0.3;
        if (v < -3) {
          if (up && v > -5) put(i, PAL.deep);
          else put(i, (py % 3 === 0 && hash(px >> 2, py, 8) < 0.25) ? PAL.ripple : PAL.water);
        } else if (v < -2) put(i, up ? PAL.deep : hash(px, py, 9) < 0.45 ? PAL.ripple : PAL.water);
        else if (v < 0) put(i, up || v > -1 ? PAL.shade : hash(px, py, 10) < 0.2 ? PAL.pebble : PAL.dirt);
        else if (v < 1) put(i, PAL.line);
        else if (v < 2 && hash(px, py, 3) < 0.35) put(i, PAL.lip);
      }
    }
    x.putImageData(img, 0, 0);
  }

  // ---------------------------------------------------------------- 동굴
  // 길·연못 가장자리를 풀 대신 돌로
  const rgbOf = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const CAVE_PATH = { shade: rgbOf('#b86f50'), line: rgbOf('#3a4466'), line2: rgbOf('#262b44'), lip: rgbOf('#8b9bb4') };
  const CAVE_POND = { shade: rgbOf('#3a4466'), dirt: rgbOf('#5a6988'), pebble: rgbOf('#8b9bb4'), line: rgbOf('#181425'), lip: rgbOf('#262b44') };

  // 바위 하나: 왼쪽 위에서 빛, 진한 테두리 (ENDESGA 돌 색)
  function rock(x, cx, cy, rx, ry, seed) {
    const inside = (px, py) => ((px + 0.5 - cx) / rx) ** 2 + ((py + 0.5 - cy) / ry) ** 2 <= 1;
    for (let py = Math.floor(cy - ry) - 1; py <= cy + ry + 1; py++)
      for (let px = Math.floor(cx - rx) - 1; px <= cx + rx + 1; px++) {
        if (!inside(px, py)) continue;
        const edge = !inside(px - 1, py) || !inside(px + 1, py) || !inside(px, py - 1) || !inside(px, py + 1);
        const u = (px + 0.5 - cx) / rx, v = (py + 0.5 - cy) / ry;
        const l = -u * 0.45 - v * 0.9 + (hash(px, py, seed) - 0.5) * 0.35;
        x.fillStyle = edge ? '#181425' : l > 0.8 ? '#8b9bb4' : l > 0.05 ? '#5a6988' : l > -0.55 ? '#3a4466' : '#262b44';
        x.fillRect(px, py, 1, 1);
      }
  }
  // 바위 무더기: keep(cx, cy) 인 자리에만 바위를 겹겹이 (아래 것이 위 것을 덮는다) — 동굴 벽·기둥
  function rocks(x, keep, seed, size) {
    const r = G.makeRng(seed), s = size || 7, list = [];
    const W = x.canvas.width, H = x.canvas.height;
    for (let y = -s; y < H + s; y += s * 0.85)
      for (let xx = -s; xx < W + s; xx += s * 1.1) {
        const cx = xx + r.range(-s * 0.4, s * 0.4), cy = y + r.range(-s * 0.3, s * 0.3);
        if (keep(cx, cy)) list.push([cx, cy, s * r.range(0.6, 1.0), s * r.range(0.45, 0.72)]);
      }
    list.sort((a, b) => a[1] - b[1]).forEach(([cx, cy, rx, ry], i) => rock(x, cx, cy, rx, ry, seed + i));
  }
  // 돌바닥: 타일셋의 회색 돌바닥 (민무늬 + 자갈 섞인 것)
  function stoneFloor(x, x0, y0, w, h, seed) {
    const tile = tileFn(x), r = G.makeRng(seed || 99);
    for (let ty = y0; ty < y0 + h; ty += 16)
      for (let tx = x0; tx < x0 + w; tx += 16)
        r.chance(0.72) ? tile(8, 16, tx, ty) : tile(r.pick([13, 14]), r.pick([15, 16]), tx, ty);
  }
  // 횃불 막대 (불꽃은 이펙트 Fire/Torch 를 위에 얹는다). 밑동이 (px, py)
  function torchPost(x, px, py) {
    x.fillStyle = '#181425'; x.fillRect(px - 2, py - 11, 4, 12);
    x.fillStyle = '#733e39'; x.fillRect(px - 1, py - 10, 2, 10);
    x.fillStyle = '#b86f50'; x.fillRect(px - 1, py - 10, 1, 10);
    x.fillStyle = '#181425'; x.fillRect(px - 3, py - 13, 6, 3);   // 불 받침
    x.fillStyle = '#5a6988'; x.fillRect(px - 2, py - 12, 4, 1);
  }
  // 어둠 위에 빛 구멍: 계단식 원 3겹 (픽셀이 뭉개지지 않게)
  function light(x, cx, cy, r) {
    for (const [k, a] of [[1, 0.35], [0.72, 0.6], [0.45, 1]]) {
      x.globalAlpha = a;
      disc(x, cx, cy, Math.max(1, Math.round(r * k)), '#000');
    }
    x.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- 구름·새
  function makeCloud(rand, x, y0, y1) {
    const big = rand(0, 1) < 0.45;
    const n = big ? 4 : 3, parts = [];
    let px = 0;
    for (let i = 0; i < n; i++) {
      const r = big ? rand(5, 9) : rand(3, 6);
      parts.push({ dx: px, dy: -r * 0.5 + rand(-1, 1), r });
      px += r * rand(1.1, 1.5);
    }
    return { x, y: rand(y0, y1), w: px, parts, sp: big ? rand(4, 6) : rand(2, 3.5), far: !big };
  }

  function drawCloud(x, c) {
    const x0 = Math.round(c.x), y0 = Math.round(c.y), body = c.far ? '#cfe9fb' : '#d4ebfb';
    for (const p of c.parts) disc(x, x0 + p.dx, y0 + p.dy + 1, p.r, body);
    x.fillStyle = body;
    x.fillRect(x0 - 2, y0, Math.round(c.w) + 2, 3);
    for (const p of c.parts) disc(x, x0 + p.dx, y0 + p.dy - 1, p.r - 1, c.far ? '#f2f9ff' : '#ffffff');
  }

  // 구름은 오른쪽으로 흘러가다 왼쪽에서 다시 나온다. x0 = 왼쪽 끝 (화면 밖 띠까지 넓히면 음수), w = 폭
  function moveClouds(clouds, dt, w, rand, y0, y1, x0 = 0) {
    for (const c of clouds) {
      c.x += c.sp * dt;
      if (c.x > x0 + w + 10) Object.assign(c, makeCloud(rand, x0 - c.w - rand(5, 30), y0, y1));
    }
  }

  function flock(rand, w, y0, y1, x0 = 0) {
    const n = 2 + Math.floor(rand(0, 3)), y = rand(y0, y1), dir = rand(0, 1) < 0.5 ? 1 : -1, sp = rand(16, 20), out = [];
    for (let i = 0; i < n; i++) out.push({ x: dir > 0 ? x0 - 10 - i * 7 : x0 + w + 10 + i * 7, y: y + (i % 2) * 4 - i, vx: dir * sp, ph: rand(0, 6) });
    return out;
  }

  function drawBird(x, b, t) {
    const up = Math.sin(t * 14 + b.ph) > 0;
    const px = Math.round(b.x), py = Math.round(b.y);
    x.fillStyle = '#3d5678';
    if (up) { x.fillRect(px - 2, py - 1, 1, 1); x.fillRect(px - 1, py, 2, 1); x.fillRect(px + 1, py - 1, 1, 1); }
    else { x.fillRect(px - 2, py, 2, 1); x.fillRect(px, py, 2, 1); x.fillRect(px - 1, py + 1, 2, 1); }
  }

  // ---------------------------------------------------------------- 스프라이트
  function strip(x, key, fw, frame, dx, dy, flip, alpha) {
    const im = A.img[key], fh = im.height;
    if (alpha != null) x.globalAlpha = alpha;
    if (flip) {
      x.save();
      x.translate(Math.round(dx) + fw, Math.round(dy));
      x.scale(-1, 1);
      x.drawImage(im, frame * fw, 0, fw, fh, 0, 0, fw, fh);
      x.restore();
    } else x.drawImage(im, frame * fw, 0, fw, fh, Math.round(dx), Math.round(dy), fw, fh);
    x.globalAlpha = 1;
  }

  // 사람·고블린 시트 (발밑이 기준점)
  function drawChar(x, im, frame, px, py, flip, rot) {
    x.save();
    x.translate(Math.round(px), Math.round(py));
    if (rot) x.rotate(rot);
    x.scale(flip ? -1 : 1, 1);
    x.drawImage(im, frame * A.CHAR_FW, 0, A.CHAR_FW, A.CHAR_FH, -A.CHAR_AX, -A.CHAR_AY, A.CHAR_FW, A.CHAR_FH);
    x.restore();
  }

  function shadow(x, px, py, w) {
    x.fillStyle = 'rgba(40,60,20,0.28)';
    x.fillRect(Math.round(px - w / 2), Math.round(py), w, 2);
  }

  // 나무: { key, fw, x, y(밑동), ph } — 바람에 흔들리는 4장짜리
  function drawTree(x, tr, t) {
    const im = A.img[tr.key], fr = Math.floor(t * 3 + tr.ph) % 4;
    x.drawImage(im, fr * tr.fw, 0, tr.fw, im.height, Math.round(tr.x - tr.fw / 2), Math.round(tr.y - im.height), tr.fw, im.height);
  }

  // ---------------------------------------------------------------- 동물 (x0~x1 사이를 어슬렁)
  function makeAnimal(rand, type, x, y, x0, x1) {
    return { type, x, y, x0, x1, tx: x, facing: rand(0, 1) < 0.5 ? -1 : 1, wait: rand(0.5, 3), at: rand(0, 2), hop: 0,
             sp: type === 'chicken' ? 12 : type === 'pig' ? 8 : 5 };
  }

  function moveAnimal(a, dt, rand) {
    a.at += dt;
    if (a.hop > 0) a.hop -= dt;
    if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) a.tx = rand(a.x0, a.x1); return; }
    const dx = a.tx - a.x;
    if (Math.abs(dx) < 0.6) { a.wait = rand(1.5, 5); return; }
    a.facing = dx > 0 ? 1 : -1;
    a.x += Math.sign(dx) * a.sp * dt;
  }

  function drawAnimal(x, a) {
    const moving = a.wait <= 0, fr = Math.floor(a.at * (moving ? 8 : 4)) % 4;
    const hop = a.hop > 0 ? Math.round(Math.sin((0.5 - a.hop) / 0.5 * Math.PI) * 5) : 0;
    shadow(x, a.x, a.y - 1, a.type === 'chicken' ? 6 : 10);
    strip(x, `animal.${a.type}`, 32, fr, a.x - 16, a.y - 24 - hop, a.facing > 0);
  }

  // 누르면 폴짝 + 하트. 맞은 동물이 있으면 true
  function poke(animals, hearts, px, py) {
    for (const a of animals) {
      if (Math.hypot(a.x - px, a.y - 8 - py) < 11) {
        a.hop = 0.5; a.wait = Math.max(a.wait, 0.6);
        hearts.push({ x: a.x, y: a.y - 22, t: 0 });
        if (G.AnimalSfx) G.AnimalSfx.play(a.type);
        return true;
      }
    }
    return false;
  }

  function drawHearts(x, hearts) {
    const love = A.img['icon.love'];
    for (const h of hearts) {
      x.globalAlpha = Math.min(1, (1.2 - h.t) * 3);
      x.drawImage(love, Math.round(h.x - love.width / 2), Math.round(h.y - h.t * 10));
    }
    x.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- 가을 (3장)
  // 풀빛을 가을 들판 빛으로: 풀 타일 네 색은 판(game.js autumnTiles)과 똑같이, 그 밖의 초록(언덕·길 가장자리·나뭇잎)은 밝기대로
  const AUTUMN_PAIRS = [['#63c74d', '#dca24a'], ['#5fc14c', '#d69c46'], ['#87cf5e', '#ecbf68'], ['#51ac69', '#b9813f']];
  const AUTUMN_RAMP = ['#5d2c28', '#8a4836', '#be4a2f', '#b9813f', '#d69c46', '#dca24a', '#ecbf68', '#f5d48a'];
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function autumn(c) {
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    const pairs = AUTUMN_PAIRS.map(([a, b]) => [hexRgb(a), hexRgb(b)]), ramp = AUTUMN_RAMP.map(hexRgb);
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const r = p[i], g = p[i + 1], b = p[i + 2];
      const ex = pairs.find(([a]) => a[0] === r && a[1] === g && a[2] === b);
      let o = ex && ex[1];
      if (!o && g > r + 10 && g > b + 4) {   // 초록 기운이 도는 칸만
        const l = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
        o = ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(l * (ramp.length - 1) * 1.08 - 0.6)))];
      }
      if (o) { p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; }
    }
    x.putImageData(d, 0, 0);
    return c;
  }
  // 그림 한 장의 가을 판 (나무 등) — A.img[key + '.autumn'] 에 한 번만
  function autumnImg(key) {
    const k = key + '.autumn';
    if (!A.img[k]) { const im = A.img[key], [c, x] = makeCanvas(im.width, im.height); x.drawImage(im, 0, 0); A.img[k] = autumn(c); }
    return k;
  }

  G.Scene = {
    autumn, autumnImg,
    makeCanvas, tileFn, disc, hash, sky, hills, grass, grassAt, floorAt,
    spline, along, paintPath, paintPond,
    CAVE_PATH, CAVE_POND, rock, rocks, stoneFloor, torchPost, light,
    makeCloud, drawCloud, moveClouds, flock, drawBird,
    strip, drawChar, shadow, drawTree,
    makeAnimal, moveAnimal, drawAnimal, poke, drawHearts,
  };
})();
