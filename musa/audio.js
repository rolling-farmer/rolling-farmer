// 효과음. 에셋 팩에 사운드가 없어서 WebAudio로 즉석 합성한다 (프로토타입용).
window.G = window.G || {};

G.Sound = (function () {
  let ctx = null, master = null, noiseBuf = null;
  let muted = localStorage.getItem('fm.muted') === '1';
  const muteListeners = [];   // 배경 음악 등이 소리 켬/끔을 따라가게
  // 게임마다 효과음 크기를 따로 맞출 수 있다: setLevels({ hit: 13.5, ... }) — 이름별 dB (없으면 0).
  // 효과음 함수가 불리는 동안 boost 를 그 배율로 두고, tone·noise 가 세기에 곱한다.
  let boost = 1, fxCount = 0;
  const levels = {};

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function setMuted(m) {
    muted = m;
    localStorage.setItem('fm.muted', m ? '1' : '0');
    if (master) master.gain.value = m ? 0 : 0.5;
    for (const f of muteListeners) f(m);
  }

  function env(g, t0, attack, decay, vol) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  function tone(freq, dur, type, vol, freqEnd, delay) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    env(g, t, 0.005, dur, (vol || 0.1) * boost);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, filterType, freq, delay) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = filterType || 'bandpass';
    f.frequency.value = freq || 1500;
    env(g, t, 0.003, dur, (vol || 0.2) * boost);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.05);
  }

  const fx = {
    hit(combo) {
      const f = 260 * Math.pow(2, Math.min(combo, 36) / 24);
      noise(0.06, 0.28, 'bandpass', 2200);
      tone(f, 0.07, 'square', 0.07, f * 0.6);
    },
    heavy() { noise(0.12, 0.35, 'lowpass', 900); tone(140, 0.12, 'triangle', 0.18, 60); },
    // 파고 또 파고: 삽질(단단할수록 높고 딱딱한 소리), 부서짐, 동전
    dig(hard) { noise(0.06, 0.22, 'lowpass', 450 + hard * 280); tone(80 + hard * 25, 0.05, 'triangle', 0.08, 55); },
    crumble() { noise(0.16, 0.2, 'lowpass', 1100); },
    fuse() { noise(0.16, 0.09, 'highpass', 3800); tone(1500, 0.08, 'square', 0.025, 2400); },   // 화약 통 심지에 불
    ready() { tone(392, 0.16, 'square', 0.06); tone(392, 0.1, 'triangle', 0.05, null, 0.1); },   // 굴러라 농부 판 시작 '준비'
    go() { [523, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.07, null, i * 0.05)); noise(0.22, 0.14, 'highpass', 2600, 0.1); },   // '시작!'
    cushion(n) { const k = 1 + (Math.min(n, 3) - 1) * 0.26; noise(0.06, 0.3, 'bandpass', 1500); tone(330 * k, 0.14, 'square', 0.07, 880 * k); },   // 굴러라 농부 쿠션 (튕긴 수만큼 높게)
    // 굴러라 농부 당기기: 힘 칸이 오를 때 고무줄 '끽' (칸마다 높게), 쏠 때 '휙' (센 칸일수록 크고 낮게)
    tension(n) { const f = [0, 300, 420, 600][n] || 300; tone(f, 0.05, 'square', 0.05, f * 1.25); noise(0.03, 0.08, 'bandpass', 1800 + n * 500); },
    launch(n) { noise(0.12 + n * 0.05, 0.1 + n * 0.08, 'bandpass', 1400 - n * 250); tone(220 + n * 40, 0.12, 'triangle', 0.04 + n * 0.025, 520 + n * 160); },
    ting() { tone(1568, 0.14, 'triangle', 0.09, 2093); tone(2637, 0.1, 'sine', 0.04, null, 0.03); },   // 수정 범퍼
    coin() { tone(1318, 0.05, 'square', 0.045); tone(1760, 0.08, 'square', 0.045, null, 0.05); },
    whiff() { noise(0.14, 0.12, 'highpass', 1800); tone(220, 0.12, 'triangle', 0.06, 110); },
    hurt() { tone(180, 0.28, 'sawtooth', 0.14, 50); noise(0.2, 0.25, 'lowpass', 700); },
    jump() { tone(320, 0.16, 'square', 0.05, 760); },
    boom() { noise(0.55, 0.55, 'lowpass', 500); tone(110, 0.45, 'sine', 0.45, 35); },
    zap() { noise(0.18, 0.25, 'highpass', 3000); tone(900, 0.12, 'sawtooth', 0.05, 300); },
    wind() { noise(0.35, 0.18, 'bandpass', 600); },
    fever() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'square', 0.08, null, i * 0.07)); },
    harvest() { [784, 988, 1318].forEach((f, i) => tone(f, 0.1, 'triangle', 0.1, null, i * 0.06)); },
    milestone() { [659, 784, 988].forEach((f, i) => tone(f, 0.09, 'square', 0.06, null, i * 0.05)); },
    newEnemy() { tone(440, 0.08, 'square', 0.05, null, 0); tone(660, 0.1, 'square', 0.05, null, 0.08); },
    gameover() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, null, i * 0.16)); },
    // 판이 차려질 때 몬스터가 하나씩 내려앉으며 '뽁'
    pop() { tone(520, 0.06, 'sine', 0.16, 300); noise(0.03, 0.05, 'lowpass', 900); },
    // 단추를 눌렀을 때: 나무 단추를 톡
    click() { tone(880, 0.045, 'triangle', 0.1, 620); noise(0.025, 0.09, 'highpass', 2600); },
    // 두목 등장: 낮은 북 두 번 "두-둥"
    bossWarn() {
      [0, 0.3].forEach(d => { tone(68, 0.42, 'sine', 0.55, 40, d); noise(0.22, 0.45, 'lowpass', 240, d); tone(136, 0.18, 'triangle', 0.12, 70, d); });
    },
    // 두목이 쿵 내려앉을 때: 단조 금관 같은 찌르기 + 쨍
    bossStab() {
      [196, 233, 294].forEach(f => { tone(f, 0.55, 'sawtooth', 0.06, f * 0.97); tone(f * 2, 0.35, 'square', 0.025); });
      noise(0.6, 0.3, 'highpass', 4200);
    },
  };

  const api = {
    init, setMuted, isMuted: () => muted,
    context: () => ctx,                       // 같은 AudioContext 로 배경 음악을 튼다 (init 뒤)
    onMute: f => muteListeners.push(f),
    setLevels(o) { Object.assign(levels, o); },
    fxCount: () => fxCount,                   // 효과음을 낸 횟수 (단추 소리가 겹치지 않게 보는 데 쓴다)
  };
  for (const [k, f] of Object.entries(fx)) {
    api[k] = function (...a) {
      fxCount++;
      boost = Math.pow(10, (levels[k] || 0) / 20);
      try { return f.apply(this, a); } finally { boost = 1; }
    };
  }
  return api;
})();
