/* data/의 OpenStreetMap 원본(ODbL)을 활주로 기준 좌표로 바꿔 public/js/airports.js를 만든다.
   원점은 쓰는 활주로의 시작점, 활주 방향이 -z, 단위 m. 활주로 좌표, 방위, 출발 절차 지점은 AIP(2026-12-23) 값 */
import fs from 'fs';
const R = Math.PI / 180;
const AP = {
  ss: {
    f: 'rkss',
    n: '김포',
    rw: '32R',
    op: '14L',
    len: 3600,
    lat: 37 + 32 / 60 + 51.89 / 3600,
    lon: 126 + 48 / 60 + 25.58 / 3600,
    b: 315.03,
    v: 9,
  },
  pc: {
    f: 'rkpc',
    n: '제주',
    rw: '07',
    op: '25',
    len: 3180,
    lat: 33 + 29 / 60 + 59.57 / 3600,
    lon: 126 + 28 / 60 + 6.5 / 3600,
    b: 58.46,
    v: 7,
  },
};
const read = (f) => JSON.parse(fs.readFileSync(`data/${f}.json`)).elements;
const simp = (p, e) => {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let m = 0,
    k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d =
      l < 0.1
        ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1])
        : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / l;
    if (d > m) ((m = d), (k = i));
  }
  return m > e
    ? simp(p.slice(0, k + 1), e)
        .slice(0, -1)
        .concat(simp(p.slice(k), e))
    : [a, b];
};
/* 지상 차량 도로: 다른 길과 만나는 점에서 잘라, 끝점이 같으면 이어진 길로 본다. 계류장 둘레(box)만 쓴다 */
const roads = (ws, L, [x0, x1, z0, z1]) => {
  const id = (p) => p.lat + ',' + p.lon,
    n = {};
  for (const w of ws) w.geometry.forEach((p, i, a) => (n[id(p)] = (n[id(p)] || 0) + (i && i < a.length - 1 ? 1 : 2)));
  const o = [];
  for (const w of ws) {
    let c = [];
    w.geometry.forEach((p, i, a) => {
      c.push(L(p));
      if (i && (i === a.length - 1 || n[id(p)] > 1)) (o.push(c), (c = [c[c.length - 1]]));
    });
  }
  const at = ([x, z]) => x > x0 && x < x1 && z > z0 && z < z1;
  return o.filter((p) => p.every(at)).map((p) => simp(p, 0.4).map((q) => q.map((v) => +v.toFixed(1))));
};
const out = {};
for (const [k, a] of Object.entries(AP)) {
  const mE = 111320 * Math.cos(a.lat * R) * 1.0009,
    mN = 110950,
    s = Math.sin(a.b * R),
    c = Math.cos(a.b * R);
  const L = (p) => {
    const E = (p.lon - a.lon) * mE,
      N = (p.lat - a.lat) * mN;
    return [E * c - N * s, -(E * s + N * c)];
  };
  const ll = (lat, lon) => L({ lat, lon });
  const r = (p) => p.map((q) => q.map(Math.round)),
    r1 = (p) => p.map((q) => q.map((x) => +x.toFixed(1)));
  const E = read(a.f),
    of = (t, ty = 'way') => E.filter((e) => e.type === ty && e.tags.aeroway === t && e.geometry);
  const geo = (t, e) => of(t).map((w) => r1(simp(w.geometry.map(L), e)));
  const o = (out[k] = {
    n: a.n,
    rw: a.rw,
    op: a.op,
    len: a.len,
    hdg: Math.round((a.b + a.v) % 360),
    tw: of('taxiway')
      .filter((e) => e.tags.ref !== 'T' || k !== 'ss')
      .map((w) => r1(simp(w.geometry.map(L), 0.6))),
    pp: geo('parking_position', 0.6),
    apron: geo('apron', 2).map((p) => r(p)),
    term: geo('terminal', 1.5),
    hang: geo('hangar', 2),
    jb: geo('jet_bridge', 0.5),
    st: E.filter((e) => e.type === 'node' && e.tags.aeroway === 'parking_position').map((e) => r([L(e)])[0]),
  });
  o.rd = roads(read(a.f + '-road'), L, k === 'ss' ? [200, 600, -1560, -300] : [200, 600, -2640, -1380]);
  if (k === 'ss')
    o.rw2 = r1([
      ll(37 + 32 / 60 + 52.83 / 3600, 126 + 48 / 60 + 3.71 / 3600),
      ll(37 + 34 / 60 + 6.19 / 3600, 126 + 46 / 60 + 31.6 / 3600),
    ]);
  else
    o.rw2 = r1([
      ll(33 + 30 / 60 + 55.66 / 3600, 126 + 29 / 60 + 14.62 / 3600),
      ll(33 + 30 / 60 + 19.74 / 3600, 126 + 30 / 60 + 14.45 / 3600),
    ]);
  const box = k === 'ss' ? [37.3, 37.8] : [33.2, 33.6];
  const pk = read('peaks')
    .filter((e) => +e.tags.ele > (k === 'ss' ? 140 : 230) && e.lat > box[0] && e.lat < box[1])
    .map((e) => [...L(e), +e.tags.ele, e.tags.name])
    .filter((p) => p[2] < 2000)
    .sort((x, y) => y[2] - x[2]);
  const keep = [];
  for (const p of pk)
    if (!keep.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < (k === 'ss' ? 900 : 700))) keep.push(p);
  if (k === 'pc') keep.unshift([...ll(33.3617, 126.5292), 1947, '한라산']);
  o.pk = keep.slice(0, 90).map((p) => p.slice(0, 3).map(Math.round));
  console.log(
    k,
    '높은 곳',
    keep
      .slice(0, 5)
      .map((p) => p[3] + p[2])
      .join(' '),
  );
  if (k === 'ss') {
    o.river = read('han')
      .filter((e) => e.tags.name === '한강')
      .map((w) => r(simp(w.geometry.map(L), 60)));
    // 활주로 32R의 표준 출발 절차 RNAV BULTI 2T와 그 뒤의 항로 Y711 첫 지점(MONSI는 지나지 않는다)
    const Y = [
      ['TD040', 37, 38, 3.0, 126, 41, 33.7],
      ['TD050', 37, 33, 41.1, 126, 35, 37.1],
      ['TD100', 37, 24, 18.8, 126, 34, 21.2],
      ['TD120', 37, 19, 24.8, 126, 35, 40.7],
      ['TD130', 37, 13, 20.6, 126, 37, 40.9],
      ['TD180', 37, 1, 3.4, 126, 41, 43.1],
      ['TD200', 36, 54, 8.6, 126, 43, 59.3],
      ['BULTI', 36, 43, 22.3, 126, 49, 29.7],
      ['MEKIL', 36, 33, 22, 126, 49, 53],
    ];
    o.wp = Y.map((w) => [w[0], ...r([ll(w[1] + w[2] / 60 + w[3] / 3600, w[4] + w[5] / 60 + w[6] / 3600)])[0]]);
  } else {
    // 해안선 조각을 이어 가장 긴 것을 섬의 북쪽 테두리로 쓴다
    const ws = read('coast').map((e) => e.geometry.slice()),
      id = (p) => p.lat + ',' + p.lon;
    for (let go = 1; go;) {
      go = 0;
      for (let i = 0; i < ws.length; i++)
        for (let j = 0; j < ws.length; j++)
          if (i !== j && ws[i] && ws[j] && id(ws[i].at(-1)) === id(ws[j][0])) {
            ws[i] = ws[i].concat(ws[j].slice(1));
            ws.splice(j, 1);
            go = 1;
          }
    }
    ws.sort((x, y) => y.length - x.length);
    console.log(
      '해안선',
      ws
        .slice(0, 4)
        .map((w) => [w.length, w[0].lat, w[0].lon, w.at(-1).lat, w.at(-1).lon].join(' '))
        .join(' | '),
    );
    o.coast = r(simp(ws[0].map(L), 25));
    o.south = r([ll(33.2, 126.15), ll(33.2, 126.95)]);
  }
}
const js = `/* scripts/airports.mjs가 만든 파일. 손으로 고치지 않는다.
   공항 배치, 해안선, 강, 산: (c) OpenStreetMap contributors, ODbL 1.0. 활주로 좌표와 항로 지점: 국토교통부 AIP 2026-12-23판 */
'use strict';
const APT = ${JSON.stringify(out)};
`;
fs.writeFileSync('public/js/airports.js', js);
console.log(js.length, 'bytes');
