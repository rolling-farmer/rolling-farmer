// 굴러라 농부 — 배경 음악
// SUNO 로 만든 파일을 roll/music/ 에 아래 이름으로 넣으면 나온다 (docs/music-suno.md).
// 파일이 없으면 조용히 넘어간다 → 음악 없이도 게임은 그대로.
//
// 효과음(G.Sound)과 같은 AudioContext 를 쓴다. '소리'(설정·로비 왼쪽 아래)를 끄면 음악도 꺼지고,
// '음악'(설정 창)은 음악만 끈다. 브라우저는 첫 터치 전에는 소리를 못 내서, 곡은 미리 풀어 두고 첫 터치에 바로 튼다.
//
// 곡은 통째로 디코드해서 AudioBufferSourceNode 로 끊김 없이 되풀이한다.
// loopStart / loopEnd (초): 앞 전주·끝 여운을 빼고 그 구간만 되풀이. 비우면 파일 전체.
// 곡 끝 마무리("딴 딴!")는 loopEnd 뒤라서 들리지 않는다. 파일은 loopEnd 앞 20ms 를 loopStart 앞과 겹쳐 구워 둬서 이음매에 '툭' 소리가 없다.
// vol 은 곡마다 크기를 맞춘 값 (title·cave -14.5 LUFS, farm -16, boss -16.6, myfarm -15.4, map2 -16.5)
window.G = window.G || {};

