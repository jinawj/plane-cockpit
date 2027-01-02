/* 김포·제주 주변의 실제 도로와 건물(OpenStreetMap, ODbL)을 활주로 기준 좌표로 바꾸고 추려 public/js/city.js를 만든다.
   node scripts/city.mjs <원본 폴더>   원본은 저장소에 없다. 받는 법은 docs/SOURCES.md에 있다.
   좌표는 airports.mjs와 같다: 쓰는 활주로의 시작이 원점, 활주 방향이 -z, 단위 m.
   건물은 대부분 방향과 크기를 맞춘 상자로 줄이고, 크고 모양이 특이한 것만 윤곽을 남긴다 */
import fs from 'node:fs';
import vm from 'node:vm';
const SRC = process.argv[2];
if (!SRC) throw new Error('원본 폴더를 적어 주세요: node scripts/city.mjs <폴더>');
const R = Math.PI / 180;
const ctx = {};
vm.runInNewContext(fs.readFileSync('public/js/airports.js', 'utf8') + ';this.APT=APT', ctx);
// box: 받은 범위(남, 서, 북, 동). max: 묶지 않고 남길 건물 수, path: 창밖을 보게 되는 길
const AP = {
  ss: {
    f: 'gimpo',
    lat: 37 + 32 / 60 + 51.89 / 3600,
    lon: 126 + 48 / 60 + 25.58 / 3600,
    b: 315.03,
    box: [37.47, 126.7, 37.63, 126.9],
    max: 2500,
    path: [
      [420, -1100],
      [0, 0],
      [0, -3600],
      [-374, -13926],
    ],
  },
  pc: {
    f: 'jeju',
    lat: 33 + 29 / 60 + 59.57 / 3600,
    lon: 126 + 28 / 60 + 6.5 / 3600,
    b: 58.46,
    box: [33.44, 126.38, 33.53, 126.62],
    max: 5700,
    path: [
      [0, 9000],
      [0, -3180],
      [460, -2300],
    ],
  },
};
// 종류: 0 그 밖, 1 아파트, 2 집, 3 상가·사무실, 4 공장·창고, 5 학교·공공, 6 비닐하우스,
// 7 지어낸 집(동네 길은 있는데 건물 자료가 빠진 곳을 채운다)
const KIND = {
  apartments: 1,
  residential: 2,
  house: 2,
  detached: 2,
  terrace: 2,
  semidetached_house: 2,
  dormitory: 1,
  commercial: 3,
  office: 3,
  retail: 3,
  hotel: 3,
  officetel: 3,
  restaurant: 3,
  industrial: 4,
  warehouse: 4,
  hangar: 4,
  school: 5,
  public: 5,
  university: 5,
  hospital: 5,
  church: 5,
  civic: 5,
  kindergarten: 5,
  parking: 5,
  greenhouse: 6,
};
const SKIP = new Set(['roof', 'construction', 'ruins', 'no', 'collapsed', 'bridge']);
// 길: [등급, 폭(차로 수가 없을 때)]. 등급 0 고속도로·간선, 1 큰길, 2 보통 길, 3 동네 길, 4 들길과 샛길
const ROAD = {
  motorway: [0, 11],
  trunk: [0, 11],
  primary: [1, 13],
  secondary: [1, 11],
  tertiary: [2, 8],
  motorway_link: [2, 6.5],
  trunk_link: [2, 6.5],
  primary_link: [2, 6.5],
  secondary_link: [2, 6],
  tertiary_link: [2, 6],
  unclassified: [4, 6],
  residential: [3, 5.5],
};
const seg = (a, b, x, z) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
const near = (l, x, z) => {
  let m = Infinity;
  for (let i = 1; i < l.length; i++) m = Math.min(m, seg(l[i - 1], l[i], x, z));
  return m;
};
const inPoly = (p, x, z) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
      c = !c;
  return c;
};
const simp = (p, e) => {
  if (p.length < 3) return p;
  const a = p[0],
    b = p[p.length - 1],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let m = 0,
    k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = l < 0.1 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : seg(a, b, ...p[i]);
    if (d > m) ((m = d), (k = i));
  }
  return m > e
    ? simp(p.slice(0, k + 1), e)
        .slice(0, -1)
        .concat(simp(p.slice(k), e))
    : [a, b];
};
const area = (p) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2;
/* 윤곽을 감싸는 가장 작은 상자: [x, z, 긴 쪽, 짧은 쪽, 긴 쪽의 각] */
const fit = (p) => {
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length],
      l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]);
    if (l < 1) continue;
    const c = (q[0] - p[i][0]) / l,
      s = (q[1] - p[i][1]) / l;
    let [u0, u1, v0, v1] = [1e9, -1e9, 1e9, -1e9];
    for (const [x, z] of p) {
      const u = x * c + z * s,
        v = -x * s + z * c;
      ((u0 = Math.min(u0, u)), (u1 = Math.max(u1, u)), (v0 = Math.min(v0, v)), (v1 = Math.max(v1, v)));
    }
    const A = (u1 - u0) * (v1 - v0);
    if (best && A >= best.A) continue;
    const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
    best = { A, x: u * c - v * s, z: u * s + v * c, w: u1 - u0, d: v1 - v0, a: Math.atan2(s, c) };
  }
  if (!best) return null;
  if (best.d > best.w) ((best.a += Math.PI / 2), ([best.w, best.d] = [best.d, best.w]));
  best.a = ((best.a % Math.PI) + Math.PI) % Math.PI;
  return best;
};
const num = (t) => (t && /^\s*\d/.test(t) ? parseFloat(t) : 0);
// 같은 입력이면 늘 같은 값이 나오는 난수(높이를 모르는 건물에 쓴다)
const rnd = (id) => {
  let t = Math.imul(id ^ (id >>> 15), 0x2c1b3c6d);
  t = Math.imul(t ^ (t >>> 12), 0x297a2d39);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
};
/* 높이·층수가 없는 건물의 어림 높이. 같은 자료에서 높이가 적힌 건물의 흔한 값을 참고했다 */
const guess = (kind, A, r, ss) => {
  if (kind === 6) return 3.5;
  if (kind === 1) return A > 250 ? (ss ? 36 + r * 14 : 24 + r * 14) : 12 + r * 5;
  if (kind === 2) return A > 160 ? 9 + r * 5 : (ss ? 6 : 4) + r * 5;
  if (kind === 3) return A > 600 ? 14 + r * 14 : 9 + r * 9;
  if (kind === 4) return 8 + r * 5;
  if (kind === 5) return 11 + r * 6;
  if (A < 60) return 3 + r * 2;
  return A < 250 ? (ss ? 8 : 5) + r * 6 : A < 1500 ? 8 + r * 8 : 9 + r * 8;
};
const out = {};
for (const [k, a] of Object.entries(AP)) {
  const ss = k === 'ss',
    P = ctx.APT[k],
    mE = 111320 * Math.cos(a.lat * R) * 1.0009,
    mN = 110950,
    s = Math.sin(a.b * R),
    c = Math.cos(a.b * R),
    L = (p) => {
      const E = (p.lon - a.lon) * mE,
        N = (p.lat - a.lat) * mN;
      return [E * c - N * s, -(E * s + N * c)];
    },
    read = (t) =>
      JSON.parse(fs.readFileSync(`${SRC}/${a.f}-${t}.json`)).elements.filter(
        (e) => e.geometry && e.geometry.every(Boolean),
      ),
    box = [
      [0, 1],
      [2, 1],
      [2, 3],
      [0, 3],
    ].map(([i, j]) => L({ lat: a.box[i], lon: a.box[j] }).map(Math.round)),
    rws = [
      [
        [0, 60],
        [0, -P.len - 60],
      ],
      P.rw2,
    ];
  // 비행기가 다니는 곳과 이미 그리고 있는 청사, 격납고에는 놓지 않는다
  const air = (x, z, m) =>
    x > -900 &&
    x < 1600 &&
    z > -4000 &&
    z < 800 &&
    (rws.some((r) => seg(...r, x, z) < 90 + m) ||
      P.tw.some((t) => near(t, x, z) < 24 + m) ||
      P.apron.some((q) => inPoly(q, x, z)) ||
      P.st.some((q) => Math.hypot(q[0] - x, q[1] - z) < 26 + m));
  const built = P.term.concat(P.hang);
  // 김포의 한강 물 위(world.js가 폭 950m로 그린다)
  const wet = (x, z) => ss && P.river.some((l) => near(l, x, z) < 490);
  let known = 0,
    all = 0;
  const B = [];
  for (const e of read('buildings')) {
    const t = e.tags,
      g = e.geometry.map(L).slice(0, -1);
    if (SKIP.has(t.building) || t.aeroway === 'terminal' || t['building:min_level'] || g.length < 3) continue;
    const A = Math.abs(area(g)),
      f = fit(g);
    if (A < 20 || !f || !inPoly(box, f.x, f.z)) continue;
    if (built.some((q) => inPoly(q, f.x, f.z) || inPoly(g, ...q[0]))) continue;
    if (wet(f.x, f.z) || air(f.x, f.z, Math.min(f.d / 2, 30)) || g.some((q) => air(...q, 0))) continue;
    all++;
    const kind = KIND[t.building] || 0,
      hv = num(t.height) || num(t['building:levels']) * (kind === 1 ? 2.9 : 3.4);
    if (hv) known++;
    const h = Math.max(3, Math.min(255, hv || guess(kind, A, rnd(e.id), ss))),
      near0 = near(a.path, f.x, f.z);
    B.push({ ...f, g, h, kind, area: A, n0: near0, full: A / f.A });
  }
  // 창밖에서 크게 보이는 차례로 남긴다. 밀려난 작은 건물은 가까운 것끼리 묶어 한 채로 그린다
  const score = (b) => (b.h * 0.9 + Math.sqrt(b.area)) / (b.n0 + 700);
  B.sort((p, q) => score(q) - score(p));
  const keep = B.slice(0, a.max),
    rest = B.slice(a.max),
    cell = new Map();
  for (const b of rest) {
    const G = b.n0 > 5500 ? 200 : b.n0 > 3000 ? 145 : 75,
      id = [G, Math.floor(b.x / G), Math.floor(b.z / G)].join();
    cell.has(id) ? cell.get(id).push(b) : cell.set(id, [b]);
  }
  for (const q of cell.values()) {
    const A = q.reduce((n, b) => n + b.area, 0),
      m = (f) => q.reduce((n, b) => n + f(b) * b.area, 0) / A,
      big = q.reduce((p, b) => (b.area > p.area ? b : p)),
      r = Math.min(2.2, Math.max(1, big.w / big.d));
    if (A < (big.n0 > 4000 ? 250 : 90)) continue;
    keep.push(
      q.length < 2
        ? q[0]
        : {
            x: m((b) => b.x),
            z: m((b) => b.z),
            w: Math.sqrt(A * r) * 1.08,
            d: Math.sqrt(A / r) * 1.08,
            a: big.a,
            h: m((b) => b.h),
            kind: big.kind,
            area: A,
            n0: big.n0,
            full: 1,
          },
    );
  }
  // 길
  const ways = [];
  for (const e of read('roads')) {
    const t = e.tags,
      [cls, w0] = ROAD[t.highway];
    if (t.tunnel && t.tunnel !== 'no') continue;
    if (t.area === 'yes') continue;
    const lanes = num(t.lanes);
    ways.push({
      p: e.geometry.map(L),
      cls,
      w: Math.min(40, Math.max(w0 * (cls > 2 ? 1 : 0.8), lanes ? lanes * 3.3 + (cls < 2 ? 1.5 : 0) : w0)),
      br: t.bridge && t.bridge !== 'no' ? 1 : 0,
    });
  }
  // 동네 길이 촘촘한데 건물 자료가 없는 곳을 지어낸 집으로 채운다
  const has = new Map(), // 칸마다 건물 자리
    roads = new Map(),
    add = (m, G, x, z, v) => {
      const id = Math.floor(x / G) + ',' + Math.floor(z / G);
      m.has(id) ? m.get(id).push(v) : m.set(id, [v]);
    },
    hit = (m, G, x, z, d) => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const q of m.get(Math.floor(x / G) + i + ',' + (Math.floor(z / G) + j)) || [])
            if (Math.hypot(q[0] - x, q[1] - z) < d) return true;
      return false;
    },
    along = (p, step, f) => {
      for (let i = 1; i < p.length; i++) {
        const [u, v] = [p[i - 1], p[i]],
          l = Math.hypot(v[0] - u[0], v[1] - u[1]);
        for (let s = step / 2; s < l; s += step)
          f(u[0] + ((v[0] - u[0]) * s) / l, u[1] + ((v[1] - u[1]) * s) / l, (v[0] - u[0]) / l, (v[1] - u[1]) / l);
      }
    },
    dens = new Map();
  for (const b of B) for (const q of b.g.concat([[b.x, b.z]])) add(has, 60, ...q, q);
  for (const w of ways)
    along(w.p, 8, (x, z) => {
      add(roads, 30, x, z, [x, z]);
      if (w.cls === 3)
        dens.set(
          Math.floor(x / 150) + ',' + Math.floor(z / 150),
          (dens.get(Math.floor(x / 150) + ',' + Math.floor(z / 150)) || 0) + 8,
        );
    });
  const fillers = new Set();
  let made = 0;
  for (const w of ways) {
    if (w.cls !== 3 || near(a.path, ...w.p[0]) > (ss ? 3600 : 4200)) continue;
    along(w.p, 40, (x, z, dx, dz) => {
      if ((dens.get(Math.floor(x / 150) + ',' + Math.floor(z / 150)) || 0) < 220) return;
      for (const q of [-1, 1]) {
        const r = rnd(Math.round(x * 7 + z * 13 + q)),
          r2 = rnd(Math.round(x * 5 - z * 11 + q)),
          d = 10 + r * 3,
          m = w.w / 2 + 2 + d / 2,
          [px, pz] = [x - dz * m * q, z + dx * m * q];
        if (
          r2 < (ss ? 0.42 : 0.5) ||
          !inPoly(box, px, pz) ||
          air(px, pz, 12) ||
          wet(px, pz) ||
          built.some((t) => inPoly(t, px, pz))
        )
          continue;
        if (hit(has, 60, px, pz, 48) || hit(roads, 30, px, pz, d / 2 + 2)) continue;
        const o = {
          x: px,
          z: pz,
          w: 12 + r2 * 18,
          d,
          a: (Math.atan2(dz, dx) + Math.PI * 2) % Math.PI,
          kind: 7,
          full: 1,
          area: 200,
          n0: 0,
        };
        o.h = (ss ? 7 : 4) + r * (ss ? 8 : 7);
        if (fillers.has(Math.round(px / 24) + ',' + Math.round(pz / 24))) continue;
        fillers.add(Math.round(px / 24) + ',' + Math.round(pz / 24));
        keep.push(o);
        made++;
      }
    });
  }
  // 담기: 상자는 [x, z](0.5m 단위 2바이트씩), 긴 쪽, 짧은 쪽, 각, 높이, 종류(1바이트씩)
  const bx = [],
    pg = [],
    i16 = (A, v) => ((v = Math.round(v)), A.push(v & 255, (v >> 8) & 255)),
    sq = (v) => Math.max(1, Math.min(255, Math.round(Math.sqrt(v) * 16)));
  let nb = 0,
    np = 0;
  for (const b of keep) {
    const q =
      b.g && b.full < 0.78 && b.area > (b.n0 < 2500 ? 700 : 3000) ? simp(b.g.concat([b.g[0]]), 3).slice(0, -1) : null;
    if ((q && q.length > 4 && q.length < 30) || (b.g && b.w > 250)) {
      const p = q || b.g;
      if (p.length > 250) continue;
      if (area(p) < 0) p.reverse();
      np++;
      pg.push(p.length, Math.round(b.h), b.kind);
      for (const v of p) (i16(pg, v[0] * 2), i16(pg, v[1] * 2));
      continue;
    }
    // 모양이 꺾인 작은 건물은 넓이가 맞게 줄인다
    const m = Math.sqrt(Math.min(1, b.full * 1.06));
    nb++;
    (i16(bx, b.x * 2), i16(bx, b.z * 2));
    bx.push(sq(b.w * m), sq(b.d * m), Math.round((b.a / Math.PI) * 256) & 255, Math.round(b.h), b.kind);
  }
  const rd = [];
  let nr = 0,
    pts = 0;
  // 같은 등급, 같은 폭으로 이어지는 조각을 잇는다(점 수가 준다)
  const key = (p) => p.map((v) => v.toFixed(1)).join(),
    ends = new Map();
  for (const w of ways) {
    const id = `${w.cls}|${w.br}|${Math.round(w.w / 2)}|`;
    const k0 = id + key(w.p[0]),
      pre = ends.get(k0);
    if (pre && pre !== w) {
      pre.p = pre.p.concat(w.p.slice(1));
      w.gone = 1;
      ends.delete(k0);
      ends.set(id + key(pre.p[pre.p.length - 1]), pre);
    } else ends.set(id + key(w.p[w.p.length - 1]), w);
  }
  for (const w of ways) {
    if (w.gone) continue;
    const mid = Math.min(...w.p.map((q) => near(a.path, ...q)));
    if (w.cls > 2 && mid > (ss ? 3600 : 5000)) continue;
    const len = w.p.reduce((n, q, i) => (i ? n + Math.hypot(q[0] - w.p[i - 1][0], q[1] - w.p[i - 1][1]) : 0), 0);
    if (w.cls > 2 && len < 90) continue;
    // 공항 안으로 들어가는 부분과 받은 범위 밖은 끊는다
    let run = [];
    const put = () => {
      if (run.length > 1) {
        const q = simp(run, w.cls > 2 ? 5 : mid > 5000 ? 10 : mid > 2500 ? 6 : 2.5);
        for (let i = 0; i < q.length - 1; i += 249) {
          const part = q.slice(i, i + 250);
          rd.push(part.length, w.cls | (w.br << 4), Math.round(w.w * 4));
          for (const v of part) (i16(rd, v[0] * 2), i16(rd, v[1] * 2));
          nr++;
          pts += part.length;
        }
      }
      run = [];
    };
    for (const q of w.p)
      if (!inPoly(box, ...q) || air(...q, -6) || built.some((t) => inPoly(t, ...q))) put();
      else run.push(q);
    put();
  }
  const b64 = (v) => Buffer.from(v).toString('base64');
  out[k] = { box, b: b64(bx), p: b64(pg), r: b64(rd) };
  console.log(
    k,
    `건물 ${all}개(높이·층수 있음 ${known}) → 상자 ${nb}(묶은 것 포함), 윤곽 ${np}, 지어낸 집 ${made}; 길 ${nr}줄 ${pts}점;`,
    Object.entries(out[k])
      .map(([n, v]) => `${n} ${Math.round(v.length / 1024)}KB`)
      .join(', '),
  );
}
fs.writeFileSync(
  'public/js/city.js',
  `/* scripts/city.mjs가 만든 파일. 손으로 고치지 않는다.
   김포·제주 주변의 도로와 건물: (c) OpenStreetMap contributors, ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/ (2027-01-02에 받음).
   높이가 적히지 않은 건물의 높이는 어림이고, 종류 7은 지어낸 집이다 */
'use strict';
const CITY = ${JSON.stringify(out)};
`,
);
