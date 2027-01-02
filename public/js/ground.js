/* 계류장의 물건: 지상 차량, 짐수레, 견인차, 유리 탑승교, 차량 도로의 선. 움직임은 traffic.js가 정한다.
   차 모양과 색은 지어낸 것이고 실제 회사나 상표를 옮기지 않았다. 단위는 m, 차의 앞은 +z */
'use strict';
/* 재질 번호: 색과 함께 꼭짓점에 싣고 셰이더(K_CAR)가 읽는다 */
const PAINT = 8, // 윤기 나는 칠
  MATTE = 7, // 고무, 천, 쇠
  PANE = 6, // 어두운 유리
  CABIN = 5, // 어두운 유리, 밤에는 안이 밝다
  LAMP = 4, // 밤에 켜지는 등
  BLINK = 3; // 깜빡이는 경광등
/* 모양 모으기. 같은 조각 안에서 완만하게 꺾인 모서리는 매끈하게 이어 준다 */
function kit() {
  const P3 = [],
    N3 = [],
    K = [],
    col = new X3.Color();
  let from = 0;
  const tri = (c, m, a, b, d) => {
      col.set(c);
      for (const q of [a, b, d]) (P3.push(q[0], q[1], q[2]), K.push(col.r, col.g, col.b, m / 8));
    },
    // 지금까지 더한 조각의 법선을 정한다
    done = (crease = 0.78) => {
      const n = (P3.length - from) / 9,
        F = [],
        at = new Map();
      for (let i = 0; i < n; i++) {
        const o = from + i * 9,
          [ax, ay, az] = [P3[o + 3] - P3[o], P3[o + 4] - P3[o + 1], P3[o + 5] - P3[o + 2]],
          [bx, by, bz] = [P3[o + 6] - P3[o], P3[o + 7] - P3[o + 1], P3[o + 8] - P3[o + 2]],
          c = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx],
          l = Math.hypot(...c);
        F.push([c[0] / (l || 1), c[1] / (l || 1), c[2] / (l || 1), l]);
        for (let j = 0; j < 3; j++) {
          const k = [0, 1, 2].map((e) => Math.round(P3[o + j * 3 + e] * 500)).join();
          at.has(k) ? at.get(k).push(i) : at.set(k, [i]);
        }
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 3; j++) {
          const o = from + i * 9 + j * 3,
            k = [0, 1, 2].map((e) => Math.round(P3[o + e] * 500)).join(),
            a = F[i],
            s = [0, 0, 0];
          for (const q of at.get(k)) {
            const b = F[q];
            if (q === i || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > crease)
              for (let e = 0; e < 3; e++) s[e] += b[e] * (b[3] + 1e-6);
          }
          const l = Math.hypot(...s) || 1;
          N3.push(s[0] / l, s[1] / l, s[2] / l);
        }
      from = P3.length;
    };
  const o = {
    P3,
    N3,
    K,
    quad: (c, m, a, b, d, e) => (tri(c, m, a, b, d), tri(c, m, a, d, e), done()),
    box: (c, m, x, y, z, w, h, d) => {
      const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
      for (const f of [
        [
          [x0, y1, z1],
          [x1, y1, z1],
          [x1, y1, z0],
          [x0, y1, z0],
        ],
        [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
        ],
        [
          [x0, y0, z0],
          [x0, y0, z1],
          [x0, y1, z1],
          [x0, y1, z0],
        ],
        [
          [x1, y0, z1],
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
        ],
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        [
          [x1, y0, z0],
          [x0, y0, z0],
          [x0, y1, z0],
          [x1, y1, z0],
        ],
      ])
        (tri(c, m, f[0], f[1], f[2]), tri(c, m, f[0], f[2], f[3]));
      done();
    },
    // 두 점을 잇는 각재. w는 옆, h는 위아래 두께
    beam: (c, m, p, q, w, h = w) => {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
        l = Math.hypot(...d) || 1,
        f = Math.hypot(d[0], d[2]),
        s = f < 1e-4 ? [1, 0, 0] : [d[2] / f, 0, -d[0] / f],
        u = [(d[1] * s[2] - d[2] * s[1]) / l, (d[2] * s[0] - d[0] * s[2]) / l, (d[0] * s[1] - d[1] * s[0]) / l],
        at = (e, i, j) => e.map((v, n) => v + (s[n] * i * w) / 2 + (u[n] * j * h) / 2),
        R = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];
      R.forEach((a, i) => {
        const b = R[(i + 1) % 4];
        tri(c, m, at(p, ...a), at(p, ...b), at(q, ...b));
        tri(c, m, at(p, ...a), at(q, ...b), at(q, ...a));
      });
      const [A, B] = [p, q].map((e) => R.map((r) => at(e, ...r)));
      (tri(c, m, A[0], A[2], A[1]),
        tri(c, m, A[0], A[3], A[2]),
        tri(c, m, B[0], B[1], B[2]),
        tri(c, m, B[0], B[2], B[3]));
      done();
    },
    /* 돌려 깎은 모양. prof는 [축을 따라간 거리, 반지름, 색, 재질]의 줄, 축은 x(0), y(1), z(2) */
    lathe: (x, y, z, ax, prof, n = 14, sy = 1) => {
      const at = ([e, r], i) => {
        const a = ((i + 0.5) / n) * 6.28319,
          u = Math.cos(a) * r,
          v = Math.sin(a) * r * sy;
        return ax === 0 ? [x + e, y + v, z + u] : ax === 1 ? [x + u, y + e, z + v] : [x + u, y + v, z + e];
      };
      // 어느 쪽으로 돌려도 면이 바깥을 보게 한다
      const e = prof[prof.length - 1][0] - prof[0][0],
        out = e < 0 !== (ax === 2),
        T = (c, m, a, b, d) => (out ? tri(c, m, a, b, d) : tri(c, m, a, d, b));
      for (let j = 0; j < prof.length - 1; j++)
        for (let i = 0; i < n; i++) {
          const [a, b] = [prof[j], prof[j + 1]],
            [c, m] = [a[2] || prof[0][2], a[3] || prof[0][3]];
          if (a[1] > 1e-3) T(c, m, at(a, i), at(a, i + 1), at(b, i + 1));
          if (b[1] > 1e-3) T(c, m, at(a, i), at(b, i + 1), at(b, i));
        }
      done(0.7);
    },
    // 바퀴: 바깥쪽만 휠이 보인다
    wheel: (x, z, r, w, y = r) => {
      const s = Math.sign(x) || 1,
        T = '#1b1d1f',
        R = '#8d959a';
      o.lathe(
        x,
        y,
        z,
        0,
        [
          [-s * w * 0.5, 0, T, MATTE],
          [-s * w * 0.5, r * 0.9, T, MATTE],
          [-s * w * 0.36, r, T, MATTE],
          [s * w * 0.36, r, T, MATTE],
          [s * w * 0.5, r * 0.9, T, MATTE],
          [s * w * 0.5, r * 0.64, R, MATTE],
          [s * w * 0.4, r * 0.58, '#6b7378', MATTE],
          [s * w * 0.34, r * 0.27, R, MATTE],
          [s * w * 0.5, r * 0.2, R, MATTE],
          [s * w * 0.5, 0],
        ],
        14,
      );
    },
    /* 둥근 네모를 층층이 쌓은 차체. 층은 { y, w 반폭, b 뒤 끝, f 앞 끝, r 모서리 반지름, c 다음 층까지의 칠 }.
       y는 숫자나 z의 함수(바퀴집), zs는 옆면을 나누는 자리, c는 [색, 재질]이나 (면, 자리)를 받는 함수 */
    loft: (L, zs = [], xs = [0]) => {
      const q = 4,
        zd = [...new Set(zs)].sort((a, b) => b - a),
        xd = [...xs].sort((a, b) => a - b),
        seg = [],
        ring = ({ y, w, b, f, r }) => {
          const out = [],
            add = (x, z) => out.push([x, typeof y === 'function' ? y(z) : y, z]),
            cl = (z) => Math.max(b + r, Math.min(f - r, z)),
            arc = (x, z, fn) => {
              for (let i = 1; i < q; i++) {
                const t = (i / q) * 1.5708,
                  [u, v] = fn(Math.cos(t), Math.sin(t));
                add(x + u * r, z + v * r);
              }
            };
          // 오른쪽(+x) 앞에서 뒤로, 뒷면, 왼쪽, 앞면
          for (const z of [99, ...zd, -99]) add(w, cl(z));
          arc(w - r, b + r, (c, s) => [c, -s]);
          for (const x of [1, ...xd.slice().reverse(), -1]) add(x * (w - r), b);
          arc(-(w - r), b + r, (c, s) => [-s, -c]);
          for (const z of [-99, ...zd.slice().reverse(), 99]) add(-w, cl(z));
          arc(-(w - r), f - r, (c, s) => [-c, s]);
          for (const x of [-1, ...xd, 1]) add(x * (w - r), f);
          arc(w - r, f - r, (c, s) => [s, c]);
          return out;
        },
        rings = L.map(ring);
      // 면 이름과 자리
      const S = (k, v) => {
          for (let i = 0; i < v.length - 1; i++) seg.push([k, (v[i] + v[i + 1]) / 2]);
        },
        C = (k) => {
          for (let i = 0; i < q; i++) seg.push([k, 0]);
        };
      S('r', [99, ...zd, -99]);
      C('rb');
      S('b', [1, ...xd.slice().reverse(), -1]);
      C('lb');
      S('l', [-99, ...zd.slice().reverse(), 99]);
      C('lf');
      S('f', [-1, ...xd, 1]);
      C('rf');
      const N = rings[0].length;
      for (let j = 0; j < L.length - 1; j++)
        for (let i = 0; i < N; i++) {
          const c = L[j].c,
            [cc, m] = typeof c === 'function' ? c(...seg[i]) : c,
            [a, b, d, e] = [rings[j][i], rings[j][(i + 1) % N], rings[j + 1][(i + 1) % N], rings[j + 1][i]];
          tri(cc, m, a, b, d);
          tri(cc, m, a, d, e);
        }
      // 위 뚜껑
      const T = rings[L.length - 1],
        l = L[L.length - 1],
        mid = [0, T[0][1], (l.b + l.f) / 2];
      for (let i = 0; i < N; i++) tri(l.c[0], l.c[1], T[i], T[(i + 1) % N], mid);
      done();
    },
    // 모서리를 조금 둥글린 상자
    rbox: (c, m, x, y, z, w, h, d, r = 0.06) => {
      const k = kit(),
        e = Math.min(r, h / 2.2);
      k.loft([
        { y: y, w: w / 2 - e, b: -d / 2 + e, f: d / 2 - e, r: r, c: [c, m] },
        { y: y + e, w: w / 2, b: -d / 2, f: d / 2, r: r * 1.3, c: [c, m] },
        { y: y + h - e, w: w / 2, b: -d / 2, f: d / 2, r: r * 1.3, c: [c, m] },
        { y: y + h, w: w / 2 - e, b: -d / 2 + e, f: d / 2 - e, r: r, c: [c, m] },
      ]);
      o.add(k, new X3.Matrix4().makeTranslation(x, 0, z));
    },
    // 다른 모양을 옮겨 붙인다
    add: (k, M) => {
      const e = M.elements,
        g = (a, t, i) => {
          const [x, y, z] = [a[i], a[i + 1], a[i + 2]];
          for (let n = 0; n < 3; n++) t.push(e[n] * x + e[n + 4] * y + e[n + 8] * z + (t === P3 ? e[n + 12] : 0));
        };
      for (let i = 0; i < k.P3.length; i += 3) (g(k.P3, P3, i), g(k.N3, N3, i));
      for (const v of k.K) K.push(v);
      from = P3.length;
    },
    // 땅 위 자리 x, z와 보는 쪽 a
    put: (k, x, z, a = 0) => o.add(k, new X3.Matrix4().makeRotationY(a).setPosition(x, 0, z)),
    geo: () => {
      if (o.g) return o.g;
      const g = (o.g = new X3.BufferGeometry());
      g.setAttribute('position', new X3.Float32BufferAttribute(P3, 3));
      g.setAttribute(
        'normal',
        new X3.Int8BufferAttribute(
          N3.map((v) => Math.round(v * 127)),
          3,
          true,
        ),
      );
      g.setAttribute(
        'color',
        new X3.Uint8BufferAttribute(
          K.map((v) => Math.round(Math.min(1, v) * 255)),
          4,
          true,
        ),
      );
      return g;
    },
    mesh: (m = carMat()) => {
      const q = new X3.Mesh(o.geo(), m);
      q.layers.enable(1);
      return q;
    },
  };
  return o;
}
let carM, glzM;
const carMat = () => carM || (carM = wMat({ vertexColors: true, side: X3.DoubleSide }, 'CAR')),
  glzMat = () =>
    glzM || (glzM = wMat({ vertexColors: true, side: X3.DoubleSide, transparent: true, depthWrite: false }, 'GLZ'));
