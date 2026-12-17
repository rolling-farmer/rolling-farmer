---
name: roll-playtest
description: 굴러라 농부(roll/)를 고친 뒤 브라우저에서 직접 돌려 보고 확인하는 방법 — 테스트 탭 따로 열기, 사용자 저장 지키기(저장 막기), 캐시 새로 받기, 봇으로 판 전부 깨 보기, 별 조건이 이룰 만한지 각도 훑기, 판넬·HUD 화면 확대 확인. 굴러라 농부의 판·몬스터·UI·밸런스를 바꾼 뒤 "확인해 봐", "테스트", "봇 돌려", "깨지는지", "밸런스", "화면 봐 줘" 같은 말이 나오거나, 바꾼 것을 커밋하기 전 동작을 확인해야 할 때는 꼭 이 스킬을 쓴다.
---

# 굴러라 농부 플레이 테스트

바꾼 것을 사용자에게 "됐다"고 말하기 전에, 실제 게임에서 돌려 보고 화면으로 본다. `node --check` 만으로는 CSS·그림·판 밸런스를 알 수 없다.

## 지켜야 할 것 (사용자 진행 보호)

- **사용자가 노는 탭에서 테스트하지 않는다.** 사용자는 같은 브라우저 창의 다른 탭에서 게임을 하고 있을 수 있다. 테스트는 늘 `tabs_create`로 새 탭을 만들어서 한다. 거기서 저장을 막으면 그 탭에서 하는 사용자의 진행도 저장되지 않기 때문이다.
- **저장을 막고 테스트한다.** 봇이 판을 깨면 별·코인이 localStorage 에 기록된다. 하네스를 불러오면 `Storage.prototype.setItem/removeItem`을 막아 이 탭에서는 아무것도 저장되지 않는다(같은 출처의 다른 탭 저장은 그대로).
- 끝나면 `resize_window` preset `desktop`으로 되돌리고 테스트 탭을 닫는다.

## 1. 서버

`preview_list`로 이미 떠 있는지 보고, 없으면 `preview_start` name `farmer-games`(.claude/launch.json: 루트에서 `python3 -m http.server 8137 --bind 127.0.0.1`). 게임은 `/roll/` 이고 `/` 는 그리로 넘긴다 — roll 이 `../musa/`, `../assets/` 를 불러서 저장소 루트에서 띄워야 한다. `assets/` 는 비공개 저장소 서브모듈이라 비어 있으면 `git submodule update --init` 부터.

## 2. 테스트 탭 열고 새 코드 받기

```
tabs_create                                                  // 빈 탭 → tabId
navigate {tabId, url: 'http://localhost:8137/roll/?debug=1'}
resize_window {tabId, preset: 'mobile'}                      // 빈 탭에서는 안 됨. 세로 화면, 스크린샷 좌표는 750x1624
javascript_tool: const T = await import('/.claude/skills/roll-playtest/scripts/harness.js?' + Date.now()); await T.refreshCache()
navigate {tabId, url: 'http://localhost:8137/roll/?debug=1'}   // 같은 주소로 다시 → 새 js·css 로 뜬다
javascript_tool: const T = await import('/.claude/skills/roll-playtest/scripts/harness.js?' + Date.now()); await T.ready()
```

`refreshCache()`가 그 페이지의 html·js·css 를 `cache:'reload'`로 다시 받아 둔다. 이걸 안 하면 브라우저가 옛 파일을 써서 "고쳤는데 그대로"처럼 보인다. 파일을 또 고쳤으면 아래 세 줄(캐시 받기 → navigate → 불러오기)을 다시 한다. `?debug=1`은 아래에 웨이브·상태 줄을 띄운다.

여러 단계를 한 번에 돌릴 때는 `browser_batch`로 묶는다.

## 3. 봇으로 깨 보기

하네스: [scripts/harness.js](scripts/harness.js). 불러오면 `window.T`에도 걸린다.

