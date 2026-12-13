---
name: pixel-ui-art
description: 이 프로젝트(농부 게임 프로토타입들)의 게임 UI를 Sunnyside World 에셋과 어울리는 픽셀 그림으로 만드는 방법 — 판넬 틀·리본·버튼·배지·별·아이콘을 코드(글자 한 칸 = 한 픽셀)로 그려 CSS 변수로 걸고, border-image 9-slice 와 image-rendering: pixelated 로 또렷하게 키우기, 에셋 팩 UI 조각 고르기, 확대 미리보기로 확인하기. "UI가 안 어울려", "게임틱하게", "판넬", "결과창", "팝업", "버튼 예쁘게", "아이콘 만들어", "에셋 만들어서", "웹 같아 보여" 같은 요청이나, 굴러라 농부·농부 무쌍·파고 또 파고 화면에 새 창·버튼·HUD 를 넣을 때는 CSS 를 쓰기 전에 꼭 이 스킬을 본다.
---

# 픽셀 UI 그림

목표는 "웹 페이지 위에 게임 그림"이 아니라 **게임 안의 물건처럼 보이는 UI**다. 둥근 모서리·그라데이션·얇은 회색 테두리 같은 웹 기본 모양은 Sunnyside 픽셀 그림 옆에서 바로 티가 난다(사용자가 "AI 같다"고 느끼는 큰 이유). 그래서 판넬·리본·아이콘을 같은 규칙의 픽셀 그림으로 그리고, CSS 는 그 그림을 늘리고 배치하는 일만 한다.

## 그림 규칙 (Sunnyside 와 맞추기)

- **팔레트는 `G.PIXEL_PAL`(ENDESGA 32) 글자만.** 새 색이 꼭 필요하면 하나만, 팔레트 객체에 글자로 추가한다(예: 종이 크림 `'#' = #fff3dc`).
  자주 쓰는 글자: `k` 테두리 #181425 · `b B r R e E` 나무·흙 밝기 순 · `h H p` 빨강 · `v V D` 초록 · `y Y o` 금·노랑 · `n N g G w` 회색·흰색 · `c C U` 물·수정.
- **바깥 테두리 1px `k`**, 위·왼쪽에 1px 빛(한 단계 밝은 색), 아래·오른쪽에 1px 그늘. 2~3단 셰이딩이면 충분하다.
- **작게 그리고 정수배로 키운다.** 1 그림 픽셀 = 1u(논리 1px). 굴러라 농부는 화면이 144×296u, `--u`가 그 1u 의 CSS 크기다. 모든 크기는 `calc(var(--u) * N)`.
- 아이콘은 9~13px, 큰 별은 15px, 판넬 틀은 18px(자르는 폭 6), 종이 칸은 9px(자르는 폭 3), 리본은 21×17(좌우 자르는 폭 7)이 지금 크기다.
- 글자는 그림으로 찍지 않는다. 한글은 CSS 글자 + 진한 색 1u 외곽(text-shadow 4방향)으로 쓴다. 굴러라 농부의 글꼴은 픽셀 한글 글꼴 갈무리(`assets/fonts/galmuri/`, OFL — 보통 = Galmuri11, 굵게 600~900 = Galmuri11-Bold)라서 따로 글꼴을 고를 필요 없다. 새 외부 글꼴·그림을 들일 때는 상업적 무료 사용 조건부터 확인해서 사용자에게 알린다.
- 클래스 이름이 다른 화면 것과 겹치지 않게 한다(지도 상자 버튼 `.chest`가 상점의 `.tag.chest`에 스타일을 덮어써서 `.mchest`로 바꾼 적이 있다).

## 만드는 법

굴러라 농부의 예: `roll/ui-art.js`. 새 그림도 여기에 넣는다(다른 프로토타입이면 그 폴더에 같은 모양의 파일).