/* 유리만 모은 것: 그림자를 드리우지 않는다 */
const paneMesh = (k) => {
  const m = k.mesh(glzMat());
  m.layers.disable(1);
  m.renderOrder = 4;
  return m;
};
/* ── 차량 ── */
const DARK = '#2a2f33',
  GLASS = '#1d262c',
  WHT = '#d4d8d6',
  TRIM = '#3a4146',
  STEEL = '#878f93',
  YEL = '#bf9430';
/* 바퀴집: 바퀴 둘레 R만큼 차체 밑을 둥글게 판다 */
const arch = (y0, zs, r, R) => [
  (z) => {
    const c = zs.find((q) => Math.abs(z - q) < R + 1e-4);
    return c === undefined ? y0 : Math.max(y0, r + Math.sqrt(Math.max(0, R * R - (z - c) ** 2)));
  },
  zs.flatMap((c) => [
    ...Array.from({ length: 9 }, (_, i) => c + Math.cos((i / 8) * Math.PI) * R * 0.9999),
    c + R * 1.002,
    c - R * 1.002,
  ]),
];
const within = (u, A) => A.some(([a, b]) => u > a && u < b);
/* 앞뒤 등, 거울, 번호판 자리 */
function carLamps(k, w, f, b, yf, yb) {
  for (const s of [-1, 1]) {
    k.rbox('#e9ece6', LAMP, s * (w - 0.27), yf, f, 0.34, 0.17, 0.07, 0.03);
    k.rbox('#8e2a22', LAMP, s * (w - 0.17), yb, b, 0.18, 0.26, 0.06, 0.03);
  }
  k.box('#c9cdca', MATTE, 0, yb - 0.16, b - 0.01, 0.5, 0.12, 0.04);
}
const beacon = (k, x, y, z) =>
  k.lathe(
    x,
    y,
    z,
    1,
    [
      [0, 0.1, DARK, MATTE],
      [0.05, 0.1, '#e08a1e', BLINK],
      [0.17, 0.085, '#e08a1e', BLINK],
      [0.2, 0],
    ],
    10,
  );
