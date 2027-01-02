/* 지상 차량의 길과 움직임. 그리지는 않는다(모양은 ground.js).
   길은 지도 자료의 계류장 안 도로(APT[공항].rd)를 이어서 만들고, 오른쪽 차로로 달린다. 어느 차가 어느 길로 도는지는 지어낸 것이다.
   비행기가 지나갈 자리(쓸고 가는 넓이)를 미리 계산해, 차는 그 앞에서 멈추고 비행기도 앞에 차가 있으면 멈춘다.
   좌표는 flight.js와 같다. 단위는 m, 초 */
'use strict';
/* 도는 길: 지나갈 교차점을 차례로 적는다(끝에서 처음으로 돌아온다). at은 시작 자리(0~1), v는 가장 빠른 속도 */
const GVR = {
  ss: {
    south: [
      [538, -1127],
      [571, -676],
      [438, -669],
      [459, -1122],
    ],
    north: [
      [538, -1127],
      [459, -1122],
      [458, -1315],
      [453, -1377],
      [515, -1456],
    ],
  },
  pc: {
    big: [
      [501, -1709],
      [502, -1950],
      [497, -2237],
      [473, -2311],
      [397, -2311],
      [399, -1939],
      [399, -1738],
      [437, -1695],
      [487, -1696],
    ],
    front: [
      [399, -1939],
      [397, -2311],
      [473, -2311],
      [497, -2237],
      [502, -1950],
      [482, -1932],
      [409, -1932],
    ],
    west: [
      [236, -1990],
      [239, -2241],
      [397, -2247],
      [399, -2017],
      [386, -2003],
    ],
  },
};
/* 차: 모양 이름, 길, 시작 자리, 속도, 칸마다 [앞에서 가운데까지, 앞뒤 바퀴 사이] */
const TRAIN = [
    [1.6, 1.7],
    [5.2, 1.9],
    [8.8, 1.9],
    [12.4, 1.9],
  ],
  GVL = {
    ss: [
      ['bus', 'south', 0.1, 8, [[6.9, 8.2]], 13.8],
      ['tug', 'south', 0.34, 6, TRAIN, 14],
      ['van', 'south', 0.62, 8.3, [[2.6, 3]], 5.2],
      ['cater', 'north', 0.2, 7, [[4.1, 4.3]], 8.2],
      ['ops', 'north', 0.75, 8.3, [[2.35, 2.8]], 4.7],
      ['tug', 'north', 0.5, 6, TRAIN, 14],
    ],
    pc: [
      ['bus', 'big', 0.36, 8, [[6.9, 8.2]], 13.8],
      ['tug', 'big', 0.1, 6, TRAIN, 14],
      ['fuel', 'big', 0.7, 7, [[4.5, 4.9]], 9],
      ['van', 'front', 0.3, 8.3, [[2.6, 3]], 5.2],
      ['tug', 'front', 0.72, 6, TRAIN, 14],
      ['ops', 'west', 0.1, 8.3, [[2.35, 2.8]], 4.7],
      ['bus', 'west', 0.6, 8, [[6.9, 8.2]], 13.8],
    ],
  };
