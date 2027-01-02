/* 무전 음성 파일 만들기. 문구를 바꿨을 때만 다시 돌린다.
   빈 폴더에서 `npm i kokoro-js`를 한 뒤: node scripts/voices.mjs <그 폴더>
   기내방송(한국어)은 먼저 scripts/cabin-voice.py(VoxCPM2)로 WAV를 만들고 그 결과 폴더를 둘째 인자로 준다:
   node scripts/voices.mjs <kokoro 폴더> <WAV 폴더>. 기내방송만 바꿨으면 첫째 인자는 아무 폴더나 된다. 모델은 저장소에 넣지 않는다
   개발 서버가 5173이 아니면 환경 변수 DEV에 주소를 적는다
   크롬(환경 변수 CHROME)으로 AAC로 줄여 public/voice에 넣고 목록 list.js를 만든다. 이미 있는 문구는 건너뛴다 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { aac, secs } from './aac.mjs';
import { voiceLines } from './voice-lines.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('kokoro-js를 깐 폴더를 적어 주세요');
const OUT = new URL('../public/voice/', import.meta.url);
mkdirSync(OUT, { recursive: true });
// 말하는 쪽: 목소리, 빠르기
const WHO = {
  '나(조종사)': ['am_michael', 1.08],
  부기장: ['am_puck', 1.05],
  '객실 승무원': ['af_heart', 1.02],
  '허가 전달': ['bf_emma', 1.1],
  '계류장 관제': ['am_fenrir', 1.1],
  '지상 관제': ['af_bella', 1.1],
  관제탑: ['bm_george', 1.12],
  '출발 관제': ['af_sarah', 1.12],
  '인천 관제소': ['am_eric', 1.12],
  '접근 관제': ['bm_fable', 1.12],
  '지상 직원': ['am_liam', 1.08],
  '공항 정보 방송(ATIS)': ['af_aoede', 1.1],
  CALL: ['am_puck', 1.1],
  '기내방송(객실 승무원)': ['cabin', 1],
  '기내방송(기장)': ['am_michael', 1],
  // 비행기 음성: 높낮이가 가장 고른 목소리를 고르고, 아래 TUNE과 tin()으로 더 또렷하고 기계답게 만든다
  AIR: ['am_onyx', 1.08],
};
// 다른 비행기: 호출부호마다 목소리를 하나씩 정해 둔다. 한 비행기는 늘 같은 사람이 말한다
const OTHERS = ['am_adam', 'bm_daniel', 'am_echo', 'bm_lewis', 'af_kore', 'bf_isabella', 'af_nova'];
const voiceOf = (who, en) => {
  if (who !== '다른 비행기') return WHO[who];
  const [, a, n] = en.match(/([A-Z]{4,6}) (\d{3})/);
  return [OTHERS[(a.charCodeAt(0) + +n) % OTHERS.length], 1.13];
};
// 숫자를 한 자리씩 읽는다
const DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const CSN = { HANBIT: 'Hahn-bit', NARAE: 'Nah-ray', MIRU: 'Mee-roo', SORA: 'Soh-rah' };
// 빨리 틀어 목소리 높이를 올린다. 사용자 녹음에서 잰 목소리(약 115Hz)에 맞춘 값
const TUNE = { AIR: 1.17 };
// 비행기 스피커처럼: 낮은 소리를 덜고, 3kHz 둘레를 세우고, 크기를 고르게 눌러 잔떨림을 없앤다
function tin(x, sr) {
  const bq = (type, f, q, db = 0) => {
    const w = (2 * Math.PI * f) / sr,
      c = Math.cos(w),
      al = Math.sin(w) / (2 * q),
      A = 10 ** (db / 40);
    const [b0, b1, b2, a0, a1, a2] = {
      hp: [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al],
      lp: [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al],
      pk: [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A],
    }[type];
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    x = x.map((v) => {
      const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      ((x2 = x1), (x1 = v), (y2 = y1), (y1 = y));
      return y;
    });
  };
  bq('hp', 180, 0.7);
  bq('pk', 2700, 0.9, 7);
  bq('lp', 5200, 0.7);
  const mx = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  let e = 0;
  return x.map((v) => {
    const a = Math.abs(v) / mx;
    e += (a - e) * (a > e ? 0.02 : 0.0012);
    return (v / mx) * Math.max(e, 0.06) ** -0.45;
  });
}
// 화면 글을 소리 나는 대로
const speak = (t) =>
  t
    .replace(/GARAM 320/g, 'Gah-rahm three two zero')
    .replace(
      /\b(HANBIT|NARAE|MIRU|SORA) (\d)(\d)(\d)/g,
      (_, a, ...d) =>
        `${CSN[a]} ${d
          .slice(0, 3)
          .map((x) => DIG[x])
          .join(' ')}`,
    )
    .replace(/\bDALSU\b/g, 'Dahl-soo')
    .replace(/\bMANGI\b/g, 'Mahn-ghee')
    .replace(/\bAPU\b/g, 'A P U')
    .replace(/Jeju/g, 'Jeh-joo')
    .replace(/Gimpo/g, 'Gim-po')
    .replace(/Incheon/g, 'In-chun')
    .replace(/\bDOTOL\b/g, 'Doh-tol')
    .replace(/\bYUMIN\b/g, 'Yoo-min')
    .replace(/\bILS\b/g, 'I L S')
    .replace(/^V 1$/, 'V one!')
    .replace(/decel/, 'dee-sell')
    .replace(/^Retard$/, 'Ree-tard.')
    .replace(/\bT CAS\b/g, 'Tee-cass')
    .replace(/\bADIRS\b/g, 'Ay-deers')
    .replace(/\bECAM\b/g, 'Ee-cam')
    .replace(/\bBULTI\b/g, 'Bool-tee')
    .replace(/([a-z])$/, '$1.');
const lines = voiceLines().map(([who, en]) => {
  const [v, sp] = voiceOf(who, en),
    say = speak(en);
  return {
    who,
    en,
    v,
    sp,
    say,
    f:
      createHash('sha1')
        .update(v + sp + say)
        .digest('hex')
        .slice(0, 10) + '.aac',
  };
});
const todo = lines.filter((l) => !existsSync(new URL(l.f, OUT)));
if (todo.length) {
  const ko = (l) => l.v === 'cabin';
  let tts;
  if (todo.some((l) => !ko(l))) {
    const req = createRequire(pathToFileURL(dir + '/package.json'));
    const { KokoroTTS } = await import(pathToFileURL(req.resolve('kokoro-js')));
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  }
  // cabin-voice.py가 만든 48kHz 16비트 WAV
  const cabin = (l) => {
    if (!process.argv[3]) throw new Error('cabin-voice.py의 결과 폴더를 둘째 인자로 적어 주세요');
    const w = readFileSync(`${process.argv[3]}/${createHash('sha1').update(l.en).digest('hex').slice(0, 10)}.wav`),
      at = w.indexOf('data', 12, 'latin1') + 8,
      sr = w.readUInt32LE(24);
    if (w.readUInt16LE(34) !== 16 || sr !== 48000) throw new Error('48kHz 16비트 WAV가 아님: ' + l.en);
    const x = new Float32Array(Math.min(w.length - at, w.readUInt32LE(at - 4)) >> 1);
    for (let j = 0; j < x.length; j++) x[j] = w.readInt16LE(at + j * 2) / 32768;
    return { audio: x, sampling_rate: sr };
  };
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage();
  await p.goto((process.env.DEV || 'http://localhost:5173') + '/favicon.ico').catch(() => {});
  for (const [i, l] of todo.entries()) {
    const a = ko(l) ? cabin(l) : await tts.generate(l.say, { voice: l.v, speed: l.sp });
    let x = a.audio,
      s = 0,
      e = x.length - 1;
    while (s < e && Math.abs(x[s]) < 0.012) s++;
    while (e > s && Math.abs(x[e]) < 0.012) e--;
    const u = a.sampling_rate / 24000;
    x = x.slice(Math.max(0, s - 700 * u), Math.min(x.length, e + 2400 * u));
    const up = TUNE[l.who];
    if (up) {
      const z = new Float32Array(Math.floor((x.length - 1) / up));
      for (let j = 0; j < z.length; j++) {
        const t = j * up,
          q = Math.floor(t);
        z[j] = x[q] + (x[q + 1] - x[q]) * (t - q);
      }
      x = tin(z, a.sampling_rate);
    }
    const rms = Math.sqrt(x.reduce((q, y) => q + y * y, 0) / x.length),
      k = 0.13 / rms;
    let y, sr;
    if (ko(l)) {
      // 기내방송은 갈라지지 않게 눌러 담지 않고 크기만 맞춘다. 표본 수도 그대로 쓴다
      const g = Math.min(k, 0.97 / x.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
      y = x.map((v) => v * g);
      sr = a.sampling_rate;
    } else {
      x = x.map((y) => Math.tanh(y * k * 1.1));
      // 크롬의 AAC는 44.1/48kHz만 받는다. 24kHz를 두 배로 늘린다
      sr = a.sampling_rate * 2;
      y = new Float32Array(x.length * 2);
      for (let j = 0; j < x.length; j++) {
        y[j * 2] = x[j];
        y[j * 2 + 1] = (x[j] + (x[j + 1] ?? 0)) / 2;
      }
    }
    const out = await aac(p, y, sr);
    writeFileSync(new URL(l.f, OUT), out);
    console.log(
      `${i + 1}/${todo.length} ${(x.length / a.sampling_rate).toFixed(1)}초 ${(out.length / 1024) | 0}KB ${l.v} ${l.say}`,
    );
  }
  await b.close();
}
const keep = new Set(lines.map((l) => l.f));
for (const f of readdirSync(OUT)) if (f.endsWith('.aac') && !keep.has(f)) rmSync(new URL(f, OUT));
writeFileSync(
  new URL('list.js', OUT),
  '/* scripts/voices.mjs가 만든 목록: 말하는 쪽|문구 → [파일, 길이(초)] */\nconst VOX = ' +
    JSON.stringify(
      Object.fromEntries(lines.map((l) => [l.who + '|' + l.en, [l.f, secs(new URL(l.f, OUT))]])),
      null,
      2,
    ) +
    ';\n',
);
console.log('끝', lines.length);