const mirror = (k, w, y, z) => {
  for (const s of [-1, 1]) {
    k.beam(DARK, MATTE, [s * w, y, z], [s * (w + 0.2), y + 0.03, z + 0.05], 0.04);
    k.rbox(DARK, MATTE, s * (w + 0.25), y - 0.17, z + 0.05, 0.15, 0.32, 0.09, 0.03);
  }
};
const MK = {
  /* 계류장 버스: 낮은 바닥, 넓은 유리, 양쪽에 문 세 개 */
  bus: (k) => {
    const W = [-4.1, 4.1],
      [a1, za] = arch(0.3, W, 0.48, 0.62),
      dr = [
        [1.5, 3.1],
        [-0.8, 0.8],
        [-3.1, -1.5],
      ],
      e = 0.05,
      win = [
        [3.1 + e, 5.9],
        [0.8 + e, 1.5 - e],
        [-1.5 + e, -0.8 - e],
        [-6.3, -3.1 - e],
      ],
      zs = [
        ...za,
        ...dr.flatMap(([p, q]) => [p, p + e, (p + q) / 2 - e / 2, (p + q) / 2 + e / 2, q - e, q]),
        ...win.flat(),
      ],
      leaf = dr.flatMap(([p, q]) => [
        [p + e, (p + q) / 2 - e / 2],
        [(p + q) / 2 + e / 2, q - e],
      ]),
      side = (s) => s === 'r' || s === 'l',
      SK = '#48606f',
      G = [GLASS, CABIN],
      low = (s, u) => (side(s) && within(u, leaf) ? G : side(s) && within(u, dr) ? [DARK, MATTE] : [SK, PAINT]),
      mid = (s, u) =>
        side(s) && within(u, leaf) ? G : side(s) && within(u, dr) ? [DARK, MATTE] : s === 'f' ? G : [WHT, PAINT],
      up = (s, u) =>
        side(s)
          ? within(u, leaf) || within(u, win)
            ? G
            : [DARK, MATTE]
          : s === 'f' || /f$/.test(s)
            ? G
            : s === 'b'
              ? G
              : [WHT, PAINT],
      B = { b: -6.9, r: 0.32 };
    k.loft(
      [
        { ...B, y: a1, w: 1.46, f: 6.86, c: low },
        { ...B, y: (z) => Math.max(0.72, a1(z)), w: 1.5, f: 6.9, c: mid },
        { ...B, y: 1.2, w: 1.5, f: 6.9, c: up },
        { ...B, y: 2.42, w: 1.46, b: -6.88, f: 6.76, c: [WHT, PAINT] },
        { ...B, y: 2.72, w: 1.43, b: -6.86, f: 6.7, c: [WHT, PAINT] },
        { ...B, y: 2.86, w: 1.33, b: -6.76, f: 6.58, c: [WHT, PAINT] },
        { ...B, y: 2.91, w: 1.15, b: -6.6, f: 6.4, c: ['#c6cbc9', PAINT] },
      ],
      zs,
    );
    k.box(DARK, MATTE, 0, 0.26, 0, 2.3, 0.3, 13);
    k.rbox('#c3c9c8', PAINT, 0, 2.88, -3.6, 1.7, 0.17, 2.6, 0.07);
    k.rbox('#c3c9c8', PAINT, 0, 2.88, 2.2, 1.7, 0.17, 2.1, 0.07);
    k.box('#d8943a', LAMP, 0, 2.47, 6.745, 1.3, 0.16, 0.03);
    k.beam(DARK, MATTE, [0.15, 1.16, 6.94], [0.75, 1.95, 6.86], 0.03);
    k.beam(DARK, MATTE, [-0.85, 1.16, 6.94], [-0.25, 1.95, 6.86], 0.03);
    for (const s of [-1, 1]) {
      k.beam(DARK, MATTE, [s * 1.36, 2.5, 6.6], [s * 1.62, 2.45, 7.05], 0.05);
      k.rbox(DARK, MATTE, s * 1.62, 2.0, 7.05, 0.2, 0.46, 0.1, 0.03);
      for (const z of W) k.wheel(s * 1.3, z, 0.48, 0.3);
    }
    carLamps(k, 1.42, 6.9, -6.9, 0.62, 0.86);
    beacon(k, 0.9, 2.88, 5.9);
  },
  /* 짐수레를 끄는 작은 차 */
  tug: (k) => {
    const [a, za] = arch(0.26, [-0.95, 0.95], 0.34, 0.43);
    k.loft(
      [
        { y: a, w: 0.72, b: -1.55, f: 1.55, r: 0.12, c: [YEL, PAINT] },
        { y: (z) => Math.max(0.5, a(z)), w: 0.76, b: -1.6, f: 1.6, r: 0.16, c: [YEL, PAINT] },
        { y: 0.84, w: 0.75, b: -1.6, f: 1.58, r: 0.16, c: [YEL, PAINT] },
        { y: 0.9, w: 0.7, b: -1.55, f: 1.52, r: 0.14, c: ['#54595b', MATTE] },
      ],
      za,
    );
    k.rbox(YEL, PAINT, 0, 0.86, 1.02, 1.3, 0.3, 0.98, 0.09); // 기관 덮개
    for (let i = 0; i < 4; i++) k.box(DARK, MATTE, 0, 0.42 + i * 0.09, 1.6, 0.66, 0.04, 0.03);
    k.rbox(TRIM, MATTE, 0, 0.88, -0.62, 1.16, 0.2, 0.5, 0.05);
    k.rbox(TRIM, MATTE, 0, 1.06, -0.9, 1.16, 0.46, 0.14, 0.05);
    k.rbox('#6d7376', MATTE, 0, 0.88, -1.27, 1.3, 0.22, 0.5, 0.05);
    k.beam(DARK, MATTE, [0.3, 1.1, 0.5], [0.3, 1.34, 0.22], 0.05);
    k.lathe(
      0.3,
      1.34,
      0.2,
      1,
      [
        [0, 0.17, DARK, MATTE],
        [0.03, 0.19],
        [0.05, 0.16],
        [0.03, 0.12],
      ],
      10,
    );
    for (const s of [-1, 1]) {
      k.beam(DARK, MATTE, [s * 0.64, 0.9, 0.62], [s * 0.6, 1.88, 0.3], 0.06);
      k.beam(DARK, MATTE, [s * 0.64, 0.9, -1.02], [s * 0.6, 1.88, -0.98], 0.06);
      for (const z of [-0.95, 0.95]) k.wheel(s * 0.66, z, 0.34, 0.22);
    }
    k.beam(GLASS, PANE, [0, 1.14, 0.53], [0, 1.84, 0.31], 1.16, 0.03);
    k.rbox(WHT, PAINT, 0, 1.87, -0.33, 1.4, 0.09, 1.6, 0.04);
    k.beam(DARK, MATTE, [0, 0.4, -1.55], [0, 0.4, -1.75], 0.16, 0.12);
    carLamps(k, 0.76, 1.6, -1.6, 0.66, 0.6);
    beacon(k, 0, 1.95, -0.8);
  },
  /* 덮개 달린 짐수레와 컨테이너를 얹은 수레. 길이 3.6m마다 이어진다 */
  cart: (k) => {
    cartBase(k);
    for (const x of [-0.72, 0.72])
      for (const z of [-1.26, 0, 1.26]) k.beam(STEEL, MATTE, [x, 0.66, z], [x, 1.92, z], 0.05);
    k.loft([
      { y: 1.9, w: 0.78, b: -1.36, f: 1.36, r: 0.08, c: ['#a9b0b1', PAINT] },
      { y: 1.96, w: 0.78, b: -1.36, f: 1.36, r: 0.08, c: ['#a9b0b1', PAINT] },
      { y: 2.05, w: 0.5, b: -1.3, f: 1.3, r: 0.08, c: ['#b4babb', PAINT] },
    ]);
    // 반쯤 걷은 커튼: 주름을 접어 그린다
    for (const x of [-1, 1])
      for (const [a, b] of [
        [-1.26, -0.42],
        [0.5, 1.26],
      ])
        for (let i = 0, n = 7; i < n; i++) {
          const z = (e) => a + ((b - a) * e) / n,
            q = (e) => x * (0.72 + (e % 2 ? 0.035 : 0));
          k.quad(
            '#42586a',
            MATTE,
            [q(i), 0.68, z(i)],
            [q(i + 1), 0.68, z(i + 1)],
            [q(i + 1), 1.9, z(i + 1)],
            [q(i), 1.9, z(i)],
          );
        }
    k.box('#42586a', MATTE, 0, 0.68, -1.27, 1.4, 1.22, 0.03);
    k.box('#42586a', MATTE, 0, 0.68, 1.27, 1.4, 1.22, 0.03);
    // 안에 쌓은 가방
    [
      ['#3d4348', -0.3, 0.66, -0.7, 0.72, 0.5, 0.9],
      ['#6b3d36', 0.34, 0.66, -0.1, 0.55, 0.42, 0.72],
      ['#2f4257', -0.28, 0.66, 0.35, 0.66, 0.56, 0.8],
      ['#54524a', 0.3, 0.66, 0.85, 0.6, 0.48, 0.62],
      ['#39414f', 0, 1.14, 0.3, 0.62, 0.36, 0.8],
      ['#5a4a3a', 0.1, 1.1, -0.55, 0.7, 0.4, 0.66],
    ].forEach((q) => k.rbox(q[0], MATTE, ...q.slice(1), 0.06));
  },
  uld: (k) => {
    cartBase(k);
    // 아래 한쪽이 깎인 알루미늄 컨테이너
    const s = [
        [-0.72, 0.72],
        [0.5, 0.72],
        [0.8, 1.1],
        [0.8, 2.06],
        [-0.72, 2.06],
      ],
      A = '#a4abad';
    s.forEach((p, i) => {
      const q = s[(i + 1) % s.length];
      k.quad(A, PAINT, [p[0], p[1], -1.15], [q[0], q[1], -1.15], [q[0], q[1], 1.15], [p[0], p[1], 1.15]);
      for (const z of [-1.16, -0.4, 0.4, 1.16]) k.beam('#7f878a', MATTE, [...p, z], [...q, z], 0.05);
    });
    for (const z of [-1.15, 1.15])
      for (let i = 1; i < 4; i++) k.quad(A, PAINT, [...s[0], z], [...s[i], z], [...s[i + 1], z], [...s[0], z]);
    k.box('#4c5b66', MATTE, -0.735, 0.82, 0, 0.02, 1.12, 1.9);
  },
  /* 승합차 */
  van: (k) => {
    const W = [-1.5, 1.5],
      [a, za] = arch(0.28, W, 0.35, 0.44),
      win = [
        [0.42, 1.55],
        [-0.72, 0.34],
        [-2.3, -0.8],
      ],
      V = '#c9cecd',
      G = [GLASS, PANE],
      B = { b: -2.6, r: 0.24 };
    k.loft(
      [
        { ...B, y: a, w: 0.92, f: 2.5, c: [TRIM, MATTE] },
        { ...B, y: (z) => Math.max(0.46, a(z)), w: 0.96, f: 2.6, c: [V, PAINT] },
        { ...B, y: 0.86, w: 0.97, f: 2.57, c: [V, PAINT] },
        { ...B, y: 1.0, w: 0.95, f: 2.42, c: [V, PAINT] },
        {
          ...B,
          y: 1.16,
          w: 0.93,
          f: 1.78,
          c: (s, u) =>
            s === 'f' || (s === 'b' && Math.abs(u) > 0.04) || (/^[rl]$/.test(s) && within(u, win)) ? G : [V, PAINT],
        },
        { ...B, y: 1.78, w: 0.84, b: -2.54, f: 0.98, c: [V, PAINT] },
        { ...B, y: 1.95, w: 0.78, b: -2.48, f: 0.74, c: [V, PAINT] },
        { ...B, y: 2.02, w: 0.6, b: -2.3, f: 0.5, c: [V, PAINT] },
      ],
      [...za, ...win.flat()],
      [-0.06, 0.06],
    );
    k.box('#23282b', MATTE, 0, 0.3, 0, 1.5, 0.3, 4.7);
    k.rbox(DARK, MATTE, 0, 0.5, 2.58, 1.1, 0.22, 0.08, 0.03);
    k.box('#bb8a2d', PAINT, 0.975, 0.72, 0, 0.012, 0.1, 1.9);
    k.box('#bb8a2d', PAINT, -0.975, 0.72, 0, 0.012, 0.1, 1.9);
    for (const s of [-1, 1]) for (const z of W) k.wheel(s * 0.84, z, 0.35, 0.22);
    carLamps(k, 0.9, 2.53, -2.6, 0.8, 0.9);
    mirror(k, 0.92, 1.24, 1.5);
    beacon(k, 0, 2.01, -0.4);
  },
  /* 계류장 순찰차: 지붕에 긴 경광등 */
  ops: (k) => {
    const W = [-1.4, 1.4],
      [a, za] = arch(0.3, W, 0.37, 0.46),
      win = [
        [0.06, 1.1],
        [-1.0, -0.02],
        [-1.95, -1.08],
      ],
      V = '#b8912f',
      G = [GLASS, PANE],
      B = { b: -2.34, r: 0.22 };
    k.loft(
      [
        { ...B, y: a, w: 0.9, f: 2.26, c: [TRIM, MATTE] },
        { ...B, y: (z) => Math.max(0.5, a(z)), w: 0.95, f: 2.35, c: [V, PAINT] },
        { ...B, y: 0.88, w: 0.95, f: 2.32, c: [WHT, PAINT] },
        { ...B, y: 1.0, w: 0.93, f: 2.2, c: [WHT, PAINT] },
        {
          ...B,
          y: 1.1,
          w: 0.9,
          f: 1.16,
          c: (s, u) => (s === 'f' || s === 'b' || (/^[rl]$/.test(s) && within(u, win)) ? G : [WHT, PAINT]),
        },
        { ...B, y: 1.6, w: 0.78, b: -2.12, f: 0.42, c: [WHT, PAINT] },
        { ...B, y: 1.7, w: 0.72, b: -2.0, f: 0.2, c: [WHT, PAINT] },
        { ...B, y: 1.74, w: 0.5, b: -1.8, f: 0, c: [WHT, PAINT] },
      ],
      [...za, ...win.flat()],
    );
    k.box('#23282b', MATTE, 0, 0.32, 0, 1.45, 0.3, 4.2);
    k.rbox(DARK, MATTE, 0, 0.56, 2.33, 1.0, 0.2, 0.08, 0.03);
    for (const s of [-1, 1]) {
      for (const z of W) k.wheel(s * 0.83, z, 0.37, 0.23);
      k.beam(DARK, MATTE, [s * 0.62, 1.74, 0.05], [s * 0.62, 1.74, -1.8], 0.05);
    }
    k.rbox('#e08a1e', BLINK, 0, 1.8, -0.35, 1.15, 0.12, 0.26, 0.04);
    carLamps(k, 0.9, 2.28, -2.34, 0.8, 0.86);
    mirror(k, 0.9, 1.16, 0.95);
  },
  /* 기내식 차: 앞 운전실과 가위처럼 올라가는 짐칸. up만큼 짐칸을 올린다 */
  cater: (k, up = 0) => {
    const W = [-1.95, 2.35];
    cabOver(k, 4.1, 2.35, 1.2, '#c9cecd');
    k.box(DARK, MATTE, 0, 0.62, -0.6, 0.9, 0.24, 7);
    k.rbox('#5a6266', MATTE, 0, 0.84, -0.95, 2.1, 0.14, 6.1, 0.04);
    for (const s of [-1, 1]) {
      for (const z of W) k.wheel(s * 1.0, z, 0.47, 0.34);
      k.rbox(TRIM, MATTE, s * 1.02, 0.42, 0.3, 0.3, 0.36, 1.5, 0.05);
      // 짐칸을 올린 만큼 가위 다리가 벌어진다
      if (up > 0.3)
        for (const [z0, z1] of [
          [-3.4, 1.5],
          [1.5, -3.4],
        ])
          k.beam('#7a8286', MATTE, [s * 0.82, 0.98, z0], [s * 0.82, 1.06 + up, z1], 0.1, 0.16);
    }
    const y = 1.0 + up,
      C = '#cfd4d3';
    k.rbox(C, PAINT, 0, y, -0.95, 2.44, 2.3, 6.1, 0.07);
    for (const s of [-1, 1]) {
      k.box('#5d7a72', PAINT, s * 1.228, y + 0.42, -0.95, 0.014, 0.34, 5.9);
      for (let i = 0; i < 6; i++) k.box('#b4bbbb', MATTE, s * 1.226, y + 0.9, -3.5 + i * 1.02, 0.014, 1.25, 0.035);
    }
    k.box('#aab1b1', MATTE, 0, y + 0.15, -4.01, 1.9, 1.95, 0.03);
    // 앞쪽 발판과 난간
    if (up > 0.3) {
      k.box(STEEL, MATTE, 0, y, 2.9, 2.2, 0.1, 1.7);
      for (const s of [-1.05, 1.05]) {
        k.beam(YEL, MATTE, [s, y + 1.05, 2.1], [s, y + 1.05, 3.7], 0.05);
        for (const z of [2.15, 2.9, 3.68]) k.beam(YEL, MATTE, [s, y + 0.1, z], [s, y + 1.05, z], 0.045);
      }
    }
    carLamps(k, 1.14, 4.1, -4.02, 0.66, 0.66);
    beacon(k, 0.7, up > 0.3 ? 2.52 : 2.52, 3.3);
  },
  /* 급유차: 타원 탱크 */
  fuel: (k) => {
    cabOver(k, 4.5, 2.7, 1.22, '#c2c8c7');
    k.box(DARK, MATTE, 0, 0.66, -0.7, 0.9, 0.26, 7.6);
    const T = '#c8cdcb',
      p = (e, r) => [e, r, T, PAINT];
    k.lathe(
      0,
      2.02,
      0,
      2,
      [p(-4.3, 0), p(-4.28, 0.7), p(-4.15, 1.0), p(-3.95, 1.1), p(2.05, 1.1), p(2.25, 1.0), p(2.36, 0.7), p(2.38, 0)],
      22,
      0.88,
    );
    for (const z of [-3.2, -1.7, -0.2, 1.3])
      k.lathe(
        0,
        2.02,
        z,
        2,
        [
          [-0.04, 1.115, '#9aa2a4', MATTE],
          [0.04, 1.115],
        ],
        22,
        0.88,
      );
    k.box('#8a9296', MATTE, 0, 2.96, -0.95, 0.6, 0.05, 5.6);
    for (const s of [-1, 1]) {
      k.rbox('#5f676b', MATTE, s * 0.98, 0.5, -0.4, 0.5, 0.62, 1.7, 0.05);
      k.box('#a3552e', PAINT, s * 1.108, 1.96, -0.95, 0.014, 0.13, 5.7);
      for (const z of [-2.1, -3.3, 2.75]) k.wheel(s * 1.0, z, 0.5, 0.36);
      k.beam(STEEL, MATTE, [s * 0.34, 3.3, -3.6], [s * 0.34, 3.3, 1.7], 0.04);
      for (const z of [-3.6, -1.8, 0, 1.7]) k.beam(STEEL, MATTE, [s * 0.34, 2.96, z], [s * 0.34, 3.3, z], 0.035);
      for (const z of [-2.1, -3.3]) k.rbox(DARK, MATTE, s * 1.0, 1.04, z, 0.4, 0.05, 1.05, 0.03);
    }
    // 호스 감는 통
    k.lathe(
      -0.35,
      1.02,
      1.55,
      0,
      [
        [0, 0, '#22262a', MATTE],
        [0, 0.34],
        [0.7, 0.34],
        [0.7, 0],
      ],
      14,
    );
    carLamps(k, 1.14, 4.5, -4.34, 0.68, 0.82);
    beacon(k, 0.7, 2.52, 3.7);
  },
  /* 벨트 차: 앞(+z)이 비행기 쪽으로 올라간다 */
  belt: (k) => {
    const W = [-1.5, 1.4],
      [a, za] = arch(0.34, W, 0.38, 0.47);
    k.loft(
      [
        { y: a, w: 0.92, b: -2.7, f: 2.4, r: 0.16, c: [WHT, PAINT] },
        { y: (z) => Math.max(0.56, a(z)), w: 0.96, b: -2.75, f: 2.45, r: 0.18, c: [WHT, PAINT] },
        { y: 0.9, w: 0.96, b: -2.75, f: 2.45, r: 0.18, c: [WHT, PAINT] },
        { y: 0.95, w: 0.9, b: -2.7, f: 2.4, r: 0.16, c: ['#5a6064', MATTE] },
      ],
      za,
    );
    for (const s of [-1, 1]) for (const z of W) k.wheel(s * 0.84, z, 0.38, 0.26);
    const at = (z) => 1.12 + (z + 3.5) * 0.235;
    k.beam('#24282b', MATTE, [-0.3, at(-3.6) + 0.1, -3.6], [-0.3, at(3.7) + 0.1, 3.7], 0.78, 0.06);
    for (const x of [-0.74, 0.14]) {
      k.beam('#c3c8c7', PAINT, [x, at(-3.65), -3.65], [x, at(3.75), 3.75], 0.09, 0.26);
      k.beam(YEL, MATTE, [x, at(-1.4) + 0.72, -1.4], [x, at(3.5) + 0.72, 3.5], 0.045);
      for (const z of [-1.4, 0.2, 1.8, 3.5]) k.beam(YEL, MATTE, [x, at(z) + 0.1, z], [x, at(z) + 0.72, z], 0.04);
    }
    for (const z of [-3.65, 3.75])
      k.lathe(
        -0.7,
        at(z) + 0.02,
        z,
        0,
        [
          [0, 0, '#24282b', MATTE],
          [0, 0.13],
          [0.8, 0.13],
          [0.8, 0],
        ],
        10,
      );
    for (const x of [-0.6, 0]) k.beam('#9ba3a6', MATTE, [x, 0.95, 0.3], [x, at(1.6) - 0.1, 1.6], 0.09);
    // 운전석
    k.rbox(TRIM, MATTE, 0.58, 0.95, -0.9, 0.5, 0.42, 0.5, 0.05);
    k.rbox(TRIM, MATTE, 0.58, 1.3, -1.16, 0.5, 0.5, 0.12, 0.05);
    k.rbox(WHT, PAINT, 0.58, 0.95, 0.1, 0.58, 0.5, 0.4, 0.06);
    k.beam(DARK, MATTE, [0.58, 1.4, 0], [0.58, 1.6, -0.22], 0.05);
    k.lathe(
      0.58,
      1.6,
      -0.24,
      1,
      [
        [0, 0.16, DARK, MATTE],
        [0.03, 0.18],
        [0.05, 0.15],
        [0.03, 0.11],
      ],
      10,
    );
    carLamps(k, 0.94, 2.44, -2.75, 0.66, 0.66);
    beacon(k, 0.8, 0.95, -2.4);
  },
  /* 지상 전원차 */
  gpu: (k) => {
    k.box(DARK, MATTE, 0, 0.34, 0, 1.3, 0.14, 2.5);
    k.rbox('#c6cbc9', PAINT, 0, 0.46, 0, 1.42, 1.12, 2.5, 0.1);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) k.box('#3a4247', MATTE, s * 0.712, 0.76 + i * 0.1, -0.5, 0.02, 0.055, 1.05);
      k.box('#98a0a2', MATTE, s * 0.712, 0.72, 0.62, 0.014, 0.66, 0.7);
      for (const z of [-0.82, 0.82]) k.wheel(s * 0.64, z, 0.25, 0.18);
    }
    k.box(YEL, MATTE, 0, 0.5, 1.253, 1.2, 0.12, 0.02);
    k.beam(STEEL, MATTE, [0, 0.4, 1.25], [0, 0.34, 2.2], 0.08);
    k.lathe(
      0.45,
      1.58,
      -0.9,
      1,
      [
        [0, 0.07, '#4b5154', MATTE],
        [0.28, 0.07],
        [0.28, 0],
      ],
      8,
    );
    // 비행기로 가는 전선
    k.beam('#22262a', MATTE, [0.3, 0.9, -1.25], [0.4, 0.05, -1.7], 0.07);
  },
  cone: (k) => {
    k.rbox('#33373a', MATTE, 0, 0, 0, 0.42, 0.05, 0.42, 0.03);
    const O = '#c2532a',
      H = '#dfe1dc';
    k.lathe(
      0,
      0.05,
      0,
      1,
      [
        [0, 0.155, O, MATTE],
        [0.24, 0.115, H, MATTE],
        [0.4, 0.088, O, MATTE],
        [0.66, 0.035, O, MATTE],
        [0.67, 0],
      ],
      12,
    );
  },
  /* 승객 계단차: 탑승교가 없는 자리에서 쓴다. 앞(+z)이 문 쪽 */
  stair: (k) => {
    k.box(DARK, MATTE, 0, 0.45, -0.3, 1.5, 0.3, 6.6);
    k.rbox(WHT, PAINT, 0, 0.5, -3.1, 2.0, 0.62, 1.3, 0.1);
    for (const s of [-1, 1]) for (const z of [-2.7, 1.9]) k.wheel(s * 0.88, z, 0.38, 0.26);
    for (let i = 0; i < 15; i++)
      k.box(i % 2 ? '#7d8589' : '#878f93', MATTE, 0, 0.72 + i * 0.178, -3 + i * 0.3, 1.4, 0.05, 0.32);
    k.box('#878f93', MATTE, 0, 3.3, 2.35, 1.6, 0.1, 1.9);
    for (const s of [-1, 1]) {
      k.beam(WHT, PAINT, [s * 0.76, 0.66, -3.1], [s * 0.76, 3.32, 1.4], 0.07, 0.3);
      k.beam(STEEL, MATTE, [s * 0.76, 1.62, -3.1], [s * 0.76, 4.25, 1.4], 0.05);
      k.beam(STEEL, MATTE, [s * 0.76, 4.3, 1.4], [s * 0.76, 4.3, 3.25], 0.05);
      for (let i = 0; i < 5; i++)
        k.beam(
          STEEL,
          MATTE,
          [s * 0.76, 0.72 + i * 0.665, -3 + i * 1.12],
          [s * 0.76, 1.66 + i * 0.665, -3 + i * 1.12],
          0.04,
        );
      k.beam(GLASS, PANE, [s * 0.77, 3.85, 1.45], [s * 0.77, 3.85, 3.2], 0.02, 0.8);
      k.beam('#9ba3a6', MATTE, [s * 0.6, 0.7, 2.1], [s * 0.6, 3.3, 2.1], 0.14);
    }
    beacon(k, 0.7, 1.12, -3.3);
  },
  /* 비행기를 미는 견인차. 낮고 무거운 차체, 앞쪽에 운전실 */
  tow: (k) => {
    const W = [-1.55, 1.55],
      [a, za] = arch(0.3, W, 0.56, 0.68),
      Y = '#b88f2e',
      G = [GLASS, PANE];
    k.loft(
      [
        { y: a, w: 1.28, b: -2.5, f: 2.5, r: 0.16, c: [Y, PAINT] },
        { y: (z) => Math.max(0.5, a(z)), w: 1.34, b: -2.58, f: 2.58, r: 0.22, c: [Y, PAINT] },
        { y: 1.28, w: 1.34, b: -2.58, f: 2.56, r: 0.22, c: [Y, PAINT] },
        { y: 1.36, w: 1.27, b: -2.5, f: 2.48, r: 0.2, c: ['#5d6265', MATTE] },
      ],
      za,
    );
    k.box('#23282b', MATTE, 0, 0.32, 0, 2, 0.5, 4.7);
    for (const s of [-1, 1]) for (const z of W) k.wheel(s * 1.16, z, 0.56, 0.38);
    const pl = [
      [0.95, 1.75],
      [0.1, 0.87],
    ];
    k.loft(
      [
        { y: 1.3, w: 1.08, b: -0.05, f: 1.98, r: 0.14, c: [WHT, PAINT] },
        {
          y: 1.48,
          w: 1.08,
          b: -0.05,
          f: 1.96,
          r: 0.14,
          c: (s, u) => (/^[fb]$/.test(s) || (/^[rl]$/.test(s) && within(u, pl)) ? G : [WHT, PAINT]),
        },
        { y: 2.16, w: 0.98, b: 0.04, f: 1.72, r: 0.14, c: [WHT, PAINT] },
        { y: 2.25, w: 0.92, b: 0.1, f: 1.66, r: 0.12, c: [WHT, PAINT] },
      ],
      pl.flat(),
    );
    k.rbox(Y, PAINT, 0, 1.33, -1.35, 2.0, 0.26, 1.7, 0.08);
    for (let i = 0; i < 7; i++) k.box(DARK, MATTE, 0, 1.595, -2 + i * 0.2, 1.3, 0.012, 0.09);
    for (const z of [-2.585, 2.585])
      for (let i = 0; i < 7; i++) k.box(i % 2 ? DARK : '#c8a23c', MATTE, -0.96 + i * 0.32, 0.56, z, 0.32, 0.16, 0.03);
    carLamps(k, 1.3, 2.57, -2.57, 0.9, 0.9);
    mirror(k, 1.06, 1.7, 1.75);
    beacon(k, 0, 2.24, 0.6);
  },
};
/* 짐수레의 밑판 */
function cartBase(k) {
  k.rbox('#565d61', MATTE, 0, 0.5, 0, 1.56, 0.14, 2.7, 0.04);
  k.beam('#565d61', MATTE, [0, 0.52, 1.3], [0, 0.42, 2.1], 0.09);
  for (const s of [-1, 1]) for (const z of [-0.95, 0.95]) k.wheel(s * 0.62, z, 0.24, 0.16);
}
/* 트럭의 운전실: 앞 끝 f, 뒤 끝 b, 반폭 w */
function cabOver(k, f, b, w, V) {
  const c = f - 1.35,
    [a, za] = arch(0.42, [f - 1.75], 0.48, 0.58),
    win = [[b + 0.45, f - 0.35]],
    G = [GLASS, PANE],
    B = { b, r: 0.2 };
  void c;
  k.loft(
    [
      { ...B, y: a, w: w - 0.05, f: f - 0.05, c: [TRIM, MATTE] },
      { ...B, y: (z) => Math.max(0.62, a(z)), w, f, c: [V, PAINT] },
      { ...B, y: 1.3, w, f, c: [V, PAINT] },
      {
        ...B,
        y: 1.42,
        w: w - 0.01,
        f: f - 0.02,
        c: (s, u) => (s === 'f' || (/^[rl]$/.test(s) && within(u, win)) ? G : [V, PAINT]),
      },
      { ...B, y: 2.2, w: w - 0.07, f: f - 0.24, c: [V, PAINT] },
      { ...B, y: 2.44, w: w - 0.11, f: f - 0.34, c: [V, PAINT] },
      { ...B, y: 2.52, w: w - 0.25, b: b + 0.12, f: f - 0.5, c: [V, PAINT] },
    ],
    [...za, ...win.flat()],
  );
  k.rbox(DARK, MATTE, 0, 0.94, f, w * 1.25, 0.24, 0.05, 0.02);
  mirror(k, w, 1.62, f - 0.25);
}
/* 모양은 처음 쓸 때 한 번만 만든다 */
const KITS = {};
const model = (n, v) => {
  const id = n + (v || '');
  if (!KITS[id]) MK[n]((KITS[id] = kit()), v);
  return KITS[id];
};
/* ── 서 있는 장비 ── */
/* 비행기 한 대의 둘레. N은 기수 끝 x, z는 동체 가운데, d는 기수가 보는 쪽(+1은 +x). n으로 구성을 바꾼다.
   화물문과 급유차는 오른쪽(d와 같은 부호의 z), 왼쪽은 탑승교 자리 */