| 함수 | 하는 일 |
|---|---|
| `T.playAll([1, 0.8, 0.6], [0, 5, 16])` | 판 × 힘마다 끝까지 두고 한 줄 요약 + 콘솔 오류. 판 번호 생략 시 전부 |
| `T.play(i, power)` | 한 판 결과 객체 (승패, 별, 발수, 처치, 잃은 호박, 조건별 got/need/ok). 봇은 바구니 작물을 담긴 순서대로 바로 쓴다(`G.game.pick(i)`). 곧게 가면 연못에 빠지는 곳은 피한다. 넷째 인자 `false`면 작물을 안 쓴다 — 요약 줄의 `L풍덩`은 농부가 빠져서 진 것 |
| `T.firstShot(i, dx, dy, power)` | 첫 발 하나만 쏘고 멈춘 뒤 `run` — 손 배치 판이 "곧게 쏘면 저절로 겪게" 되는지 |
| `T.sweep(i, r => r.bestHits)` | 첫 발을 각도 −60°~60° × 힘으로 훑어 값의 분포 — 조건이 이룰 만한지 |
| `T.unlockAll()` | 모든 판 열기 (이 탭 메모리에서만) |
| `T.errors` | 불러온 뒤 생긴 페이지 오류 |

판 번호 `i`는 `G.STAGES` 순번(0부터, 장 구분 없음). 화면 번호는 `G.stageLabel(i)` → `'2-4'`.

봇은 가장 가까운 적(두목이 나와 있으면 번갈아 두목, 구출 판은 닭장)을 곧게 노리는 단순한 플레이어다. 그래서 결과를 이렇게 읽는다:

- **힘 1 에서 못 깨면** 판이 너무 어렵거나 막혀 있다(봇이 끝나지 않으면 `멈춤`).
- **par(N발 안에) 는 봇 힘 1 의 발수 근처**로 잡는다. 사람은 봇보다 잘 노려서, 봇이 겨우 맞추는 수면 사람에겐 별 3개가 손에 닿는다. 봇이 par 를 크게(1.5배 넘게) 넘기면 par 를 늘리거나 판을 줄인다.
- **조건 하나가 봇·훑기에서 한 번도 안 나오면**(예: `sweep` 분포가 2 이하에서 끝나는데 조건이 3) 그 판에는 그 조건을 걸지 않는다. 실제로 '한 번에 3마리 처치'가 체력 2~3짜리 적 때문에 거의 불가능해서 '맞히기'로 바꾼 적이 있다.

### 찌르기 봇 vs 연쇄 봇 (판 난이도 잣대)

핵심 재미가 연쇄·뚫기라서, 판은 "곧게 찌르면 아슬아슬하게 지고 연쇄를 노리면 여유 있게 이긴다"로 맞춘다. [scripts/bots.js](scripts/bots.js):

```js
const B = await import('/.claude/skills/roll-playtest/scripts/bots.js?' + Date.now());
B.start([4, 5, 17], 20, 777, { chainJit: 2 });   // 판 번호들 × 봇마다 20판. 뒤에서 돈다
B.result()   // 끝나면 '1-5  찌르기 90% 13.7발  연쇄 100% 11.8발 (연쇄 42%)  차이 10' 줄들, 아직이면 null
```

- 한 판에 0.1~0.3초라 20판 × 두 봇 × 여러 판이면 몇 분 걸린다. `B.result()`를 12초쯤씩 기다리며 다시 부른다(한 번에 40초 넘게 기다리면 도구가 끊긴다, 패널이 숨어 있으면 타이머가 느려진다).
- **앞 작업이 끝나기 전에 `B.start`를 또 부르지 않는다** — 두 줄이 섞여 결과가 엉킨다. 판 데이터를 메모리에서 바꿔 볼 땐 한 번에 하나씩 차례로.
- 같은 씨앗이면 같은 결과라 판 데이터만 바꿔 앞뒤를 비교할 수 있다. 10판은 ±15%쯤 흔들려서 정할 땐 20판.
- 2026-12-17 결과와 판별 숫자는 `docs/roll-plan.md` "연쇄 잣대로 판 다시 맞추기".

### 조준선 검사 (조준선이 보여 준 대로 가는지)

[scripts/aimcheck.js](scripts/aimcheck.js): 봇이 아무 데나 쏘며 판을 진행하면서, 쏘기 전 조준선이 "처음 맞을 몬스터"로 보여 준 것과 실제로 처음 맞힌 몬스터를 견준다. 물리·조준선·지형을 고쳤으면 돌려 본다.

