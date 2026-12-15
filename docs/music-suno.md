# 굴러라 농부 — SUNO 로 배경 음악 만들기

게임 쪽 준비는 끝나 있습니다. 아래 이름으로 파일을 `roll/music/` 에 넣으면 바로 나옵니다. 파일이 없으면 지금처럼 효과음만 납니다.

| 파일 | 나오는 곳 | 우선순위 |
|---|---|---|
| `roll/music/title.mp3` | 메인(로비)·지도·캐릭터·상점 | **꼭** |
| `roll/music/farm.mp3` | 1장 판 (게임할 때) | **꼭** |
| `roll/music/cave.mp3` | 2장 판 | 있으면 좋음 (없으면 farm) |
| `roll/music/boss.mp3` | 두목이 나올 때 | 있으면 좋음 (없으면 그 장 음악) |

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

**넣은 곡 (2026-12-15):**

| 파일 | 곡 (SUNO) | 빠르기 | 되풀이 구간 |
|---|---|---|---|
| `title.mp3` | [Hop Hop Field (Loop)](https://suno.com/song/6ac89609-591c-4824-af40-06a32cd9f271) (V6) | 107.0 BPM | 10.3774 ~ 100.1024초 (4~44마디, 40마디 89.7초) |
| `cave.mp3` | [Field Scramble](https://suno.com/song/0427ce9c-0fff-4fed-b793-59a2d4fe4a8a) (V6) | 127.6 BPM | 6.7827 ~ 112.1979초 (3~59마디, 56마디 105.4초) |

- 박자를 재서(낮은 소리 세기의 자기상관) 마디 경계를 찾고, 되풀이 끝 자리를 앞 자리와 소리 모양이 가장 닮은 곳으로 1ms 단위까지 맞췄다. 짧게 돌리면 금방 질려서 곡 거의 전체를 돈다(앞 전주는 처음 한 번만).
- 끝 자리 뒤 1초만 남기고 잘라 128kbps 스테레오 mp3로(1.6MB, 1.8MB). 두 곡 다 -14 LUFS 로 크기가 같다.
- SUNO 가 받은 스타일 문장은 위 지시문을 V6 가 조금 다시 쓴 것이다(곡 페이지 Styles).
- **곡 끝 마무리("딴 딴!")는 게임에서 들리지 않는다.** 되풀이 끝 자리가 마무리보다 앞 마디라서, 마무리 전에 되풀이 시작으로 돌아간다. 메인은 마무리가 115.5초부터인데 100.1초에서 돌아가고, 동굴은 113초부터인데 112.2초에서 돌아간다. 그래서 SUNO 에서 마무리 없는 곡을 뽑을 필요가 없다(스타일에 "no ending"을 써도 자주 무시된다).
- SUNO 에서 곡을 손볼 때 쓸 수 있는 것(곡 ⋯ → Edit): **Extend**(정한 시점부터 이어 만들기 — 마무리 전 시점에서 이으면 곡이 길어진다), **Replace section**(한 구간만 다시 만들기, Pro), Crop·Fade out. 짧은 곡(1분 남짓)은 Extend 로 2분 가까이 늘리면 되풀이가 덜 질린다.

**새로 뽑은 곡 (2026-12-15, v6.1, 길이 Auto):** 텃밭 판 `Hop Skip Harvest (Loop)` [1:02](https://suno.com/song/9b066dac-2359-4e79-b862-8dad753bc30d) · [0:58](https://suno.com/song/64ae7d4e-5b9d-4692-9c20-aa1a8fb6bf5c), 두목 `Goblin Chief Romp (Loop)` [1:10](https://suno.com/song/485104bb-f213-4a90-89b0-e536728785a3) · [1:04](https://suno.com/song/5caea3bb-3321-4555-8305-b2f8f314e241). v6.1 은 길이 Auto 로 1분 남짓이 나온다 — 더 길게 돌리고 싶으면 More Options → Duration → Custom 2:00.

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