function service(g, N, z, d, n, far) {
  const at = (kind, st, e, a, v) => g.put(model(kind, v), N - d * st, z + d * e, a),
    fwd = (d * Math.PI) / 2, // 기수와 같은 쪽을 본다
    to = d > 0 ? Math.PI : 0; // 비행기 오른쪽에서 동체를 본다
  if (n % 3) {
    // 짐수레 줄: 오른쪽 날개 앞
    at('tug', 4.4, 9.6, fwd);
    for (let i = 0; i < 1 + (n % 3); i++) at((i + n) % 2 ? 'uld' : 'cart', 7.9 + i * 3.6, 9.6, fwd);
  }
  if (n % 2) at('belt', 8.16, 6.1, to);
  if (n % 3 === 1) at('fuel', 20.5, 13.4, fwd);
  if (n % 4 === 2) at('cater', 29.5, 7.6, to, 2.1);
  at('gpu', 2.6, -3.4, fwd + 0.2);
  if (far) at('stair', 5.05, -5.35, to + Math.PI);
  for (const [st, e] of [
    [-1.6, 0],
    [20, 19.4],
    [20, -19.4],
    [39.5, 0],
  ])
    at('cone', st, e);
}
/* 내 자리의 장비. 기수 앞 오른쪽, 기준점에서 13m 안에 둔다: 비행기는 뒤로 밀려나고 견인차는 16m 앞에서 드나든다 */
function standGear(g, [x, z]) {
  g.put(model('tug'), x + 2.2, z + 11, Math.PI / 2);
  g.put(model('cart'), x - 1.3, z + 11, Math.PI / 2);
  g.put(model('uld'), x - 4.9, z + 11, Math.PI / 2);
  g.put(model('belt'), x + 7.6, z + 14.6, Math.PI);
  for (const [i, j] of [
    [5.2, 9.2],
    [5.2, 19.6],
    [10, 19.6],
  ])
    g.put(model('cone'), x + i, z + j);
}
/* 견인차: 좌표는 비행기 기준점이 0, 기수가 -z. 앞바퀴는 z 2.8 */
function towTug() {
  const t = kit();
  t.put(model('tow'), 0, -5.2, Math.PI);
  // 견인 막대: 가운데 작은 바퀴와 앞바퀴를 무는 갈래
  t.beam('#b9bfbe', PAINT, [0, 0.5, -2.65], [0, 0.48, 2.36], 0.15);
  t.box(STEEL, MATTE, 0, 0.42, -2.5, 0.34, 0.16, 0.3);
  for (const q of [-0.3, 0.3]) t.wheel(q, -0.9, 0.18, 0.12);
  t.box(STEEL, MATTE, 0, 0.16, -0.9, 0.5, 0.27, 0.08);
  t.box('#a33a30', PAINT, 0, 0.4, 2.38, 0.74, 0.17, 0.16);
  for (const q of [-0.3, 0.3]) t.box('#a33a30', PAINT, q, 0.4, 2.66, 0.12, 0.14, 0.44);
  return t.mesh();
}
/* ── 달리는 차 ── */
function gvMesh(k) {
  const G = GV[k] || gvInit(k),
    c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    im = x.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) {
    const q = (v) => Math.min(1, Math.max(0, (1 - Math.abs(v / 31.5 - 1)) * 3.2));
    im.data[i * 4 + 3] = 255 * (q(i % 64) * q((i / 64) | 0)) ** 1.4;
  }
  x.putImageData(im, 0, 0);
  // 그림자 지도에는 넣지 않으니 바닥에 번진 그림자를 깐다
  const sm = new X3.MeshBasicMaterial({
      map: new X3.CanvasTexture(c),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
    }),
    plane = new X3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  (W.gvS = W.gvS || []).push(sm);
  G.L.forEach((m) => {
    m.g = m.parts.map((p, i) => {
      const n = i ? (i % 2 ? 'cart' : 'uld') : m.kind,
        q = model(n).mesh(),
        g = new X3.Group(),
        s = new X3.Mesh(plane, sm),
        bb = (model(n).geo().computeBoundingBox(), model(n).geo().boundingBox);
      q.layers.disable(1);
      s.scale.set((bb.max.x - bb.min.x) * 1.12, 1, (bb.max.z - bb.min.z) * 1.06);
      s.position.y = 0.03;
      s.renderOrder = 1;
      g.add(q, s);
      W.g.add(g);
      return g;
    });
  });
}
/* 계산한 자리에 놓는다. 앞뒤 바퀴 자리를 길에서 따로 재어 방향을 잡으므로 뒤가 안쪽으로 따라 돈다 */
function gvPlace(f) {
  const G = GV[f.ap];
  if (!G || !G.L[0].g) return;
  const on = f.alt < 1500,
    // 계산은 비행 한 걸음마다 하므로 그 사이는 속도로 이어 그린다
    dt = Math.min(0.3, Math.max(0, (clk() - (G.t || 0)) / 1000));
  for (const q of W.gvS || []) q.opacity = 0.5 - LU.uNight.value * 0.25;
  for (const m of G.L)
    m.parts.forEach(([c, b], i) => {
      const s = m.s + m.v * dt - c,
        a = gvAt(m.R, s + b / 2),
        e = gvAt(m.R, s - b / 2),
        g = m.g[i];
      g.visible = on;
      g.position.set((a[0] + e[0]) / 2, 0, (a[1] + e[1]) / 2);
      g.rotation.y = Math.atan2(a[0] - e[0], a[1] - e[1]);
    });
}
/* 차량 도로: 바닥, 양옆 흰 선, 가운데 점선. 유도로를 건너는 곳은 선을 끊어 지퍼처럼 그리고 그 앞에 정지선을 둔다 */
function gvPaint(k, A) {
  const base = flat(),
    f = flat(),
    L = A.rd.map((l) => mkPath(l, 9)),
    WH = '#dfe3e0',
    tw = A.tw.filter((l) => l.length > 1);
  L.forEach((p, n) => {
    base.line('#7b8284', p, 7.6);
    const others = A.rd.filter((_, i) => i !== n);
    let s = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let t = 0; t < l; t += 1, s += 1) {
        const e = Math.min(1, l - t),
          q = (o, j) => [a[0] + u[0] * (t + j) - u[1] * o, a[1] + u[1] * (t + j) + u[0] * o],
          m = q(0, e / 2),
          x = i % 3 ? p.zip : (p.zip = roadGap(tw, ...m) < 13);
        for (const o of [-3.6, 3.6]) {
          const c = q(o, e / 2);
          if (roadGap(others, ...c) < 3.45) continue;
          if (x)
            (s | 0) % 2
              ? f.line(WH, [q(o - 0.22, 0), q(o - 0.22, e)], 0.4)
              : f.line(WH, [q(o + 0.22, 0), q(o + 0.22, e)], 0.4);
          else f.line(WH, [q(o, 0), q(o, e)], 0.16);
        }
        if (!x && (s | 0) % 9 < 3 && roadGap(others, ...m) > 5) f.line(WH, [q(0, 0), q(0, e)], 0.14);
      }
    }
  });
  for (const R of Object.values((GV[k] || gvInit(k)).P))
    for (const z of R.Z) {
      const p = R.p[gvMod(z.a - 2, R.N)],
        q = R.p[gvMod(z.a + 1, R.N)],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      f.line(
        WH,
        [
          [p[0] - n[0] * 1.65, p[1] - n[1] * 1.65],
          [p[0] + n[0] * 1.65, p[1] + n[1] * 1.65],
        ],
        0.5,
      );
    }
  base.mesh(-7.2);
  f.mesh(-6.5);
}
/* ── 유리 탑승교 ── */
const JFL = 4.3; // 터미널 쪽 바닥 높이. 아래로 차량 도로가 지나간다
const FRAME = '#a9b1b4',
  DECK = '#5b6468';
