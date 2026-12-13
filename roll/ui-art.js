// 굴러라 농부 — 화면 UI 용 직접 그린 픽셀 그림 (판넬 틀·리본·큰 별·아이콘)
// Sunnyside 에셋과 같은 팔레트(G.PIXEL_PAL)와 1px 진한 테두리 규칙으로 그린다.
// 만든 그림은 CSS 변수(--ui-*)로 #stage 에 걸어 두고, style.css 에서 border-image·background 로 쓴다.
// 1 그림 픽셀 = 1u (논리 픽셀) 로 키워서 image-rendering: pixelated 로 또렷하게.
window.G = window.G || {};

(function () {
  const P = () => G.PIXEL_PAL;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  // 모양(mask) 함수로 칠하기: 안쪽은 fill(x, y), 바깥과 닿은 가장자리는 k 테두리
  function shape(x, w, h, inside, fill) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!inside(i, j)) continue;
      const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
      const col = edge ? 'k' : fill(i, j);
      if (!col) continue;
      x.fillStyle = P()[col];
      x.fillRect(i, j, 1, 1);
    }
  }

  // 나무 판넬 틀 (border-image, 자르는 폭 6): 밝은 테두리·나무 결 → 안쪽 양피지
  function woodPanel() {
    const [c, x] = canvas(18, 18);
    const R = (i, j) => i >= 0 && j >= 0 && i < 18 && j < 18 && !((i === 0 || i === 17) && (j === 0 || j === 17));
    shape(x, 18, 18, R, (i, j) => {
      if (i >= 6 && i <= 11 && j >= 6 && j <= 11) return 'E';           // 양피지
      if (i >= 5 && i <= 12 && j >= 5 && j <= 12) return 'b';           // 안쪽 홈
      if (j === 1 || i === 1) return 'e';                               // 위·왼쪽 빛
      if (j === 16 || i === 16) return 'B';                             // 아래·오른쪽 그늘
      if (j === 4 || i === 4) return 'B';                               // 홈 위 그늘
      return 'r';
    });
    // 모서리 못
    for (const [i, j] of [[2, 2], [14, 2], [2, 14], [14, 14]]) {
      x.fillStyle = P().k; x.fillRect(i, j, 2, 2);
      x.fillStyle = P().G; x.fillRect(i, j, 1, 1);
    }
    return c;
  }

  // 밝은 종이 칸 (판넬 안 줄): 크림색, 아래에 얇은 그늘 (자르는 폭 3)
  function paperRow() {
    const [c, x] = canvas(9, 9);
    const R = (i, j) => i >= 0 && j >= 0 && i < 9 && j < 9 && !((i === 0 || i === 8) && (j === 0 || j === 8));
    shape(x, 9, 9, R, (i, j) => (j >= 7 ? 'R' : j === 1 ? 'w' : '#'));
    return c;
  }

  // 리본 (border-image, 좌우 자르는 폭 7): 가운데 띠 + 뒤로 접힌 꼬리 (제비 꼬리 홈)
  function ribbon(main, light, dark) {
    const W = 21, H = 17;
    const [c, x] = canvas(W, H);
    const tail = (i, j) => {
      const m = i > 10 ? W - 1 - i : i;               // 좌우 대칭
      if (m > 5 || j < 4 || j > 16) return false;
      const notch = Math.max(0, 3 - Math.abs(j - 10));  // 바깥 끝의 홈
      return m >= notch;
    };
    shape(x, W, H, tail, (i, j) => {
      const m = i > 10 ? W - 1 - i : i;
      if (j >= 13 && m >= 3) return 'b';                // 띠 밑으로 접혀 들어간 그늘
      return j === 5 ? main : dark;
    });
    const band = (i, j) => i >= 5 && i <= W - 6 && j >= 0 && j <= 13;
    shape(x, W, H, band, (i, j) => (j === 1 ? light : j >= 12 ? dark : main));
    return c;
  }

  // 큰 별 (켜짐·꺼짐)
  const STAR = [
    '.......k.......',
    '......kYk......',
    '......kYk......',
    '.....kYYyk.....',
    'kkkkkkYYyykkkkk',
    'kwYYYYYYyyyyyok',
    '.kYYYYYYyyyyok.',
    '..kYYYYyyyyok..',
    '...kYYYyyyok...',
    '...kYYyyyyok...',
    '..kYYyyyyyyok..',
    '..kYyyyokyyok..',
    '.kYyyokk.kkyok.',
    '.kyokk.....kook',
    '.kkk........kkk',
  ];
  const STAR_OFF = { Y: 'N', y: 'n', o: 'K', w: 'g' };

  // 아이콘 (버튼용, 진한 밤색 한 색 + 조금의 빛)
  const ICON = {
    gear: [
      '....bbb....',
      '.bb.bbb.bb.',
      '.bbbbbbbbb.',
      '..bbbbbbb..',
      'bbbbb.bbbbb',
      'bbbb...bbbb',
      'bbbbb.bbbbb',
      '..bbbbbbb..',
      '.bbbbbbbbb.',
      '.bb.bbb.bb.',
      '....bbb....',
    ],
    retry: [
      '....bbbb.bb.',
      '..bbbbbbbbb.',
      '.bbb....bbb.',
      '.bb....bbbb.',
      'bb..........',
      'bb..........',
      'bb........bb',
      'bb........bb',
      '.bb......bb.',
      '.bbb....bbb.',
      '..bbbbbbbb..',
      '....bbbb....',
    ],
    map: [
      'kkkk..kkk..kkk',
      'kEEkkkRRkkkEEk',
      'kEEkRRRRkEEEEk',
      'kEhkRRRRkEEhEk',
      'kEEhRRRRkEhEEk',
      'kEEkhRRhkhEEEk',
      'kEEkRhhRkEEEEk',
      'kEEkRRRRkEEEEk',
      'kkkkkRRRkkkEEk',
      '....kkkk..kkkk',
    ],
    play: [
      'bb......',
      'bbbb....',
      'bbbbbb..',
      'bbbbbbbb',
      'bbbbbbbb',
      'bbbbbb..',
      'bbbb....',
      'bb......',
    ],
    lock: [
      '..kkkkk..',
      '.kG...Gk.',
      '.kG...Gk.',
      'kkkkkkkkk',
      'kYyyyyyyk',
      'kyyykyyyk',
      'kyykkkyyk',
      'kyyykyyyk',
      'kyyyyyyyk',
      'kkkkkkkkk',
    ],
    speaker: [
      '....bb.....',
      '...bbb..b..',
      'bbbbbb...b.',
      'bbbbbb.b.b.',
      'bbbbbb.b.b.',
      'bbbbbb.b.b.',
      'bbbbbb...b.',
      '...bbb..b..',
      '....bb.....',
    ],
    burst: [
      '.....k.....',
      '.k..kYk..k.',
      '.kk.kYk.kok',
      '..kokYkkok.',
      '.kkYYYYYkk.',
      'kYYYYwYYYYk',
      '.kkYYYYYkk.',
      '..kokYkkok.',
      '.kok.kYk.kk',
      '.k..kYk..k.',
      '.....k.....',
    ],
    drop: [
      '....k....',
      '...kck...',
      '...kck...',
      '..kcCck..',
      '.kcCwcck.',
      '.kcCcccck',
      'kcccccccUk',
      '.kccccUUk.',
      '..kkkkkk..',
    ],
    shake: [
      '.b.bbbbbb.b.',
      'b..bwwwwb..b',
      '.b.bwwwwb.b.',
      'b..bwwwwb..b',
      '.b.bwwwwb.b.',
      'b..bwwwwb..b',
      '.b.bbbbbb.b.',
    ],
    music: [
      '....bbbbbb',
      '....bbbbbb',
      '....b....b',
      '....b....b',
      '....b....b',
      '.bbbb..bbb',
      'bbbbb.bbbb',
      'bbbbb.bbbb',
      '.bbb...bb.',
    ],
  };

  // 보물 상자 (16×14). open = 뚜껑이 뒤로 젖혀지고 금화가 보인다
  function chest(open) {
    const W = 16, H = 14;
    const [c, x] = canvas(W, H);
    const strap = i => i === 3 || i === 12;
    if (open) {
      shape(x, W, H, (i, j) => j >= 0 && j <= 6 && i >= 1 && i <= 14 && !(j === 0 && (i < 3 || i > 12)),
        (i, j) => (strap(i) ? 'y' : j === 1 ? 'r' : 'B'));
      shape(x, W, H, (i, j) => j >= 2 && j <= 7 && i >= 3 && i <= 12 && !(j === 2 && (i < 5 || i > 10)) && !(j === 3 && (i === 3 || i === 12)),
        (i, j) => ((i === 6 && j === 4) || (i === 9 && j === 3) ? 'w' : (i + j * 2) % 5 === 0 ? 'o' : j <= 3 ? 'Y' : 'y'));
    } else {
      shape(x, W, H, (i, j) => j >= 0 && j <= 7 && i >= 0 && i < W && !(j === 0 && (i < 2 || i > 13)) && !(j === 1 && (i === 0 || i === 15)),
        (i, j) => (strap(i) ? (j <= 1 ? 'Y' : 'y') : j === 1 ? 'R' : j >= 5 ? 'B' : 'r'));
    }
    shape(x, W, H, (i, j) => j >= 6 && j < H && i >= 0 && i < W,
      (i, j) => (strap(i) ? (j === 7 ? 'Y' : 'y') : open && j === 7 ? 'b' : j === 7 ? 'R' : j === H - 2 ? 'B' : 'r'));
    const ly = open ? 7 : 4;   // 자물쇠
    shape(x, W, H, (i, j) => i >= 6 && i <= 9 && j >= ly && j <= ly + 4,
      (i, j) => ((i === 7 || i === 8) && j === ly + 2 ? 'k' : j === ly + 1 ? 'Y' : 'y'));
    return c;
  }

  const url = c => `url(${c.toDataURL()})`;
  const art = (rows, swap) => G.pixelArtCanvas(swap ? rows.map(r => r.replace(/./g, ch => swap[ch] || ch)) : rows);

  // 그림을 만들어 CSS 변수로 건다 (G.PIXEL_PAL 이 있어야 해서 monster-art.js 뒤에 실린다)
  function install(root) {
    const pal = P();
    pal['#'] = '#fff3dc';   // 종이 칸 바탕 (팔레트 밖의 밝은 크림)
    const vars = {
      '--ui-panel': url(woodPanel()),
      '--ui-paper': url(paperRow()),
      '--ui-ribbon': url(ribbon('h', 'p', 'H')),
      '--ui-ribbon-lose': url(ribbon('N', 'G', 'n')),
      '--ui-ribbon-green': url(ribbon('v', 'Y', 'V')),
      '--ui-ribbon-blue': url(ribbon('c', 'C', 'U')),
      '--ui-chest': url(chest(false)),
      '--ui-chest-open': url(chest(true)),
      '--ui-star': url(art(STAR)),
      '--ui-star-off': url(art(STAR, STAR_OFF)),
    };
    for (const [k, rows] of Object.entries(ICON)) vars[`--ui-i-${k}`] = url(art(rows));
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  }

  // 아이콘 하나를 <img> src 로
  const srcCache = {};
  const iconSrc = name => srcCache[name] || (srcCache[name] = art(ICON[name]).toDataURL());

  // 아이콘 말고 큰 그림도 <img> src 로 (star, starOff, chest, chestOpen)
  const BIG = { star: () => art(STAR), starOff: () => art(STAR, STAR_OFF), chest: () => chest(false), chestOpen: () => chest(true) };
  const src = name => srcCache['@' + name] || (srcCache['@' + name] = BIG[name]().toDataURL());

  G.UIArt = { install, iconSrc, src };
  install(document.getElementById('stage'));
})();
