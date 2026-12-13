// 픽셀 그림 미리보기 판 (ES 모듈) — 테스트 탭에서 그림 여러 개를 크게 늘어놓고 스크린샷으로 본다.
//
//   const S = await import('/.claude/skills/pixel-ui-art/scripts/sheet.js?' + Date.now());
//   S.show({ star: G.pixelArtCanvas(rows), panel: someCanvas, 'icon.gear': 'data:image/png;base64,…' }, { zoom: 8 })
//   S.nine(canvas, 6, { w: 120, h: 60 })   // 9-slice 틀을 늘렸을 때 모양 (CSS 변수면 getComputedStyle(stage).getPropertyValue('--ui-panel') 의 url 안쪽)
//   S.close()
//
// 값은 canvas, <img>, data URL, 또는 그림 줄 배열(G.pixelArtCanvas 로 그린다).

const toCanvas = v => {
  if (Array.isArray(v)) return window.G.pixelArtCanvas(v);
  if (typeof v === 'string') { const i = new Image(); i.src = v; return i; }
  return v;
};

function board() {
  close();
  const d = document.createElement('div');
  d.id = '__pxsheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;padding:12px;display:flex;flex-wrap:wrap;' +
    'gap:14px;align-content:flex-start;background:#3a4466;font:12px/1.2 system-ui;color:#fff';
  document.body.appendChild(d);
  return d;
}

function cell(d, name, el, w, h, bg) {
  const box = document.createElement('figure');
  box.style.cssText = 'margin:0;display:flex;flex-direction:column;align-items:center;gap:4px';
  el.style.cssText += `;width:${w}px;height:${h}px;image-rendering:pixelated;background:${bg}`;
  const cap = document.createElement('figcaption');
  cap.textContent = name;
  box.append(el, cap);
  d.appendChild(box);
}

const CHECK = 'repeating-conic-gradient(#8b9bb4 0 25%, #c0cbdc 0 50%) 0 0 / 16px 16px';

// 그림들을 zoom 배로 늘어놓기. 바탕 bg: 'check'(투명 확인) | 'field'(풀밭) | 'cave'(동굴) | 아무 CSS 색
export async function show(items, { zoom = 8, bg = 'check' } = {}) {
  const back = { check: CHECK, field: '#63c74d', cave: '#262b44', panel: '#ead4aa' }[bg] || bg;
  const d = board();
  for (const [name, v] of Object.entries(items)) {
    const c = toCanvas(v);
    if (c.decode) await c.decode().catch(() => {});
    const w = c.width || c.naturalWidth, h = c.height || c.naturalHeight;
    let el = c;
    if (c.tagName === 'CANVAS') { el = new Image(); el.src = c.toDataURL(); }
    cell(d, `${name} ${w}×${h}`, el, w * zoom, h * zoom, back);
  }
  return Object.keys(items).length;
}

// 9-slice(border-image) 틀을 w×h 논리 px 로 늘렸을 때를 zoom 배로 — 모서리가 깨지거나 가운데가 번지는지 본다
// slice: 숫자 하나 또는 'top right bottom left'
export function nine(src, slice, { w = 120, h = 60, zoom = 2, sizes = [[w, h], [w / 2, h * 1.6]] } = {}) {
  const url = typeof src === 'string' ? src : toCanvas(src).toDataURL();
  const d = board();
  const s = String(slice).split(' ').map(Number);
  const [t, r = t, b = t, l = r] = s;
  for (const [ww, hh] of sizes) {
    const el = document.createElement('div');
    el.style.cssText = `box-sizing:border-box;border-style:solid;border-color:transparent;` +
      `border-width:${t * zoom}px ${r * zoom}px ${b * zoom}px ${l * zoom}px;` +
      `border-image:url(${url}) ${slice} fill / ${t * zoom}px ${r * zoom}px ${b * zoom}px ${l * zoom}px / 0 stretch`;
    cell(d, `${ww}×${hh}`, el, ww * zoom, hh * zoom, CHECK);
  }
}

export function close() { document.getElementById('__pxsheet')?.remove(); }

window.PX = { show, nine, close };