/* 유리 통로 한 칸: +x로 길이 L, 반폭 w, 높이 h. 바닥부터 천장까지 유리이고 가는 기둥이 선다 */
function glassWalk(L, w, h, step = 1.7) {
  const o = kit(),
    g = kit(),
    n = Math.max(1, Math.round(L / step));
  o.box(DECK, MATTE, L / 2, -0.26, 0, L, 0.2, w * 2 + 0.14);
  o.box('#6f7f88', MATTE, L / 2, -0.06, 0, L, 0.06, w * 2 - 0.02);
  o.box('#c3c9ca', PAINT, L / 2, h, 0, L, 0.2, w * 2 + 0.24);
  o.box('#9aa3a7', MATTE, L / 2, h + 0.2, 0, L, 0.05, w * 2 - 0.5);
  o.box('#f1ead8', LAMP, L / 2, h - 0.03, 0, L - 0.3, 0.03, 0.34);
  for (const s of [-1, 1]) {
    o.box(FRAME, PAINT, L / 2, -0.08, s * w, L, 0.16, 0.09);
    o.beam('#c9cecd', MATTE, [0.1, 0.98, s * (w - 0.13)], [L - 0.1, 0.98, s * (w - 0.13)], 0.06);
    for (let i = 0; i <= n; i++) {
      const x = Math.min(L - 0.05, Math.max(0.05, (L * i) / n));
      o.box(FRAME, PAINT, x, 0, s * w, i % n ? 0.06 : 0.1, h, 0.1);
    }
    g.quad('#cfe0e4', PAINT, [0, 0.06, s * w], [L, 0.06, s * w], [L, h, s * w], [0, h, s * w]);
  }
  return { o, g };
}
/* 회전 기둥 위의 둥근 유리방. 바닥은 JFL */
function glassRound() {
  const o = kit(),
    g = kit(),
    R = 2.25,
    H = 2.8;
  o.lathe(
    0,
    0,
    0,
    1,
    [
      [0, 1.1, '#858d91', MATTE],
      [0.25, 1.1],
      [0.26, 0.55, '#b5bcbe', PAINT],
      [JFL - 0.6, 0.55],
      [JFL - 0.3, 1.5, DECK, MATTE],
      [JFL - 0.28, R + 0.1],
      [JFL + 0.06, R + 0.1],
      [JFL + 0.06, 0],
    ],
    24,
  );
  o.lathe(
    0,
    JFL + H,
    0,
    1,
    [
      [0, 0, '#c3c9ca', PAINT],
      [0, R + 0.16],
      [0.2, R + 0.16],
      [0.34, R - 0.3],
      [0.42, 0],
    ],
    24,
  );
  o.lathe(
    0,
    JFL + H - 0.04,
    0,
    1,
    [
      [0, 0, '#f1ead8', LAMP],
      [0, 0.6],
      [0.03, 0.6],
    ],
    16,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832;
    o.beam(FRAME, PAINT, [Math.cos(a) * R, JFL, Math.sin(a) * R], [Math.cos(a) * R, JFL + H, Math.sin(a) * R], 0.07);
  }
  g.lathe(
    0,
    JFL + 0.06,
    0,
    1,
    [
      [0, R, '#cfe0e4', PAINT],
      [H - 0.06, R],
    ],
    24,
  );
  return { o, g };
}
/* 바퀴 달린 다리. top은 통로 바닥까지의 높이 */
function bridgeLeg(top) {
  const o = kit(),
    b = kit(),
    H = '#c19a37';
  for (const s of [-1, 1]) {
    o.lathe(
      0,
      1.05,
      s * 2.02,
      1,
      [
        [0, 0, '#b5bcbe', PAINT],
        [0, 0.22],
        [1.25, 0.22],
        [1.25, 0.14, '#7b8488', MATTE],
        [top - 1.05, 0.14],
      ],
      14,
    );
    o.rbox(H, PAINT, 0, 0.92, s * 2.02, 0.56, 0.3, 0.56, 0.06);
  }
  o.rbox('#8b9498', PAINT, 0, top - 0.32, 0, 0.42, 0.28, 4.5, 0.05);
  o.rbox(H, PAINT, 0, 0.94, 0, 0.44, 0.34, 4.2, 0.06);
  b.lathe(
    0,
    0.66,
    0,
    1,
    [
      [0, 0.3, '#5d686e', MATTE],
      [0.3, 0.3],
    ],
    14,
  );
  b.rbox(H, PAINT, 0, 0.44, 0, 2.0, 0.26, 0.4, 0.05);
  for (const s of [-1, 1]) {
    b.lathe(
      s * 1.0,
      0.52,
      0,
      0,
      [
        [-0.24, 0, '#8d959a', MATTE],
        [-0.24, 0.24, '#1b1d1f', MATTE],
        [-0.24, 0.47],
        [-0.17, 0.52],
        [0.17, 0.52],
        [0.24, 0.47],
        [0.24, 0.24, '#8d959a', MATTE],
        [0.24, 0],
      ],
      16,
    );
  }
  return { o, b };
}
/* 문에 대는 머리: 바닥이 y 0, 비행기는 +z 쪽. 둘레가 유리이고 오른쪽에 지상으로 내려가는 계단이 있다 */
function bridgeHead() {
  const o = kit(),
    g = kit(),
    H = 2.62;
  o.loft([
    { y: -0.3, w: 1.6, b: -1.4, f: 1.25, r: 0.5, c: [DECK, MATTE] },
    { y: -0.02, w: 1.68, b: -1.46, f: 1.3, r: 0.5, c: [FRAME, PAINT] },
    { y: 0.05, w: 1.68, b: -1.46, f: 1.3, r: 0.5, c: ['#6f7f88', MATTE] },
  ]);
  o.loft([
    { y: H, w: 1.74, b: -1.52, f: 1.34, r: 0.5, c: ['#c3c9ca', PAINT] },
    { y: H + 0.17, w: 1.74, b: -1.52, f: 1.34, r: 0.5, c: ['#c3c9ca', PAINT] },
    { y: H + 0.25, w: 1.5, b: -1.3, f: 1.1, r: 0.4, c: ['#9aa3a7', MATTE] },
  ]);
  o.box('#f1ead8', LAMP, 0, H - 0.02, -0.1, 0.4, 0.02, 1.9);
  for (const s of [-1, 1]) {
    for (const z of [-0.95, 0, 0.84]) o.box(FRAME, PAINT, s * 1.66, 0.05, z, 0.07, H - 0.05, 0.07);
    o.box(FRAME, PAINT, s * 1.42, 0.05, 1.28, 0.34, H - 0.05, 0.08);
    o.box(FRAME, PAINT, s * 1.18, 0.05, -1.43, 0.07, H - 0.05, 0.07);
    g.quad(
      '#cfe0e4',
      PAINT,
      [s * 1.67, 0.05, -0.96],
      [s * 1.67, 0.05, 1.28],
      [s * 1.67, H, 1.28],
      [s * 1.67, H, -0.96],
    );
    g.quad(
      '#cfe0e4',
      PAINT,
      [s * 1.67, 0.05, -0.96],
      [s * 1.18, 0.05, -1.44],
      [s * 1.18, H, -1.44],
      [s * 1.67, H, -0.96],
    );
  }
  g.quad('#cfe0e4', PAINT, [-1.18, 0.05, -1.44], [1.18, 0.05, -1.44], [1.18, H, -1.44], [-1.18, H, -1.44]);
  // 조작대
  o.rbox('#434b50', MATTE, 1.28, 0.05, 0.75, 0.5, 1.02, 0.42, 0.05);
  // 계단
  o.box(STEEL, MATTE, 2.25, -0.1, -0.5, 1.1, 0.08, 1.2);
  for (let i = 1; i <= 11; i++) o.box(STEEL, MATTE, 2.25, -i * 0.276 - 0.05, -0.95 - i * 0.3, 1, 0.05, 0.28);
  for (const x of [1.74, 2.76]) {
    o.beam('#7b8488', MATTE, [x, -0.14, -1.1], [x, -3.3, -4.5], 0.05, 0.2);
    o.beam('#c19a37', MATTE, [x, 0.95, -1.1], [x, -2.2, -4.5], 0.045);
    for (let i = 0; i <= 3; i++)
      o.beam(STEEL, MATTE, [x, -i * 1.05 - 0.05, -1.1 - i * 1.13], [x, 0.95 - i * 1.05, -1.1 - i * 1.13], 0.04);
  }
  o.beam('#c19a37', MATTE, [2.76, 0.95, -1.1], [2.76, 0.95, 0.1], 0.045);
  beacon(o, 1.2, H + 0.17, 0.9);
  return { o, g };
}
/* 주름막: 접히는 천 덮개. z 배율로 내밀고 접는다 */
function bridgeHood() {
  const h = kit();
  for (let i = 0; i < 6; i++) {
    const c = i % 2 ? '#3f474c' : '#555f65',
      w = i % 2 ? 1.4 : 1.49,
      t = i % 2 ? 2.47 : 2.56,
      z = i * 0.183 + 0.092;
    for (const s of [-1, 1]) h.box(c, MATTE, s * (w - 0.1), 0, z, 0.2, t, 0.183);
    h.box(c, MATTE, 0, t - 0.24, z, w * 2, 0.24, 0.183);
  }
  h.quad('#434b51', MATTE, [-1.42, 2.5, 1.1], [1.42, 2.5, 1.1], [1.42, 2.05, 1.5], [-1.42, 2.05, 1.5]);
  h.box(STEEL, MATTE, 0, -0.1, 0.55, 2.7, 0.1, 1.1);
  h.box('#c19a37', MATTE, 0, -0.14, 1.07, 2.7, 0.14, 0.08);
  return h;
}
const JLEN = 10.4,
  JTOP = 3.62; // 다리 꼭대기
