# 굴러라 농부 (Rolling Farmer)

농부를 당겨 굴려서 몬스터를 치는 세로 화면 픽셀 알까기 게임입니다. HTML5 캔버스로 만들었고 빌드 단계가 없습니다.

## 실행

```bash
git clone --recurse-submodules git@github.com:rolling-farmer/rolling-farmer.git
cd rolling-farmer
python3 -m http.server 8137 --bind 127.0.0.1
```

브라우저에서 http://localhost:8137/roll/ 을 엽니다(`/` 는 `/roll/` 로 넘어갑니다). 이미 받아 둔 저장소라면 `git submodule update --init` 으로 그림을 받습니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `roll/` | 게임 (화면·판·몬스터·음악·효과음) |
| `musa/` | 함께 쓰는 소리 합성(`audio.js`)·난수(`rng.js`)·기본 스타일 |
| `assets/` | 그림·글꼴 — 비공개 저장소 [rolling-farmer/assets](https://github.com/rolling-farmer/assets) 서브모듈 |
| `docs/` | `roll-plan.md` 기획·작업 기록, `music-suno.md` 음악, `monsters.html` 몬스터 카드, `concepts/` 화면 시안 |
| `tools/music-loop/` | 음악 되풀이 구간을 박자에 맞춰 찾고 이음매를 굽는 스크립트 |
| `.claude/skills/` | Claude Code 작업 방법 (판·몬스터 추가, 테스트, 픽셀 UI) |

## Vercel 배포

main 에 푸시하면 Vercel 이 `node tools/deploy/build-site.mjs` 로 `dist/` 를 만들어 올립니다(`vercel.json`).
Vercel 은 비공개 서브모듈을 받지 못해서, 빌드 스크립트가 환경 변수 `ASSETS_TOKEN`(rolling-farmer/assets 읽기 전용 토큰)으로 그림 저장소를 받아 옵니다.
사이트에는 게임이 실제로 부르는 그림만 담기고, 에셋 팩 전체는 올라가지 않습니다.

## 그림이 비공개 저장소에 있는 이유

게임 그림인 Sunnyside World(Daniel Diggle)와 Pixel VFX Essentials(IceMaan)는 게임 안에 넣어 쓰는 건 되지만, 에셋 파일 자체를 다시 퍼뜨리거나 AI 학습에 쓰는 건 금지입니다. 그래서 이 저장소는 공개로 두고, 그림은 비공개 저장소에 넣어 서브모듈로 가리키기만 합니다. 그림 저장소 권한이 없으면 `assets/` 가 비어 있어서 게임이 뜨지 않습니다.

그 밖의 출처: 배경 음악은 SUNO(조건은 `docs/music-suno.md`), 동물 소리는 Pixabay(`roll/sfx/SOURCES.md`), 글꼴은 갈무리(SIL Open Font License 1.1).