G.Music = (function () {
  const TRACKS = {
    title: { src: 'music/title.mp3', vol: 0.5,  loopStart: 27.198005, loopEnd: 92.260000 },   // 로비·1장 지도 — Hop Hop Field (107 BPM, 29마디: 41마디째 → 12마디째, 같은 악절이 되풀이되는 자리)
    farm:  { src: 'music/farm.mp3',  vol: 0.48, loopStart: 2.309206, loopEnd: 51.345193 },    // 1장 텃밭 판 — Hop Skip Harvest (117.5 BPM, 24마디)
    cave:  { src: 'music/cave.mp3',  vol: 0.4,  loopStart: 18.108798, loopEnd: 78.229909 },   // 2장 동굴 판 (없으면 farm) — Field Scramble (127.8 BPM, 32마디)
    boss:  { src: 'music/boss.mp3',  vol: 0.55, loopStart: 3.561202, loopEnd: 57.449093 },    // 두목이 나오면 (없으면 그 장 음악 그대로) — Goblin Chief Romp (142.5 BPM, 32마디)
    map2:  { src: 'music/map2.mp3', vol: 0.62, loopStart: 19.724807, loopEnd: 65.193900 },   // 2장 지도 (동굴 판 곡과 같은 악기로 느긋하게) — Lantern Tunnels (105.6 BPM, 20마디)
    myfarm: { src: 'music/myfarm.mp3', vol: 0.56, loopStart: 3.156689, loopEnd: 50.811995 },   // 내 농장 (동물들이 있는 꾸미기 화면) — Barnyard Home (90.7 BPM, 18마디: 베이스가 빠졌다 돌아오는 자리 = 곡 첫머리)
  };
  const FALLBACK = { cave: 'farm', autumn: 'farm', myfarm: 'title', map2: 'title', map3: 'title' };
  const KEEP = 'title';   // 늘 들고 있는 곡 (지도 ↔ 판 오갈 때 다시 디코드하지 않게)

  let ctx = null, out = null, cur = null, want = null, wantAlt = null, seq = 0, duck = 1;
  let on = localStorage.getItem('roll.music') !== '0';
  const bufs = {};   // 이름 → Promise<AudioBuffer | null>

  const level = () => (on && !G.Sound.isMuted() ? 1 : 0) * duck;

  function ensure() {
    if (out) return true;
    ctx = G.Sound.context && G.Sound.context();
    if (!ctx) return false;
    out = ctx.createGain();
    out.gain.value = level();
    out.connect(ctx.destination);
    return true;
  }

  function load(name) {
    if (!TRACKS[name]) return Promise.resolve(null);   // 아직 곡이 없는 자리 (3장 판·지도) → FALLBACK
    if (!(name in bufs)) {
      bufs[name] = fetch(TRACKS[name].src)
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .then(ab => ab && new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))   // 옛 사파리는 콜백만 된다
        .catch(() => null);
    }
    return bufs[name];
  }
  // 그 곡이 없으면 대신할 곡으로
  async function pick(name, alt) {
    for (let n = name; n; n = FALLBACK[n]) { const b = await load(n); if (b) return [n, b]; }
    if (alt && alt !== name) return pick(alt);
    return [null, null];
  }

  // at: 시작할 시각 (ctx 시간, 없으면 지금). fadeIn: 커지는 데 걸리는 초
  function start(name, buf, at, fadeIn) {
    const t = TRACKS[name], now = Math.max(ctx.currentTime, at || 0), fi = fadeIn == null ? 0.8 : fadeIn;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf;
    s.loop = true;
    if (t.loopEnd) { s.loopStart = t.loopStart || 0; s.loopEnd = t.loopEnd; }
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(t.vol, now + Math.max(0.02, fi));
    s.connect(g); g.connect(out);
    s.start(now);
    cur = { name, s, g };
    // 쓰지 않는 곡은 내려놓는다 (긴 곡을 디코드하면 휴대폰 메모리를 꽤 먹는다)
    for (const k of Object.keys(bufs)) if (k !== name && k !== KEEP && k !== FALLBACK[want]) delete bufs[k];
  }
  function fadeOut(c, sec) {
    if (!c) return;
    const now = ctx.currentTime;
    c.g.gain.cancelScheduledValues(now);
    c.g.gain.setValueAtTime(c.g.gain.value, now);
    c.g.gain.linearRampToValueAtTime(0, now + sec);
    try { c.s.stop(now + sec + 0.05); } catch (_) { /* 이미 멈춤 */ }
  }

  // 곡 바꾸기. 같은 곡이면 그대로 이어서 (판을 넘길 때: 결과 창에서 작아졌던 소리가 다시 커지며 이어진다).
  // alt = 이 곡이 없을 때 틀 곡. opt.delay = 다른 곡이면 지금 곡을 줄이고 그만큼 쉬었다가 시작 (지도 → 판).
  // opt.fadeIn = 새 곡이 커지는 데 걸리는 초 (두목 곡은 짧게 확)
  function play(name, alt, opt) {
    opt = opt || {};
    want = name; wantAlt = alt || null;
    duck = 1;
    if (!ensure()) return;
    apply();
    const token = ++seq;
    const at = opt.delay ? ctx.currentTime + opt.delay : 0;
    if (opt.delay && cur && cur.name !== name) { fadeOut(cur, 0.5); cur = null; }
    pick(name, alt).then(([n, buf]) => {
      if (token !== seq) return;                 // 그 사이 다른 곡을 골랐다
      if (cur && cur.name === n) return;
      fadeOut(cur, 0.6);
      cur = null;
      if (buf) start(n, buf, at, opt.fadeIn);
    });
  }
  // 곡을 멈춘다 (sec 초 동안 줄이며). 다음 play 까지 조용하다
  function stop(sec) { want = null; seq++; if (ctx) fadeOut(cur, sec == null ? 0.6 : sec); cur = null; }

  function apply() { if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.08); }
  // 결과·설정 창에서 음악을 낮춘다 (0~1)
  function setDuck(v) { duck = v; apply(); }
  function setOn(v) { on = v; localStorage.setItem('roll.music', v ? '1' : '0'); apply(); }

  // 첫 터치에 AudioContext 를 깨우고 기억해 둔 곡을 튼다.
  // 휴대폰 브라우저는 손가락을 '뗄 때'(pointerup·touchend·click)만 소리를 허락하고, 닿을 때(pointerdown)는 쳐 주지 않는다.
  // 그래서 화면 어디를 한 번 톡 쳐도(버튼이 아닌 풀밭이라도) 바로 음악이 나오게 모두 듣는다.
  function unlock() {
    G.Sound.init();
    if (ensure() && want && !(cur && cur.name === want)) play(want, wantAlt);
  }
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, true);
  if (G.Sound.onMute) G.Sound.onMute(apply);
  // 탭을 숨기면 쉰다
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  // 페이지를 열자마자 AudioContext 를 만들어 둔다 → 메인 곡을 곧바로 받아 풀어 둔다.
  // 브라우저가 소리를 허락하면(안드로이드 앱 WebView, 자주 들른 사이트의 크롬) 들어오자마자 나오고,
  // 아니면 멈춘 채 기다렸다가 첫 터치에 앞부분부터 바로 나온다 (받고 푸는 시간이 없다).
  G.Sound.init();

  return {
    play, stop, setDuck, setOn, isOn: () => on, TRACKS,
    now: () => (cur ? cur.name : null),
    // 테스트용: 그 곡 파일이 있는지
    has: name => (ensure() ? load(name).then(b => !!b) : Promise.resolve(false)),
  };
})();
