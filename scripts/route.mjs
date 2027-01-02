/* 경로 지도 원본(저장소에 없다)을 줄여 public/map/land.png, public/map/river.png, public/js/routemap.js를 만든다.
   node scripts/route.mjs <원본 폴더>
   원본: t_{434..437}_{197..206}.png  높이 타일(Terrain Tiles, z9, terrarium 형식)
         coast.json, river.json, places.json  OpenStreetMap(ODbL, Overpass로 받음)
   land.png   R = 높이(sqrt(h / HMAX) * 255), G = 해안선까지의 거리(128이 해안선, 땅이 +, 한 칸 CS m)
   river.png  강이 그 칸을 덮은 정도(0~255). 강폭은 아래 표의 어림값이다
   두 그림 모두 가로는 경도, 세로는 메르카토르 위도에 비례한다 */
import fs from 'fs';
import zlib from 'zlib';
const src = process.argv[2];
if (!src) throw new Error('원본 폴더를 적어 주세요: node scripts/route.mjs <폴더>');
const X0 = 434,
  Y0 = 197,
  NX = 4,
  NY = 10,
  N = 512,
  W = NX * 256,
  H = NY * 256,
  HMAX = 1950,
  CS = 12;
/* ── PNG ── */
function readPNG(f) {
  const b = fs.readFileSync(f),
    w = b.readUInt32BE(16),
    h = b.readUInt32BE(20),
    ch = { 2: 3, 6: 4 }[b[25]],
    id = [];
  for (let p = 8; p < b.length;) {
    const n = b.readUInt32BE(p);
    if (b.toString('latin1', p + 4, p + 8) === 'IDAT') id.push(b.subarray(p + 8, p + 8 + n));
    p += 12 + n;
  }
  const r = zlib.inflateSync(Buffer.concat(id)),
    s = w * ch,
    o = new Uint8Array(s * h);
  for (let y = 0; y < h; y++) {
    const t = r[y * (s + 1)];
    for (let x = 0; x < s; x++) {
      const a = x >= ch ? o[y * s + x - ch] : 0,
        u = y ? o[(y - 1) * s + x] : 0,
        c = x >= ch && y ? o[(y - 1) * s + x - ch] : 0,
        q = a + u - c,
        pa = Math.abs(q - a),
        pb = Math.abs(q - u),
        pc = Math.abs(q - c),
        e = [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][t];
      o[y * s + x] = r[y * (s + 1) + 1 + x] + e;
    }
  }
  return { w, h, ch, o };
}
const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function writePNG(f, w, h, ch, d) {
  const chunk = (t, b) => {
    const o = Buffer.alloc(b.length + 12);
    o.writeUInt32BE(b.length, 0);
    o.write(t, 4, 'latin1');
    b.copy(o, 8);
    let c = 0xffffffff;
    for (let i = 4; i < b.length + 8; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
    o.writeUInt32BE((c ^ 0xffffffff) >>> 0, b.length + 8);
    return o;
  };
  const s = w * ch,
    r = Buffer.alloc((s + 1) * h);
  for (let y = 0; y < h; y++) {
    let best = null,
      bs = 1 / 0;
    for (const t of [1, 2, 4]) {
      const L = Buffer.alloc(s + 1);
      L[0] = t;
      let m = 0;
      for (let x = 0; x < s; x++) {
        const a = x >= ch ? d[y * s + x - ch] : 0,
          u = y ? d[(y - 1) * s + x] : 0,
          c = x >= ch && y ? d[(y - 1) * s + x - ch] : 0,
          q = a + u - c,
          pa = Math.abs(q - a),
          pb = Math.abs(q - u),
          pc = Math.abs(q - c),
          e = t === 1 ? a : t === 2 ? u : pa <= pb && pa <= pc ? a : pb <= pc ? u : c,
          v = (d[y * s + x] - e) & 255;
        L[x + 1] = v;
        m += v < 128 ? v : 256 - v;
      }
      if (m < bs) ((bs = m), (best = L));
    }
    best.copy(r, y * (s + 1));
  }
  const hd = Buffer.alloc(13);
  hd.writeUInt32BE(w, 0);
  hd.writeUInt32BE(h, 4);
  hd[8] = 8;
  hd[9] = { 1: 0, 3: 2 }[ch];
  const o = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', hd),
    chunk('IDAT', zlib.deflateSync(r, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(f, o);
  console.log(f, w, h, (o.length / 1024).toFixed(0) + 'KB');
}
/* ── 좌표: 경위도를 높이 타일의 칸으로 ── */
const px = (lon) => ((lon + 180) / 360) * N * 256 - X0 * 256,
  py = (lat) => {
    const s = Math.sin((lat * Math.PI) / 180);
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N * 256 - Y0 * 256;
  },
  latAt = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + Y0 * 256)) / (N * 256)))) * 180) / Math.PI;
const read = (f) => JSON.parse(fs.readFileSync(`${src}/${f}.json`)).elements;
/* ── 높이 ── */
const el = new Float32Array(W * H);
for (let i = 0; i < NX; i++)
  for (let j = 0; j < NY; j++) {
    const t = readPNG(`${src}/t_${X0 + i}_${Y0 + j}.png`);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const k = (y * 256 + x) * t.ch;
        el[(j * 256 + y) * W + i * 256 + x] = t.o[k] * 256 + t.o[k + 1] + t.o[k + 2] / 256 - 32768;
      }
  }
