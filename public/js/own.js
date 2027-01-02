/* 내 비행기: 바깥에서 보는 기체와 객실. 움직이는 부분은 조종실의 스위치와 계통 상태(S)를 그대로 따른다.
   기체 좌표는 hull()과 같다: st 기수에서 뒤로(m), y 동체 가운데에서 위로, z 오른쪽.
   객실 좌표는 (z, 3.8 + y, st). 모양과 각도는 공개된 대략의 치수에 맞춘 어림값이다 */
'use strict';
const OW = { ready: 0, st: {}, kind: '' };
const ownP = new X3.Matrix4(),
  ownV = new X3.Vector3();
const CKZ = 2.3; // 조종실 좌표의 원점이 기수에서 떨어진 거리
/* 날개, 꼬리, 엔진의 치수는 world.js의 WSEC, SHK, TRK, FNS, HSS, NAC에 있다 */
const wsec = (z) => {
  const i = z < 6.4 ? 0 : z < 11.8 ? 1 : 2,
    [a, b] = [WSEC[i], WSEC[i + 1]],
    k = (z - a[3]) / (b[3] - a[3]);
  return a.map((v, j) => v + (b[j] - v) * k);
};
/* 위아래 면의 높이(두께에 대한 비율) */
const PT = [
    [0, 0],
    [0.03, 0.42],
    [0.14, 0.85],
    [0.38, 1],
    [0.7, 0.6],
    [1, 0.05],
  ],
  PB = [
    [0, 0],
    [0.03, -0.35],
    [0.14, -0.62],
    [0.38, -0.7],
    [0.7, -0.35],
    [1, 0.05],
  ],
  pAt = (P, a) => {
    const i = Math.max(
        1,
        P.findIndex((q) => q[0] >= a),
      ),
      [m, n] = [P[i - 1], P[i]];
    return m[1] + ((n[1] - m[1]) * (a - m[0])) / (n[0] - m[0]);
  };
const FLAPS = [0, 10, 15, 20, 35],
  SLATS = [0, 18, 22, 22, 27];
