# 음악 원본·예전 파일 (게임에 실리지 않음)

`roll/music/` 의 곡을 다시 자르거나 이음매를 손볼 때 쓰는 원본과, 바꾸기 전 파일을 둔다. 배포(dist/)에는 들어가지 않는다.

## 로비 곡 Hop Hop Field (`roll/music/title.mp3`)

| 파일 | 무엇 | 되풀이 구간 (`roll/music.js` 의 loopStart ~ loopEnd, 초) |
|---|---|---|
| `Hop Hop Field (Loop) - SUNO 원본.m4a` | SUNO 에서 받은 그대로 (1:59, 107 BPM) | — |
| `title-v1 (Hop Hop Field, loop 13.178390~93.948594).mp3` | 2026-12-16 까지 쓰던 파일 (이음매가 어색하다고 해서 바꿈) | 13.178390 ~ 93.948594 (36마디) |
| 지금 `roll/music/title.mp3` | 원본에서 다시 구운 파일 | 27.198005 ~ 92.260000 (29마디, 41마디째 → 12마디째) |

## 내 농장 곡 Barnyard Home (`roll/music/myfarm.mp3`)

| 파일 | 무엇 | 되풀이 구간 (초) |
|---|---|---|
| `Barnyard Home (Loop) - SUNO 원본.mp3` | SUNO 에서 받은 그대로 (1:00, 90.7 BPM) | — |
| `myfarm-v1 (Barnyard Home, loop 7.788299~50.150998).mp3` | 2026-12-16 까지 쓰던 파일 (악절이 2마디 밀려 있었음) | 7.788299 ~ 50.150998 (16마디) |
| 지금 `roll/music/myfarm.mp3` | 원본에서 다시 구운 파일 | 3.156689 ~ 50.811995 (18마디, 베이스가 돌아오는 자리 → 곡 첫머리) |

나머지 네 곡(텃밭 판·동굴·두목·2장 지도)은 같은 방법으로 재 보고 이음매가 맞아서 그대로 뒀다. 원본은 `~/Downloads/Rolling Farmer - …` 에 있다.

## 되돌리기·직접 잡기

**예전 파일로 되돌리기:** `…-v1 …mp3` 를 `roll/music/` 의 원래 이름(title.mp3, myfarm.mp3)으로 복사하고, `roll/music.js` 의 그 곡 줄 loopStart·loopEnd 를 파일 이름에 적힌 값으로.

**직접 이음매 잡기:** 원본을 편집기(Audacity 등)에서 열어 '여기서 → 여기로' 돌아갈 두 시점을 초로 알려 주면, 그 자리로 다시 구워서 넣는다. 마디 하나 = 로비 곡 2.243초(107 BPM), 내 농장 곡 2.647초(90.7 BPM). 두 시점은 같은 가락이 다시 나오는 마디의 첫 박끼리가 가장 자연스럽다.
굽는 법(끝 앞 20ms 를 시작 쪽 소리로 서서히 바꾸기, 128kbps mp3)은 `docs/music-suno.md` 와 `tools/music-loop/` 에 있다.
