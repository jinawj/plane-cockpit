// 직접 녹음한 PTU 소리를 사이트에 넣는다(합성 소리 대신 나온다)
//   node scripts/ptu.mjs "녹음 파일" 시작초 끝초 반복시작초
//   node scripts/ptu.mjs off      → 합성 소리로 되돌린다
// 시각은 모두 녹음 파일에서 잰 것이다. 반복시작초는 처음 긴 소리가 끝나고 '웅 웅'이 시작되는 때
// 잘라 내고, 낮은 객실 소음을 줄이고, 크기를 합성 소리에 맞춰 새 WAV로 쓴다. 그래서 파일에 든 위치·날짜 정보는 남지 않는다
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const at = (p) => fileURLToPath(new URL('../public/' + p, import.meta.url));
// 켜고 끄는 값은 sound.js의 PTUW.rec 하나다
const setRec = (v) => {
  const s = readFileSync(at('js/sound.js'), 'utf8'),
    n = s.replace(/^( {2}rec: )[\d.]+/m, `$1${v}`);
  if (!/^ {2}rec: [\d.]+/m.test(s)) throw new Error('sound.js에서 PTUW.rec를 찾지 못했습니다');
  writeFileSync(at('js/sound.js'), n);
};
const stop = (m) => {
  console.error(m);
  process.exit(1);
};
const [file, ...times] = process.argv.slice(2);
if (!file) stop('쓰는 법: node scripts/ptu.mjs "녹음 파일" 시작초 끝초 반복시작초');
if (file === 'off') {
  setRec(0);
  console.log('합성 소리로 되돌렸습니다.');
  process.exit(0);
}
if (!existsSync(file)) stop('파일이 없습니다: ' + file);
const nums = times.map(Number);
if (nums.some((n) => !(n >= 0))) stop('시각은 초 단위 숫자로 적어 주세요. 예: 3.5');

const server = await serve(5197, '127.0.0.1');
const exe = process.env.CHROME;
// m4a를 읽으려면 내려받은 크로미움이 아니라 깔려 있는 크롬이 필요하다
const browser = await chromium.launch(exe ? { executablePath: exe } : { channel: 'chrome' });
let r;
try {
  const page = await browser.newPage();
  await page.route('**/__rec', (q) => q.fulfill({ body: readFileSync(file), contentType: 'application/octet-stream' }));
  await page.goto('http://127.0.0.1:5197/', { waitUntil: 'load' });
  r = await page.evaluate(async ([from = 0, to, loop]) => {
    const SR = 24000;
    let b;
    try {
      b = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await (await fetch('/__rec')).arrayBuffer());
    } catch {
      return { bad: '소리로 읽을 수 없는 파일입니다. m4a, mp3, wav를 써 주세요.' };
    }
    to = Math.min(to ?? b.duration, b.duration);
    loop ??= from + (to - from) * 0.4;
    if (to - from < 1 || to - from > 30)
      return { bad: `쓸 부분은 1~30초여야 합니다(파일 길이 ${b.duration.toFixed(1)}초).` };
    if (loop < from + 0.1 || loop > to - 0.3) return { bad: '반복시작초는 시작초와 끝초 사이여야 합니다.' };
    const n = Math.round((to - from) * SR),
      oc = new OfflineAudioContext(1, n, SR),
      s = oc.createBufferSource(),
      h = oc.createBiquadFilter();
    s.buffer = b;
    h.type = 'highpass';
    h.frequency.value = 150;
    s.connect(h).connect(oc.destination);
    s.start(0, from);
    const y = (await oc.startRendering()).getChannelData(0),
      L = Math.round((loop - from) * SR),
      rms = (a) => Math.sqrt(a.reduce((p, v) => p + v * v, 0) / a.length);
    if (rms(y) < 1e-5) return { bad: '고른 부분에 소리가 거의 없습니다.' };
    // 합성 소리를 같은 식으로 이어 붙였을 때의 크기(긴 소리 3.3초 + '웅' 12번)
    const a = ptuWave(SR, 1),
      w = new Float32Array(Math.round((PTUW.L + 0.12 + 12 * PTUW.D + 0.1) * SR));
    w.set(a);
    for (let k = 0; k < 12; k++) {
      const o = Math.round((PTUW.L + 0.12 + k * PTUW.D) * SR);
      ptuWave(SR).forEach((v, i) => o + i < w.length && (w[o + i] += v));
    }
    const want = rms(w),
      peak = y.reduce((p, v) => Math.max(p, Math.abs(v)), 0),
      g = Math.min(want / rms(y), 0.97 / peak);
    // 끝에서 반복 시작점으로 돌아갈 때 툭 끊기지 않게 겹쳐 섞는다
    const X = Math.min(L, Math.round(0.08 * SR)),
      o = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      let v = y[i];
      const k = (i - (n - X)) / X;
      if (k >= 0) v = v * (1 - k) + y[L - X + i - (n - X)] * k;
      o[i] = Math.round(v * g * Math.min(1, i / (0.03 * SR)) * 32767);
    }
    const u = new Uint8Array(o.buffer);
    let t = '';
    for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192));
    return {
      data: btoa(t),
      sec: n / SR,
      loop: L / SR,
      db: 20 * Math.log10(g),
      low: 20 * Math.log10((rms(y) * g) / want),
    };
  }, nums);
} finally {
  await browser.close();
  server.close();
}
if (r.bad) stop(r.bad);
const d = Buffer.from(r.data, 'base64'),
  head = Buffer.alloc(44);
head.write('RIFF', 0);
head.writeUInt32LE(36 + d.length, 4);
head.write('WAVEfmt ', 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(1, 22);
head.writeUInt32LE(24000, 24);
head.writeUInt32LE(48000, 28);
head.writeUInt16LE(2, 32);
head.writeUInt16LE(16, 34);
head.write('data', 36);
head.writeUInt32LE(d.length, 40);
mkdirSync(at('sound'), { recursive: true });
writeFileSync(at('sound/ptu.wav'), Buffer.concat([head, d]));
setRec(Number(r.loop.toFixed(3)));
console.log(
  `넣었습니다: ${r.sec.toFixed(1)}초, ${r.loop.toFixed(1)}초 지점부터 반복, 크기 ${r.db > 0 ? '+' : ''}${r.db.toFixed(1)} dB`,
);
if (r.low < -1) console.log(`녹음에 튀는 소리가 있어 합성보다 ${(-r.low).toFixed(1)} dB 작습니다.`);
process.exit(0);
