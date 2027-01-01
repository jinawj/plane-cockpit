/* 무전 음성 파일 만들기. 문구를 바꿨을 때만 다시 돌린다.
   빈 폴더에서 `npm i kokoro-js`를 한 뒤: node scripts/voices.mjs <그 폴더>
   크롬(환경 변수 CHROME)으로 AAC로 줄여 public/voice에 넣고 목록 list.js를 만든다. 이미 있는 문구는 건너뛴다 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { voiceLines } from './voice-lines.mjs';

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
  '접근 관제': ['bm_fable', 1.12],
  CALL: ['am_puck', 1.1],
};
// 화면 글을 소리 나는 대로
const speak = (t) =>
  t
    .replace(/GARAM 320/g, 'Gah-rahm three two zero')
    .replace(/Jeju/g, 'Jeh-joo')
    .replace(/Gimpo/g, 'Gim-po')
    .replace(/\bILS\b/g, 'I L S')
    .replace(/^V 1$/, 'V one!')
    .replace(/decel/, 'dee-sell')
    .replace(/^Retard, retard$/, 'Ree-tard. Ree-tard.')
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
        .update(v + sp + say)
        .digest('hex')
        .slice(0, 10) + '.aac',
  };
});
const todo = lines.filter((l) => !existsSync(new URL(l.f, OUT)));
if (todo.length) {
  const req = createRequire(pathToFileURL(dir + '/package.json'));
  const { KokoroTTS } = await import(pathToFileURL(req.resolve('kokoro-js')));
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage();
  await p.goto('http://localhost:5173/favicon.ico').catch(() => {});
  for (const [i, l] of todo.entries()) {
    const a = await tts.generate(l.say, { voice: l.v, speed: l.sp });
    let x = a.audio,
      s = 0,
      e = x.length - 1;
    while (s < e && Math.abs(x[s]) < 0.012) s++;
    while (e > s && Math.abs(x[e]) < 0.012) e--;
    x = x.slice(Math.max(0, s - 700), Math.min(x.length, e + 2400));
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
    const out = await p.evaluate(
      async ([s64, sr]) => {
        const f = new Float32Array(Uint8Array.from(atob(s64), (c) => c.charCodeAt(0)).buffer),
          parts = [];
        const E = new AudioEncoder({
          output: (c) => {
            const u = new Uint8Array(c.byteLength);
            c.copyTo(u);
            parts.push(...u);
          },
          error: (e) => console.error(e),
        });
        E.configure({
          codec: 'mp4a.40.2',
          sampleRate: sr,
          numberOfChannels: 1,
          bitrate: 96000,
          aac: { format: 'adts' },
        });
        E.encode(
          new AudioData({
            format: 'f32',
            sampleRate: sr,
            numberOfFrames: f.length,
            numberOfChannels: 1,
            timestamp: 0,
            data: f,
          }),
        );
        await E.flush();
        return parts;
      },
      [Buffer.from(y.buffer).toString('base64'), sr],
    );
    if (out.length < 500) throw new Error('줄이기 실패: ' + l.en);
    writeFileSync(new URL(l.f, OUT), Buffer.from(out));
    console.log(
      `${i + 1}/${todo.length} ${(x.length / a.sampling_rate).toFixed(1)}초 ${(out.length / 1024) | 0}KB ${l.v} ${l.say}`,
    );
  }
  await b.close();
}
// 길이(초): AAC 조각 하나가 1024표본
const secs = (f) => {
  const b = readFileSync(new URL(f, OUT));
  let n = 0;
  for (let i = 0; i + 7 < b.length; n++) i += ((b[i + 3] & 3) << 11) | (b[i + 4] << 3) | (b[i + 5] >> 5);
  return +((n * 1024) / 48000).toFixed(1);
};
const keep = new Set(lines.map((l) => l.f));
for (const f of readdirSync(OUT)) if (f.endsWith('.aac') && !keep.has(f)) rmSync(new URL(f, OUT));
writeFileSync(
  new URL('list.js', OUT),
  '/* scripts/voices.mjs가 만든 목록: 말하는 쪽|문구 → [파일, 길이(초)] */\nconst VOX = ' +
    JSON.stringify(Object.fromEntries(lines.map((l) => [l.who + '|' + l.en, [l.f, secs(l.f)]])), null, 2) +
    ';\n',
);
console.log('끝', lines.length);
