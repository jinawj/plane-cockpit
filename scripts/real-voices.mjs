/* 사용자가 준 콕핏 음성 녹음을 말마다 잘라 public/voice/real에 넣는다.
   권리자가 따로 있는 녹음이라 이 폴더는 .gitignore에 있고 공개 사이트에는 올라가지 않는다. 개발 서버(npm run dev)로 열 때만 나온다.
   크롬이 필요하다: CHROME=크롬경로 node scripts/real-voices.mjs <녹음 파일>
   자른 것은 http://localhost:5173/voice/real/ 에서 하나씩 들어 볼 수 있다 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { aac, secs } from './aac.mjs';
import { serve } from './serve.mjs';

/* [파일 이름, 시작(초), 끝(초), 말, 뜻, 사이트에서 쓰는 문구(없으면 보관만)]
   시각은 음량을 20ms 단위로 재서 정했고, 말은 원본 영상의 자동 자막과 맞췄다 */
export const CUTS = [
  ['2500', 28.3, 29.56, 'Two thousand five hundred', '지상 2,500 ft', 1],
  ['2000', 29.64, 30.38, 'Two thousand', '지상 2,000 ft'],
  ['1000', 30.4, 31.22, 'One thousand', '지상 1,000 ft', 1],
  ['500', 31.3, 31.98, 'Five hundred', '지상 500 ft', 1],
  ['400', 32.08, 32.84, 'Four hundred', '지상 400 ft', 1],
  ['300', 32.86, 33.58, 'Three hundred', '지상 300 ft'],
  ['200', 33.6, 34.34, 'Two hundred', '지상 200 ft'],
  ['100', 34.35, 35.02, 'One hundred', '지상 100 ft', 1],
  ['hundred-above', 35.03, 35.86, 'Hundred above', '결심고도 100 ft 위', 1],
  ['90', 35.9, 36.49, 'Ninety', '지상 90 ft'],
  ['80', 36.5, 37.04, 'Eighty', '지상 80 ft'],
  ['70', 37.1, 37.84, 'Seventy', '지상 70 ft'],
  ['60', 37.88, 38.56, 'Sixty', '지상 60 ft'],
  ['50', 38.6, 39.12, 'Fifty', '지상 50 ft', 1],
  ['40', 39.16, 39.74, 'Forty', '지상 40 ft', 1],
  ['30', 39.8, 40.32, 'Thirty', '지상 30 ft', 1],
  ['20', 40.38, 40.98, 'Twenty', '지상 20 ft', 1],
  ['retard', 41.09, 41.97, 'Retard', '추력 레버를 IDLE로', 1],
  ['10', 43.94, 44.5, 'Ten', '지상 10 ft'],
  ['5', 44.54, 45.06, 'Five', '지상 5 ft'],
  ['minimum', 45.24, 45.84, 'Minimum', '결심고도', 1],
  ['v1', 7.68, 8.52, 'V one', '이륙 결심 속도(기체에 따라 있다)'],
  ['windshear', 1.63, 3.66, 'Windshear ×3', '돌풍 속에 들어감'],
  ['windshear-ahead', 3.73, 5.62, 'Windshear ahead ×2', '앞쪽에 돌풍'],
  ['go-around-windshear-ahead', 5.7, 7.62, 'Go around, windshear ahead', '앞쪽에 돌풍, 복행하라'],
  ['stall', 8.66, 10.64, 'Stall, stall + 귀뚜라미 소리', '실속 경고'],
  ['speed', 14.8, 16.8, 'Speed ×3', '속도(에너지)가 모자람, 추력을 더하라'],
  ['whoop', 17.0, 17.63, '휙휙 올라가는 음', 'Pull up 앞에 붙는 경고음'],
  ['whoop-pull-up', 19.92, 21.36, '휙휙 + Pull up', '지형 회피'],
  ['priority-right', 21.37, 22.45, 'Priority right', '오른쪽 사이드스틱이 우선'],
  ['priority-left', 22.5, 23.5, 'Priority left', '왼쪽 사이드스틱이 우선'],
  ['dual-input', 23.57, 24.11, 'Dual input', '두 스틱을 함께 움직이고 있음'],
  ['trill', 24.12, 25.24, '빠르게 떠는 음 ×3', '자동조종이 꺼질 때의 소리로 추정'],
  ['triple-click', 25.19, 25.79, '딸깍 ×3', '자동착륙 등급이 낮아질 때의 소리로 추정'],
  ['buzz', 25.79, 27.04, '버저', '객실·정비사 호출음으로 추정'],
  ['crc', 27.04, 28.27, '연속 차임', '빨간 경고'],
  ['glide-slope', 46.72, 47.64, 'Glide slope', '활공로 아래로 벗어남'],
  ['pull-up', 48.46, 49.16, 'Pull up', '당장 기수를 들어라'],
  ['terrain-ahead-pull-up', 50.04, 51.98, 'Terrain ahead, pull up', '앞쪽 지형, 당장 상승'],
  ['sink-rate', 53.16, 53.78, 'Sink rate', '너무 빨리 내려감'],
  ['terrain', 56.2, 56.76, 'Terrain', '지형 접근'],
  ['dont-sink', 59.14, 59.92, "Don't sink", '이륙 뒤 고도를 잃음'],
  ['too-low-terrain', 62.56, 63.7, 'Too low, terrain', '지형에 너무 낮음'],
  ['too-low-gear', 64.56, 65.66, 'Too low, gear', '낮은데 바퀴가 안 나옴'],
  ['too-low-flaps', 66.44, 67.48, 'Too low, flaps', '낮은데 플랩이 모자람'],
  ['terrain-ahead', 74.42, 75.5, 'Terrain ahead', '앞쪽 지형'],
  ['tone-300', 80.64, 83.9, '300 Hz 이어지는 음', '이름을 확인하지 못함'],
  ['c-chord', 83.99, 84.95, '화음(513·641·769 Hz)', '고도 이탈 경고음으로 추정'],
  ['tone-300-loud', 84.98, 85.74, '300 Hz 센 음', '이름을 확인하지 못함'],
  ['single-chime', 85.78, 86.16, '차임 한 번(1000 Hz)', '노란 주의로 추정'],
  ['triple-tone', 86.24, 87.3, '짧은 음 ×3', '이름을 확인하지 못함'],
  ['climb', 91.42, 92.0, 'Climb', 'TCAS: 올라가라'],
  ['climb-now', 94.21, 95.18, 'Climb now', 'TCAS: 지금 바로 올라가라'],
  ['descend', 95.33, 96.0, 'Descend', 'TCAS: 내려가라'],
  ['descend-now', 98.37, 99.52, 'Descend now', 'TCAS: 지금 바로 내려가라'],
  ['tcas-test-fail', 99.82, 101.84, 'TCAS system test fail', 'TCAS 자체 시험 실패'],
  ['traffic', 102.06, 103.3, 'Traffic, traffic', 'TCAS: 가까운 비행기가 있음'],
  ['clear-of-conflict', 103.35, 104.7, 'Clear of conflict', 'TCAS: 충돌 위험이 사라짐'],
];
const SR = 48000,
  N = 1024,
  HOP = 256;
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) (([re[i], re[j]] = [re[j], re[i]]), ([im[i], im[j]] = [im[j], im[i]]));
  }
  for (let l = 2; l <= n; l <<= 1) {
    const a = ((inv ? 2 : -2) * Math.PI) / l;
    for (let k = 0; k < l / 2; k++) {
      const c = Math.cos(a * k),
        s = Math.sin(a * k);
      for (let p = k; p < n; p += l) {
        const q = p + l / 2,
          r = re[q] * c - im[q] * s,
          m = re[q] * s + im[q] * c;
        re[q] = re[p] - r;
        im[q] = im[p] - m;
        re[p] += r;
        im[p] += m;
      }
    }
  }
}
const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const frame = (x, s) => {
  const re = new Float64Array(N),
    im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (x[s + i] || 0) * win[i];
  fft(re, im);
  return [re, im];
};
// 말 사이의 빈 곳에서 잰 배경 소음을 주파수마다 덜어 낸다(44.5~90초 구간에는 엔진 소리가 깔려 있다)
function clean(x, noise) {
  const y = new Float32Array(x.length);
  for (let s = -N; s < x.length; s += HOP) {
    const [re, im] = frame(x, s);
    for (let k = 0; k < N; k++) {
      const m = Math.hypot(re[k], im[k]) + 1e-12,
        g = Math.max(0.12, 1 - (1.6 * noise[k]) / m);
      re[k] *= g;
      im[k] *= g;
    }
    fft(re, im, 1);
    for (let i = 0; i < N; i++) if (s + i >= 0 && s + i < x.length) y[s + i] += (re[i] / N) * win[i] * (2 / 3);
  }
  return y;
}
const src = process.argv[2];
if (!src) throw new Error('녹음 파일을 적어 주세요');
const OUT = new URL('../public/voice/real/', import.meta.url);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const sv = await serve(0, '127.0.0.1'),
  b = await chromium.launch({ executablePath: process.env.CHROME }),
  p = await b.newPage();