1. **그림 줄 배열**(한 글자 = 한 픽셀, `.` 투명)로 쓰거나, 모양이 규칙적이면 `shape(ctx, w, h, inside(i,j), fill(i,j))`로 칠한다 — `inside`가 참인 칸 중 바깥과 닿은 칸은 자동으로 `k` 테두리가 된다.
2. 색 바꾼 변형은 글자 바꾸기 표로 만든다(켜진 별 → 꺼진 별: `{ Y:'N', y:'n', o:'K', w:'g' }`, 리본 빨강/회색/초록은 `ribbon(main, light, dark)`).
3. `install()`에서 캔버스를 data URL 로 바꿔 **CSS 변수 `--ui-이름`** 으로 `#stage`에 건다. `<img>`가 필요하면 `G.UIArt.iconSrc(name)`.
4. CSS 에서 쓴다:
   ```css
   .panel.wood {
     border: calc(var(--u) * 6) solid transparent;
     border-image: var(--ui-panel) 6 fill / calc(var(--u) * 6) / 0 stretch;   /* 9-slice, 가운데까지 채움 */
     image-rendering: pixelated;
   }
   .ic.gear { background: var(--ui-i-gear) center / contain no-repeat; image-rendering: pixelated; }
   ```
   `border-image`의 자르는 폭(6)은 **그림 px**, 테두리 두께는 **u**로 같은 수를 준다 → 1:1 로 키워져 모서리가 안 뭉개진다. 판넬 안 내용이 넘치면 판넬을 늘리지 말고 padding·글자 크기를 줄인다.
5. 판넬 그림자는 `filter: drop-shadow(0 calc(var(--u)*2) 0 rgba(10,6,16,.55))`처럼 **흐림 0** 으로 — 흐린 그림자는 픽셀 그림과 안 맞는다.
6. 움직임은 짧고 통통하게: 등장 `cubic-bezier(0.3, 1.4, 0.5, 1)` 0.3~0.4초, 별은 하나씩 0.2초 간격 뽕, 숫자는 0부터 올라가기. 누르면 1u 내려가고 그림자 줄어들기.

## 에셋 팩에서 쓸 만한 UI 조각

`assets/sunnyside/Sunnyside_World_ASSET_PACK_V2.1/Sunnyside_World_Assets/UI/`

| 파일 | 쓰는 곳 |
|---|---|
| `label_left/middle/right.png` (13px 높이) | 나무 팻말·장 이름 띠 |
| `arrow_left/right.png` 11×12, `arrow_up.png` 10×13, `arrow_up-1.png`(아래) | 장 넘기기, 'N발' 아이콘 |
| `confirm.png` `cancel.png` | 예/아니오 |
| `itemdisc_01/02.png` 18×19 | 둥근 아이템 칸 |
| `basket.png` `stopwatch.png` `sandtimer.png` `sword.png` `shovel.png` … | 조건·자원 아이콘 |
| `expression_*.png` | 머리 위 말풍선 ("!", 하트, 공격) |
| `greenbar/redbar/bluebar_00~06.png` | 게이지 |
| `9slice_box_white/` (3×3 조각) | 작은 상자. 큰 판넬에는 너무 단순해서 직접 그린 틀을 썼다 |

에셋을 쓰면 `roll/assets.js` manifest 에 키로 등록해서 불러온다. **라이선스: 원하는 가격(무료 가능)으로 받았고, AI 학습 금지·재판매 금지.** 원본 PNG 를 이미지 생성 AI 등 외부 AI에 올려야 할 일이 생기면 먼저 사용자에게 말한다.

## 확인

픽셀 그림은 눈으로 봐야 안다. 테스트 탭(사용자 탭 말고 — `roll-playtest` 스킬 참고)에서:

```js
const S = await import('/.claude/skills/pixel-ui-art/scripts/sheet.js?' + Date.now());
await S.show({ star: G.pixelArtCanvas(rows), gear: G.UIArt.iconSrc('gear') }, { zoom: 8, bg: 'field' });
S.nine(someCanvas, 6, { w: 124, h: 90 });   // 9-slice 를 늘렸을 때 (CSS 변수 그림이면 url(...) 안쪽 data URL 을 넘긴다)
S.close();
```

그다음 실제 화면에서 `computer` screenshot·zoom 으로 본다. 볼 것:
- 테두리가 1px 로 고르게 이어지는지, 모서리가 뭉개지거나 반 픽셀로 번지지 않는지 (흐리면 `image-rendering: pixelated` 빠짐 또는 크기가 u 정수배가 아님)
- 바탕(풀밭·동굴) 위에서 읽히는지 — 판넬 뒤 어둡게 깔기 `rgba(14,10,26,.72)` 정도
- 판넬이 화면(296u 높이) 안에 다 들어오는지, 가장 긴 경우(조건 3줄 + 보상 카드)로 확인
- 아이콘이 다른 아이콘과 크기·선 굵기가 맞는지 (에셋 아이콘 옆에 놓고 비교)