const GV = {}; // 공항마다 { L: 차, P: 길 }
/* 도로 그물에서 교차점을 잇는 가장 짧은 길 */
function gvRoad(rd, stops) {
  const N = new Map(),
    id = (p) => p.join(),
    node = (p) => N.get(id(p)) || (N.set(id(p), { p, e: [] }), N.get(id(p)));
  for (const l of rd) {
    const a = node(l[0]),
      b = node(l[l.length - 1]),
      n = l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
    a.e.push([b, n, l]);
    b.e.push([a, n, l.slice().reverse()]);
  }
  const all = [...N.values()],
    near = (q) =>
      all.reduce((a, b) =>
        Math.hypot(a.p[0] - q[0], a.p[1] - q[1]) <= Math.hypot(b.p[0] - q[0], b.p[1] - q[1]) ? a : b,
      ),
    st = stops.map(near),
    out = [];
  st.forEach((a, i) => {
    const b = st[(i + 1) % st.length],
      D = new Map([[a, 0]]),
      from = new Map(),
      open = new Set([a]);
    while (open.size) {
      const c = [...open].reduce((p, q) => (D.get(p) <= D.get(q) ? p : q));
      open.delete(c);
      if (c === b) break;
      for (const [t, n, l] of c.e)
        if (D.get(c) + n < (D.has(t) ? D.get(t) : 1e9)) (D.set(t, D.get(c) + n), from.set(t, [c, l]), open.add(t));
    }
    const seg = [];
    for (let c = b; c !== a; c = from.get(c)[0]) seg.unshift(from.get(c)[1]);
    for (const l of seg) out.push(...l.slice(0, -1));
  });
  return out;
}
/* 모퉁이를 둥글리고, 오른쪽 차로로 옮기고, 1m 간격으로 다시 찍는다 */
function gvPath(pts) {
  const n = pts.length,
    len = (i) => Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]);
  let k = 0;
  for (let i = 1; i < n; i++) if (len(i) > len(k)) k = i;
  const a = pts[k],
    b = pts[(k + 1) % n],
    m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    c = mkPath([m, ...pts.slice(k + 1), ...pts.slice(0, k + 1), m], 11).slice(0, -1),
    N = c.length,
    o = c.map((p, i) => {
      const u = c[(i + 2) % N],
        w = c[(i + N - 2) % N],
        l = Math.hypot(u[0] - w[0], u[1] - w[1]) || 1;
      return [p[0] - ((u[1] - w[1]) / l) * 1.8, p[1] + ((u[0] - w[0]) / l) * 1.8];
    }),
    out = [];
  let left = 0;
  for (let i = 0; i < N; i++) {
    const p = o[i],
      q = o[(i + 1) % N],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let t = left;
    for (; t < l; t += 1) out.push([p[0] + ((q[0] - p[0]) * t) / l, p[1] + ((q[1] - p[1]) * t) / l]);
    left = t - l;
  }
  return out;
}
/* 비행기가 차지하는 넓이 안인가. 기준점에서 앞(u)과 옆(w)으로 잰다: 동체, 날개, 수평꼬리 */
const gvHit = (x, z, [ax, az, s, c], m, tug) => {
  const dx = x - ax,
    dz = z - az,
    u = -dx * s - dz * c,
    w = Math.abs(dx * c - dz * s);
  return (
    w < 18.1 + m &&
    u < (tug ? 11 : 2.5) + m &&
    u > -35.5 - m &&
    (w < 2.2 + m || (u < -9 + m && u > -21.5 - m && w < 18.1 + m) || (u < -28.5 + m && w < 6.3 + m))
  );
};
const gvPose = (x, z, yaw) => [x, z, Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
/* 길 위의 d(m) 자리에서 비행기가 보는 쪽. follow()와 같은 방법으로 잰다 */
function gvAlong(R, d) {
  const p = R.p,
    N = p.length - 1,
    i = Math.max(0, Math.min(N, Math.round(d))),
    j = p[Math.min(N, i + 9)],
    h = p[Math.max(0, i - 9)],
    l = (Math.hypot(j[0] - h[0], j[1] - h[1]) || 1) * (R.back ? -1 : 1);
  return [p[i][0], p[i][1], -(j[0] - h[0]) / l, -(j[1] - h[1]) / l];
}
function gvInit(k) {
  const P = {};
  for (const [n, w] of Object.entries(GVR[k])) {
    const p = gvPath(gvRoad(APT[k].rd, w)),
      N = p.length,
      at = (i) => p[((i % N) + N) % N],
      dir = (i) => Math.atan2(at(i + 2)[0] - at(i - 2)[0], at(i + 2)[1] - at(i - 2)[1]),
      // 굽은 곳에서 낼 수 있는 속도
      v = p.map((_, i) => {
        const d = Math.abs(((dir(i + 3) - dir(i - 3) + 9.4248) % 6.2832) - 3.1416) / 6;
        return Math.sqrt(1.1 / Math.max(d, 1e-3));
      }),
      hit = p.map(() => null);
    for (let j = 0; j < 2; j++)
      for (let i = N - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % N] ** 2 + 2));
    // 비행기가 지나는 구간
    for (const r of k === 'ss' ? ['push', 'taxi'] : ['vacate', 'stand']) {
      // 길의 끝에서 거꾸로 센다. 착륙해서 선 자리에 따라 활주로에서 나오는 길의 앞쪽 길이가 달라지기 때문
      const R = ROUTE[r],
        len = R.p.length;
      for (let d = -len; d < 0; d += 2) {
        const q = gvAlong(R, d + len);
        for (let i = 0; i < N; i++)
          if (Math.abs(p[i][0] - q[0]) < 42 && Math.abs(p[i][1] - q[1]) < 42 && gvHit(...p[i], q, 3.4, R.back)) {
            const h = (hit[i] = hit[i] || {});
            h[r] = h[r] ? [Math.min(h[r][0], d), Math.max(h[r][1], d)] : [d, d];
          }
      }
    }
    // 가까이 붙은 구간은 하나로 본다: 그 사이에 차가 서 있을 자리가 없다
    const Z = [];
    for (let i = 0; i < N; i++) {
      if (!hit[i]) continue;
      let z = Z[Z.length - 1];
      if (!z || i - z.b > 26) Z.push((z = { a: i, b: i, r: {} }));
      z.b = i;
      for (const [r, [c, e]] of Object.entries(hit[i]))
        z.r[r] = z.r[r] ? [Math.min(z.r[r][0], c), Math.max(z.r[r][1], e)] : [c, e];
    }
    P[n] = { p, v, Z, N };
  }
  const L = GVL[k].map(([kind, r, at, v, parts, len]) => ({ kind, r, R: P[r], s: at * P[r].N, v, max: v, parts, len }));
  return (GV[k] = { P, L, f: null });
}
const gvD2 = (a, b) => (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);
const gvMod = (a, n) => ((a % n) + n) % n;
/* 길 위의 s(m) 자리 */
const gvAt = (R, s) => {
  s = gvMod(s, R.N);
  const i = s | 0,
    t = s - i,
    a = R.p[i],
    b = R.p[(i + 1) % R.N];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
};
/* 차 몸통의 점들(앞에서 뒤로) */
const gvBody = (m) => {
  const o = [],
    n = Math.ceil(m.len / 2.5);
  for (let i = 0; i <= n; i++) o.push(gvAt(m.R, m.s - (m.len * i) / n));
  return o;
};
/* 비행기가 곧 지나가거나 지금 서 있는 구간인가 */
function gvShut(z, R, f, me) {
  const r = z.r[f.run],
    d = r && f.d - ROUTE[f.run].p.length;
  if (r && d < r[1] + 6 && d > r[0] - 180) return true;
  if (me)
    for (let i = z.a; i <= z.b; i += 3) {
      const p = R.p[i % R.N];
      if (gvHit(p[0], p[1], me, 3.4, f.tk > 0)) return true;
    }
  return false;
}
/* 길이 합쳐지는 곳에서 양보할 거리. 크게 도는 쪽이 곧게 가는 쪽을 먼저 보낸다(같으면 first가 먼저) */
function gvMeet(m, o, first) {
  if (o.v < 0.5) return 0;
  const at = (c, d) => c.R.p[gvMod((c.s | 0) + d, c.R.N)];
  // 같은 차로로 뒤따라오는 차는 상관없다
  for (let d = 0; d > -m.len - 30; d -= 2) if (gvD2(at(m, d), o.b[0]) < 6) return 0;
  const far = Math.min(45, o.v * 5 + 4);
  let mv = 99;
  for (let d = 2; d < 26; d += 2) {
    const p = at(m, d);
    mv = Math.min(mv, m.R.v[gvMod((m.s | 0) + d, m.R.N)]);
    let ov = 99;
    for (let e = 0; e < far; e += 2) {
      ov = Math.min(ov, o.R.v[gvMod((o.s | 0) + e, o.R.N)]);
      if (gvD2(p, at(o, e)) < 8.4) return mv < ov - 0.5 || (Math.abs(mv - ov) <= 0.5 && !first) ? d : 0;
    }
  }
  return 0;
}
function gvStep(dt) {
  const f = S.fl;
  if (!GVR[f.ap] || f.alt > 3000 || !dt) return;
  const G = GV[f.ap] || gvInit(f.ap),
    me = f.alt < 60 ? gvPose(f.x, f.z, f.yaw) : null,
    jump = !G.f || Math.hypot(G.f[0] - f.x, G.f[1] - f.z) > 30;
  G.f = [f.x, f.z];
  for (const m of G.L) m.b = gvBody(m);
  // 비행기가 다른 자리로 옮겨졌을 때(절차를 새로 시작할 때) 겹친 차는 그 구간 앞으로 물린다
  if (jump && me)
    for (const m of G.L) {
      const z = m.R.Z.find((z) => gvMod(m.s - z.a, m.R.N) < z.b - z.a + m.len);
      if (!z || !gvShut(z, m.R, f, me)) continue;
      m.s = gvMod(z.a - 5, m.R.N);
      m.v = 0;
      const on = () =>
        m.b.some((p) => G.L.some((o) => o !== m && o.b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 4)));
      m.b = gvBody(m);
      for (let i = 0; i < 20 && on(); i++) ((m.s = gvMod(m.s - 6, m.R.N)), (m.b = gvBody(m)));
    }
  G.L.forEach((m, i) => {
    const R = m.R,
      stop = (d) => Math.sqrt(2 * 1.3 * Math.max(0, d)),
      ahead = []; // 앞길에 있는 차까지의 거리
    let t = Math.min(m.max, R.v[m.s | 0]);
    for (const [j, o] of G.L.entries()) {
      const gap = j === i ? 1e9 : Math.sqrt(gvD2(o.b[0], m.b[0])) - o.len - 3;
      if (gap > 40) continue;
      for (let d = Math.max(1, gap | 0); d < 40; d++) {
        const p = R.p[((m.s | 0) + d) % R.N];
        if (!o.b.some((q) => gvD2(p, q) < 8.4)) continue;
        ahead.push([d, o]);
        // 서로 상대를 기다리면 목록에서 앞선 차가 먼저 간다
        if (!(o.by === m && i < j)) t = Math.min(t, stop(d - 6));
        break;
      }
      if (ahead.length && ahead[ahead.length - 1][1] === o) continue;
      const d = gvMeet(m, o, i < j);
      if (d) t = Math.min(t, stop(d - 6));
    }
    ahead.sort((a, b) => a[0] - b[0]);
    m.by = ahead[0] && ahead[0][0] < 12 ? ahead[0][1] : null;
    for (const z of R.Z) {
      const d = gvMod(z.a - m.s, R.N);
      if (d > 45) continue;
      // 건너편에 자리가 없으면 들어가지 않는다
      const full = ahead.some(([e, o]) => o.v < 1.5 && e < d + z.b - z.a + m.len + 6);
      if (full || gvShut(z, R, f, me)) t = Math.min(t, stop(d - 4));
    }
    m.v += Math.max(-3 * dt, Math.min(0.9 * dt, t - m.v));
    if (m.v < 0.02 && t < 0.05) m.v = 0;
    m.s = gvMod(m.s + m.v * dt, R.N);
  });
  G.t = clk();
}
/* 비행기 앞길에 차가 있는가. 지금 속도로 설 수 있는 거리에 여유를 더해 본다 */
function gvBlock(f, R) {
  const G = GV[f.ap];
  if (!G) return false;
  const far = (f.gs * f.gs) / (R.back ? 1.2 : 2.6) + 12;
  for (let d = 0; d <= far; d += 3) {
    if (f.d + d > R.p.length) break;
    const q = gvAlong(R, f.d + d);
    for (const m of G.L)
      if (m.b && gvD2(m.b[0], q) < 3600 && m.b.some((p) => gvHit(p[0], p[1], q, 2, R.back))) return true;
  }
  return false;
}