/* ── 땅과 바다: 해안선을 62m 격자에 긋고, 나뉜 칸 묶음마다 해안선의 왼쪽(땅)인지 오른쪽(바다)인지 센다 ── */
const K = 4,
  w4 = W * K,
  h4 = H * K,
  lab = new Int32Array(w4 * h4); // -1 해안선, 0 아직, 1~ 묶음 번호
const box = [px(125.56), py(37.965), px(127.915), py(33.05)].map((v) => Math.round(v * K)); // 해안선을 받은 범위
const inb = (x, y) => x >= box[0] && x < box[2] && y >= box[1] && y < box[3];
const vote = [];
for (const c of read('coast')) {
  const g = (c.geometry || []).filter(Boolean);
  for (let i = 1; i < g.length; i++) {
    const ax = px(g[i - 1].lon) * K,
      ay = py(g[i - 1].lat) * K,
      bx = px(g[i].lon) * K,
      by = py(g[i].lat) * K,
      l = Math.hypot(bx - ax, by - ay),
      n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2) || 1;
    for (let k = 0; k <= n; k++) {
      const x = Math.floor(ax + ((bx - ax) * k) / n),
        y = Math.floor(ay + ((by - ay) * k) / n);
      if (inb(x, y)) lab[y * w4 + x] = -1;
    }
    // 화면 좌표는 아래가 +y라서 진행 방향의 왼쪽은 (dy, -dx)
    if (l > 0.5)
      for (const [s, v] of [
        [2.2, 1],
        [-2.2, -1],
      ]) {
        const x = Math.floor((ax + bx) / 2 + ((by - ay) / l) * s),
          y = Math.floor((ay + by) / 2 - ((bx - ax) / l) * s);
        if (inb(x, y)) vote.push([y * w4 + x, v]);
      }
  }
}
const q = new Int32Array(w4 * h4);
let nl = 0;
const avg = [[0, 0]];
for (let y = box[1]; y < box[3]; y++)
  for (let x = box[0]; x < box[2]; x++) {
    if (lab[y * w4 + x]) continue;
    nl++;
    let a = 0,
      b = 0,
      sum = 0;
    q[b++] = y * w4 + x;
    lab[y * w4 + x] = nl;
    while (a < b) {
      const p = q[a++],
        X = p % w4,
        Y = (p - X) / w4;
      sum += el[Math.floor(Y / K) * W + Math.floor(X / K)];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (inb(X + dx, Y + dy) && !lab[p + dx + dy * w4]) {
          lab[p + dx + dy * w4] = nl;
          q[b++] = p + dx + dy * w4;
        }
    }
    avg.push([sum / b, b]);
  }
const vt = new Float64Array(nl + 1);
for (const [p, v] of vote) if (lab[p] > 0) vt[lab[p]] += v;
const landC = avg.map(([m], i) => (vt[i] ? vt[i] > 0 : m > 1));
console.log(
  '묶음',
  nl,
  '큰 묶음',
  avg
    .map((a, i) => [i, a[1], landC[i], vt[i]])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .join(' / '),
);
const hw = [px(126.1) * K, py(37.6) * K];
const isLand = (x, y) => {
  const p = lab[y * w4 + x];
  // 황해도 끝은 해안선을 받지 않은 곳과 이어져 있어 높이로만 가른다
  if (x < hw[0] && y < hw[1]) return el[Math.floor(y / K) * W + Math.floor(x / K)] > 1;
  return p > 0 ? landC[p] : el[Math.floor(y / K) * W + Math.floor(x / K)] > 1;
};
/* 해안선까지의 거리: 62m 칸에서 두 번 훑어 잰다 */
const D = new Float32Array(w4 * h4).fill(1e6);
const sg = new Uint8Array(w4 * h4);
for (let y = 0; y < h4; y++) for (let x = 0; x < w4; x++) sg[y * w4 + x] = isLand(x, y) ? 1 : 0;
for (let y = 0; y < h4; y++)
  for (let x = 0; x < w4; x++) {
    const p = y * w4 + x;
    if (lab[p] === -1 || (x && sg[p] !== sg[p - 1]) || (y && sg[p] !== sg[p - w4])) D[p] = 0;
  }
const pass = (ys, xs, st) => {
  for (const y of ys)
    for (let i = 0; i < w4; i++) {
      const x = xs ? w4 - 1 - i : i,
        p = y * w4 + x;
      let d = D[p];
      for (const [dx, dy, c] of st) {
        const X = x + dx,
          Y = y + dy;
        if (X >= 0 && X < w4 && Y >= 0 && Y < h4) d = Math.min(d, D[p + dx + dy * w4] + c);
      }
      D[p] = d;
    }
};
const R2 = Math.SQRT2,
  ys = Array.from({ length: h4 }, (_, i) => i);