```js
const A = await import('/.claude/skills/roll-playtest/scripts/aimcheck.js?' + Date.now());
A.start([1, 2, 4, 5, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22], 25, 4242);   // 판 × 발, 씨앗
A.result()   // { n, ok, bad, none, kinds, list } — list 는 어긋난 발마다 판·칸·예측/실제 몬스터·갈린 자리·곁의 물건
```

- 2026-12-17: 고치기 전 400발 중 22발 어긋남 → 물리를 고정 걸음(`PHYS_H`)으로, 조준선을 같은 걸음·같은 식으로 바꾼 뒤 820발 중 1발(화약 통에 날아간 몬스터가 다른 몬스터를 친 경우). 다시 늘면 `list`의 '곁의 물건'부터 본다.
- 쓰는 게임 쪽 훅: `G.game.peek(dx, dy, tier, true)`(넷째 인자를 주면 조준선이 지나간 점 `path`도), `run.firstTouch`(이번 발에 처음 세게 맞힌 몬스터 id), `run.shotClashes`·`run.slams`·`run.shotDrowns`·`run.shotKegs`(이번 발에 난 연쇄).
- 손가락을 뗄 때 떨림은 여기서 안 잰다(같은 방향으로 쏜다). 떨림은 `steadyPull()` — PointerEvent 를 직접 보내 확인한다(roll-plan.md "조준선대로 가게").

## 4. 화면 보기

- 판 시작: `G.game.startStage(i); await T.settle()` → `computer` screenshot (scale 0.6).
- 결과 판넬: 봇으로 끝까지 두거나, 가짜 결과로 바로 띄운다:
  `G.Screens.result({ win: true, stage: 5, n: 2, stars: [true, true, false], conds: [...], skills: [], coins: { total: 100, newStars: 2 }, score: 4210 })` — 필드는 `game.js`의 `stageClear()`가 넘기는 값을 따라간다.
- 설정 창: `document.getElementById('btnGear').click()`.
- 지도: `T.unlockAll(); G.Screens.stages(2)` → 장 화살표 `#chPrev/#chNext` 클릭.
- 작은 것은 `computer` zoom 으로 확대(영역 좌표는 750x1624). 1u(논리 1px)는 화면에서 약 5px 이다.
- 판넬이 흐릿하거나 겹쳐 보이면 `T.hideCanvas()`로 캔버스를 숨겨 HTML 만 보고, 끝나면 `T.hideCanvas(false)`.
- 애니메이션(별 뽕, 코인 올라감, 리본 내려옴)은 띄운 뒤 1.5~2.5초 기다리고 찍는다.

## 휴대폰으로 해 보기 (사용자가 원격이거나 다른 와이파이일 때)

맥에 ngrok 이 설치·로그인되어 있다. 사용자가 "폰으로 해 보고 싶어" 하면 주소를 여는 건 바깥에 공개하는 일이라 먼저 묻고, 허락하면:

1. `python3 -I .claude/skills/roll-playtest/scripts/phone-serve.py <저장소 루트> 8138` 백그라운드 — roll·musa·assets 만, 공용 파일도 /roll/ 아래 주소로 내주고 휴대폰 불러오기 보고를 남긴다(이유는 스크립트 맨 위 주석).
2. `ngrok http 127.0.0.1:8138` 백그라운드, `curl -s http://127.0.0.1:4040/api/tunnels`의 public_url + `/roll/` 을 알려 준다. 처음 한 번 ngrok 안내 화면에서 "Visit Site".
3. 맥이 잠들지 않게 하고, 휴대폰 저장은 따로라 1-1부터라고 말해 준다.
4. 깨진다고 하면 보고 파일(PHONE_LOG, 기본 임시 폴더 `roll-phone-log.jsonl`)과 `http://127.0.0.1:4040/api/requests/http` (ngrok 이 받은 요청·UA·쿠키)를 먼저 본다. 휴대폰 요청이 아예 안 왔으면 ngrok 앞단이 막은 것.
5. 다 쓰면 서버와 ngrok 을 끈다.

## 5. 마무리

- `T.errors`가 비어 있는지 확인한다. 하나라도 있으면 고치고 다시.
- `G.game.toMenu()` → `resize_window` preset `desktop` → `tabs_close`.
- 사용자에게는 무엇을 돌려 봤는지(몇 판, 몇 가지 힘), 무엇을 눈으로 봤는지, **사람 손으로 눌러 보지 않은 것**(휴대폰 터치, 소리)을 구분해서 말한다.
