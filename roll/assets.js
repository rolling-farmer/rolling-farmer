// 굴러라 농부 — 에셋 목록, 로더, 팔레트 틴트 (../assets 의 원본을 그대로 사용)
window.G = window.G || {};

(function () {
  const SS = '../assets/sunnyside/Sunnyside_World_ASSET_PACK_V2.1/Sunnyside_World_Assets/';
  const VX = '../assets/vfx/Spritesheets/';
  const CHAR_FW = 96, CHAR_FH = 64, CHAR_AX = 48, CHAR_AY = 39;

  const HUMAN_ANIMS = { idle: ['IDLE', 'idle', 9], roll: ['ROLL', 'roll', 10], death: ['DEATH', 'death', 13], hurt: ['HURT', 'hurt', 8] };
  const HAIRS = ['shorthair', 'longhair', 'curlyhair', 'bowlhair', 'mophair', 'spikeyhair'];
  const GOBLIN_ANIMS = { idle: 'spr_idle_strip9', walk: 'spr_walk_strip8', hurt: 'spr_hurt_strip8', death: 'spr_death_strip13' };
  const SKELETON_ANIMS = { idle: 'skeleton_idle_strip6', walk: 'skeleton_walk_strip8', hurt: 'skeleton_hurt_strip7', death: 'skeleton_death_strip10' };

  const VFX_LIST = [
    'Hit Sparks/Hit Spark', 'Hit Sparks/Heavy Hit', 'Hit Sparks/Critical Star', 'Hit Sparks/Punch Impact',
    'Hit Sparks/Fire Hit', 'Hit Sparks/Pierce Spark', 'Hit Sparks/Blunt Thud',
    'Explosions/Big Boom', 'Explosions/Blast', 'Explosions/Shockwave', 'Explosions/Small Pop',
    'Lightning/Bolt Strike', 'Lightning/Chain Lightning', 'Lightning/Thunder Impact',
    'Fire/Fire Puff', 'Projectiles/Magic Missile', 'Magic/Wind Gust', 'Magic/Buff Up', 'Magic/Water Splash',
    'Smoke and Dust/Smoke Puff', 'Smoke and Dust/Dust Cloud', 'Smoke and Dust/Landing Dust', 'Smoke and Dust/Dirt Kick',
    'Pickups and UI/Coin Sparkle', 'Pickups and UI/Star Burst', 'Pickups and UI/Level Up', 'Pickups and UI/Item Glow',
    'Ambient/Rain', 'Ambient/Bubbles',
  ];

  const manifest = {};
  manifest.tiles = SS + 'Tileset/spr_tileset_sunnysideworld_16px.png';
  for (const [anim, [dir, name, n]] of Object.entries(HUMAN_ANIMS))
    for (const layer of ['base', 'tools', ...HAIRS])
      manifest[`human.${layer}.${anim}`] = `${SS}Characters/Human/${dir}/${layer}_${name}_strip${n}.png`;
  for (const [a, f] of Object.entries(GOBLIN_ANIMS)) manifest[`goblin.${a}`] = `${SS}Characters/Goblin/PNG/${f}.png`;
  for (const [a, f] of Object.entries(SKELETON_ANIMS)) manifest[`skeleton.${a}`] = `${SS}Characters/Skeleton/PNG/${f}.png`;
  for (const v of VFX_LIST) manifest[`vfx.${v}`] = `${VX}${v}.png`;
  for (const c of Object.keys(G.CROPS)) for (let i = 0; i <= 5; i++) manifest[`crop.${c}.${i}`] = `${SS}Elements/Crops/${c}_0${i}.png`;
  manifest.soil = SS + 'Elements/Crops/soil_01.png';
  manifest.glint = SS + 'Elements/VFX/Glint/spr_deco_glint_01_strip6.png';
  manifest['icon.alert'] = SS + 'UI/expression_alerted.png';

  const img = {};
  const sheets = { goblin: {}, skeleton: {} };
  const TINTS = { blue: ['#2a7bff', 'hue'], gold: ['#ffd23a', 'multiply'] };

  function tint(src, color, mode) {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = mode;
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(src, 0, 0);
    return c;
  }

  function buildDerived() {
    for (const [name, anims] of [['goblin', GOBLIN_ANIMS], ['skeleton', SKELETON_ANIMS]]) {
      sheets[name].none = {};
      for (const a of Object.keys(anims)) {
        const im = img[`${name}.${a}`];
        sheets[name].none[a] = { img: im, n: Math.round(im.width / CHAR_FW) };
      }
      for (const [t, [color, mode]] of Object.entries(TINTS)) {
        sheets[name][t] = {};
        for (const a of Object.keys(anims)) {
          const b = sheets[name].none[a];
          sheets[name][t][a] = { img: tint(b.img, color, mode), n: b.n };
        }
      }
    }
  }

  function load(onProgress) {
    const keys = Object.keys(manifest);
    let done = 0;
    return Promise.all(keys.map(k => new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => { img[k] = im; done++; onProgress && onProgress(done / keys.length); resolve(); };
      im.onerror = () => reject(new Error('에셋을 불러오지 못했어요: ' + manifest[k]));
      im.src = encodeURI(manifest[k]);
    }))).then(buildDerived);
  }

  const humanFrames = anim => Math.round(img[`human.base.${anim}`].width / CHAR_FW);
  const vfx = name => { const im = img[`vfx.${name}`]; return { img: im, n: Math.round(im.width / 32) }; };

  G.Assets = { load, img, sheets, vfx, humanFrames, HAIRS, CHAR_FW, CHAR_FH, CHAR_AX, CHAR_AY };
})();
