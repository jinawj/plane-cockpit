/* 무전 음성 파일 만들기. 문구를 바꿨을 때만 다시 돌린다.
   빈 폴더에서 `npm i kokoro-js`를 한 뒤: node scripts/voices.mjs <그 폴더>
   기내방송(한국어)은 Supertonic 3로 만든다. 모델의 onnx, voice_styles와 공식 예제 helper.js를 한 폴더에 두고
   그 폴더를 둘째 인자로 준다: node scripts/voices.mjs <kokoro 폴더> <supertonic 폴더>. 모델은 저장소에 넣지 않는다
   개발 서버가 5173이 아니면 환경 변수 DEV에 주소를 적는다
   크롬(환경 변수 CHROME)으로 AAC로 줄여 public/voice에 넣고 목록 list.js를 만든다. 이미 있는 문구는 건너뛴다 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { aac, secs } from './aac.mjs';
import { voiceLines } from './voice-lines.mjs';
import { odd, shape } from './tone.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('kokoro-js를 깐 폴더를 적어 주세요');
const OUT = new URL('../public/voice/', import.meta.url);
mkdirSync(OUT, { recursive: true });
// 말하는 쪽: 목소리, 빠르기
const WHO = {
  '나(조종사)': ['am_michael', 1.08],
  '동료 조종사': ['am_puck', 1.05],
  '객실 승무원': ['af_heart', 1.02],
  '허가 전달': ['bf_emma', 1.1],
  '계류장 관제': ['am_fenrir', 1.1],
  '지상 관제': ['af_bella', 1.1],
  관제탑: ['bm_george', 1.12],
  '출발 관제': ['af_sarah', 1.12],
  '인천 관제소': ['am_eric', 1.12],
  '접근 관제': ['bm_fable', 1.12],
  CALL: ['am_puck', 1.1],
  '기내방송(객실 승무원)': ['ko:F2', 0.94],
  '기내방송(기장)': ['am_michael', 1],
  // 비행기 음성: 높낮이가 가장 고른 목소리를 고르고, 아래 TUNE과 tin()으로 더 또렷하고 기계답게 만든다
  AIR: ['am_onyx', 1.08],
};
// 기내방송 말투(tone.mjs의 shape). 사용자가 고른 목소리 높이에 맞추고, 쉼표에서만 살짝 올린다
const TONE = {
  '기내방송(객실 승무원)': { hz: 228, wide: 0.85, top: 3.5, mid: 1, end: -2.5, hold: 1.2, gap: 0.32, stop: 0.5 },
};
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
  const [v, sp] = WHO[who],
    say = speak(en);
  return {
    who,
    en,
    v,
    sp,
    say,
    f:
      createHash('sha1')
        .update(v + sp + say + (TONE[who] ? JSON.stringify(TONE[who]) : ''))
        .digest('hex')
        .slice(0, 10) + '.aac',
  };
});
const todo = lines.filter((l) => !existsSync(new URL(l.f, OUT)));
if (todo.length) {
  const ko = (l) => l.v.startsWith('ko:');
  let tts, st3;
  if (todo.some((l) => !ko(l))) {
    const req = createRequire(pathToFileURL(dir + '/package.json'));
    const { KokoroTTS } = await import(pathToFileURL(req.resolve('kokoro-js')));
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  }
  if (todo.some(ko)) {
    const d = process.argv[3];
    if (!d) throw new Error('기내방송을 만들려면 supertonic 폴더를 둘째 인자로 적어 주세요');
    const h = await import(pathToFileURL(d + '/helper.js'));
    const m = await h.loadTextToSpeech(d + '/onnx');
    const one = async (l, say, steps) => {
      const r = await m.call(say, 'ko', h.loadVoiceStyle([`${d}/voice_styles/${l.v.slice(3)}.json`]), steps, l.sp);
      return Float32Array.from(r.wav.slice(0, Math.floor(m.sampleRate * r.duration[0])));
    };
    // 말투를 입힐 때는 만들 때마다 억양이 달라지므로, 엉뚱하게 올라간 곳이 없는 것이 나올 때까지 여섯 번까지 만든다
    const toned = async (l, say) => {
      let best;
      for (let n = 0; n < 6 && !(best?.q.bad < 0.25); n++) {
        const y = shape(await one(l, say, 12), m.sampleRate, say, TONE[l.who]),
          q = y && odd(y, m.sampleRate, say);
        if (q && (!best || q.bad < best.q.bad)) best = { y, q };
        if (!y && n > 1 && !best) break;
      }
      if (best) console.log('  억양', JSON.stringify(best.q));
      return best?.y;
    };
    st3 = async (l) => {
      let w;
      if (!TONE[l.who]) w = await one(l, l.say, 8);
      else if (!(w = await toned(l, l.say))) {
        // 쉼표에서 쉬지 않고 붙여 읽으면 나눠 만들어 잇는다
        const o = [];
        for (const s of l.say.match(/[^,.]+[,.]/g)) {
          const y = await toned(l, s.trim());
          if (!y) throw new Error('억양을 재지 못함: ' + s);
          const on = (q) => Math.abs(q) > 0.012;
          o.push(...y.slice(Math.max(0, y.findIndex(on) - 900), y.findLastIndex(on) + 1800));
          o.push(...new Float32Array(Math.round(m.sampleRate * 0.16)));
        }
        w = Float32Array.from(o);
      }
      // 아래에서 두 배로 늘리므로 24kHz로 맞춘다. 천장 스피커 소리라 높은 소리는 필요 없다
      const k = m.sampleRate / 24000,
        x = new Float32Array(Math.floor(w.length / k) - 2);
      for (let j = 0; j < x.length; j++) {
        // 그 칸에 드는 값을 고르게 섞어 꺾임 잡음을 막는다
        let a = 0;
        for (let q = 0; q < 4; q++) {
          const t = (j + q / 4) * k,
            i = Math.floor(t);
          a += w[i] + (w[i + 1] - w[i]) * (t - i);
        }
        x[j] = a / 4;
      }
      return { audio: x, sampling_rate: 24000 };
    };
  }
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage();
  await p.goto((process.env.DEV || 'http://localhost:5173') + '/favicon.ico').catch(() => {});
  for (const [i, l] of todo.entries()) {
    const a = ko(l) ? await st3(l) : await tts.generate(l.say, { voice: l.v, speed: l.sp });
    let x = a.audio,
      s = 0,
      e = x.length - 1;
    while (s < e && Math.abs(x[s]) < 0.012) s++;
    while (e > s && Math.abs(x[e]) < 0.012) e--;
    x = x.slice(Math.max(0, s - 700), Math.min(x.length, e + 2400));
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
    x = x.map((y) => Math.tanh(y * k * 1.1));
    // 크롬의 AAC는 44.1/48kHz만 받는다. 24kHz를 두 배로 늘린다
    const sr = a.sampling_rate * 2,
      y = new Float32Array(x.length * 2);
    for (let j = 0; j < x.length; j++) {
      y[j * 2] = x[j];
      y[j * 2 + 1] = (x[j] + (x[j + 1] ?? 0)) / 2;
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
