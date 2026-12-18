# 굴러라 농부 — SUNO 로 배경 음악 만들기

게임 쪽 준비는 끝나 있습니다. 아래 이름으로 파일을 `roll/music/` 에 넣으면 바로 나옵니다. 파일이 없으면 지금처럼 효과음만 납니다.

| 파일 | 나오는 곳 | 우선순위 |
|---|---|---|
| `roll/music/title.mp3` | 메인(로비)·1장 지도 | **꼭** |
| `roll/music/farm.mp3` | 1장 판 (게임할 때) | **꼭** |
| `roll/music/cave.mp3` | 2장 판 | 있으면 좋음 (없으면 farm) |
| `roll/music/boss.mp3` | 두목이 나올 때 | 있으면 좋음 (없으면 그 장 음악) |
| `roll/music/myfarm.mp3` | 내 농장 (동물들이 있는 꾸미기 화면) | 있으면 좋음 (없으면 메인 곡) |
| `roll/music/map2.mp3` | 2장 지도 (동굴 판 곡 Field Scramble 과 같은 악기로, 더 느긋하게) | 있으면 좋음 (없으면 메인 곡) |
| `roll/music/autumn.mp3` | 3장 개울가 판 | 있으면 좋음 (없으면 farm). 후보는 아래 '3장 곡' |
| `roll/music/map3.mp3` | 3장 지도 (3장 판 곡과 같은 악기로, 더 느긋하게) | 있으면 좋음 (없으면 메인 곡). 후보는 아래 '3장 곡' |

- 효과음(퍽·팅·코인·클리어 팡파레)은 지금처럼 게임이 직접 만듭니다. SUNO 는 노래 단위로 만드는 도구라 0.2초짜리 효과음에는 맞지 않습니다.
- 결과 판넬이 뜨면 음악이 작아지고, 설정 창을 열면 줄어듭니다. 설정 창의 '음악'으로 음악만 끌 수 있고, '소리'를 끄면 전부 꺼집니다.

---

## 0. 먼저: 상업적으로 써도 되나 (중요)

2026년 12월 기준으로 알려진 내용입니다. 쓰기 전에 SUNO 공식 약관·도움말을 꼭 다시 확인하세요.

- **무료 플랜으로 만든 곡은 상업적으로 쓸 수 없습니다.** 개인·비상업 용도이고, 나중에 유료로 올려도 그때 곡이 소급해서 풀리지 않는다고 안내돼 있습니다.
- **Pro·Premier 구독 중에 만든 곡**은 상업적 이용 권한이 붙습니다. 다만 2026-09-03 에 도움말 문구가 "구독 중에 **다운로드한** 곡"으로 바뀌었다는 보도가 있고, 월 다운로드 한도(Pro 20곡 등)가 있다는 글도 있습니다. 공식 문서로 확인하지는 못했습니다.
- 그래서 **최종 곡은 유료 구독 중에 만들고, 구독 중에 내려받고, 그때 플랜·날짜를 캡처해 두는 것**을 권합니다. 연습·시안은 무료로 해도 되지만, 게임에 넣을 곡은 유료 상태에서 다시 뽑으세요.
- 상업적 이용 권한이 저작권 보장과 같지는 않습니다(AI 생성물). 게임 배경음으로 쓰는 데는 문제없지만, 같은 곡을 음원으로 따로 팔 계획이 있다면 따로 확인이 필요합니다.

