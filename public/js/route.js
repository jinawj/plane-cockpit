/* 김포에서 제주까지의 항로 비행. 정해진 길을 저절로 따라가고, 높이는 FCU ALT 창의 고도를 넘지 않는다.
   위치의 기준은 위도·경도(S.fl.lat, lon)이고 공항 좌표(x, z, yaw)는 거기서 바꾼다.
   지점, 구간 거리, 고도와 속도 제한은 AIP(출발 BULTI 2T, 항로 Y711, 도착 DOTOL 2P, ILS Z 07)의 값이다.
   상승률, 강하를 시작하는 곳, 순항 속도는 어림이고 바람은 없다 */
'use strict';
const D2R = Math.PI / 180;
const MN = 110950,
  ME_ = (lat) => 111320 * Math.cos(lat * D2R) * 1.0009;
// 공항 좌표의 원점(쓰는 활주로의 시작)과 활주로 진방위. scripts/airports.mjs와 같은 값
const ORG = {
  ss: { lat: 37 + 32 / 60 + 51.89 / 3600, lon: 126 + 48 / 60 + 25.58 / 3600, b: 315.03 },
  pc: { lat: 33 + 29 / 60 + 59.57 / 3600, lon: 126 + 28 / 60 + 6.5 / 3600, b: 58.46 },
};
const toXZ = (ap, lat, lon) => {
  const o = ORG[ap],
    E = (lon - o.lon) * ME_(o.lat),
    N = (lat - o.lat) * MN,
    s = Math.sin(o.b * D2R),
    c = Math.cos(o.b * D2R);
  return [E * c - N * s, -(E * s + N * c)];
};
const toLL = (ap, x, z) => {
  const o = ORG[ap],
    s = Math.sin(o.b * D2R),
    c = Math.cos(o.b * D2R);
  return [o.lat + (-x * s - z * c) / MN, o.lon + (x * c - z * s) / ME_(o.lat)];
};
const d180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
// 자침이 가리키는 북쪽과 진북의 차이. 김포 9도, 제주 7도쯤이라 위도를 따라 이어 준다
const magVar = (lat) => 6.54 + ((lat - ORG.pc.lat) / (ORG.ss.lat - ORG.pc.lat)) * 2.43;
const trkOf = (f) => ORG[f.ap].b - f.yaw; // 진방위
/* 두 지점 사이의 거리(해리)와 진방위 */
const legOf = (a, b) => {
  const E = (b.lon - a.lon) * ME_((a.lat + b.lat) / 2),
    N = (b.lat - a.lat) * MN;
  return { l: Math.hypot(E, N) / NM, t: Math.atan2(E, N) / D2R };
};
const dm = (a, b, c, d, e, g) => [a + b / 60 + c / 3600, d + e / 60 + g / 3600];
/* 지점. v: 어느 길인가 */
const RT = [
  { n: 'RKSS32R', v: '', lat: ORG.ss.lat, lon: ORG.ss.lon },
  ...APT.ss.wp.slice(0, 8).map(([n, x, z]) => {
    const [lat, lon] = toLL('ss', x, z);
    return { n, v: 'BULTI2T', lat, lon };
  }),
  ...[
    ['MEKIL', 'Y711', dm(36, 33, 22, 126, 49, 53)],
    ['GONAX', 'Y711', dm(36, 23, 11, 126, 50, 16)],
    ['BEDES', 'Y711', dm(36, 9, 5, 126, 48, 44)],
    ['ELPOS', 'Y711', dm(35, 54, 10, 126, 47, 7)],
    ['MANGI', 'Y711', dm(35, 30, 11, 126, 44, 32)],
    ['DALSU', 'Y711', dm(35, 7, 31, 126, 42, 6)],
    ['NULDI', 'Y711', dm(34, 25, 14, 126, 37, 39)],
    ['DOTOL', 'Y711', dm(34, 15, 15.4, 126, 36, 36.6)],
    ['CHUJA', 'DOTOL2P', dm(33, 59, 47.3, 126, 35, 0.2)],
    ['PC726', 'DOTOL2P', dm(33, 54, 32.2, 126, 29, 54.4)],
    ['BIROM', 'DOTOL2P', dm(33, 47, 33.9, 126, 23, 9.8)],
    ['MANBA', 'DOTOL2P', dm(33, 43, 39.9, 126, 19, 24)],
    ['YUMIN', 'DOTOL2P', dm(33, 27, 25.7, 126, 13, 15.5)],
    ['LIMSO', 'ILSZ07', dm(33, 25, 3, 126, 18, 31)],
  ].map(([n, v, [lat, lon]]) => ({ n, v, lat, lon })),
  { n: 'RKPC07', v: 'ILSZ07', lat: ORG.pc.lat, lon: ORG.pc.lon },
];
RT.forEach((p, i) => {
  const a = RT[i - 1],
    g = a ? legOf(a, p) : { l: 0, t: 0 };
  p.l = g.l;
  p.t = g.t; // 이 지점으로 가는 길의 진방위
  p.d = (a ? a.d : 0) + g.l;
});
const RLEN = RT[RT.length - 1].d;
const wpAt = (n) => RT.findIndex((p) => p.n === n);
/* ── 표준대기: 계기속도, 진대기속도, 마하 ── */
const CRZ = 28000,
  MCRZ = 0.78;