let JP;
/* 탑승교 조각은 내 자리와 다른 자리가 함께 쓴다 */
const bridgeParts = () =>
  JP ||
  (JP = {
    t: [1.72, 1.57, 1.42].map((w) => glassWalk(JLEN, w, 2.6 - (1.72 - w))),
    r: glassRound(),
    leg: bridgeLeg(JTOP),
    cab: bridgeHead(),
    hood: bridgeHood(),
  });
/* 회전 기둥에서 터미널 벽까지의 고정 통로 */
function bridgeStem(o, g, root, wall, rd) {
  const dx = wall[0] - root[0],
    dz = wall[1] - root[1],
    l = Math.hypot(dx, dz) - 2;
  if (l < 1) return;
  const w = glassWalk(l + 0.6, 1.6, 2.7),
    M = new X3.Matrix4()
      .makeRotationY(Math.atan2(-dz, dx))
      .setPosition(root[0] + (dx / (l + 2)) * 2, JFL, root[1] + (dz / (l + 2)) * 2);
  o.add(w.o, M);
  g.add(w.g, M);
  // 긴 통로를 받치는 기둥. 차량 도로는 비운다
  for (let d = 8; d < l - 3; d += 1) {
    const x = root[0] + (dx / (l + 2)) * d,
      z = root[1] + (dz / (l + 2)) * d;
    if (roadGap(rd, x, z) < 5.4) continue;
    o.lathe(
      x,
      0,
      z,
      1,
      [
        [0, 0.5, '#858d91', MATTE],
        [0.3, 0.5],
        [0.32, 0.27, '#b5bcbe', PAINT],
        [JFL - 0.3, 0.27],
        [JFL - 0.3, 0],
      ],
      14,
    );
    o.box('#8b9498', MATTE, x, JFL - 0.5, z, 0.4, 0.26, 3.1);
    d += 11;
  }
}
/* 자리 k에서 각 조각이 놓이는 곳 */
function bridgePose(J, k) {
  const rel = (k) => {
      const p = jbPos(J, k);
      return [p[0] - J.root[0], p[1] - J.root[1]];
    },
    [x, z] = rel(k),
    a = Math.atan2(-z, x),
    l = Math.hypot(x, z),
    foot = (k) => {
      const [u, v] = rel(k),
        s = 1 - 4.6 / Math.hypot(u, v);
      return [u * s, v * s];
    },
    p = foot(Math.max(0, k - 0.01)),
    q = foot(Math.min(1, k + 0.01));
  return {
    a,
    l,
    tilt: Math.atan2(3.3 - JFL, l),
    x1: Math.max(0, (l - JLEN) / 2),
    x2: Math.max(0, l - JLEN),
    foot: l - 4.6,
    bog: Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02 ? Math.atan2(q[0] - p[0], q[1] - p[1]) - a + Math.PI / 2 : null,
    hood: 0.2 + 0.8 * jbSm((k - 0.88) / 0.12),
  };
}
/* 움직이지 않는 탑승교를 통째로 o(몸), g(유리)에 더한다 */
function bridgeStill(o, g, J, k, rd) {
  const P = bridgeParts(),
    q = bridgePose(J, k),
    M = (x, y, z, ry = 0) => new X3.Matrix4().makeRotationY(ry).setPosition(x, y, z),
    G = M(J.root[0], 0, J.root[1], q.a),
    arm = G.clone()
      .multiply(M(0, JFL, 0))
      .multiply(new X3.Matrix4().makeRotationZ(q.tilt)),
    cab = G.clone().multiply(M(q.l, 3.3, 0, -q.a));
  [0, q.x1, q.x2].forEach((x, i) => {
    const m = arm.clone().multiply(M(x, 0, 0));
    o.add(P.t[i].o, m);
    g.add(P.t[i].g, m);
  });
  o.add(P.leg.o, G.clone().multiply(M(q.foot, 0, 0)));
  o.add(P.leg.b, G.clone().multiply(M(q.foot, 0, 0, q.bog || 0)));
  o.add(P.r.o, M(J.root[0], 0, J.root[1]));
  g.add(P.r.g, M(J.root[0], 0, J.root[1]));
  o.add(P.cab.o, cab);
  g.add(P.cab.g, cab);
  o.add(
    P.hood,
    cab
      .clone()
      .multiply(M(0, 0, 1.3))
      .multiply(new X3.Matrix4().makeScale(1, 1, q.hood)),
  );
  bridgeStem(o, g, J.root, J.wall, rd);
}
/* 내 자리의 탑승교: S.fl.jk에 맞춰 움직인다 */
function ownBridge(k) {
  const J = JBS[k],
    P = bridgeParts(),
    so = kit(),
    sg = kit(),
    pair = (at, p) => {
      const g = new X3.Group();
      g.add(p.o.mesh());
      if (p.g) g.add(paneMesh(p.g));
      at.add(g);
      return g;
    };
  const T = termOf(k, APT[k]);
  bridgeStem(so, sg, J.root, [wallAt(T, ...J.root), J.root[1]], APT[k].rd);
  const M = new X3.Matrix4().setPosition(J.root[0], 0, J.root[1]);
  so.add(P.r.o, M);
  sg.add(P.r.g, M);
  pair(W.g, { o: so, g: sg });
  const g = new X3.Group(),
    arm = new X3.Group();
  W.g.add(g);
  g.add(arm);
  g.position.set(J.root[0], 0, J.root[1]);
  arm.position.y = JFL;
  const t = P.t.map((p) => pair(arm, p)),
    wh = pair(g, { o: P.leg.o }),
    bog = P.leg.b.mesh(),
    cab = pair(g, P.cab),
    hood = P.hood.mesh();
  wh.add(bog);
  cab.add(hood);
  cab.position.y = 3.3;
  hood.position.z = 1.3;
  W.jb = { g, arm, t, wh, bog, cab, hood, J, k: 1, at: -1 };
}
/* 탑승교를 S.fl.jk에 맞춰 놓는다. 자리가 바뀌었으면 true */
function bridge() {
  const B = W.jb;
  if (!B) return false;
  B.k = S.fl.jk === undefined ? jbWant() : S.fl.jk;
  if (B.k === B.at) return false;
  B.at = B.k;
  const q = bridgePose(B.J, B.k);
  B.g.rotation.y = q.a;
  B.arm.rotation.z = q.tilt;
  B.t[1].position.x = q.x1;
  B.t[2].position.x = q.x2;
  B.wh.position.x = q.foot;
  if (q.bog !== null) B.bog.rotation.y = q.bog;
  B.cab.position.x = q.l;
  B.cab.rotation.y = -q.a;
  B.hood.scale.z = q.hood;
  return true;
}
/* ── 주기장 배치 ──
   [기수 끝 x, 가운데 z, 탑승교, 비행기]. z는 지도 자료의 주기 유도선에서, 기수 끝은 차량 도로와 넉넉히 떨어지게 잡았다 */
