# 굴러라 농부 데이터 형식 (빠른 참고)

정답은 늘 코드다. 여기와 다르면 코드를 믿고 이 파일을 고친다.

## 판 (`roll/stages.js`)

```js
{ name: '수정 미로', goal: 'clear', par: 9,
  stars: [{ t: 'combo', n: 3 }, { t: 'shots', n: 9 }],     // 생략 시 safe + shots(par) / survive 는 safe + kills
  waves: [
    { e: { skeleton: 3, mole: 2 }, form: 'row', crystals: 4, crops: 5, ground: 'mud', hp: { skeleton: 5 } },
  ] }
```

| 필드 | 값 |
|---|---|
| `goal` | `clear` · `rescue` · `boss` · `survive` |
| `par` | N발 안에 기준 (clear·rescue·boss) |
| `turns`, `kills`, `spawnEvery`, `spawn` | survive: 버틸 턴, 별 기준 처치 수, 몇 턴마다, 새로 나올 줄 `{ 종류: 수 }` |
| `spawn` (rescue) | 적이 다 없어지면 위에서 새로 나올 줄 |
| `tutorial: true` | 1-1 전용, 손가락 표시 |
| `stars` | `[{ t, n }]` 두 개. t: `safe` `shots` `kills` `harvest` `combo` `drown` |
| `cropTypes` | 이 판에 나오는 작물 종류(자동 배치·새로 심기). 맨 앞이 이 판에서 처음 나오는 작물 — 자동 배치 웨이브의 첫 다 익은 작물이 된다. 생략하면 전부. 1장 앞쪽은 1-1 당근 → 1-2 호박 → 1-3 빨간 무 → 1-4 해바라기 → 1-5 양배추로 하나씩 |
| wave `e` | `{ 종류: 마릿수 }` |
| wave `form` | `row` `cluster` `vee` `scatter` `column` `ring` `boss` |
| wave `ground` | `normal` `slick`(빙판) `mud`(진흙) |
| wave 개수 | `ponds` `rocks` `crystals` `kegs`(화약 통) `hays`(짚단 벽 줄, 동굴은 나무 상자 — 닭장이 있으면 그 앞) `slopes`(비탈 칸) `tunnels`(두더지 굴 짝) `crops` `sheep` `cows` `cages` |
| wave `hp` | 종류별 체력 덮어쓰기 `{ moleBoss: 14 }` |
| wave `place` | 손 배치. `e: [[종류, x, y, 체력?]]`, `ponds: [[x, y, r]]`, `rocks/crystals/kegs: [[x, y]]`, `hay: [[x, y, 체력?]]`, `slopes: [[x, y, 너비, 높이, 'l'|'r'|'u'|'d']]`, `tunnels: [[x1, y1, x2, y2]]`, `cage/sheep/cow: [[x, y, hp?]]`, `crops: [[작물, x, y, 단계0~5]]` — 적은 항목은 그대로, 안 적은 항목은 개수대로 자동 |

경기장 안쪽: x 11~133, y 29~257. 적이 y 214(`STEAL_Y`)를 넘으면 호박을 뺏긴다. 곧게 위로 쏘면 x=72 줄을 지난다.
작물: `G.CROPS` (`carrot` `cabbage` `wheat` `sunflower` `pumpkin` …), 단계 5 = 다 자람(밟으면 능력).

## 몬스터 (`roll/config.js` `G.ENEMY_DEFS`)

```js
slime: { art: 'slime', hp: 2, mass: 2, r: 6, steps: 1, split: true, bouncy: true,
         name: '슬라임', tip: '…개발 메모, 화면에 안 나옴' },
```

| 필드 | 뜻 |
|---|---|
| `sheet` + `tint` | Sunnyside 시트(`goblin` `skeleton`) + 색(`blue` `gold` `red` `orange`, `assets.js` TINTS) |
| `art` | 직접 찍은 그림 (`monster-art.js` `G.MONSTER_ART` 키) |
| `hp` `mass` `r` | 체력, 무게(밀리는 정도, 1000이면 안 밀림), 몸 반지름 |
| `steps` | 적 턴에 내려오는 칸 수 (0 = 안 내려옴) |
| `boss` `scale` | 두목(위 체력 막대, 이름 `name`), 그림 배율 |
| `shield` | 앞(아래쪽)에서 맞으면 막음 — 뒤통수를 노려야 함 |
| `minion` | 두목이 부르는 부하 종류 |
| `explode` | 죽으면 주변에 2 데미지 |
| `carryBomb` | 등에 폭탄 그림 (폭탄 고블린 구분용) |
| `split` | 2 데미지 이상 맞으면 `slimeS` 둘로 갈라짐 |
| `bouncy` | 약하게 맞으면 농부를 튕겨 냄 |
| `burrow` | 땅속 턴(흙더미, 지나감) ↔ 땅 위 턴(구멍에 박힘)을 번갈아, 숨으면 다른 작물 옆으로 |
| `noDrown` | 연못에 안 빠짐 |
| `name` | 한국어 이름 (두목 막대, 문서) |
| `tip` | 개발 메모만. 게임에 그리지 않는다 |

## 장 지도 (`roll/stagemap.js` `MAPS[n]`)

`nodes` 12칸 `[x, y]`(아래에서 위로), `head`/`tail` 길 들어오고 나가는 점, 장식 배열(`rocks` `trees` `torches [x, 밑동y, 칸]` …), `grassSeed`/`pathSeed`. 2장은 `cave: true`로 돌바닥·벽·횃불을 그린다. 화면은 144×296, 위 64px 근처가 머리 띠(장 이름·별 수)라 칸은 y 90 아래에 둔다.