const atm = (ft) => {
  const t = Math.max(216.65, 288.15 - 0.0019812 * ft),
    d = ft < 36089 ? Math.pow(t / 288.15, 5.25588) : 0.22336 * Math.exp((36089 - ft) / 20806);
  return { t, d, a: 661.47 * Math.sqrt(t / 288.15) };
};
const machOf = (ias, ft) => {
  const q = Math.pow(1 + 0.2 * (ias / 661.47) ** 2, 3.5) - 1;
  return Math.sqrt(5 * (Math.pow(q / atm(ft).d + 1, 2 / 7) - 1));
};
const iasOf = (m, ft) => {
  const q = (Math.pow(1 + 0.2 * m * m, 3.5) - 1) * atm(ft).d;
  return 661.47 * Math.sqrt(5 * (Math.pow(q + 1, 2 / 7) - 1));
};
const tasOf = (ias, ft) => machOf(ias, ft) * atm(ft).a;
/* ── 내려가는 길: [남은 거리 NM, 고도] ── YUMIN 4,000 이상, BIROM 7,000, PC726 9,000 이하 */
const gTo = (n) => RLEN - RT[wpAt(n)].d;
const DES = [
  [0, 50],
  [9.3, 3000],
  [11.2, 3000],
  [gTo('YUMIN'), 4000],
  [gTo('MANBA'), 7000],
  [gTo('BIROM'), 7000],
  [gTo('PC726'), 9000],
  [gTo('PC726') + 3.5, 10000],
  [gTo('PC726') + 9, 10000],
];
DES.push([DES[DES.length - 1][0] + (CRZ - 10000) / 330, CRZ]);
const TDG = DES[DES.length - 1][0]; // 강하를 시작하는 곳: 도착까지 남은 거리
const desAt = (g) => {
  for (let i = 1; i < DES.length; i++)
    if (g < DES[i][0]) {
      const [a, h] = DES[i - 1],
        [b, k] = DES[i];
      return h + ((k - h) * Math.max(0, g - a)) / (b - a);
    }
  return CRZ;
};
const selAlt = () => 1000 + V('falt') * 1000;
/* 항로 위의 한 점(김포에서 d 해리)에 비행기를 놓는다 */
function rtAt(d) {
  let i = 1;
  while (i < RT.length - 1 && RT[i].d < d) i++;
  const a = RT[i - 1],
    b = RT[i],
    k = b.l ? Math.max(0, Math.min(1, (d - a.d) / b.l)) : 0;
  return { wi: i, lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + (b.lon - a.lon) * k, t: b.t };
}
function rtPlace(f, d) {
  const p = rtAt(d),
    ap = p.lat > 35.5 ? 'ss' : 'pc',
    [x, z] = toXZ(ap, p.lat, p.lon);
  return Object.assign(f, {
    rt: 1,
    cap: 0,
    ap,
    wi: p.wi,
    lat: p.lat,
    lon: p.lon,
    x,
    z,
    yaw: ORG[ap].b - p.t,
    dr: d,
    togo: RLEN - d,
  });
}
/* 이륙을 마친 자리에서 항로 비행으로 잇는다 */
function rtJoin(f) {
  f.rt = 1;
  f.cap = 0;
  f.wi = Math.min(8, f.wpi + 1);
  f.ph = 'enr';
  f.dsc = 0;
  [f.lat, f.lon] = toLL(f.ap, f.x, f.z);
  rtNav(f);
}
/* 길을 따라갈 진방위. 도는 반경만큼 앞에서 다음 구간으로 넘어간다 */
function rtNav(f) {
  for (;;) {
    const b = RT[f.wi],
      a = RT[f.wi - 1],
      n = RT[f.wi + 1],
      E = ((b.lon - f.lon) * ME_(b.lat)) / NM,
      N = ((b.lat - f.lat) * MN) / NM,
      s = Math.sin(b.t * D2R),
      c = Math.cos(b.t * D2R),
      left = E * s + N * c, // 이 구간에서 남은 거리
      xt = -(E * c - N * s); // 길에서 오른쪽으로 벗어난 거리
    if (n) {
      const r = (f.gs * f.gs) / (9.81 * Math.tan(20 * D2R)) / NM,
        lead = Math.min(8, r * Math.tan((Math.abs(d180(n.t - b.t)) / 2) * D2R)) + f.gs / 900;
      if (left < lead && a) {
        f.wi++;
        continue;
      }
    }
    f.xt = xt;
    f.togo = Math.max(0, left) + RLEN - b.d;
    f.dr = RLEN - f.togo;
    return b.t - Math.max(-35, Math.min(35, xt * (f.ph === 'app' ? 55 : 22)));
  }
}
/* 항로에서 나아가기. 진방위 tt를 향해 기울이고 위도·경도를 옮긴다 */
function rtFly(f, dt, tt) {
  const t = trkOf(f),
    e = d180(tt - t),
    want = Math.abs(e) < 0.15 ? 0 : Math.sign(e) * Math.min(f.alt > 15000 ? 18 : 22, Math.abs(e) * 2.2);
  f.roll = near(f.roll, want, 4, dt);
  f.fdr = want;
  f.gs = tasOf(f.ias, f.alt) * KT;
  const trk = t + ((9.81 * Math.tan(f.roll * D2R)) / Math.max(60, f.gs) / D2R) * dt;
  f.lat += (Math.cos(trk * D2R) * f.gs * dt) / MN;
  f.lon += (Math.sin(trk * D2R) * f.gs * dt) / ME_(f.lat);
  // 두 공항에서 모두 멀 때 기준 공항을 바꾼다
  const ap = f.ap === 'ss' && f.lat < 35.5 ? 'pc' : f.ap;
  f.ap = ap;
  [f.x, f.z] = toXZ(ap, f.lat, f.lon);
  f.yaw = d180(ORG[ap].b - trk);
}
/* 상승, 순항, 강하 */
FPH.enr = (f, dt) => {
  const sel = selAlt(),
    tt = rtNav(f),
    g = f.togo;
  // 고도 노브를 잘못 두어도 제주에 높이 지나가지 않게, 시점을 8해리 넘기면 알아서 내려간다
  if (!f.dsc && g < TDG && (sel < f.alt - 400 || g < TDG - 8)) {
    f.dsc = 1;
    f.on = 'ld';
    callout('Top of descent', '내려가기 시작합니다. 추력이 아이들로 줄고 기수가 조금 숙여집니다');
  }
  const mach = f.alt > 24500,
    up = !f.dsc && Math.min(sel, CRZ) > f.alt + 10;
  // 속도: 10,000 ft 아래 250노트, MANBA 220노트, YUMIN 195노트(AIP)
  let v = f.alt < 10000 || (f.dsc && f.alt < 10600) ? 250 : Math.min(f.dsc ? 290 : 300, iasOf(MCRZ, f.alt));
  if (g < gTo('MANBA') + 3) v = 220;
  if (g < gTo('YUMIN') + 4) v = V('flap') ? 190 : 210;
  f.tgt = Math.round(v);
  f.ias = near(f.ias, v, f.dsc ? 0.8 : 0.7, dt);
  // 높이. 강하 중에는 고른 고도가 예정 강하선보다 많이 높으면 강하선을 따른다
  let vs = 0;
  const low = Math.min(Math.max(sel, 3000), desAt(g) + (g > 30 ? 4000 : 600));
  if (up) {
    vs = f.alt < 9900 ? 2300 : f.ias < v - 12 ? 900 : f.alt < 20000 ? 2200 : 1500;
    vs = Math.min(vs, (Math.min(sel, CRZ) - f.alt) * 4 + 60);
  } else if (f.dsc) {
    const h = desAt(g);
    vs = ((desAt(g - 0.5) - h) / ((0.5 * NM) / f.gs)) * 60 + (h - f.alt) * 2.5;
    vs = Math.max(-3300, Math.min(0, vs));
    vs = f.alt <= low ? 0 : Math.max(vs, (low - f.alt) * 4 - 40);
  }
  f.vs = near(f.vs, vs, 260, dt);
  const a0 = f.alt;
  f.alt += (f.vs / 60) * dt;
  // 목표 고도를 지나치지 않는다
  const cap = f.dsc ? low : Math.min(sel, CRZ);
  // 고른 고도까지 1,000 ft 남았을 때. 같은 고도에서는 한 번만 부른다
  if (
    Math.abs(f.vs) > 500 &&
    Math.abs(f.alt - cap) < 1000 &&
    Math.abs(f.alt - cap) > 500 &&
    f.alt < CRZ &&
    cap === (f.dsc ? sel : Math.min(sel, CRZ))
  )
    once(f, 'go' + cap, () => callout('One thousand to go', '고른 고도까지 1,000피트 남았습니다'));
  if (Math.abs(f.alt - cap) < 60 && Math.abs(f.vs) < 320) f.alt = near(f.alt, cap, 3, dt);
  if ((a0 - cap) * (f.alt - cap) < 0 && Math.abs(f.vs) < 500) ((f.alt = cap), (f.vs = 0));
  const lev = Math.abs(f.vs) < 120;
  f.thr = near(f.thr ?? 62, lev ? (f.alt > 20000 ? 81 : f.alt > 9000 ? 66 : 54) : f.vs > 0 ? 87 : 32, 4, dt);
  const gam = Math.atan2(f.vs / 60, (f.gs || 130) / FT) / D2R,
    aoa = Math.max(2.3, 7.5 - (f.ias - 190) * 0.05);
  f.pitch = near(f.pitch, gam + aoa, 0.8, dt);
  f.fdp = f.pitch;
  f.fma = [
    [[lev ? (mach ? 'MACH' : 'SPEED') : f.vs > 0 ? 'THR CLB' : 'THR IDLE', G_]],
    lev
      ? [[Math.abs(f.alt - CRZ) < 60 ? 'ALT CRZ' : 'ALT', G_]]
      : [
          [Math.abs(f.alt - cap) < 350 ? 'ALT*' : f.vs > 0 ? 'CLB' : 'DES', G_],
          ['ALT', C_],
        ],
    [['NAV', G_]],
  ];
  rtFly(f, dt, tt);
  if (g < 12) {
    f.ph = 'app';
    f.gs1 = 0;
  }
  return 1;
};
/* ── 지도 그림을 숫자로 읽기: 땅의 높이(ft)와 바다 ── ND의 지형 표시와 창밖 풍경이 함께 쓴다 */
const MAPD = { a: null };
const mercY = (lat) => {
  const s = Math.sin(lat * D2R);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const mapU = (lon) => ((lon + 180) / 360 - RMAP.x0) / RMAP.dx,
  mapV = (lat) => (mercY(lat) - RMAP.y0) / RMAP.dy;
function mapLoad() {
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas');
    c.width = RMAP.w;
    c.height = RMAP.h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    MAPD.a = g.getImageData(0, 0, RMAP.w, RMAP.h).data;
  };
  im.src = 'map/land.png';
  MAPD.im = im;
}
// 땅이면 높이(ft), 바다면 -1, 지도 밖이면 null
const groundAt = (lat, lon) => {
  const A = MAPD.a,
    x = Math.floor(mapU(lon) * RMAP.w),
    y = Math.floor(mapV(lat) * RMAP.h);
  if (!A || x < 0 || y < 0 || x >= RMAP.w || y >= RMAP.h) return null;
  const i = (y * RMAP.w + x) * 4;
  return A[i + 1] < 128 ? -1 : ((A[i] / 255) ** 2 * RMAP.hmax) / FT;
};
// 지금 위치. 지상과 이착륙 때는 공항 좌표에서 구한다
const posLL = () => {
  const f = S.fl;
  return f.rt && f.ph === 'enr' ? [f.lat, f.lon] : toLL(f.ap, f.x || 0, f.z || 0);
};
if (typeof Image !== 'undefined') mapLoad();
