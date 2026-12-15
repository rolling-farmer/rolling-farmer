// Vercel 배포용 사이트 만들기: node tools/deploy/build-site.mjs  →  dist/
//
// 1. assets/ (비공개 그림 저장소 서브모듈)가 비어 있으면 ASSETS_TOKEN 으로 받아 온다.
//    Vercel 은 비공개 서브모듈을 스스로 받지 못한다. 토큰은 rolling-farmer/assets 읽기 전용(Contents: Read)이면 된다.
//    받는 커밋은 이 저장소가 가리키는 서브모듈 커밋 그대로다. 토큰은 주소·로그에 남기지 않는다.
// 2. dist/ 에는 게임(roll/), 함께 쓰는 musa/ 세 파일, 그리고 게임이 실제로 부르는 그림만 담는다.
//    Sunnyside·Pixel VFX 는 '에셋 파일 재배포 금지'라서 팩 전체를 사이트에 올리지 않는다.
//    목록은 roll/assets.js 의 manifest + roll/*.css 의 ../assets/ 주소 + 글꼴. 빠진 파일이 있으면 빌드를 멈춘다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'dist');
const ASSETS = path.join(ROOT, 'assets');
const REPO = process.env.ASSETS_GIT_URL || 'https://github.com/rolling-farmer/assets.git';

function git(args, opts = {}) {
  return execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], ...opts }).toString().trim();
}

function fetchAssets() {
  if (fs.existsSync(path.join(ASSETS, 'sunnyside'))) { console.log('assets/: 이미 있음'); return; }
  const token = process.env.ASSETS_TOKEN;
  if (!token && !process.env.ASSETS_GIT_URL) {
    throw new Error('assets/ 가 비어 있어요. Vercel 환경 변수 ASSETS_TOKEN (rolling-farmer/assets 읽기 전용 토큰)을 넣어 주세요.');
  }
  let rev = 'main';
  try { rev = git(['ls-tree', 'HEAD', 'assets']).split(/\s+/)[2] || 'main'; } catch { /* .git 이 없으면 main */ }
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  if (token) {
    const basic = Buffer.from('x-access-token:' + token).toString('base64');
    Object.assign(env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader', GIT_CONFIG_VALUE_0: 'AUTHORIZATION: basic ' + basic });
  }
  fs.rmSync(ASSETS, { recursive: true, force: true });
  fs.mkdirSync(ASSETS, { recursive: true });
  const run = args => execFileSync('git', args, { cwd: ASSETS, env, stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    run(['init', '-q']);
    run(['fetch', '-q', '--depth', '1', REPO, rev]);
    run(['checkout', '-q', 'FETCH_HEAD']);
  } catch (e) {
    const msg = String(e.stderr || '').split(token || '\u0000').join('***').trim();
    throw new Error(`그림 저장소를 받지 못했어요 (${rev.slice(0, 7)}). 토큰 권한·만료를 확인해 주세요.\n${msg}`);
  }
  console.log(`assets/: ${rev.slice(0, 7)} 받음`);
}

function usedAssets() {
  // 게임과 같은 순서로 config.js → assets.js 를 돌려 manifest 를 얻는다 (둘 다 처음 실행 때 화면을 건드리지 않는다)
  const ctx = { console };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['config.js', 'assets.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'roll', f), 'utf8'), ctx, { filename: f });
  const urls = new Set(Object.values(ctx.G.Assets.manifest));
  for (const f of fs.readdirSync(path.join(ROOT, 'roll')).filter(f => f.endsWith('.css'))) {
    for (const m of fs.readFileSync(path.join(ROOT, 'roll', f), 'utf8').matchAll(/\.\.\/assets\/[^'")]+/g)) urls.add(m[0]);
  }
  const files = [...urls].map(u => {
    if (!u.startsWith('../assets/')) throw new Error('assets/ 밖의 주소: ' + u);
    return decodeURI(u.slice('../'.length));
  });
  files.push('assets/fonts/galmuri/LICENSE.txt');
  return [...new Set(files)].sort();
}

function copy(rel) {
  const from = path.join(ROOT, rel), to = path.join(OUT, rel);
  if (!fs.existsSync(from)) throw new Error('파일이 없어요: ' + rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
}

fetchAssets();
fs.rmSync(OUT, { recursive: true, force: true });
for (const rel of ['index.html', 'roll', 'musa/audio.js', 'musa/rng.js', 'musa/style.css']) copy(rel);
const art = usedAssets();
for (const rel of art) copy(rel);
const bytes = dir => fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter(d => d.isFile())
  .reduce((n, d) => n + fs.statSync(path.join(d.parentPath ?? d.path, d.name)).size, 0);
console.log(`dist/: 그림·글꼴 ${art.length}개, 모두 ${(bytes(OUT) / 1048576).toFixed(1)}MB`);