참고: [Suno 도움말 — Rights & Ownership](https://help.suno.com/en/categories/550145), [Mubert 정리 (2026-11)](https://mubert.com/blog/suno-commercial-use-plans-downloads), [onmusic.ai FAQ](https://onmusic.ai/faq/suno-commercial-use)

---

## 1. 이 게임에 맞는 소리 — 판단 근거

| 게임의 특징 | 그래서 음악은 |
|---|---|
| 그림이 16비트 픽셀(Sunnyside), 따뜻한 시골 농장 | **SNES 시절 16비트 게임 음악** 느낌. 날카로운 8비트 삑삑이(NES)보다 마림바·플루트·어쿠스틱 기타 같은 진짜 악기를 옛 게임기 소리로 낸 것 |
| 효과음이 높은 네모파(삑·팅·코인) | 음악은 **중간 음역**, 꽉 차지 않게. 높은 칩튠 멜로디가 계속 깔리면 효과음이 묻힌다 |
| 굴리고 튕기는 알까기, 귀여운 몬스터 | 판 음악은 **통통 튀는 리듬**(피치카토·마림바·슬랩 베이스·우드블록). 장엄한 오케스트라·EDM 드롭은 안 맞음 |
| 같은 판을 여러 번 다시 함 | **짧고 귀에 붙는 4마디 동기**를 반복하되 멜로디가 너무 바쁘지 않게. 10번 들어도 안 질리게 |
| 화면이 바뀌면 곡이 바로 이어져야 함 | **루프용**: 긴 전주·페이드아웃·끝맺음 없이, 박자가 일정하게 |

곡별 분위기:

- **title (메인):** 아침 햇살 마을, 편안하고 설레는. 장조, 95~105 BPM
- **farm (1장 판):** 장난스럽고 신나는, 정신없지는 않게. 장조, 120~128 BPM
- **cave (2장 판):** 수상하지만 귀여운(무섭지 않게), 물방울·메아리. 단조, 108~115 BPM
- **boss (두목):** 급하고 씩씩한 만화풍 긴장감. 단조, 145~150 BPM

---

## 2. SUNO 에 이렇게 입력

### 공통 설정

1. **Custom** 모드로 만든다.
2. **Instrumental(연주곡) 켜기** — 가사·노래 없이.
3. 모델은 가장 최신(v5 이상).
4. **Style** 칸에 아래 영어 문장을 그대로 붙여 넣는다(영어를 더 잘 알아듣습니다).
5. **Advanced Options → Exclude** 칸에 빼고 싶은 것을 넣는다.
6. 고급 슬라이더가 보이면 **Weirdness 는 낮게(30~40%)**, **Style Influence 는 높게(70% 안팎)**. 엉뚱한 변주보다 적은 대로 나오게.
7. 한 번에 두 곡씩 나오니 3~5번 뽑아서 고른다.

**Exclude (모든 곡 같이):**
```
vocals, singing, choir, humming, lyrics, EDM drop, dubstep, distorted electric guitar, epic orchestral, cinematic trailer, lo-fi vinyl crackle, long fade out
```

### title — 메인 페이지

Title: `Rolling Farmer - Sunny Village`
```
16-bit SNES-era cozy farming game title theme, instrumental, warm and hopeful, 100 BPM, major key, gentle acoustic guitar strums, wooden marimba melody, soft flute countermelody, round plucked bass, light shaker and woodblock, sunny morning countryside village, nostalgic retro video game soundtrack, simple catchy melody, steady tempo, seamless loop, starts right away, no big ending
```

### farm — 1장 판 (게임할 때)

Title: `Rolling Farmer - Field Scramble`
```
16-bit retro video game battle music for a cute farm pinball action game, instrumental, bouncy and playful, 126 BPM, major key with mischievous twists, staccato pizzicato strings, marimba and xylophone riff, slap bass groove, snappy snare and woodblock, short catchy 4-bar motif, light chiptune accents, upbeat but not frantic, mid-range melody that leaves space for sound effects, steady tempo, seamless loop, no fade out
```

### cave — 2장 판

Title: `Rolling Farmer - Mole Mine`
```
16-bit retro cave dungeon music for a cute farming adventure game, instrumental, mysterious but playful, 112 BPM, minor key, echoing marimba and kalimba arpeggios, water drip percussion, plucky upright bass, soft brushed drums, low warm pad, sneaky cartoon mole miners, spooky-cute not scary, steady tempo, seamless loop, no fade out
```

### boss — 두목

Title: `Rolling Farmer - Big Boss Barn`
```
16-bit retro video game boss battle theme for a cute farm action game, instrumental, urgent and heroic, 148 BPM, minor key, driving bass ostinato, punchy toms and snare rolls, brass stabs, pizzicato strings, fast marimba runs, chiptune lead accents, cartoon tension not dark metal, steady tempo, seamless loop, no fade out
```

### 둠칫 루프 버전 (2026-12-13, 107 BPM)

게임 캐릭터는 가만히 있을 때 몸을 살짝 낮췄다 올리는 움직임을 1.125초마다 반복합니다(Sunnyside 서 있기 그림 9장 × 초당 8장). 몸이 내려갈 때 "둠", 올라올 때 "칫"이 오도록 **107 BPM**(한 박 0.56초, 둠칫 한 번 = 두 박)으로 맞춘 버전입니다. 같은 박이라 캐릭터가 음악에 맞춰 까딱이는 것처럼 보입니다.

설정은 위와 같고(가사 칸 비우기, Weirdness 35%, Style Influence 70%, 길이 2:00), Exclude 만 끝맺음 쪽으로 바꿨습니다:
```
vocals, singing, choir, humming, EDM drop, dubstep, distorted guitar, epic orchestral, cinematic, slow intro, fade out, big ending, tempo change, breakdown
```

title — `Rolling Farmer - Bobbing Village (Loop)`
```
16-bit SNES-era farming game music, instrumental, 107 BPM, laid-back bouncy groove that bobs up and down, boom-chick rhythm: soft round kick on 1 and 3, snappy rimshot clap on 2 and 4, bouncing slap bass on the downbeats, marimba and pizzicato strings answering on the offbeats, warm wooden flute melody, cozy sunny countryside, head-nodding cute pixel game vibe, loop-based arrangement: one 8-bar groove repeating with small melodic variations, same instruments and energy from the first beat to the last, no intro, no outro, no breakdown, no ending, seamless infinite loop, no vocals, instrumental only
```

farm — `Rolling Farmer - Hop Hop Field (Loop)`
```
16-bit SNES-era retro game stage music for a cute farm pinball action game, instrumental, 107 BPM, bouncy boom-chick groove that hops up and down, punchy kick on 1 and 3, crisp snare and handclap on 2 and 4, swung 16th shaker, staccato slap bass bouncing between root and octave, marimba and xylophone riff, pizzicato stabs on the offbeats, playful square-lead accents, mid-range melody that leaves space for sound effects, loop-based arrangement: one 8-bar groove repeating with small variations, same instruments and energy from the first beat to the last, no intro, no outro, no breakdown, no ending, seamless infinite loop, no vocals, instrumental only
```

무한 반복에 대해: 지시문은 "처음부터 끝까지 같은 그루브, 전주·마무리 없음"까지만 시킬 수 있고, SUNO 가 첫 박과 끝 박을 정확히 이어 주지는 않습니다. 그래서 곡을 넣을 때 마디 경계 두 곳(예: 2마디째 첫 박 ~ 끝나기 전 마디 첫 박)을 `roll/music.js` 의 `loopStart`/`loopEnd` 로 적어 그 사이만 돌립니다. 107 BPM 이면 한 마디 = 2.243초라 경계를 찾기 쉽습니다.

### 고른 곡과 새로 뽑을 곡 (2026-12-15)

사용자가 고른 곡: **메인 = `Hop Hop Field (Loop)`**(위 107 BPM farm 지시문으로 나온 곡), **동굴 = `Field Scramble`**(위 126 BPM farm 지시문으로 나온 곡). 둘 다 "통통 튀는 리듬, 장난스러움, 반복해도 안 질림"이 맞아서, 남은 두 곡도 같은 뼈대(박자 구성·악기·루프 지시)를 그대로 두고 빠르기·조성·앞에 나서는 악기만 바꿨습니다. 설정은 둠칫 루프 버전과 같습니다(Instrumental, Weirdness 35%, Style Influence 70%, 가사 비우기).

Exclude (두 곡 같이):
```
vocals, singing, choir, humming, EDM drop, dubstep, distorted guitar, epic orchestral, cinematic, slow intro, fade out, big ending, tempo change, breakdown, dark metal
```

farm — 1장 판 `Rolling Farmer - Hop Skip Harvest (Loop)` (메인보다 빠르고 장난기 많게, 밴조·오카리나가 앞에)
```
16-bit SNES-era retro game stage music for a cute farm pinball action game, instrumental, 118 BPM, major key, bouncy and mischievous, hop-skip groove: punchy kick on 1 and 3, crisp snare and handclap on 2 and 4, swung 16th shaker and woodblock, staccato slap bass bouncing between root and octave, plucky banjo and marimba riff trading short call-and-response phrases, pizzicato string stabs on the offbeats, cheeky ocarina melody, playful square-lead accents, short catchy 4-bar motif, mid-range melody that leaves space for sound effects, loop-based arrangement: one 8-bar groove repeating with small variations, same instruments and energy from the first beat to the last, no intro, no outro, no breakdown, no ending, seamless infinite loop, no vocals, instrumental only
```

boss — 두목 `Rolling Farmer - Goblin Chief Romp (Loop)` (단조로 급하지만 무섭지 않게, 만화 추격전)
```
16-bit SNES-era retro boss battle music for a cute farm pinball action game, instrumental, 140 BPM, minor key, cartoon tension that stays playful and bouncy, galloping slap bass ostinato bouncing between root and octave, punchy kick and snare with tom fills every 4 bars, swung 16th shaker, fast marimba and xylophone runs, pizzicato string stabs on the offbeats, cheeky brass stabs, square-lead hook, mischievous goblin chief chase, short catchy 4-bar motif, mid-range melody that leaves space for sound effects, loop-based arrangement: one 8-bar groove repeating with small variations, same instruments and energy from the first beat to the last, no intro, no outro, no breakdown, no ending, seamless infinite loop, no vocals, instrumental only
```

**넣은 곡 (2026-12-15, 여섯 곡):**

| 파일 | 곡 (SUNO) | 빠르기 | 되풀이 구간 (초) | vol |
|---|---|---|---|---|
| `title.mp3` | [Hop Hop Field (Loop)](https://suno.com/song/6ac89609-591c-4824-af40-06a32cd9f271) (V6, 1:59) | 107.0 BPM | 27.198005 ~ 92.260000 (29마디, 65.1초) — 2026-12-16 다시 잡음, 예전 파일·원본은 `music-src/` | 0.5 |
| `farm.mp3` | [Hop Skip Harvest (Loop)](https://suno.com/song/64ae7d4e-5b9d-4692-9c20-aa1a8fb6bf5c) (v6.1, 0:58) | 117.5 BPM | 2.309206 ~ 51.345193 (24마디, 49.0초) | 0.48 |
| `cave.mp3` | [Field Scramble](https://suno.com/song/0427ce9c-0fff-4fed-b793-59a2d4fe4a8a) (V6, 2:00) | 127.8 BPM | 18.108798 ~ 78.229909 (32마디, 60.1초) | 0.4 |
| `boss.mp3` | [Goblin Chief Romp (Loop)](https://suno.com/song/5caea3bb-3321-4555-8305-b2f8f314e241) (v6.1, 1:04) | 142.5 BPM | 3.561202 ~ 57.449093 (32마디, 53.9초) | 0.55 |
| `myfarm.mp3` | Barnyard Home (Loop) (v6.1, 사용자가 고른 1:00 파일) | 90.7 BPM | 3.156689 ~ 50.811995 (18마디, 47.7초) — 2026-12-16 다시 잡음, 예전 파일·원본은 `music-src/` | 0.56 (-15.4 LUFS) |
| `map2.mp3` | [Lantern Tunnels (Map Loop)](https://suno.com/song/349b4c7e-f429-403d-b9fa-ef13dadfed6d) (v6.1, 1:16) | 105.6 BPM | 19.724807 ~ 65.193900 (20마디, 45.5초) | 0.62 (-16.5 LUFS) |

어떻게 맞췄나 (다음 곡을 바꿀 때 그대로 따라 하면 된다):
0. **먼저 곡의 짜임을 본다 (2026-12-16 로비 곡에서 배움).** 소리 세기 모양만 맞추면 북·베이스는 이어져도 화음·가락이 다른 악절로 뛰어서 이음매가 어색하다. 처음 잡은 로비 곡(13.18~93.95)이 그랬다 — 41마디째 넷째 박에서 5마디째 넷째 박으로 돌아가서, 뒤에 와야 할 E장조 화음(42마디) 대신 C장조 가락(6마디)이 나왔다. 박마다 음높이 12칸(크로마) 모양을 재서 마디끼리 얼마나 닮았는지 보고, **같은 악절이 다시 나오는 자리**(로비 곡은 12~21마디 = 41~50마디)의 첫 마디끼리를 되풀이 끝·시작으로 삼는다. 판단 기준은 '뛴 뒤 8마디가 원래 곡이 이어서 낼 8마디와 얼마나 같은가'.
   - **화음이 거의 안 바뀌는 곡(텃밭 판·두목)은 크로마만으로는 못 가른다** — 어느 마디나 비슷해서 한 마디 밀려도 점수가 비슷하게 나온다. 이때는 소리가 비는 자리(베이스·북이 빠지는 마디)를 본다. 텃밭 판 곡은 6~7·14~15·22~23마디에 2마디 쉼이 있어 8마디 악절이 0·8·16·24마디에서 시작하고, 지금 구간(24마디 길이)이 그 악절에 맞는다. 크로마로는 25마디 길이가 더 좋아 보였지만 그러면 한 마디가 밀린다.
   - 2026-12-16 여섯 곡 점검: 로비·내 농장은 되풀이 길이가 악절과 어긋나 있어(로비 2마디, 내 농장 2마디 짧음) 다시 잡았다. 내 농장 곡은 끝 무렵 베이스가 7박 빠졌다가 돌아오는 자리(48.15초)가 곡 첫머리와 같다(박마다 0.90, 예전 길이 0.71). 텃밭 판·동굴·두목·2장 지도는 이음매 앞 4마디가 시작 앞 4마디와 0.94~0.97 같고 쉼 자리도 맞아서 그대로 둔다.
스크립트: `tools/music-loop/` (파이썬만, numpy 없이). 곡을 `ffmpeg -i 곡 -ac 1 -ar 8000 -f s16le full.raw`(낮은 소리는 `-af lowpass=150` 을 더해 low.raw)로 풀어서 `tempo.py` → `loop.py` → `finelag.py` → `bake.py`(44.1kHz 스테레오 s16le 를 받는다) 순서로 쓴다.
1. **빠르기는 0.01 BPM 까지.** 소리가 커지는 순간(온셋)들을 박 길이로 접어 겹쳤을 때 가장 뾰족해지는 값을 찾는다. 10ms 칸 자기상관으로 재면 BPM 이 1~2 씩 어긋나는데(동굴 127.6 → 실제 127.84), 50마디쯤 돌면 반 박이 밀린다. 처음 넣은 동굴 구간(224.6박)이 그래서 박자가 어긋나 있었고 다시 잡았다.
2. **되풀이 길이는 4마디의 배수**, 시작과 끝은 박 위. 시작 앞뒤 4박과 끝 앞뒤 4박의 소리 세기 모양(낮은 소리·전체 소리)이 가장 닮은 쌍을 고르되, 끝 뒤 4박이 곡 마무리에 닿지 않게 한다.
3. **이음매는 1ms 단위로.** SUNO 곡은 박자가 조금씩 흔들려서(동굴은 128박에 +46ms) 박 격자 끝에서 ±60ms 를 훑어 온셋이 가장 잘 겹치는 곳을 끝으로 삼는다.
4. **파일을 굽는다.** 끝 앞 20ms 를 시작 앞 20ms 로 서서히 바꾸고, 끝 뒤에는 시작부터의 소리를 0.4초 붙인 뒤 128kbps mp3 로. 끝 뒤를 원래 곡으로 두면 mp3 가 그 자리의 끊김을 앞으로 번지게 해서 '틱' 소리가 났다. 구운 뒤 이음매의 고음 에너지가 곡 안 보통 자리와 같다(0.9~1.1배).
5. Chromium 은 이 mp3 를 ffmpeg 와 같은 샘플 수·같은 자리로 푼다(확인함). loopStart/loopEnd 는 44.1kHz 샘플 자리 ÷ 44100 이다.
- 곡 크기: title·cave 약 -14.5 LUFS, farm -16.1, boss -16.6 → vol 로 맞췄다(두목은 판 음악보다 조금 크게).
- 곡마다 끝 10초 → 시작 10초를 이어 붙인 미리듣기로 귀 확인을 한다(만드는 법은 위 4번 구간 그대로 atrim + concat).
- **곡 끝 마무리("딴 딴!")는 게임에서 들리지 않는다.** 되풀이 끝 자리가 마무리보다 앞 마디라서 마무리 전에 되풀이 시작으로 돌아간다. 그래서 SUNO 에서 마무리 없는 곡을 뽑을 필요가 없다(스타일에 "no ending"을 써도 자주 무시된다).
- SUNO 에서 곡을 손볼 때 쓸 수 있는 것(곡 ⋯ → Edit): **Extend**(정한 시점부터 이어 만들기 — 마무리 전 시점에서 이으면 곡이 길어진다), **Replace section**(한 구간만 다시 만들기, Pro), Crop·Fade out. 짧은 곡(1분 남짓)은 Extend 로 2분 가까이 늘리면 되풀이가 덜 질린다.

**새로 뽑은 곡 (2026-12-15, v6.1, 길이 Auto):** 텃밭 판 `Hop Skip Harvest (Loop)` [1:02](https://suno.com/song/9b066dac-2359-4e79-b862-8dad753bc30d) · [0:58](https://suno.com/song/64ae7d4e-5b9d-4692-9c20-aa1a8fb6bf5c), 두목 `Goblin Chief Romp (Loop)` [1:10](https://suno.com/song/485104bb-f213-4a90-89b0-e536728785a3) · [1:04](https://suno.com/song/5caea3bb-3321-4555-8305-b2f8f314e241). v6.1 은 길이 Auto 로 1분 남짓이 나온다 — 더 길게 돌리고 싶으면 More Options → Duration → Custom 2:00.

### 3장 곡 (2026-12-18, v6.1, 길이 2:00, Weirdness 35% · Style Influence 70%, 가사 비움)

3장 판 곡은 1장 텃밭 판 곡(Hop Skip Harvest)과 같은 뼈대(둠칫 박자·슬랩 베이스·피치카토·루프 지시)에 가을 개울가 악기(피들·만돌린·틴 휘슬, 물방울 소리)를 앞에 세웠다. 지도 곡은 2장 지도 곡처럼 같은 악기로 느긋하게.

Exclude (두 곡 같이):
```
vocals, singing, choir, humming, EDM drop, dubstep, distorted guitar, epic orchestral, cinematic, slow intro, fade out, big ending, tempo change, breakdown, dark metal
```

autumn — 3장 판 `Rolling Farmer - Maple Creek Romp (Loop)`
```
16-bit SNES-era retro game stage music for a cute farm pinball action game, autumn creek chapter, instrumental, 122 BPM, major key with a warm folky twist, bouncy and mischievous, hop-skip groove: punchy kick on 1 and 3, crisp snare and handclap on 2 and 4, swung 16th shaker and woodblock, staccato slap bass bouncing between root and octave, bright fiddle and plucky mandolin riff trading short call-and-response phrases with marimba, pizzicato string stabs on the offbeats, playful tin whistle melody, little water-plop percussion accents, harvest time in a maple-leaf field by a babbling stream, short catchy 4-bar motif, mid-range melody that leaves space for sound effects, loop-based arrangement: one 8-bar groove repeating with small variations, same instruments and energy from the first beat to the last, no intro, no outro, no breakdown, no ending, seamless infinite loop, no vocals, instrumental only
```

map3 — 3장 지도 `Rolling Farmer - Maple Creek Stroll (Map Loop)`
```
16-bit SNES-era retro game world map theme for the autumn creek chapter of a cute farming adventure game, instrumental, 100 BPM, major key, cozy and a little wistful, gentle strolling groove: soft round kick on 1 and 3, brushed snare on 2 and 4, light shaker, round plucked bass walking between root and fifth, warm fiddle and mandolin melody with marimba answering, soft tin whistle countermelody, acoustic guitar strums, babbling brook water plops and a few falling-leaf chimes, golden maple trees and harvest fields at sunset, simple catchy 4-bar motif, mid-range melody that leaves space for sound effects, loop-based arrangement: one 8-bar groove repeating with small variations, same instruments and energy from the first beat to the last, no intro, no outro, no breakdown, no ending, seamless infinite loop, no vocals, instrumental only
```

후보 (SUNO 보관함):
- 3장 판: [1:47](https://suno.com/song/7516e18f-f988-4a6b-812f-5794d6bbc382) · [1:54](https://suno.com/song/1518aeea-209b-40ce-913d-7bf3c1164dfb), 그리고 스타일 글에 글자가 몇 개 빠진 채 들어간 첫 시도 [1:45](https://suno.com/song/823bea0f-2b7b-41a4-877d-bc41ac8bb23b) · [1:36](https://suno.com/song/eb820775-99f2-4110-bc05-5191e7e36700) (뜻은 같아서 들어 보고 좋으면 써도 된다)
- 3장 지도: [2:00](https://suno.com/song/d6d7713a-6772-41d3-a0d9-3aca62951d67) · [1:46](https://suno.com/song/8b80cf54-6f6d-4e96-ae41-ea95c4cb2875)
- 고른 곡을 Downloads 에 받아 두면 위 '어떻게 맞췄나' 순서대로 되풀이 구간을 잡아 `TRACKS` 에 `autumn` · `map3` 으로 넣는다.

### 마음에 안 들 때 고치는 말 (Style 끝에 덧붙이기)

| 들리는 문제 | 덧붙일 말 |
|---|---|
| 너무 현대적·고음질이라 그림과 안 맞음 | `lo-fi 16-bit console sound, SNES soundfont, slightly crunchy samples` |
| 너무 삑삑이 칩튠 | `soft retro instruments, less square wave, more marimba and flute` |
| 멜로디가 정신없음 | `sparse melody, more groove, simple repeated motif` |
| 판 음악이 너무 늘어짐 | `tighter rhythm, punchy, energetic` |
| 동굴이 너무 무서움 | `cute and whimsical, light mood, cartoon` |
| 끝에 박수 치듯 끝나 버림 | `continuous groove, no ending, loopable` |

---

## 3. 내려받아서 넣기

1. **WAV 로 받을 수 있으면 WAV**, 아니면 MP3. 1~2분이면 충분합니다(길면 휴대폰 메모리를 먹습니다).
2. 파일 이름을 위 표대로 바꿔 `roll/music/` 에 넣는다. WAV 로 받았다면 그대로 넣고 알려 주세요 — MP3 로 바꾸고 크기를 줄여 드립니다.
3. **이음매(루프):** SUNO 곡은 보통 앞에 전주, 끝에 마무리가 있어서 그대로 돌리면 이음매가 튑니다. 둘 중 하나로 맞춥니다.
   - 파일만 넣고 "루프 맞춰 줘"라고 하기: 박자 구간을 찾아 `roll/music.js` 의 `loopStart` / `loopEnd`(초)를 적어 드립니다. 파일은 그대로 둡니다.
   - 직접 자르기: SUNO 편집 기능이나 Audacity 같은 편집기로 마디 경계에서 잘라서 넣기.
4. 곡마다 음량이 다르면 `roll/music.js` 의 `vol` 로 맞춥니다(기본 0.4~0.5).

## 4. 넣은 뒤 들어 볼 것

- 판에서 효과음(퍽·팅·코인·풍덩)이 음악에 묻히지 않는가
- 같은 판을 5~10번 다시 해도 질리지 않는가
- 이음매가 티 나지 않는가 (1~2분 틀어 놓고 듣기)
- 로비 ↔ 지도 ↔ 판을 오갈 때 곡이 자연스럽게 바뀌는가 (0.6~0.8초 사이 페이드)
- 휴대폰에서: 첫 터치 뒤에 음악이 나오는지(브라우저는 첫 터치 전에 소리를 막습니다), 화면을 끄거나 다른 앱으로 가면 멈추는지