const STANDS = {
  ss: [
    [532, -762.3, 0, 1],
    [534.5, -806.3, 1, 1],
    [538.5, -852, 1, 0],
    [543.5, -897.7, 1, 1],
    [545.3, -953.6, 1, 1],
    [526.8, -1085.1, 1, 1],
    [521.5, -1160.2, 1, 1],
    [546, -1227.1, 1, 1],
    [546, -1298.3, 1, 0],
    [540, -1353.6, 1, 1],
    [529.8, -1395.8, 0, 1],
  ],
  pc: [
    [475.6, -2273.3, 1, 1],
    [479.5, -2128.2, 1, 1],
    [452.6, -2070.2, 1, 1],
    [475.3, -1972.2, 0, 1],
    [482.3, -1880.4, 0, 0],
    [485.3, -1807.7, 0, 1],
    [482.6, -1735.6, 0, 1],
    [430, -1604.4, 0, 1],
  ],
};
/* 점 x, z에서 길들까지의 거리 */
const roadGap = (rd, x, z) => {
  let d = 1e9;
  for (const p of rd)
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]],
        u = [b[0] - a[0], b[1] - a[1]],
        t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (z - a[1]) * u[1]) / (u[0] * u[0] + u[1] * u[1] || 1)));
      d = Math.min(d, Math.hypot(a[0] + u[0] * t - x, a[1] + u[1] * t - z));
    }
  return d;
};
/* 제주 터미널의 탑승교 뿌리 건물은 빼고 유리 통로로 잇는다 */
const termOf = (k, A) =>
  k === 'ss' ? A.term : A.term.map((p) => p.filter(([x, z]) => !(x < 506.6 && z > -2250 && z < -2008)));
