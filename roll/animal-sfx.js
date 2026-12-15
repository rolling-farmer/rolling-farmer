// 굴러라 농부 — 동물 소리 (녹음 파일)
// 양·소·닭은 Pixabay 효과음을 잘라 다듬은 파일(roll/sfx/, 출처는 roll/sfx/SOURCES.md).
// 돼지·오리는 아직 녹음이 없어서 짧게 합성한 소리로 대신한다.
//
// 효과음(G.Sound)과 같은 AudioContext 를 쓰고, '소리'를 끄면 안 난다.
// 같은 동물을 빠르게 연달아 누르면 앞 소리를 짧게 줄이고 새로 낸다 (겹쳐서 웅웅거리지 않게).
// 매번 빠르기(=높낮이)를 조금씩 흔들어 같은 소리가 덜 기계적으로 들리게.
window.G = window.G || {};

G.AnimalSfx = (function () {
  const FILES = {
    sheep:   { src: 'sfx/sheep.mp3',   vol: 0.42 },
    cow:     { src: 'sfx/cow.mp3',     vol: 0.36 },
    chicken: { src: 'sfx/chicken.mp3', vol: 0.4 },
  };
  let ctx = null, out = null;
  const bufs = {}, playing = {};

  function ensure() {
    if (out) return true;
    ctx = G.Sound.context && G.Sound.context();
    if (!ctx) return false;
    out = ctx.createGain();
    out.connect(ctx.destination);
    for (const k of Object.keys(FILES)) load(k);
    return true;
  }
  function load(k) {
    if (!(k in bufs)) {
      bufs[k] = null;
      fetch(FILES[k].src)
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .then(ab => ab && new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
        .then(b => { bufs[k] = b; })
        .catch(() => {});
    }
  }

  function stopPrev(k, now) {
    const p = playing[k];
    if (!p) return;
    p.g.gain.cancelScheduledValues(now);
    p.g.gain.setValueAtTime(p.g.gain.value, now);
    p.g.gain.linearRampToValueAtTime(0, now + 0.04);
    try { p.s.stop(now + 0.06); } catch (_) { /* 이미 멈춤 */ }
    playing[k] = null;
  }

  // 돼지(꿀꿀)·오리(꽥): 녹음이 생기기 전까지 짧은 합성음
  function synth(k, now) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    const notes = k === 'pig' ? [[460, 330, 0, 0.09], [420, 300, 0.12, 0.1]] : [[340, 250, 0, 0.13]];
    f.type = k === 'pig' ? 'lowpass' : 'bandpass';
    f.frequency.value = k === 'pig' ? 1400 : 1100;
    f.Q.value = k === 'pig' ? 1 : 4;
    g.gain.value = 0.16;
    f.connect(g); g.connect(out);
    const r = 0.94 + Math.random() * 0.12;
    for (const [a, b, d, len] of notes) {
      const o = ctx.createOscillator(), e = ctx.createGain(), t = now + d;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(a * r, t);
      o.frequency.exponentialRampToValueAtTime(b * r, t + len);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(1, t + 0.01);
      e.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(e); e.connect(f);
      o.start(t); o.stop(t + len + 0.03);
    }
  }

  // k = 'sheep' | 'cow' | 'chicken' | 'pig' | 'duck'. vol 은 0~1 배수 (멀리서 나는 소리 등)
  function play(k, vol = 1) {
    G.Sound.init();
    if (G.Sound.isMuted() || !ensure()) return;
    const now = ctx.currentTime;
    if (k === 'pig' || k === 'duck') { synth(k, now); return; }
    const b = bufs[k], def = FILES[k];
    if (!def) return;
    if (!b) { load(k); return; }
    stopPrev(k, now);
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = 0.94 + Math.random() * 0.13;
    g.gain.value = def.vol * vol;
    s.connect(g); g.connect(out);
    s.start(now);
    s.onended = () => { if (playing[k] && playing[k].s === s) playing[k] = null; };
    playing[k] = { s, g };
  }

  // 첫 터치에 미리 받아 둔다 (처음 누른 동물도 바로 울리게)
  const unlock = () => { G.Sound.init(); ensure(); };
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, true);
  if (G.Sound.onMute) G.Sound.onMute(m => { if (out) out.gain.value = m ? 0 : 1; });

  return { play, ready: k => !!bufs[k] };
})();
