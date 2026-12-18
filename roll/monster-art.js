// 굴러라 농부 — 새 몬스터 픽셀 그림 (직접 찍은 것)
// Sunnyside 에셋과 같은 ENDESGA 32 색만 쓰고, 고블린처럼 1px 진한 테두리 + 큰 머리 2등신.
// 한 글자 = 한 픽셀. '.' 은 투명. 발밑이 그림 맨 아랫줄.
window.G = window.G || {};

G.PIXEL_PAL = {
  k: '#181425', K: '#262b44', n: '#3a4466', N: '#5a6988', g: '#8b9bb4', G: '#c0cbdc', w: '#ffffff',
  b: '#3e2731', B: '#733e39', r: '#b86f50', R: '#c28569', e: '#e4a672', E: '#ead4aa', P: '#e8b796',
  p: '#f6757a', h: '#e43b44', H: '#a22633', x: '#be4a2f', X: '#d77643', o: '#f77622', y: '#feae34', Y: '#fee761',
  v: '#63c74d', V: '#3e8948', D: '#265c42', m: '#68386c', M: '#b55088', c: '#0099db', C: '#2ce8f5', U: '#124e89',
  // ENDESGA 32 밖: 3장 몬스터를 나노바나나로 다듬은 색 (버섯 대·두꺼비 배 크림, 두꺼비 연보라·보라·남보라·밝은 연보라)
  F: '#f5f0d9', L: '#bb66c4', l: '#9128aa', j: '#5329a5', q: '#d989d6',
};