function buildOwn() {
  const G = new X3.Group(), // ownP를 그대로 따른다
    M = new X3.Group(); // 기체 좌표(st, 3.8 + y, -z)를 돌려 놓는다
  M.rotation.y = -Math.PI / 2;
  M.position.set(0, -2.2, -CKZ);
  G.add(M);
  G.matrixAutoUpdate = false;
  G.visible = false;
  wscene.add(G);
  // K_OWN: 서 있는 다른 비행기와 달리, 공항에서 멀어져도 지워지지 않는다
  const ownMat = () => {
    const m = hullMat();
    m.defines.K_OWN = 1;
    return m;
  };
  const mat = ownMat(),
    tailM = ownMat(),
    TAIL = '#1f5c86',
    GR = '#c5ccd1',
    parts = {},
    mk = (fn, m = mat, to = M) => {
      const h = hull();
      h.flipX();
      fn(h);
      return h.mesh(to, m);
    },
    pt = (a) => new X3.Vector3(a[0], 3.8 + a[1], -a[2]),
    // 경첩 축을 잇는 두 점으로 움직이는 부분을 만든다. set(각도, 밀기)
    hinge = (ms, a, b, sh) => {
      let p = pt(a),
        q = pt(b);
      if (q.z < p.z) [p, q] = [q, p];
      const ax = q.clone().sub(p).normalize(),
        m1 = new X3.Matrix4(),
        m2 = new X3.Matrix4();
      ms.matrixAutoUpdate = false;
      return (deg, k = 0) => {
        m1.makeRotationAxis(ax, (deg * Math.PI) / 180);
        m1.setPosition(p.x + (sh ? sh[0] * k : 0), p.y + (sh ? sh[1] * k : 0), p.z);
        ms.matrix.copy(m1).multiply(m2.makeTranslation(-p.x, -p.y, -p.z));
        ms.matrixWorldNeedsUpdate = true;
      };
    };
  // 날개 뒤쪽 조각(플랩, 에일러론)과 앞쪽 껍질(슬랫), 위쪽 판(스포일러)의 단면
  const cz = (z) => {
      const s = wsec(z);
      return s[5] / s[1]; // 플랩과 에일러론이 시작하는 자리
    },
    aft = (h, z, q) => {
      const c = cz(z),
        m = (1 + c) / 2,
        f = (a, b) => hp(z, q, a, b);
      return [
        f(c - 0.012, 0.1),
        f(c + 0.01, pAt(PT, c) * 0.94),
        f(m, pAt(PT, m)),
        f(1, 0.07),
        f(1, 0.03),
        f(m, pAt(PB, m)),
        f(c + 0.01, pAt(PB, c) * 0.94),
      ];
    },
    shell = (z, q) =>
      [
        [0.1, -0.6],
        [0.03, -0.42],
        [-0.006, 0],
        [0.03, 0.49],
        [0.08, 0.72],
        [0.14, 0.91],
        [0.13, 0.84],
        [0.035, 0.2],
        [0.03, -0.1],
      ].map(([a, b]) => hp(z, q, a, b)),
    // 날개 위의 점: a는 시위에서의 자리, b는 두께에 대한 높이
    hp = (z, q, a, b = 0) => {
      const [st, ch, y, , th, , tw] = wsec(z);
      return [st + a * ch, y + b * th * ch * 0.5 - a * ch * tw, q * z];
    };
  const span = (h, sec, a, b, col, n = 4) => {
    const R = Array.from({ length: n + 1 }, (_, i) => sec(a + ((b - a) * i) / n));
    h.loft([h.shut(R[0]), ...R, h.shut(R[n])], col);
  };
  // 동체와 꼬리
  const body = new X3.Group();
  M.add(body);
  mk((h) => h.plane(0, 0, -1, TAIL, 1), mat, body);
  mk((h) => h.fin(TAIL, 0.69), tailM, body);
  const rud = mk(
    (h) => {
      const [A, B] = [FNS[1], FNS[2]],
        R = [0.02, 0.5, 0.98].map((k) => {
          const [st, ch, y, , th] = A.map((v, i) => v + (B[i] - v) * k),
            t = th * ch * 0.5;
          return [
            [0.683, 0],
            [0.7, 0.58],
            [0.85, 0.33],
            [1, 0.04],
            [1, -0.04],
            [0.85, -0.33],
            [0.7, -0.58],
          ].map(([a, b]) => [st + a * ch, y, b * t]);
        });
      h.loft([h.shut(R[0]), ...R, h.shut(R[2])], TAIL);
    },
    tailM,
    body,
  );
  parts.rud = hinge(
    rud,
    [FNS[1][0] + 0.69 * FNS[1][1], FNS[1][2], 0],
    [FNS[2][0] + 0.69 * FNS[2][1], FNS[2][2], 0.0001],
  );
  const wg = new X3.Group(); // 날개와 엔진: 객실 창에서도 보인다
  M.add(wg);
  parts.w = [];
  for (const q of [-1, 1]) {
    const w = { q };
    parts.w.push(w);
    mk(
      (h) => {
        h.loft(
          WSEC.map(([st, ch, y, z, th, c, tw]) => h.foil(st, ch, y, q * z, th, 0, c / ch, tw)),
          GR,
        );
        span(h, (z) => aft(h, z, q), 1.2, 1.95, GR, 1);
        span(h, (z) => aft(h, z, q), 16.5, 16.9, GR, 1);
        // 샤크렛
        const sk = SHK.map(([a, ch, y, e], i) => h.foil(a, ch, y, q * e, 0.1, i > 2));
        sk.push(h.shut(sk[6]));
        h.loft(sk, [GR, GR, GR, TAIL, TAIL, TAIL, TAIL, TAIL]);
        // 플랩 레일 덮개
        for (const [st, e, l] of TRK)
          h.loft(
            [0, 0.12, 0.35, 0.7, 0.9, 1].map((k, i) =>
              h.ring(
                st + k * l,
                trkY(e),
                q * e,
                [0.01, 0.12, 0.17, 0.15, 0.08, 0.01][i],
                [0.01, 0.18, 0.26, 0.2, 0.1, 0.01][i],
                12,
              ),
            ),
            '#b7bfc4',
          );
      },
      mat,
      wg,
    );
    // 플랩: 뒤로 미끄러지며 꺾인다
    w.flap = [
      [1.97, 6.28],
      [6.34, 12.95],
    ].map(([a, b]) => {
      const ms = mk((h) => span(h, (z) => aft(h, z, q), a, b, '#ccd2d6'), mat, wg),
        s = wsec((a + b) / 2);
      return hinge(ms, hp(a, q, cz(a) + 0.02, -0.5), hp(b, q, cz(b) + 0.02, -0.5), [s[1] * 0.13, -s[1] * 0.02]);
    });
    w.ail = hinge(
      mk((h) => span(h, (z) => aft(h, z, q), 13.02, 16.46, '#ccd2d6', 2), mat, wg),
      hp(13.02, q, cz(13.02), 0.1),
      hp(16.46, q, cz(16.46), 0.1),
    );
    w.slat = [
      [2.7, 5.05],
      [6.45, 8.93],
      [8.97, 11.45],
      [11.49, 13.97],
      [14.01, 16.5],
    ].map(([a, b]) => {
      const ms = mk((h) => span(h, (z) => shell(z, q), a, b, '#dfe3e5', 2), mat, wg),
        s = wsec((a + b) / 2);
      return hinge(ms, hp(a, q, 0.1, -0.6), hp(b, q, 0.1, -0.6), [-s[1] * 0.05, -s[1] * 0.012]);
    });
    w.spl = [
      [2.9, 5.9],
      [6.6, 8.1],
      [8.16, 9.66],
      [9.72, 11.22],
      [11.28, 12.8],
    ].map(([a, b]) => {
      const sec = (z) => {
          const c = cz(z),
            f = (k, e) => {
              const p = hp(z, q, c + k, pAt(PT, c + k));
              p[1] += e;
              return p;
            };
          return [f(-0.16, 0.016), f(-0.08, 0.02), f(0.01, 0.018), f(0.01, -0.004), f(-0.08, -0.006), f(-0.16, -0.01)];
        },
        ms = mk((h) => span(h, sec, a, b, '#b9c1c6', 1), mat, wg);
      return hinge(ms, ...[a, b].map((z) => hp(z, q, cz(z) - 0.16, pAt(PT, cz(z) - 0.16))));
    });
    // 엔진
    const ez = q * EZ,
      ey = EY,
      E = (h, L, col, o) =>
        h.loft(
          L.map(([st, r]) => h.ring(st, ey, ez, r, r, 32)),
          col,
          o,
        );
    mk(
      (h) => {
        // 입술은 광나는 금속, 겉통은 흰색
        h.loft(
          [0, 1, 2, 3, 4, 5].map((i) => nacR(NAC[i], q, 36)),
          '#cfd5d8',
        );
        h.loft(
          [5, 6, 7, 8].map((i) => nacR(NAC[i], q, 36)),
          '#eef1f2',
        );
        // 역추력 문이 열리면 드러나는 안쪽
        const inner = (st, r) => h.ring(st, ey, ez, r, r, 36);
        h.loft(
          [nacR(NAC[8], q, 36), inner(13.24, 0.9), inner(13.98, 0.86), nacR(NAC[9], q, 36)],
          ['#8b969c', '#23292d', '#23292d', '#8b969c'],
        );
        h.loft([nacR(NAC[9], q, 36), nacR(NAC[10], q, 36), inner(14.42, 0.86)], ['#e6eaec', '#dde2e4', '#6d767b']);
        // 덮개의 이음매
        const band = (a, b, n, f) =>
          h.loft(
            Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n)),
            '#98a2a7',
            { open: 1 },
          );
        for (const st of [11.93]) band(0, 6.2832, 36, (a) => [nacP(st, a, q, 0.006), nacP(st + 0.022, a, q, 0.006)]);
        band(11.95, 13.2, 6, (st) => [nacP(st, 3.13, q, 0.006), nacP(st, 3.155, q, 0.006)]);
        h.loft(
          DUCT.map(([st, r, f]) => nacR([st, r, r, r, f], q, 36)),
          ['#c6cdd0', '#a4adb1', '#8d979c', '#5d666b', '#4b5358'],
          { in: 1 },
        );
        E(
          h,
          [
            [12.2, 0.88],
            [12.2, 0.01],
          ],
          '#14181a',
        );
        // 팬 바람이 나오는 고리 안쪽, 가운데 배기구와 원뿔
        E(
          h,
          [[14.42, 0.86], [14.1, 0.84], ...CORE],
          ['#3a4145', '#15191b', '#15191b', '#9aa2a6', '#868e92', '#5d6468', '#6d7478', '#2b3033', '#15181a'],
        );
        E(
          h,
          [
            [15.6, 0.14],
            [16.1, 0.07],
            [16.15, 0.01],
          ],
          '#70777b',
        );
        h.loft(
          PYL.map(([st, ch, y]) => h.foil(st, ch, y, ez, 0.4 / ch, 1)),
          '#d5dadd',
        );
        // 역추력 문 사이에 남는 겉면. 문은 뒤쪽 모서리가 깎인 모양이다
        for (let i = 0; i < 4; i++)
          h.loft(
            [
              [13.23, 0.085],
              [13.72, 0.085],
              [14, 0.3],
            ].map(([st, g]) => [-g, -g / 2, 0, g / 2, g].map((e) => nacP(st, (i * Math.PI) / 2 + e, q))),
            '#e6eaec',
            { open: 1 },
          );
        // 안쪽으로 뻗은 작은 날(소용돌이 만드는 판)
        h.loft([h.foil(12, 0.8, -1.24, ez - q * 0.74, 0.03, 1), h.foil(12.3, 0.45, -1.02, ez - q * 0.94, 0.03, 1)], GR);
      },
      mat,
      wg,
    );
    // 팬: 날개 36장과 소용돌이 무늬가 있는 원뿔
    const fan = new X3.Group();
    fan.position.set(0, 3.8 + ey, -ez);
    wg.add(fan);
    const fm = mk(
      (h) => {
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * 6.2832,
            p = (r, t, s) => [s, Math.cos(t) * r - 3.8, Math.sin(t) * r],
            tw = (r) => 0.08 + 0.09 * r;
          h.loft(
            [0.27, 0.45, 0.66, 0.862].map((r) => {
              const s = 0.14 - 0.06 * r;
              return [
                p(r, a - tw(r) * 0.5, 11.9 - s * 0.1),
                p(r, a, 11.93 + s * 0.3),
                p(r, a + tw(r) * 0.62, 11.95 + s),
              ];
            }),
            ['#4a535a', '#6b757b', '#8d979c', '#a5aeb2'],
            { open: 1 },
          );
        }
        h.loft(
          [
            [11.42, 0.01],
            [11.5, 0.09],
            [11.65, 0.17],
            [11.95, 0.285],
          ].map(([st, r]) => h.ring(st, -3.8, 0, r, r, 20)),
          '#23292e',
        );
        // 돌고 있는지 알아보게 하는 흰 소용돌이
        h.loft(
          [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const k = i / 7,
              r = 0.05 + k * 0.215,
              st = 11.47 + k * 0.44 - 0.02,
              a = k * 4.4,
              f = (e) => [st, Math.cos(a + e) * r - 3.8, Math.sin(a + e) * r];
            return [f(0), f(0.35)];
          }),
          '#f4f6f6',
          { open: 1 },
        );
      },
      mat,
      fan,
    );
    const blur = new X3.Mesh(
      new X3.RingGeometry(0.27, 0.866, 40, 3),
      new X3.MeshBasicMaterial({
        map: fanTex(),
        transparent: true,
        opacity: 0,
        side: X3.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    blur.rotation.y = -Math.PI / 2;
    blur.position.set(11.88, 3.8 + ey, -ez);
    wg.add(blur);
    Object.assign(w, { fan, fm, blur, a: q });
    // 회전식 역추력 문 네 장
    w.rev = [0, 1, 2, 3].map((i) => {
      const a0 = (i + 0.5) * (Math.PI / 2),
        ms = mk(
          (h) => {
            const row = (st, w, e = 0) => Array.from({ length: 9 }, (_, j) => nacP(st, a0 + (j / 4 - 1) * w, q, e));
            h.loft([row(13.25, 0.69), row(13.5, 0.69), row(13.72, 0.69), row(13.985, 0.475)], '#e6eaec', { open: 1 });
            h.loft([row(13.25, 0.69, -0.05), row(13.72, 0.69, -0.06), row(13.985, 0.475, -0.07)], '#3a4247', {
              open: 1,
              in: 1,
            });
          },
          mat,
          wg,
        ),
        r = 0.9,
        c = pt([13.6, ey + Math.cos(a0) * r, ez + Math.sin(a0) * r]),
        // 접선 방향 축: 앞쪽이 밖으로, 뒤쪽이 안으로 눕는다
        ax = new X3.Vector3(0, -Math.sin(a0), -Math.cos(a0)),
        m1 = new X3.Matrix4(),
        m2 = new X3.Matrix4();
      ms.matrixAutoUpdate = false;
      return (k) => {
        m1.makeRotationAxis(ax, -k * 0.98).setPosition(c);
        ms.matrix.copy(m1).multiply(m2.makeTranslation(-c.x, -c.y, -c.z));
        ms.matrixWorldNeedsUpdate = true;
      };
    });
    // 수평 꼬리날개와 승강타
    mk(
      (h) => {
        const hs = HSS.map(([st, ch, y, z, th]) => h.foil(st, ch, y, q * z, th, 0, 0.7));
        hs.push(h.shut(hs[1]));
        h.loft(hs, '#d3d9dc');
      },
      mat,
      body,
    );
    const hsA = (z) => {
        const [A, B] = HSS,
          k = (z - A[3]) / (B[3] - A[3]);
        return [0, 1, 2, 4].map((i) => A[i] + (B[i] - A[i]) * k);
      },
      el = (z) => {
        const [st, ch, y, th] = hsA(z),
          t = th * ch * 0.5;
        return [
          [0.69, 0],
          [0.71, 0.55],
          [0.85, 0.32],
          [1, 0.06],
          [1, 0.02],
          [0.85, -0.14],
          [0.71, -0.33],
        ].map(([a, b]) => [st + a * ch, y + b * t, q * z]);
      },
      eh = (z) => {
        const [st, ch, y] = hsA(z);
        return [st + 0.7 * ch, y, q * z];
      };
    w.ele = hinge(
      mk((h) => span(h, el, 1.05, 6.15, '#ccd2d6', 2), mat, body),
      eh(1.05),
      eh(6.15),
    );
    // 주 바퀴: 안쪽으로 접힌다
    const leg = new X3.Group(),
      pv = [17.7, -1.05, q * 3.8],
      gm = (fn) => mk(fn, mat, leg);
    M.add(leg);
    gm((h) => {
      h.post(17.7, q * 3.8, -2.55, -0.9, 0.13);
      h.post(17.7, q * 3.8, -3.25, -2.5, 0.085);
      // 비스듬한 버팀대와 가위 모양 링크
      h.loft(
        [
          h.ring(17.7, -2.2, q * 3.72, 0.06, 0.06, 8).map((p) => [p[0] + (p[1] + 2.2), -2.2, p[2]]),
          h.ring(17.7, -1.2, q * 2.75, 0.06, 0.06, 8).map((p) => [p[0] + (p[1] + 1.2), -1.2, p[2]]),
        ],
        '#aab3b8',
      );
      for (const [y0, y1] of [
        [-2.45, -2.8],
        [-2.8, -3.15],
      ])
        h.loft(
          [
            [
              [17.82 + (y0 === -2.45 ? 0 : 0.22), y0, q * 3.8 - 0.06],
              [17.82 + (y0 === -2.45 ? 0 : 0.22), y0, q * 3.8 + 0.06],
            ],
            [
              [17.82 + (y0 === -2.45 ? 0.22 : 0), y1, q * 3.8 - 0.06],
              [17.82 + (y0 === -2.45 ? 0.22 : 0), y1, q * 3.8 + 0.06],
            ],
          ],
          '#9aa4a9',
          { open: 1 },
        );
      h.loft(
        [-0.5, 0.5].map((e) =>
          h.ring(17.7, -3.22, q * 3.8 + e, 0.07, 0.07, 10).map((p) => [p[0] + (p[2] - q * 3.8 - e), p[1], q * 3.8 + e]),
        ),
        '#7d878c',
      );
      for (const e of [-0.46, 0.46]) tyre(h, 17.7, 0.58, q * 3.8 + e, 0.42);
      // 다리에 붙어 함께 접히는 문
      h.loft(
        [
          h.foil(17.15, 1.05, -2.75, q * 4.3, 0.05, 1),
          h.foil(17.1, 1.15, -1.95, q * 4.34, 0.05, 1),
          h.foil(17.1, 1.15, -1.1, q * 4.25, 0.05, 1),
        ],
        '#cfd5d8',
      );
    });
    const P0 = pt(pv);
    w.leg = leg;
    w.gear = (k) => {
      // k 1: 내려감
      leg.position.copy(P0);
      leg.rotation.x = -q * (1 - k) * 1.5;
      leg.children[0].position.copy(P0).negate();
      leg.visible = k > 0.02;
    };
    // 배 아래의 큰 문: 다리가 움직이는 동안에만 열린다
    const dm = mk((h) =>
        h.loft(
          [16.7, 17.7, 18.9].map((st) => [0.06, 0.6, 1.2, 1.75].map((z) => [st, -2.33 + (z / 1.9) ** 2 * 0.42, q * z])),
          '#bcc4c9',
          { open: 1 },
        ),
      ),
      dp = pt([16.7, -2.33, q * 0.06]);
    w.door = (k) => {
      dm.rotation.x = q * k * 1.35;
      dm.position.copy(dp).sub(dp.clone().applyEuler(dm.rotation));
    };
    // 앞바퀴 문
    const nd = mk((h) => {
        h.loft(
          [
            [3.75, 1.5, -1.92, 0.05],
            [3.75, 1.5, -1.9, 0.4],
          ].map(([a, l, y, z]) => [0, 0.35, 0.7, 1].map((k) => [a + k * l, y - 0.05 * k, q * z])),
          '#e3e7e8',
          { open: 1 },
        );
      }),
      np = pt([3.75, -1.9, q * 0.4]);
    w.ndoor = (k) => {
      nd.rotation.x = -q * k * 1.5;
      nd.position.copy(np).sub(np.clone().applyEuler(nd.rotation));
    };
  }
  // 앞바퀴: 앞으로 접힌다. 조향 각도만큼 돈다
  const nose = new X3.Group(),
    nst = new X3.Group(),
    N0 = pt([5.1, -1.85, 0]);
  nose.position.copy(N0);
  nose.add(nst);
  M.add(nose);
  const nm = mk(
    (h) => {
      h.post(5.1, 0, -2.75, -1.8, 0.09);
      h.post(5.1, 0, -3.45, -2.7, 0.06);
      h.loft(
        [-0.3, 0.3].map((e) =>
          Array.from({ length: 8 }, (_, i) => [
            5.1 + Math.cos(i * 0.785) * 0.05,
            -3.42 + Math.sin(i * 0.785) * 0.05,
            e,
          ]),
        ),
        '#7d878c',
      );
      for (const q of [-1, 1]) {
        tyre(h, 5.1, 0.38, q * 0.25, 0.22);
        h.loft(
          [
            h.ring(5.0, -2.45, q * 0.17, 0.1, 0.1, 14),
            h.ring(4.93, -2.45, q * 0.17, 0.1, 0.1, 14),
            h.ring(4.92, -2.45, q * 0.17, 0.01, 0.01, 14),
          ],
          ['#8d979c', '#dfe4e6', '#f6f4e6'],
        );
      }
    },
    mat,
    nst,
  );
  nm.position.copy(N0).negate();
  parts.nose = (k, steer) => {
    nose.rotation.z = -(1 - k) * 1.75;
    nose.visible = k > 0.02;
    nst.rotation.y = steer;
  };
  /* 불빛: 번지는 점 하나씩 */
  const glowT = signTex(64, 64, (g) => {
    const k = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    k.addColorStop(0, 'rgba(255,255,255,1)');
    k.addColorStop(0.13, 'rgba(255,255,255,.95)');
    k.addColorStop(0.3, 'rgba(255,255,255,.28)');
    k.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = k;
    g.fillRect(0, 0, 64, 64);
  });
  const L = {},
    lamp = (id, col, r, ...ps) => {
      L[id] = ps.map((p) => {
        const s = new X3.Sprite(
          new X3.SpriteMaterial({
            map: glowT,
            color: col,
            transparent: true,
            depthWrite: false,
            fog: false,
            blending: X3.AdditiveBlending,
          }),
        );
        s.position.copy(pt(p));
        s.userData.r = r;
        s.renderOrder = 6;
        s.visible = false;
        M.add(s);
        return s;
      });
    };
  lamp('beacon', '#ff2a1a', 2.6, [14.6, 2.32, 0], [15.4, -2.5, 0]);
  lamp('strobe', '#ffffff', 4.2, [21, 0.64, -17.35], [21, 0.64, 17.35], [37.75, 1.35, 0]);
  lamp('navR', '#ff2a1e', 1.5, [20.8, 0.6, -17.25]);
  lamp('navG', '#2aff6a', 1.5, [20.8, 0.6, 17.25]);
  lamp('navW', '#fff6e0', 1.2, [37.72, 1.2, 0]);
  lamp('landl', '#fff8e4', 2.8, [13.7, -1.3, -2.6]);
  lamp('landr', '#fff8e4', 2.8, [13.7, -1.3, 2.6]);
  lamp('taxi', '#fff3d6', 1.5, [4.88, -2.45, -0.17]);
  lamp('to', '#fffaf0', 2.3, [4.88, -2.45, 0.17]);
  lamp('rwy', '#fff3d6', 1.1, [4.95, -2.2, -0.3], [4.95, -2.2, 0.3]);
  lamp('wing', '#fff3d6', 0.9, [9.9, 0.1, -2.05], [9.9, 0.1, 2.05]);
  lamp('logo', '#fff6e0', 0.7, [33.3, 1.22, -2.1], [33.3, 1.22, 2.1]);
  /* 밤에 보이는 빛줄기 */
  const beamT = signTex(8, 128, (g) => {
      const k = g.createLinearGradient(0, 0, 0, 128);
      k.addColorStop(0, 'rgba(255,255,255,.55)');
      k.addColorStop(0.35, 'rgba(255,255,255,.16)');
      k.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = k;
      g.fillRect(0, 0, 8, 128);
    }),
    beam = (p, len, r, dir) => {
      const g = new X3.ConeGeometry(r, len, 20, 1, true).translate(0, -len / 2, 0),
        m = new X3.Mesh(
          g,
          new X3.MeshBasicMaterial({
            map: beamT,
            color: '#fff3d6',
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: X3.DoubleSide,
            fog: false,
            blending: X3.AdditiveBlending,
          }),
        );
      m.position.copy(pt(p));
      m.quaternion.setFromUnitVectors(new X3.Vector3(0, -1, 0), new X3.Vector3(...dir).normalize());
      m.renderOrder = 6;
      M.add(m);
      return m;
    };
  const B = {
    landl: beam([13.7, -1.3, -2.6], 46, 4.2, [-1, -0.055, 0]),
    landr: beam([13.7, -1.3, 2.6], 46, 4.2, [-1, -0.055, 0]),
    nose: beam([4.88, -2.45, 0], 30, 3, [-1, -0.05, 0]),
  };
  /* 연기와 아지랑이: 바퀴 연기, 역추력에 날리는 물보라, APU 배기 */
  const pf = Array.from({ length: 46 }, () => {
    const s = new X3.Sprite(
      new X3.SpriteMaterial({ map: puffTex(), color: '#dfe3e6', transparent: true, depthWrite: false, fog: false }),
    );
    s.visible = false;
    s.renderOrder = 5;
    wscene.add(s);
    return { s, t: 9, l: 1 };
  });
  /* 비행운: 추운 높은 하늘에서만 */
  const tg = signTex(64, 256, (g) => {
      for (let y = 0; y < 256; y++) {
        const a = Math.min(1, y / 10) * (1 - y / 256) ** 0.8,
          k = g.createLinearGradient(0, 0, 64, 0);
        k.addColorStop(0, 'rgba(255,255,255,0)');
        k.addColorStop(0.5, `rgba(255,255,255,${a * 0.85})`);
        k.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = k;
        g.fillRect(0, y, 64, 1);
      }
    }),
    trail = [-1, 1].map((q) => {
      const g = new X3.BufferGeometry(),
        p = [],
        u = [],
        N = 24,
        ix = [];
      for (const v of [0, 1])
        for (let i = 0; i <= N; i++) {
          const k = i / N,
            s = 26 + k * k * 2600,
            w = 0.5 + k * 26;
          for (const e of [-1, 1]) {
            p.push(s, 3.8 - 2 + (v ? e * w : 0), -q * 5.75 + (v ? 0 : e * w));
            u.push(e / 2 + 0.5, 1 - k);
          }
          if (i < N) {
            const a = (v * (N + 1) + i) * 2;
            ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
      g.setAttribute('position', new X3.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new X3.Float32BufferAttribute(u, 2));
      g.setIndex(ix);
      const m = new X3.Mesh(
        g,
        new X3.MeshBasicMaterial({ map: tg, transparent: true, depthWrite: false, side: X3.DoubleSide, fog: false }),
      );
      m.frustumCulled = false;
      m.renderOrder = 4;
      m.visible = false;
      M.add(m);
      return m;
    });
  Object.assign(OW, { ready: 1, G, M, body, wg, parts, L, B, pf, trail, mat, tailM, t: 0, pi: 0 });
  OW.cur = { flap: V('flap'), rev: [0, 0], spl: 0, a: [0, 0] };
}
/* 둥근 타이어: 모서리를 굴리고 바퀴 살을 넣는다 */
function tyre(h, st, r, z, w) {
  const y = r - 3.8,
    d = (q, e) =>
      Array.from({ length: 28 }, (_, i) => [
        st + Math.cos((i / 28) * 6.2832) * q,
        y + Math.sin((i / 28) * 6.2832) * q,
        z + e * w,
      ]),
    T = '#1a1d1f',
    M = '#aeb6ba';
  h.loft(
    [
      d(0.01, -0.3),
      d(r * 0.2, -0.32),
      d(r * 0.28, -0.24),
      d(r * 0.5, -0.3),
      d(r * 0.56, -0.44),
      d(r * 0.8, -0.5),
      d(r * 0.94, -0.42),
      d(r, -0.25),
      d(r, 0.25),
      d(r * 0.94, 0.42),
      d(r * 0.8, 0.5),
      d(r * 0.56, 0.44),
      d(r * 0.5, 0.3),
      d(r * 0.28, 0.24),
      d(r * 0.2, 0.32),
      d(0.01, 0.3),
    ],
    [M, M, '#5d676c', M, '#7d878c', T, T, T, T, T, T, '#7d878c', M, '#5d676c', M, M],
  );
}
/* 빠르게 도는 팬: 뿌옇게 번진 판에 희미한 결 */
function fanTex() {
  return (
    OW.ft ||
    (OW.ft = signTex(256, 256, (g) => {
      const k = g.createRadialGradient(128, 128, 36, 128, 128, 128);
      k.addColorStop(0, 'rgba(60,68,74,.95)');
      k.addColorStop(0.6, 'rgba(96,106,112,.9)');
      k.addColorStop(1, 'rgba(126,136,142,.95)');
      g.fillStyle = k;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 24; i++) {
        g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.09)';
        g.beginPath();
        g.moveTo(128, 128);
        g.arc(128, 128, 128, (i / 24) * 6.2832, ((i + 0.5) / 24) * 6.2832);
        g.fill();
      }
    }))
  );
}
function puffTex() {
  return (
    OW.pt ||
    (OW.pt = signTex(64, 64, (g) => {
      const k = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      k.addColorStop(0, 'rgba(255,255,255,.5)');
      k.addColorStop(0.5, 'rgba(255,255,255,.22)');
      k.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = k;
      g.fillRect(0, 0, 64, 64);
    }))
  );
}
function puff(p, v, r, l, a) {
  const q = OW.pf[(OW.pi = (OW.pi + 1) % OW.pf.length)];
  Object.assign(q, { t: 0, l, r, a, v });
  q.s.position.copy(p);
  q.s.visible = true;
}
/* 땅에서는 주 바퀴가 바닥에 닿도록 들어 올린다. 기수를 들 때 꼬리가 땅에 묻히지 않는다 */
function ownPose() {
  const f = S.fl,
    k = Math.PI / 180,
    p = (f.pitch || 0) * k,
    alt = (f.alt || 0) * FT,
    up = Math.max(0, 15.4 * Math.sin(p) + 2.2 * (Math.cos(p) - 1) + 3.8 * Math.sin(Math.abs(f.roll || 0) * k) - alt);
  ownP.copy(acM);
  ownP.elements[13] += up;
}
/* 상태를 모양에 옮긴다. kind: ext 바깥, cab 객실 */
const easeTo = (v, t, d) => v + Math.max(-d, Math.min(d, t - v));
function ownStep(kind, cam) {
  if (!OW.ready) buildOwn();
  const c = OW.cur,
    f = S.fl,
    now = clk() / 1000,
    dt = Math.max(0, Math.min(0.2, now - OW.t)),
    k = sim.ff || 1,
    pw = Q.pwr(),
    P = OW.parts;
  OW.t = now;
  ownPose();
  OW.G.visible = true;
  OW.body.visible = kind === 'ext';
  OW.G.matrix.copy(ownP);
  OW.G.matrixWorldNeedsUpdate = true;
  // 천천히 움직이는 것
  c.flap = easeTo(c.flap, V('flap'), dt * k * 0.3);
  const sb = V('spd') > 1 ? (V('spd') === 2 ? 0.35 : 0.7) : 0;
  c.spl = easeTo(c.spl, air() ? sb : Math.max(S.splr, sb), dt * k * 1.6);
  const i = Math.min(3, c.flap | 0),
    u = c.flap - i,
    fa = FLAPS[i] + (FLAPS[i + 1] - FLAPS[i]) * u,
    sa = SLATS[i] + (SLATS[i + 1] - SLATS[i]) * u,
    ail = S.ail || 0;
  P.w.forEach((w, n) => {
    const q = w.q,
      e = S.eng[n + 1];
    for (const h of w.flap) h(-fa * 0.92, Math.min(1, fa / 20));
    for (const h of w.slat) h(sa * 0.8, Math.min(1, sa / 18));
    // 왼쪽으로 기울이면 왼쪽 에일러론이 올라가고 오른쪽이 내려간다
    const up = ail * q; // +면 이쪽 날개가 내려가야 한다
    w.ail(up * 22 - Math.min(1, sa / 18) * 5);
    w.spl.forEach((h, j) =>
      h(Math.min(50, c.spl * (j ? 50 : air() ? 0 : 50) + (j > 0 ? Math.max(0, up - 0.15) * 30 : 0))),
    );
    w.ele((S.ele || 0) * 20);
    const g = S.gr,
      leg = Math.max(0, Math.min(1, (g - 0.15) / 0.7)),
      dr = Math.min(1, Math.min(g, 1 - g) / 0.13);
    w.gear(leg);
    w.door(dr);
    w.ndoor(Math.max(dr, leg > 0.02 ? 1 : 0));
    // 팬은 N1만큼 돈다. 빨라지면 눈에 보이는 대로 번진 판으로 넘어간다
    const v = Math.min(e.n1 * 0.9, 17);
    w.a += v * dt * k;
    w.fan.rotation.x = -w.a;
    const bl = Math.max(0, Math.min(1, (e.n1 - 5) / 14));
    w.blur.material.opacity = bl * 0.82;
    w.blur.rotation.z = w.a * 0.23;
    w.blur.visible = bl > 0.01;
    c.rev[n] = easeTo(c.rev[n], V('thr' + (n + 1)) === 0 && e.n2 > 20 ? 1 : 0, dt * k * 0.75);
    for (const h of w.rev) h(c.rev[n]);
  });
  P.rud(-(S.rudS || 0) * 24);
  const leg = Math.max(0, Math.min(1, (S.gr - 0.15) / 0.7));
  P.nose(leg, air() ? 0 : (-nws() * Math.PI) / 180);
  // 불빛
  const nt = LU.uNight.value,
    bt = now % 1.1,
    stb = now % 1.25,
    on = {
      beacon: pw && V('beacon') && bt < 0.14,
      strobe: pw && (V('strobe') === 2 || (V('strobe') === 1 && air())) && (stb < 0.05 || (stb > 0.16 && stb < 0.21)),
      navR: pw && V('navl') > 0,
      landl: pw && V('landl') === 2,
      landr: pw && V('landr') === 2,
      taxi: pw && V('nose') > 0 && S.gr === 1,
      to: pw && V('nose') > 1 && S.gr === 1,
      rwy: pw && V('rwyt') && S.gr === 1,
      wing: pw && V('wingl'),
    };
  on.navG = on.navW = on.navR;
  on.logo = on.navR && (S.gr === 1 || V('flap') > 0); // 바퀴나 플랩이 나와 있을 때만
  OW.on = on;
  const ty = S.gr === 1;
  for (const id in OW.L)
    OW.L[id].forEach((s, j) => {
      s.visible = !!on[id] && (kind === 'ext' || (id !== 'navW' && !(id === 'strobe' && j === 2)));
      if (!s.visible) return;
      s.getWorldPosition(ownV);
      const d = ownV.distanceTo(cam);
      // 멀어도 점으로는 보이게 한다
      s.scale.setScalar(s.userData.r * (0.42 + 0.58 * nt) * Math.max(1, d / 70));
      s.material.opacity = 0.75 + 0.25 * nt;
      s.material.blending = nt > 0.1 ? X3.AdditiveBlending : X3.NormalBlending;
    });
  for (const b in OW.B) {
    const v = b === 'nose' ? on.taxi && ty : on[b];
    OW.B[b].visible = !!v && nt > 0.1;
    OW.B[b].material.opacity = nt * 0.5;
  }
  // 로고등은 꼬리를, 날개등은 날개와 엔진을 밝힌다
  OW.tailM.color.setScalar(1 + (on.logo ? nt * 3.6 : 0));
  OW.mat.color.setScalar(1 + (on.wing ? nt * 0.5 : 0) + (on.beacon ? nt * 0.25 : 0));
  // 비행운
  for (const t of OW.trail) t.visible = f.alt > 24000 && (S.eng[1].run || S.eng[2].run);
  // 연기
  if (dt > 0 && kind) {
    const w = (st, y, z) => new X3.Vector3(z, 3.8 + y - 2.2, st - CKZ).applyMatrix4(ownP),
      yw = (f.yaw * Math.PI) / 180,
      fw = [-Math.sin(yw), -Math.cos(yw)],
      gs = f.gs || 0;
    if (!air() && OW.air && gs > 30)
      for (const q of [-1, 1])
        for (let j = 0; j < 7; j++)
          puff(
            w(17.9, -3.5, q * (3.4 + j * 0.13)),
            [fw[0] * gs * 0.55, 0.9 + j * 0.25, fw[1] * gs * 0.55],
            1.1,
            1.6,
            0.75,
          );
    OW.air = air();
    OW.pd = (OW.pd || 0) + dt;
    if (OW.pd > 0.09) {
      OW.pd = 0;
      for (const n of [0, 1])
        if (c.rev[n] > 0.6 && S.eng[n + 1].n1 > 30 && !air())
          for (const e of [-1, 1])
            puff(
              w(13.3, -2.1 + Math.random() * 0.9, (n ? 1 : -1) * 5.75 + e * 1.5),
              [fw[0] * (gs + 13), 0.7, fw[1] * (gs + 13)],
              1.5,
              0.8,
              0.28,
            );
      if (S.apu.n > 25) {
        const b = Math.random() - 0.5;
        puff(w(37.8, 1.3, b * 0.1), [-fw[0] * 5 + fw[0] * gs, 0.9, -fw[1] * 5 + fw[1] * gs], 0.5, 1.1, 0.16 + 0.1 * nt);
      }
    }
    for (const q of OW.pf) {
      if (q.t >= q.l) {
        q.s.visible = false;
        continue;
      }
      q.t += dt;
      const z = q.t / q.l;
      q.s.position.x += q.v[0] * dt;
      q.s.position.y += q.v[1] * dt;
      q.s.position.z += q.v[2] * dt;
      q.s.scale.setScalar(q.r * (1 + z * 3.2));
      q.s.material.opacity = q.a * (1 - z) * (nt > 0.9 ? 0.25 : 1);
    }
  }
}
function ownHide() {
  if (!OW.ready) return;
  OW.G.visible = false;
  for (const q of OW.pf) q.s.visible = false;
}