await p.goto(`http://localhost:${sv.address().port}/voice/list.js`);
const raw = await p.evaluate(async (s) => {
  const a = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(
      Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer,
    ),
    l = a.getChannelData(0),
    r = a.getChannelData(a.numberOfChannels - 1),
    f = l.map((v, i) => (v + r[i]) / 2),
    u = new Uint8Array(f.buffer);
  let t = '';
  for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(t);
}, readFileSync(src).toString('base64'));
const all = new Float32Array(Uint8Array.from(Buffer.from(raw, 'base64')).buffer);
const noise = new Float64Array(N);
let nn = 0;
for (let s = 47.75 * SR; s + N < 48.4 * SR; s += HOP, nn++) {
  const [re, im] = frame(all, s);
  for (let k = 0; k < N; k++) noise[k] += Math.hypot(re[k], im[k]);
}
for (let k = 0; k < N; k++) noise[k] /= nn;
const list = {},
  rows = [];
for (const [f, t0, t1, en, ko, use] of CUTS) {
  let x = all.slice(Math.round(t0 * SR), Math.round(t1 * SR));
  if (t0 > 44.5 && t0 < 80) x = clean(x, noise);
  const fd = 0.008 * SR;
  for (let i = 0; i < fd; i++) ((x[i] *= i / fd), (x[x.length - 1 - i] *= i / fd));
  // 말이 있는 곳의 크기를 맞춘다(다른 음성 파일과 같은 기준)
  const pw = [];
  for (let i = 0; i + 960 <= x.length; i += 960) pw.push(x.slice(i, i + 960).reduce((q, v) => q + v * v, 0) / 960);
  const top = Math.max(...pw),
    on = pw.filter((v) => v > top / 300),
    k = 0.15 / Math.sqrt(on.reduce((q, v) => q + v, 0) / on.length);
  x = x.map((v) => Math.tanh(v * k));
  const url = new URL(f + '.aac', OUT);
  writeFileSync(url, await aac(p, x, SR));
  if (use) list['AIR|' + en] = ['real/' + f + '.aac', secs(url)];
  rows.push([f, en, ko, use]);
}
writeFileSync(new URL('list.json', OUT), JSON.stringify(list, null, 1));
// 공개 사이트에서 '내 비행기 음성 파일 넣기'로 고를 묶음(본인 기기용, 공개하지 않는다)
const pack = Object.entries(list).map(([k, [f, s]]) => [
  k,
  ['data:audio/aac;base64,' + readFileSync(new URL(f.replace('real/', ''), OUT)).toString('base64'), s],
]);
writeFileSync(new URL('my-air-voice.json', OUT), JSON.stringify(Object.fromEntries(pack)));
const row = ([f, en, ko]) =>
  `<tr><td><button data-f="${f}.aac">듣기</button><td><b>${en}</b><td>${ko}<td><small>${f}.aac</small>`;
writeFileSync(
  new URL('index.html', OUT),
  `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>콕핏 음성 모음</title>
<style>body{font:16px/1.5 sans-serif;background:#14181c;color:#e8ecef;max-width:720px;margin:0 auto;padding:16px}td{padding:6px 8px;border-bottom:1px solid #2c343b}table{width:100%;border-collapse:collapse}button{min-height:44px;padding:0 14px}small{color:#8b98a3}</style>
<h1>콕핏 음성 모음</h1><p>이 컴퓨터에서만 열립니다. 공개 사이트에는 올라가지 않습니다.</p>
<h2>접근과 착륙에서 쓰는 소리</h2><table>${rows
    .filter((r) => r[3])
    .map(row)
    .join('')}</table>
<h2>보관만 한 소리</h2><table>${rows
    .filter((r) => !r[3])
    .map(row)
    .join('')}</table>
<script>const a=new Audio();document.onclick=(e)=>{const f=e.target.dataset.f;if(f){a.src=f;a.play()}}</script></html>`,
);
await b.close();
sv.close();
console.log('끝', rows.length, '개. 쓰는 것', Object.keys(list).length);