G.MONSTER_ART = {
  // 두더지 광부: 땅에서 튀어나온 모습 / 숨은 모습(흙더미 위로 안전모만)
  // up 은 나노바나나가 Sunnyside 원본 옆에서 다시 그린 것을 14배 격자로 읽어 팔레트에 맞춘 뒤,
  // 흙더미만 밭 흙색 + 아래 테두리로 고쳤다. draft 는 처음 직접 찍은 시안.
  mole: {
    up: [
      '.......kkkk.......',
      '.....kkoyyokk.....',
      '....koyokkoyok....',
      '....kyykwYkyyk....',
      '...kyookYwkooyk...',
      '...koyyykkyyyok...',
      '....kBBBBBBBBk....',
      '...kBbBBBBBBbBk...',
      '..kBBBkBBBBkBBBk..',
      '..kBBBBrrrrBBBBk..',
      '..kBBBrrpprrBBBk..',
      '...kkkBrrrrBkkk...',
      '..kpPpkBBBBkpPpk..',
      '.kkPpEkkkkkkEpPkk.',
      'keeReeeeeeeeeReeek',
      'kRRrRRRRrRRRRrRRRk',
      '.kkkkkkkkkkkkkkkk.',
    ],
    down: [
      '.......kkkk.......',
      '.....kkoyyokk.....',
      '....koyokkoyok....',
      '..kkkyykwYkyykkk..',
      '.keeekkkkkkkkeeek.',
      'keeReeeeeeeeeReeek',
      'kRRrRRRRrRRRRrRRRk',
      '.kkkkkkkkkkkkkkkk.',
    ],
    draft: [
      '................',
      '......kkkk......',
      '....kkyYYykk....',
      '...kyyYwwYyyk...',
      '...kyyyYYyyyk...',
      '..kkoooooooookk.',
      '..kBrrrrrrrrrBk.',
      '.kBrrrrrrrrrrrBk',
      '.kBrkkrrrrrkkrBk',
      '.kBrrrRRRRRrrrBk',
      '.kBrrRRppRRRrrBk',
      'kkBBrRpwppRRrBkk',
      'kEEkBBRRRRRBBkEk',
      'kEeEkkkkkkkkkEeE',
      'kRrrrRrrrrRrrrRk',
      '.kkkkkkkkkkkkkk.',
    ],
  },

  // 슬라임: 큰 것 / 세게 맞으면 갈라지는 작은 것
  slime: {
    big: [
      '......kkkk......',
      '....kkcccckk....',
      '...kcCwccccck...',
      '..kcCwwcccccck..',
      '.kcCCcccccccUk..',
      '.kcCckcccckccUk.',
      '.kccckcccckccUk.',
      '.kccpcckkcpcUUk.',
      '.kcccccccccUUUk.',
      '.kUcccccccUUUUk.',
      '.kUUcccccUUUUUk.',
      '..kUUUUUUUUUUk..',
      '...kkkkkkkkkk...',
    ],
    small: [
      '...kkk...',
      '.kkCwckk.',
      'kcckckcUk',
      'kcckckcUk',
      'kUccccUUk',
      '.kUUUUUk.',
      '..kkkkk..',
    ],
  },

  // 고슴도치: 평소(오른쪽을 봄) / 몸을 말아 가시공이 된 모습
  hedgehog: {
    idle: [
      '....k.k.k.k.......',
      '...kbkbkbkbk......',
      '..kbBbBbBbBbk.....',
      '.kbBBBBBBBBBbk....',
      'kbBBBBBBBBBBBkk...',
      'kbBBBBBBBBBBkEEk..',
      'kbBBBBBBBBBkEEkEk.',
      'kbBBBBBBBBkEpEEEkk',
      'kbbBBBBBBBkeEEEEk.',
      '.kbbBBBBBBkeeeek..',
      '..kbbbbbbkkkkkk...',
      '...keek...keek....',
      '...kkkk...kkkk....',
    ],
    curled: [
      '....k.k.k.k....',
      '...kbkbkbkbk...',
      '.k.kbBbBbBbk.k.',
      '.kkbBBBBBBBbkk.',
      'kbbBBBBBBBBBbbk',
      '.kbBBBBBBBBBbk.',
      'kbbBBBBBBBBBbbk',
      '.kbBBBBBBBBBbk.',
      'kbbBBBBBBBBBbbk',
      '.kbbBBBBBBBbbk.',
      '..kbbbbbbbbbk..',
      '...kkkkkkkkk...',
    ],
  },

  // 독버섯: 다 자란 것(나노바나나로 다듬은 것을 격자로 읽음, 2026-12-18) / 포자로 새로 돋은 아기(시안)
  mushroom: {
    adult: [
      '....kkkkkk....',
      '..kkhwwwhhkk..',
      '.kHhhwwhhhhHk.',
      '.kwwhhhhhwwhk.',
      'khwwhhhhhwwhhk',
      'khhhhhwhhhhhwk',
      'khhHHHHHHHHhhk',
      '.kHHEEEEEEHHk.',
      '..kkEFFFFEkk..',
      '...kFkFFkFk...',
      '..kFFkFFkFFk..',
      '..kFpFkkFpFk..',
      '..kEFFFFFFEk..',
      '...kEEEEEEk...',
      '..kFEkkkkEFk..',
      '..kkkk..kkkk..',
    ],
    baby: [
      '...kkkkk...',
      '..khhhhwk..',
      '.khwwhhhhk.',
      'khhwwhhhhhk',
      'khHHHHHHHhk',
      'kHHEEEEEHHk',
      '.kkFkFFkkk.',
      '..kpFkkFk..',
      '.kFFFFFFk..',
      '.kFEkkkEk..',
    ],
    babyB: [
      '...kkkkk...',
      '..kwwhhhk..',
      '.khwhhhhhk.',
      'khhhhhhwhhk',
      'khHHHHHHHhk',
      'kHHEEEEEHHk',
      '.kkkFFkFkk.',
      '..kFkkFpk..',
      '..kFFFFFFk.',
      '..kEkkkEFk.',
    ],
  },

  // 두꺼비 대왕 (두목): 금 왕관에 빨간 보석, 연보라 몸, 크림색 배 — 나노바나나로 다듬은 것을 격자로 읽음 (2026-12-18)
  // (처음엔 금빛 몸이었는데 3장 가을 들판 바닥에 묻혀서 2026-12-18 보라로 — 지금 몬스터 가운데 보라가 없다)
  toad: {
    idle: [
      '.............kk.kk.kk.............',
      '.............kYkFYkyk.............',
      '.............kYYFhYyk.............',
      '.......kkkk..kYYhhYyk..kkkk.......',
      '......kLllLk.kyYEEYyk.kLllLk......',
      '.....kLlLLlLkkkkkkkkkkLlLLlLk.....',
      '.....klFkkFLlLLLLLLLLlLFkkFlk.....',
      '.....klFFFlLLLLLLLLLLLLlFFFlk.....',
      '....klLlllLLLLLLLLLLLLLLlllLlk....',
      '...kLpLLLLLLLLLlLLlLLLLLLLLLpLk...',
      '...kLLLkLLLLLLLLLLLLLLLLLLkLLLk...',
      '...kLLLEkkLLLLLLLLLLLLLLkkELLLk...',
      '..kklLLFFEkkkkkkkkkkkkkkEFFLLlkk..',
      '.kLkLLLFFFFFFFFFFFFFFFFFFFFLLLkLk.',
      'kLLjLlLFFFFFFFEEEEEEFFFFFFFLlLjLLk',
      'kLLjLLLLFFFFFFFFFFFFFFFFFFLLLLjLLk',
      'kLljjLLLlEFFFFFFFFFFFFFFElLLLjjlLk',
      'klljkLLLjEEFFFFFFFFFFFFEEjLLLkjllk',
      '.kjjkLlLLkEEEFFFFFFFFEEEkLLlLkjjk.',
      '.kkjklLLLLkEEEEEEEEEEEEkLLLLlkjkk.',
      'kLjjjklLLLLkeEEEEEEEERkLLLLlkjjlLk',
      'kkkkkkkLlLlLkkkkkkkkkkLlLlLkkkkkkk',
      '.......kkkkk..........kkkkk.......',
    ],
    jump: [
      '...................k..................',
      '................kk.yk.................',
      '.............kk.YYkYk.................',
      '.............kYkwhYyk.................',
      '.............kyYhhyYyk................',
      '..............kYYFFYkk................',
      '..............koYkkk..................',
      '.........kkkk..kk........kkkk.........',
      '........kLllLk..........kLllLk........',
      '.......kLlFFlLkkkkkkkkkkLlFFlLk.......',
      '.......klkkFFLlLLLLLLLLlLFFkklk.......',
      '.......klFFFlLLLLLLLLLLLLlFFFlk.......',
      '......klLlllLLLLLlLLlLLLLLlllLlk......',
      '.....kLpLLLlLLLLLLLLLLLLLLlLLLpLk.....',
      '....kLLLLLLLlLLkkkkkkkkLLlLLLLLLLk....',
      '....kLLLLLLLlkkEFFFFFFEkklLLLLLLLk....',
      '....kLLLLLLLlEFFFEEEEFFFElLLLLLLLk....',
      '....klLLLLLLlFFFFFFFFFFFFlLLLLLLlk....',
      '.....klLLLLlFFFFFFFFFFFFFFlLLLLlk.....',
      '......klLLlFFFFFFFFFFFFFFFFlLLlk......',
      '.....kLjjjEFFFFFFFFFFFFFFFFEjjjLk.....',
      '....kLLLLFEEFFFFFFFFFFFFFFEEFLLLLk....',
      '...kLlLLLFFFFFEEEEEEEEEEFFFFFLLLLLk...',
      '...kLLLLlFFFFFFFEEEEEEFFFFFFFlLLLlk...',
      '..kLLLlkLLFFFFFFFFFFFFFFFFFFLLklLLLk..',
      'kLLLLlkkLLFFFFFFFFFFFFFFFFFFLLkklLLLLk',
      'kklLLk.klLEFFFFFFFFFFFFFFFFELlk.kLLlkk',
      '..kLlk..kLLEEFFFFFFFFFFFFEELLk..klLk..',
      '..kkkk...kLEEEEFFFFFFFFEEEELk...kkkk..',
      '.........kllPEEEEEEEEEEEEPllk.........',
      '........klLLjkkEEEEEEEEkkjLLlk........',
      '........kLLLLllkkkkkkkkllLLLLk........',
      '........klLLLlk........klLLLlk........',
      '........kLLLLk..........kLLLLk........',
      '........kLLLlk..........klLLLk........',
      '.........kllllk........kllllk.........',
      '..........kllllk......kllllk..........',
      '...........klllk......klllk...........',
      '............kLlk......klLk............',
      '...........kLLLk......kLLLk...........',
      '...........kLLLk......kLLLk...........',
      '..........kLLLLk......kLLLLk..........',
      '.........kLlLlLk......kLlLlLk.........',
      '.........kLkLkLk......kLkLkLk.........',
      '.........kkkLkk........kkLkkk.........',
      '...........kk............kk...........',
    ],
  },
  // 작은 두꺼비 (3장): 두꺼비 대왕의 부하. 왕관 없이 작게 — 나노바나나 결과를 읽고, 대왕과 같은 연보라로 맞춤 (2026-12-18)
  toadlet: {
    idle: [
      '...kkk....kkk...',
      '..kqwqk..kqwqk..',
      '..kwkwLkkLwkwk..',
      '..kLwLLqqLLwLk..',
      '.kqLLLLLLLLLLqk.',
      '.kLLkLLLLLLkLLk.',
      'klLLEkkkkkkELLlk',
      'kllLFFFFFFFFLllk',
      'klkLLEFFFFELLklk',
      '.kllLkEEEEkLllk.',
      'kqlkqLkkkkLqklqk',
      'kkkkkk...kkkkkkk',
    ],
    hop: [
      '...kkk....kkk...',
      '..kqwqk..kqwqk..',
      '..kwkwLkkLwkwk..',
      '..kLwLLqqLLwLk..',
      '.kqLLLLLLLLLLqk.',
      '.kLLkLLLLLLkLLk.',
      '.kLLEkkkkkkFLLk.',
      '.kLLkFFFFFFkLLk.',
      'kLkLLkFFFFkLLkLk',
      'kLkLLkFFFFkLLkLk',
      'kLLkkEEEEEEkkLLk',
      '.klllkkkkkklllk.',
      '..kkllk..kllkk..',
      '...kLLk..kLLk...',
      '..kLkLk..kLkLk..',
      '..kk.k....k.kk..',
    ],
  },
};

// 그림 한 장을 캔버스로 (한 번 만들어 두고 drawImage 로 쓴다)
G.pixelArtCanvas = function (rows, pal) {
  pal = pal || G.PIXEL_PAL;
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let i = 0; i < row.length; i++) {
      const col = pal[row[i]];
      if (!col) continue;
      x.fillStyle = col;
      x.fillRect(i, y, 1, 1);
    }
  });
  return c;
};