/* x, z에서 +x 쪽으로 처음 만나는 터미널 벽 */
function wallAt(T, x, z) {
  let w = 1e9;
  for (const p of T)
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length];
      if (a[1] > z === b[1] > z) continue;
      const q = a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
      if (q > x) w = Math.min(w, q);
    }
  return w;
}
/* 회전 기둥은 차량 도로 바로 앞까지만 나간다 */
const rootX = (A, x, z) => {
  while (roadGap(A.rd, x, z) < 5.6) x -= 0.5;
  return x;
};
/* 기수 끝 N, 가운데 z인 자리의 탑승교. 내 자리와 같은 꼴 */
function standBridge(A, T, N, z) {
  const r = [rootX(A, N + 14.4, z - 11.2), z - 11.2],
    w = wallAt(T, r[0], r[1]);
  return w - r[0] > 60 ? null : { root: r, dock: [N - 5.05, z - 4.4], back: [N + 5, z - 20], wall: [w, r[1]] };
}
/* 공항의 장비와 탑승교를 한 덩어리로 모아 짓는다 */
function groundSet(k, A, hl, own, tails) {
  const o = kit(),
    fo = kit(), // 멀리 서 있는 비행기의 장비. 화질 낮음에서는 그리지 않는다
    g = kit(),
    ss = k === 'ss',
    T = termOf(k, A);
  W.spot = [];
  const park = (N, z, d, n, far) => {
    W.spot.push([N, z, d]);
    hl.plane(N, z, d, tails[n % tails.length]);
    service(far ? fo : o, N, z, d, n, far);
  };
  STANDS[k].forEach(([N, z, wall, on], i) => {
    if (on) park(N, z, 1, i + 1, !wall);
    const J = wall && standBridge(A, T, N, z);
    if (J) bridgeStill(o, g, J, on, A.rd);
  });
  if (ss) {
    const R = rng(5);
    for (const [x, z] of A.st)
      if (
        x > 255 &&
        x < 275 &&
        z < 120 &&
        z > -1450 &&
        !W.spot.some((q) => Math.hypot(q[0] - x, q[1] - z) < 46) &&
        R() < 0.45
      )
        park(x + 5, z, -1, W.spot.length, 1);
  } else for (const z of [-1833, -1950, -2118, -2201, -2304, -2393]) park(251, z, -1, W.spot.length, 1);
  standGear(o, own);
  const m = o.mesh();
  const fm = fo.mesh();
  fm.userData.fill = 1;
  W.g.add(m, fm, paneMesh(g));
  gvMesh(k);
}