pass(ys, 0, [[-1, 0, 1], [0, -1, 1], [-1, -1, R2], [1, -1, R2]]); // prettier-ignore
pass(ys.reverse(), 1, [[1, 0, 1], [0, 1, 1], [1, 1, R2], [-1, 1, R2]]); // prettier-ignore
/* ── land.png: 500m 칸 ── */
const w1 = W / 2,
  h1 = H / 2,
  A = new Uint8Array(w1 * h1 * 3);
for (let y = 0; y < h1; y++) {
  const m = ((40075017 / (N * 256)) * Math.cos((latAt(y * 2 + 1) * Math.PI) / 180)) / K; // 62m 칸의 실제 크기
  for (let x = 0; x < w1; x++) {
    let s = 0,
      mx = 0,
      d = 0;
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const e = Math.max(0, el[(y * 2 + j) * W + x * 2 + i]);
      s += e / 4;
      mx = Math.max(mx, e);
      const p = (y * 8 + 3 + j) * w4 + x * 8 + 3 + i;
      d += ((sg[p] ? 1 : -1) * D[p] * m) / 4;
    }
    const k = (y * w1 + x) * 3,
      h = d > -250 ? Math.max(d > 0 ? 1 : 0, s * 0.6 + mx * 0.4) : 0;
    A[k] = Math.round(Math.sqrt(Math.min(1, h / HMAX)) * 255);
    A[k + 1] = Math.max(0, Math.min(255, Math.round(128 + d / CS)));
  }
}
fs.mkdirSync('public/map', { recursive: true });
writePNG('public/map/land.png', w1, h1, 3, A);
/* ── river.png: 250m 칸 ── 강폭은 눈에 보이는 정도로 어림한 값(m) */
const WD = { 한강: 850, 남한강: 350, 북한강: 400, 임진강: 320, 금강: 380, 영산강: 300, 섬진강: 220, 만경강: 300, 동진강: 200, 안성천: 200, 삽교천: 220, 곡교천: 110, 미호강: 160, 보성강: 110, 아라천: 90 }; // prettier-ignore
const B = new Uint8Array(W * H);
for (const r of read('river')) {
  const g = (r.geometry || []).filter(Boolean),
    wd = WD[r.tags.name] || (/강$/.test(r.tags.name || '') ? 120 : 50);
  for (let i = 1; i < g.length; i++) {
    const ax = px(g[i - 1].lon),
      ay = py(g[i - 1].lat),
      bx = px(g[i].lon),
      by = py(g[i].lat),
      m = (40075017 / (N * 256)) * Math.cos((g[i].lat * Math.PI) / 180),
      rw = wd / m / 2,
      e = rw + 1,
      l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - e)); y <= Math.min(H - 1, Math.max(ay, by) + e); y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - e)); x <= Math.min(W - 1, Math.max(ax, bx) + e); x++) {
        const cx = x + 0.5,
          cy = y + 0.5,
          t = Math.max(0, Math.min(1, ((cx - ax) * (bx - ax) + (cy - ay) * (by - ay)) / l2)),
          d = Math.hypot(ax + (bx - ax) * t - cx, ay + (by - ay) * t - cy),
          c = Math.max(0, Math.min(1, rw + 0.5 - d)) * Math.min(1, rw * 2);
        B[y * W + x] = Math.max(B[y * W + x], Math.round(c * 255));
      }
  }
}
writePNG('public/map/river.png', W, H, 1, B);
/* ── 도시: 이름은 인구 20만이 넘는 곳만 ── */
const P = [];
for (const e of read('places')) {
  const x = px(e.lon),
    y = py(e.lat);
  if (x < 4 || y < 4 || x > W - 4 || y > H - 4) continue;
  const pop = +String(e.tags.population || '').replace(/\D/g, '') || (e.tags.place === 'city' ? 120000 : 9000),
    n =
      e.tags.place === 'city' && pop > 2e5
        ? (e.tags.name || '').replace(/(특별자치시|특별시|광역시|시)$/, '') || e.tags.name
        : '';
  P.push([+e.lat.toFixed(3), +e.lon.toFixed(3), Math.round(pop / 1000), n === '광주' && e.lat > 37 ? '광주(경기)' : n]);
}
P.sort((a, b) => b[2] - a[2]);
fs.writeFileSync(
  'public/js/routemap.js',
  `/* scripts/route.mjs가 만든 파일. 직접 고치지 않는다.
   지도 자료 © OpenStreetMap 기여자(ODbL). 높이는 Terrain Tiles(Mapzen, AWS 공개 자료; 원자료 SRTM 등) */
'use strict';
const RMAP = {
  w: ${w1}, h: ${h1}, // land.png 크기
  x0: ${X0 / N}, y0: ${Y0 / N}, dx: ${NX / N}, dy: ${NY / N}, // 메르카토르 세계 지도(0~1)에서 차지하는 자리
  hmax: ${HMAX}, cs: ${CS},
  // [위도, 경도, 인구(천 명), 이름]
  P: ${JSON.stringify(P).replace(/,""\]/g, ']')},
};
`,
);
console.log('도시와 읍', P.length, (fs.statSync('public/js/routemap.js').size / 1024).toFixed(0) + 'KB');
