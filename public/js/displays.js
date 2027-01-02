/* 조종석 화면 그리기. 512 기준 좌표계 */
'use strict';
const G = '#35ee4c',
  W_ = '#f7f9ff',
  CY = '#2bdcff',
  AM = '#ffa426',
  RD = '#ff3b30',
  GY = '#7d868c';
const F = (s, b) => `${b ? 700 : 400} ${s}px "B612 Mono","B612",monospace`;
function T(g, s, x, y, c = W_, z = 22, al = 'left', b) {
  g.font = F(z, b);
  g.fillStyle = c;
  g.textAlign = al;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
function Ln(g, p, c = W_, w = 2) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.stroke();
}
const f1 = (x) => x.toFixed(1);
/* ── MCDU 페이지 ──
   지점과 구간 거리는 항로 표(route.js의 RT, AIP 2026-12-23판), 무게와 시간과 연료는 예시 */
const MT = {
  MENU: 'MCDU MENU',
  INIT: 'INIT',
  INITB: 'INIT FUEL PRED',
  PERF: 'TAKE OFF',
  FPLN: 'F-PLN',
  PROG: 'PROG',
  DATA: 'DATA INDEX',
  DIR: 'DIR TO',
  RAD: 'RADIO NAV',
  FUEL: 'FUEL PRED',
  SEC: 'SEC F-PLN',
  ATC: 'ATC COMM',
  AIRP: 'AIRPORT',
};
const irs = () => (S.al[1] >= 1 ? 'IRS ALIGNED' : S.al[1] > 0 ? 'ALIGNING' : 'IRS OFF');
// 도착까지 남은 거리(해리)
const togo = () => {
  const f = S.fl;
  if (f.rt && !f.cap && /^(enr|app)$/.test(f.ph)) return f.togo;
  if (f.ap === 'pc') return Math.max(0, f.z / 1852);
  return f.alt > 50 ? Math.max(0, RLEN - Math.hypot(f.x, f.z) / 1852) : RLEN;
};
// 지금 향하는 지점(RT의 번호)
const wpTo = () => {
  const f = S.fl;
  return f.rt && f.wi ? f.wi : f.ap === 'pc' ? RT.length - 1 : Math.min(8, (f.wpi || 0) + 1);
};
// 김포에서 d 해리 지점까지 걸리는 시간(분)과 그때의 고도, 속도. 시험 비행에서 잰 값에 맞춘 어림
const PLN = [
  [0, 0, 50, 0],
  [8, 3, 5000, 250],
  [14, 4.4, 8500, 250],
  [25, 6.6, 13000, 300],
  [55, 11.5, 22000, 300],
  [85, 16, 28000, 300],
  [173, 27.6, 28000, 300],
  [190, 29.9, 22500, 290],
  [230, 36.2, 10000, 250],
  [250, 40, 7000, 220],
  [268, 44.5, 4000, 195],
  [282.1, 48.5, 118, 137],
];
const plnAt = (d, k) => {
  const i = Math.max(
      1,
      PLN.findIndex((p) => p[0] >= d),
    ),
    a = PLN[i - 1],
    b = PLN[i];
  return a[k] + ((b[k] - a[k]) * (d - a[0])) / (b[0] - a[0]);
};
const MP = {
  MENU: () => [
    ['', '<FMGC', '', ''],
    ['', '<ACARS', '', ''],
    ['', '<AIDS', '', ''],
    ['', '<CFDS', '', ''],
  ],
  INIT: () => [
    ['CO RTE', 'GMPCJU01', 'FROM/TO', 'RKSS/RKPC'],
    ['ALTN', 'RKPK', '', 'INIT REQ*'],
    ['FLT NBR', 'GARAM320', '', irs()],
    ['LAT', '3733.5N', 'LONG', '12647.4E'],
    ['COST INDEX', '30', '', 'WIND>'],
    ['CRZ FL/TEMP', 'FL280/-41°', '', ''],
  ],
  INITB: () => [
    ['TAXI', '0.2', 'ZFW/ZFWCG', '59.7/27.0'],
    ['TRIP/TIME', '2.3/0050', 'BLOCK', '6.4'],
    ['RTE RSV', '0.1', 'TOW', '65.9'],
    ['ALTN/TIME', '1.4/0030', 'LW', '63.6'],
    ['FINAL/TIME', '1.1/0030', 'EXTRA', '1.3'],
  ],
  PERF: () => [
    ['V1', VS.v1 + '', 'RWY', '32R'],
    ['VR', VS.vr + '', 'TO SHIFT', '[  ]*'],
    ['V2', VS.v2 + '', 'FLAPS/THS', '1/UP0.3'],
    ['TRANS ALT', '14000', 'FLEX TO', '50°'],
    ['THR RED/ACC', '1500/1500', 'ENG OUT', '1500'],
    ['', '', 'NEXT', 'PHASE>'],
  ],
  // 맨 윗줄은 지나온 지점, 그 아래 흰 글자가 지금 향하는 지점이다
  FPLN: () => {
    const n = S.fl.on && S.fl.alt > 50 ? wpTo() - 1 : 0,
      L = RT.slice(n).map((p, i) => {
        const t = '00' + String(Math.round(plnAt(p.d, 1))).padStart(2, '0'),
          h = Math.round(plnAt(p.d, 2) / 100) * 100,
          m = h >= 27900;
        if (!p.v) return ['FROM', 'RKSS32R', 'TIME', '0000'];
        if (p.n === 'RKPC07') return ['DEST ' + Math.round(p.l) + 'NM', p.n, t, '137/ 118'];
        return [
          (i ? p.v + ' ' + Math.round(p.l) + 'NM' : 'FROM ' + p.v).trim(),
          p.n,
          t,
          (m ? '.78' : Math.round(plnAt(p.d, 3) / 10) * 10) + '/' + (h > 14000 ? 'FL' + Math.round(h / 100) : ' ' + h),
        ];
      }),
      k = Math.min(S.fpo, Math.max(0, L.length - 6));
    return L.slice(k, k + 6);
  },
  PROG: () => [
    [S.fl.dsc ? 'DES' : S.fl.rt && S.fl.alt < CRZ - 200 ? 'CLB' : 'CRZ', 'FL280', 'REC MAX', 'FL390'],
    ['', '<REPORT', 'DIST TO DEST', togo().toFixed(0) + ' NM'],
    ['ALT', Math.round(S.fl.alt / 10) * 10 + ' FT', '', 'GPS>'],
    ['GS', Math.round((S.fl.gs || 0) * 1.944) + ' KT', 'ACCUR', 'HIGH'],
    ['TO', RT[wpTo()].n, 'TIME TO DEST', Math.round(48.5 - plnAt(Math.max(0, RLEN - togo()), 1)) + ' MIN'],
  ],
  FUEL: () => [
    ['AT', 'RKPC', 'EFOB', '3.9'],
    ['ALTN', 'RKPK', 'EFOB', '2.5'],
    ['GW/CG', f1((66100 - S.fu[1] - S.fu[2]) / 1000) + '/27.4', 'FOB', f1((6400 - S.fu[1] - S.fu[2]) / 1000)],
    ['FINAL/TIME', '1.1/0030', 'EXTRA', '1.3'],
  ],
  RAD: () => {
    const j = S.fl.ap === 'pc';
    return [
      ['VOR1/FREQ', '[ ]/[  ]*', 'FREQ/VOR2', '[  ]/[ ]*'],
      ['CRS', '[  ]*', 'CRS', '[  ]*'],
      ['ILS/FREQ', j ? 'ICJU/109.90' : 'ISKP/110.70', '', ''],
      ['CRS', j ? 'F065' : 'F324', '', ''],
    ];
  },
  DATA: () => [
    ['POSITION', '<MONITOR', '', 'PRINT>'],
    ['IRS', '<MONITOR', '', 'AC STATUS>'],
    ['GPS', '<MONITOR', '', ''],
  ],
  ATC: () => [
    ['', '<LAT REQ', '', 'VERT REQ>'],
    ['', '<WHEN CAN WE', '', 'OTHER REQ>'],
    ['LAST MSG', (radioNow() || 'NONE').slice(0, 18), '', ''],
  ],
};
/* ── 아래쪽 ECAM 화면의 쪽들 ── */
/* 밑줄 친 쪽 이름 */
function sdT(g, t, x = 12, y = 24, z = 24) {
  T(g, t, x, y, W_, z);
  const w = g.measureText(t).width;
  Ln(
    g,
    [
      [x, y + 15],
      [x + w, y + 15],
    ],
    W_,
    2,
  );
}
/* 속이 빈(또는 찬) 삼각형. d: u l r d */
function sdTri(g, x, y, d, c = G, fill, s = 8) {
  const k = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[d];
  g.beginPath();
  g.moveTo(x + k[0] * s, y + k[1] * s);
  g.lineTo(x - k[0] * s + k[1] * s, y - k[1] * s + k[0] * s);
  g.lineTo(x - k[0] * s - k[1] * s, y - k[1] * s - k[0] * s);
  g.closePath();
  g.lineWidth = 2;
  g.strokeStyle = g.fillStyle = c;
  fill ? g.fill() : g.stroke();
}
/* 밸브: 선이 흐름 방향이면 열림. h는 가로로 흐르는 관 */
function sdV(g, x, y, open, h, c = G, r = 14) {
  g.lineWidth = 2.5;
  g.strokeStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.stroke();
  Ln(
    g,
    !!open === !!h
      ? [
          [x - r, y],
          [x + r, y],
        ]
      : [
          [x, y - r],
          [x, y + r],
        ],
    c,
    2.5,
  );
}
/* 소수점 아래를 작게 쓰는 숫자. x는 오른쪽 끝 */
function sdN(g, v, x, y, z = 22, c = G) {
  const [a, b] = String(v).split('.'),
    w = b ? (b.length + 1) * z * 0.47 : 0;
  T(g, a, x - w, y, c, z, 'right');
  if (b) T(g, '.' + b, x, y + z * 0.07, c, z * 0.78, 'right');
}
/* 눈금 호. a0~a1은 도 단위(오른쪽 0, 시계 방향) */
function sdArc(g, x, y, r, a0, a1, c = W_, w = 2.5) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180);
  g.stroke();
}
/* 중심에서 r0~r1까지의 금 */
function sdTk(g, x, y, r0, r1, a, c = W_, w = 2.5) {
  const k = (a * Math.PI) / 180;
  Ln(
    g,
    [
      [x + Math.cos(k) * r0, y + Math.sin(k) * r0],
      [x + Math.cos(k) * r1, y + Math.sin(k) * r1],
    ],
    c,
    w,
  );
}
function sdBox(g, x0, y0, x1, y1, c = GY, w = 2) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.strokeRect(x0, y0, x1 - x0, y1 - y0);
}
/* 회색 바탕의 유압 계통 글자 */
function sdHy(g, t, x, y, h) {
  g.fillStyle = '#62646c';
  g.fillRect(x - t.length * 8 - 1, y - 11, t.length * 16 + 2, 22);
  [...t].forEach((k, i) =>
    T(g, k, x + (i - (t.length - 1) / 2) * 16, y + 1, h[k.toLowerCase()] ? G : AM, 18, 'center'),
  );
}
/* 회색 바탕의 전기 버스 */
function sdBus(g, t, x0, y0, x1, y1, on) {
  g.fillStyle = '#4d4957';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  T(g, t, (x0 + x1) / 2, (y0 + y1) / 2 + 1, on ? G : AM, 18, 'center');
}
const fuelUsed = (n) => Math.round(S.fu[n] / 10) * 10;
const SDP = {
  ENG(g) {
    sdT(g, 'ENGINE');
    const e = S.eng,
      st = e[1].sv || e[2].sv || V('mode') !== 1,
      rows = [
        [256, '°C', CY, 234],
        [0, 'VIB  N1', W_, 268],
        [0, 'N2', W_, 292],
      ];
    T(g, 'F.USED', 256, 46, W_, 18, 'center');
    T(g, 'KG', 256, 68, CY, 18, 'center');
    T(g, 'OIL', 256, 108, W_, 20, 'center');
    T(g, 'QT', 256, 134, CY, 19, 'center');
    T(g, 'PSI', 256, 192, CY, 19, 'center');
    T(g, rows[0][1], 256, 234, CY, 17, 'center');
    T(g, 'VIB', 236, 268, W_, 18, 'right');
    T(g, 'N1', 252, 268, W_, 18);
    T(g, 'N2', 252, 292, W_, 18);
    const dash = (y) => {
      Ln(
        g,
        [
          [150, y + 1],
          [168, y - 1],
        ],
        GY,
        2,
      );
      Ln(
        g,
        [
          [344, y - 1],
          [362, y + 1],
        ],
        GY,
        2,
      );
    };
    [54, 234, 268, 292, ...(st ? [412] : [352])].forEach(dash);
    [1, 2].forEach((n) => {
      const x = n === 1 ? 104 : 408,
        q = 15.5 - e[n].n2 * 0.03,
        ps = e[n].n2 * 0.72;
      T(g, fuelUsed(n) + '', x, 56, G, 21, 'center');
      // 오일량과 오일 압력의 반원 눈금
      [
        [146, q / 25, AM],
        [206, ps / 100, RD],
      ].forEach(([y, v, c], i) => {
        sdArc(g, x, y, 44, 180, 360);
        Ln(
          g,
          [
            [x - 44, y],
            [x - 44, y + 5],
            [x - 39, y + 5],
          ],
          W_,
          2,
        );
        Ln(
          g,
          [
            [x + 44, y],
            [x + 44, y + 5],
            [x + 39, y + 5],
          ],
          W_,
          2,
        );
        sdTk(g, x, y, 38, 44, 270);
        if (i) sdArc(g, x, y, 44, 176, 196, c, 4);
        else sdTk(g, x, y, 40, 48, 198, c, 5);
        sdTk(g, x, y, 34, 52, 180 + 180 * Math.min(1, v), i && ps < 13 ? RD : G, 3.5);
      });
      sdN(g, f1(q), x + 24, 140, 21);
      T(g, Math.round(ps) + '', x, 200, ps < 13 && e[n].run ? RD : G, 21, 'center');
      T(g, Math.round(15 + e[n].n2 * 0.7) + '', x, 234, G, 20, 'center');
      sdN(g, f1(e[n].n1 / 60), x + 20, 268, 20);
      sdN(g, f1(e[n].n2 / 130), x + 20, 292, 20);
      if (st) {
        // 시동 중에만 점화, 스타트 밸브, 스타터로 들어가는 공기 압력이 나온다
        if (e[n].ign) T(g, V('man' + n) ? 'AB' : 'A', x, 336, G, 20, 'center');
        sdV(g, x, 374, e[n].sv);
        Ln(
          g,
          [
            [x, 388],
            [x, 397],
          ],
          G,
          2.5,
        );
        const b = Q.bleed(n);
        T(g, b ? (e[n].sv ? '34' : '40') : '0', x, 412, b ? G : AM, 20, 'center');
      } else T(g, Math.round(15 + e[n].n2 * 2.6) + '', x, 352, G, 20, 'center');
    });
    if (st) {
      T(g, 'IGN', 256, 336, W_, 18, 'center');
      T(g, 'PSI', 256, 412, CY, 18, 'center');
    } else {
      T(g, 'NAC', 256, 342, W_, 18, 'center');
      T(g, '°C', 256, 364, CY, 17, 'center');
    }
  },
  BLEED(g) {
    sdT(g, 'BLEED');
    const e = S.eng,
      xo = V('xbl') === 2 || (V('xbl') === 1 && Q.apuBleed()),
      src = [0, 1, 2].map((n) => !!n && e[n].n2 > 55 && !!V('bl' + n) && !S.fpb[n] && !Q.apuBleed()),
      P0 = [0, Q.apuBleed() || src[1] || (xo && src[2]), src[2] || (xo && (Q.apuBleed() || src[1]))],
      gnd = !air();
    // 섞는 통로와 바깥 공기 흡입구
    Ln(
      g,
      [
        [119, 48],
        [119, 31],
        [401, 31],
        [401, 48],
      ],
      Q.pack(1) || Q.pack(2) ? G : W_,
      2,
    );
    [186, 260, 334].forEach((x) => sdTri(g, x, 21, 'u', Q.pack(1) || Q.pack(2) ? G : W_));
    const ra = V('ramair') && !V('ditch');
    Ln(
      g,
      [
        [260, 31],
        [260, 62],
      ],
      G,
      2,
    );
    sdV(g, 260, 76, ra);
    Ln(
      g,
      [
        [260, 90],
        [260, 104],
      ],
      G,
      2,
    );
    T(g, 'RAM', 260, 120, W_, 18, 'center');
    T(g, 'AIR', 260, 139, W_, 18, 'center');
    [1, 2].forEach((n) => {
      const x = n === 1 ? 119 : 401,
        q = n === 1 ? 1 : -1,
        on = Q.pack(n),
        ok = P0[n];
      // 팩 하나: 집 모양 테두리 안에 나가는 온도와 압축기 온도
      Ln(
        g,
        [
          [x - 42, 107],
          [x - 42, 58],
          [x, 48],
          [x + 42, 58],
          [x + 42, 170],
          [x + 30, 170],
        ],
        W_,
        2,
      );
      Ln(
        g,
        [
          [x - 42, 107],
          [x - 42, 170],
          [x - 30, 170],
        ],
        W_,
        2,
      );
      [
        [107, on ? '18' : '24', 'C', 'H', on ? 0.3 : 0.1],
        [170, on ? '95' : '24', 'LO', 'HI', on ? 0.5 : 0],
      ].forEach((r, i) => {
        const cy = r[0] + 13;
        sdArc(g, x, cy, 31.6, 204, 336, W_, 2);
        sdTk(g, x, cy, 31, 36, 270, W_, 2);
        if (!i) {
          Ln(
            g,
            [
              [x - 42, 107],
              [x - 29, 107],
            ],
            W_,
            2,
          );
          Ln(
            g,
            [
              [x + 42, 107],
              [x + 29, 107],
            ],
            W_,
            2,
          );
        }
        sdTk(g, x, cy, i ? 15 : 12, 36, 204 + 132 * r[4], G, 2.5);
        T(g, r[1], x + 4, r[0] - 33, G, 18, 'right');
        T(g, '°C', x + 8, r[0] - 33, CY, 16);
        T(g, r[2], x - 50, r[0], W_, 17, 'right');
        T(g, r[3], x + 50, r[0], W_, 17);
      });
      sdV(g, x, 190, on, 0, on || !ok || !V('pk' + n) ? G : AM);
      Ln(
        g,
        [
          [x, 204],
          [x, 288],
        ],
        G,
        2.5,
      );
      // 압력과 온도 상자
      sdBox(g, x - 23, 288, x + 23, 334, W_);
      T(g, ok ? '40' : '0', x, 300, ok ? G : AM, 19, 'center');
      T(g, ok ? '170' : '24', x, 322, G, 19, 'center');
      T(g, 'PSI', x + q * 46, 300, CY, 16, 'center');
      T(g, '°C', x + q * 46, 322, CY, 16, 'center');
      Ln(
        g,
        [
          [x, 334],
          [x, 358],
        ],
        G,
        2.5,
      );
      sdV(g, x, 372, src[n]);
      T(g, n + '', x - q * 34, 372, e[n].n2 > 55 ? W_ : AM, 24, 'center');
      Ln(
        g,
        [
          [x, 386],
          [x, 420],
        ],
        G,
        2.5,
      );
      Ln(
        g,
        [
          [x, 404],
          [x + q * 20, 404],
        ],
        G,
        2.5,
      );
      sdV(g, x + q * 34, 404, e[n].n2 > 55 && e[n].n1 < 40 && src[n], 1);
      Ln(
        g,
        [
          [x + q * 48, 404],
          [x + q * 68, 404],
          [x + q * 68, 420],
        ],
        G,
        2.5,
      );
      T(g, 'IP', x, 432, W_, 17, 'center');
      T(g, 'HP', x + q * 68, 432, W_, 17, 'center');
      if (V('aiw')) {
        sdTri(g, x - q * 24, 239, n === 1 ? 'l' : 'r', ok ? G : AM);
        Ln(
          g,
          [
            [x, 239],
            [x - q * 16, 239],
          ],
          G,
          2,
        );
        T(g, 'ANTI', x - q * 62, 230, W_, 17, 'center');
        T(g, 'ICE', x - q * 62, 249, W_, 17, 'center');
      }
    });
    // 좌우를 잇는 관과 X-BLEED, APU
    Ln(
      g,
      [
        [119, 239],
        [291, 239],
      ],
      G,
      2.5,
    );
    sdV(g, 305, 239, xo, 1);
    Ln(
      g,
      [
        [319, 239],
        [401, 239],
      ],
      G,
      2.5,
    );
    Ln(
      g,
      [
        [257, 239],
        [257, 290],
      ],
      G,
      2.5,
    );
    sdV(g, 257, 304, Q.apuBleed());
    T(g, 'APU', 257, 334, W_, 18, 'center');
    if (gnd) {
      sdTri(g, 205, 252, 'u', G);
      T(g, 'GND', 205, 272, W_, 17, 'center');
    }
  },
  PRESS(g) {
    sdT(g, 'CAB PRESS');
    const dp = Math.max(0, psi(S.cz) - psi(fltAlt())),
      man = !V('pmode'),
      am = V('ldgelev') > 0.4,
      up = air();
    if (!man) {
      T(g, 'LDG ELEV', 214, 32, W_, 18);
      T(g, am ? 'MAN' : 'AUTO', 318, 32, G, 18);
      T(g, String(ldgElev()), 432, 32, G, 20, 'right');
      T(g, 'FT', 440, 32, CY, 17);
    }
    [
      ['ΔP', 'PSI', 114],
      ['V/S', 'FT/MIN', 271],
      ['CAB ALT', 'FT', 418],
    ].forEach((r) => {
      T(g, r[0], r[2], 74, W_, 18, 'center');
      T(g, r[1], r[2], 94, CY, 17, 'center');
    });
    const A = (v) => 135 + Math.max(-4, Math.min(190, v * 18.2));
    [
      [108, dp, 0],
      [411, S.cz / 1000, 1],
    ].forEach(([x, v, alt]) => {
      sdArc(g, x, 154, 48, 135, 317);
      sdArc(g, x, 154, 48, alt ? 309 : 290, 325, alt ? RD : AM, 4);
      [0, 5, 10].forEach((t) => sdTk(g, x, 154, 41, 48, A(t)));
      T(g, '0', x - 24, 176, W_, 16, 'center');
      T(g, '10', x + 15, 127, W_, 16, 'center');
      sdTk(g, x, 154, 0, 48, A(v), G, 3);
    });
    sdN(g, f1(dp), 152, 170, 25);
    T(g, String(Math.round(S.cz / 50) * 50), 480, 170, G, 24, 'right');
    sdArc(g, 271, 154, 49, 85, 275);
    [90, 135, 180, 225, 270].forEach((a) => sdTk(g, 271, 154, 41, 49, a));
    T(g, '2', 271, 126, W_, 16, 'center');
    T(g, '0', 238, 155, W_, 16, 'center');
    T(g, '2', 271, 184, W_, 16, 'center');
    sdTk(g, 271, 154, 0, 49, 180 + Math.max(-92, Math.min(92, S.cvs * 0.045)), G, 3);
    T(g, String(Math.round(S.cvs / 50) * 50), 346, 155, G, 22, 'right');
    // 기체 단면: 배출 밸브, 안전 밸브, 전자장비실 환기구
    Ln(
      g,
      [
        [116, 388],
        [116, 381],
        [57, 381],
        [57, 240],
        [450, 240],
        [450, 256],
      ],
      W_,
      2,
    );
    Ln(
      g,
      [
        [149, 385],
        [149, 381],
        [243, 381],
        [243, 385],
      ],
      W_,
      2,
    );
    Ln(
      g,
      [
        [276, 388],
        [276, 381],
        [342, 381],
      ],
      W_,
      2,
    );
    Ln(
      g,
      [
        [400, 381],
        [450, 381],
        [450, 323],
        [458, 323],
      ],
      W_,
      2,
    );
    Ln(
      g,
      [
        [450, 284],
        [450, 290],
      ],
      W_,
      2,
    );
    T(g, man ? 'MAN' : 'SYS 1', man ? 271 : 184, 260, G, 20, 'center');
    T(g, 'SAFETY', 450, 270, W_, 18, 'center');
    const o = (x, y, x1, y1) => {
      g.strokeStyle = G;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, 4, 0, 7);
      g.stroke();
      const d = Math.hypot(x1 - x, y1 - y);
      Ln(
        g,
        [
          [x + ((x1 - x) * 4) / d, y + ((y1 - y) * 4) / d],
          [x1, y1],
        ],
        G,
        2.5,
      );
    };
    o(458, 290, 458, 321);
    T(g, 'VENT', 197, 346, W_, 18, 'center');
    T(g, 'INLET', 136, 364, W_, 18, 'center');
    T(g, 'OUTLET', 262, 364, W_, 18, 'center');
    o(149, 389, up ? 118 : 149, up ? 389 : 424);
    o(243, 389, up ? 274 : 243, up ? 389 : 424);
    // 배출 밸브: 땅에서는 활짝 열고 하늘에서는 조금만 연다
    [200, 222, 245].forEach((a) => sdTk(g, 394, 381, 44, 51, a));
    sdTk(g, 394, 381, 43, 51, 270, AM);
    const k = ((V('ditch') ? 180 : up ? 196 : 270) * Math.PI) / 180;
    o(394, 381, 394 + Math.cos(k) * 46, 381 + Math.sin(k) * 46);
    [1, 2].forEach((n) => {
      const x = n === 1 ? 76 : 432,
        on = Q.pack(n);
      sdTri(g, x, 396, 'u', on ? G : AM);
      T(g, 'PACK ' + n, x, 418, on || S.eng[n].n2 < 55 ? W_ : AM, 18, 'center');
    });
  },
  ELEC(g) {
    sdT(g, 'ELEC', 28, 38);
    const b1 = Q.bus(1),
      b2 = Q.bus(2),
      ac = b1 || b2,
      ext = V('ext'),
      ag = Q.apuGen(),
      g1 = Q.gen(1),
      g2 = Q.gen(2),
      eg = Q.eg(),
      viaA1 = V('acess') && b1,
      es = V('acess') ? b1 || b2 : b2,
      // 전원 상자: 이름과 값 줄들
      bx = (x0, y0, x1, y1, t, rows, bad) => {
        sdBox(g, x0, y0, x1, y1);
        const cx = (x0 + x1) / 2;
        T(g, t, cx, y0 + 14, bad ? AM : W_, 17, 'center');
        rows.forEach((r, i) => {
          if (!r[1]) return T(g, r[0], cx, y0 + 38, W_, 18, 'center');
          T(g, r[0], cx + 10, y0 + 35 + i * 21, G, 18, 'right');
          T(g, r[1], cx + 16, y0 + 35 + i * 21, CY, 16);
        });
      },
      w = (...q) => Ln(g, q, G, 2.5),
      off = [['OFF', '']];
    // 직류
    [1, 2].forEach((n) => {
      const on = V('bat' + n),
        x = n === 1 ? 121 : 321;
      bx(
        x,
        17,
        x + 68,
        91,
        'BAT ' + n,
        on
          ? [
              ['28', 'V'],
              [ac ? '2' : '12', 'A'],
            ]
          : off,
      );
      if (!on) return;
      const q = n === 1 ? 1 : -1,
        e0 = n === 1 ? 189 : 321;
      w([e0, 58], [e0 + q * 20, 58]);
      // 충전 중이면 배터리 쪽, 배터리로 버티는 중이면 버스 쪽
      sdTri(g, e0 + q * 9, 58, (n === 1) === !!ac ? 'l' : 'r', G, 1, 6);
    });
    if (b1) w([220, 70], [220, 104], [113, 104]);
    if (b2 && !b1) w([280, 70], [280, 104], [400, 104]);
    if (b1) w([220, 104], [220, 118]);
    else if (Q.pwr()) w([240, 70], [240, 118]);
    sdBus(g, 'DC BAT', 209, 47, 298, 70, ac || Q.batt());
    sdBus(g, 'DC 1', 24, 93, 113, 116, ac);
    sdBus(g, 'DC 2', 400, 93, 489, 116, ac);
    sdBus(g, 'DC ESS', 211, 118, 300, 141, Q.pwr());
    [1, 2].forEach((n) => {
      const x = n === 1 ? 32 : 403,
        on = n === 1 ? b1 : b2;
      bx(
        x,
        138,
        x + 79,
        208,
        'TR ' + n,
        [
          [on ? '28' : '0', 'V'],
          [on ? (n === 1 ? '54' : '47') : '0', 'A'],
        ],
        !on && ac,
      );
      if (on) {
        w([x + 40, 116], [x + 40, 138]);
        w([x + 40, 208], [x + 40, 241]);
      }
    });
    if (eg) {
      bx(177, 162, 256, 229, 'ESS TR', [
        ['28', 'V'],
        ['62', 'A'],
      ]);
      bx(284, 162, 394, 229, 'EMER GEN', [
        ['116', 'V'],
        ['400', 'HZ'],
      ]);
      w([284, 195], [256, 195]);
      sdTri(g, 268, 195, 'l', G, 1, 6);
      w([216, 162], [216, 141]);
      w([300, 229], [300, 253]);
    } else {
      T(g, 'ESS TR', 216, 178, W_, 17, 'center');
      T(g, 'EMER GEN', 339, 178, W_, 17, 'center');
    }
    // 교류
    if (es) viaA1 ? w([116, 260], [210, 260]) : w([305, 260], [400, 260]);
    sdBus(g, 'AC 1', 27, 241, 116, 264, b1);
    sdBus(g, 'AC 2', 400, 241, 490, 264, b2);
    sdBus(g, 'AC ESS', 210, 253, 305, 276, es || eg);
    const l1 = g1 && V('gen1line'),
      shared = ag || ext || !(l1 && g2),
      one = V('bustie') || 0;
    if (b1) {
      w([72, 288], [72, 272]);
      sdTri(g, 72, 271, 'u', G, 0, 6);
    }
    if (b2) {
      w([446, 288], [446, 272]);
      sdTri(g, 446, 271, 'u', G, 0, 6);
    }
    if (one && ac && shared) w([b1 ? 72 : ag && !ext ? 193 : 319, 286], [b2 ? 446 : ag && !ext ? 193 : 319, 286]);
    const gen = (n, on) =>
        on
          ? [
              [Q.load(n) + '', '%'],
              ['115', 'V'],
              ['400', 'HZ'],
            ]
          : off,
      run = [0, S.eng[1].run, S.eng[2].run];
    bx(25, 290, 113, 376, 'GEN 1', gen(-2, g1), run[1] && !g1);
    bx(406, 290, 494, 376, 'GEN 2', gen(3, g2), run[2] && !g2);
    if (V('apum') || S.apu.avail) {
      bx(
        146,
        298,
        240,
        384,
        'APU GEN',
        S.apu.avail
          ? ag
            ? gen('a', 1)
            : [
                ['0', '%'],
                ['115', 'V'],
                ['400', 'HZ'],
              ]
          : off,
      );
      if (ag) w([193, 298], [193, 286]);
    } else T(g, 'APU GEN', 193, 312, W_, 17, 'center');
    if (!air()) {
      bx(273, 308, 366, 376, 'EXT PWR', [
        ['116', 'V'],
        ['400', 'HZ'],
      ]);
      if (ext) w([319, 308], [319, 286]);
    }
    [1, 2].forEach((n) => {
      const x = n === 1 ? 25 : 494,
        al = n === 1 ? 'left' : 'right',
        t = Math.round(15 + Math.min(80, S.eng[n].n2 * 1.25));
      T(g, 'IDG ' + n, x, 392, S.idg[n] ? AM : W_, 17, al);
      T(g, t + '', n === 1 ? 112 : 410, 392, G, 17, 'right');
      T(g, '°C', n === 1 ? 117 : 415, 392, CY, 15);
      if (S.idg[n]) T(g, 'DISC', x, 412, AM, 17, al);
    });
    if (!V('galy')) {
      T(g, 'GALLEY', 256, 410, W_, 17, 'center');
      T(g, 'SHED', 256, 430, W_, 17, 'center');
    }
  },
  HYD(g) {
    sdT(g, 'HYD', 12);
    const h = Q.hyd(),
      e = S.eng,
      X = { g: 84, b: 241, y: 398 },
      ptu = Q.ptu(),
      prat = S.rat && air();
    [
      ['g', 'GREEN'],
      ['b', 'BLUE'],
      ['y', 'YELLOW'],
    ].forEach(([k, t]) => {
      const x = X[k],
        on = h[k],
        c = on ? G : AM,
        bot = k === 'b' ? 268 : 248,
        pump = k === 'g' ? V('hg') && e[1].n2 > 50 : k === 'y' ? V('hy') && e[2].n2 > 50 : on && !prat;
      T(g, t, x, 62, on ? W_ : AM, 19, 'center');
      sdTri(g, x, 84, 'u', c, 0, 9);
      Ln(
        g,
        [
          [x, 93],
          [x, 110],
        ],
        c,
        2.5,
      );
      T(g, on ? '3000' : '0', x, 125, c, 21, 'center');
      Ln(
        g,
        [
          [x, 139],
          [x, bot],
        ],
        c,
        2.5,
      );
      // 펌프: 세로줄이면 압력을 내는 중, 가로줄은 꺼짐, LO는 압력이 낮음
      const pc = pump ? G : AM,
        sw = k === 'g' ? V('hg') : k === 'y' ? V('hy') : V('hb');
      sdBox(g, x - 20, bot, x + 20, bot + 30, pc, 2.5);
      if (pump)
        Ln(
          g,
          [
            [x, bot],
            [x, bot + 30],
          ],
          G,
          2.5,
        );
      else if (!sw)
        Ln(
          g,
          [
            [x - 11, bot + 15],
            [x + 11, bot + 15],
          ],
          AM,
          2.5,
        );
      else T(g, 'LO', x, bot + 16, AM, 18, 'center');
      Ln(
        g,
        [
          [x, bot + 30],
          [x, k === 'b' ? 345 : 290],
        ],
        G,
        2.5,
      );
      if (k !== 'b') {
        const n = k === 'g' ? 1 : 2;
        T(g, n + '', x + (n === 1 ? 32 : -32), 274, e[n].n2 > 50 ? W_ : AM, 19, 'center');
        sdV(g, x, 304, !S.fpb[n], 0, S.fpb[n] ? AM : G);
        Ln(
          g,
          [
            [x, 318],
            [x, 345],
          ],
          G,
          2.5,
        );
      }
      // 저장통의 작동유 양
      Ln(
        g,
        [
          [x, 345],
          [x, 424],
        ],
        W_,
        2,
      );
      Ln(
        g,
        [
          [x, 345],
          [x + 8, 345],
          [x + 8, 360],
          [x, 360],
        ],
        G,
        2.5,
      );
      Ln(
        g,
        [
          [x, 424],
          [x + 8, 424],
          [x + 8, 406],
          [x, 406],
        ],
        AM,
        2.5,
      );
      Ln(
        g,
        [
          [x - 11, 345],
          [x, 354],
          [x - 6, 354],
          [x - 6, 424],
          [x, 424],
        ],
        G,
        2.5,
      );
    });
    T(g, 'PSI', 162, 125, CY, 17, 'center');
    T(g, 'PSI', 320, 125, CY, 17, 'center');
    // PTU: 초록과 노랑 사이에서 압력을 주고받는다
    const pc = V('hptu') ? G : AM;
    Ln(
      g,
      [
        [84, 169],
        [162, 169],
      ],
      pc,
      2.5,
    );
    Ln(
      g,
      [
        [162, 169],
        [229, 169],
      ],
      ptu ? G : pc,
      2.5,
    );
    sdArc(g, 241, 169, 12, 0, 180, pc, 2.5);
    Ln(
      g,
      [
        [253, 169],
        [290, 169],
      ],
      pc,
      2.5,
    );
    Ln(
      g,
      [
        [352, 169],
        [398, 169],
      ],
      pc,
      2.5,
    );
    T(g, 'PTU', 320, 170, V('hptu') ? W_ : AM, 18, 'center');
    const gy = ptu && e[2].n2 < 50; // 초록이 노랑을 돕는 방향
    [162, 292, 350].forEach((x) => sdTri(g, x, 169, gy ? 'r' : 'l', pc, ptu, 8));
    // 바람개비와 노랑 전기 펌프
    T(g, 'RAT', 178, 216, S.rat ? (prat ? G : AM) : W_, 18, 'center');
    sdTri(g, 210, 215, 'r', prat ? G : S.rat ? AM : W_, S.rat, 8);
    if (prat)
      Ln(
        g,
        [
          [218, 215],
          [241, 215],
        ],
        G,
        2.5,
      );
    T(g, 'ELEC', 268, 282, Q.ac() ? W_ : AM, 18);
    const ye = V('hye') && Q.ac();
    T(g, 'ELEC', 440, 216, Q.ac() ? W_ : AM, 18);
    sdTri(g, 424, 215, 'l', ye ? G : W_, ye, 8);
    if (ye)
      Ln(
        g,
        [
          [416, 215],
          [398, 215],
        ],
        G,
        2.5,
      );
  },
  FUEL(g) {
    sdT(g, 'FUEL');
    const q = Q.tanks(),
      xf = V('xfeed'),
      u = [1, 2].map(fuelUsed),
      w = (...p) => Ln(g, p, G, 2.5),
      tk = (...p) => Ln(g, p, GY, 2);
    T(g, 'F.USED', 259, 48, W_, 18, 'center');
    T(g, '1+2', 259, 66, W_, 16, 'center');
    T(g, u[0] + u[1] + '', 259, 86, G, 19, 'center');
    T(g, 'KG', 259, 105, CY, 17, 'center');
    tk([165, 58], [207, 50]);
    tk([354, 58], [312, 50]);
    // 날개 탱크의 바깥 칸과 안쪽 칸, 가운데 탱크
    tk([7, 331], [7, 277], [62, 262], [188, 226], [328, 226], [455, 262], [508, 277], [508, 331], [7, 331]);
    tk([62, 262], [62, 331]);
    tk([455, 262], [455, 331]);
    tk([188, 226], [180, 331]);
    tk([328, 226], [337, 331]);
    const pump = (id, x, y) => {
      const on = V(id) && Q.ac();
      g.fillStyle = '#08070c';
      g.fillRect(x - 15, y, 30, 30);
      sdBox(g, x - 15, y, x + 15, y + 30, on ? G : AM, 2.5);
      on
        ? Ln(
            g,
            [
              [x, y],
              [x, y + 30],
            ],
            G,
            2.5,
          )
        : Ln(
            g,
            [
              [x - 9, y + 15],
              [x + 9, y + 15],
            ],
            AM,
            2.5,
          );
    };
    [1, 2].forEach((n) => {
      const x = n === 1 ? 119 : 397,
        s = n === 1 ? 1 : -1;
      T(g, n + '', x, 47, S.eng[n].n2 > 55 ? W_ : AM, 24, 'center');
      T(g, u[n - 1] + '', x, 70, G, 18, 'center');
      const op = V('mst' + n) && !S.fpb[n];
      w([x, 80], [x, 88]);
      sdV(g, x, 103, op, 0, S.fpb[n] || (!op && S.eng[n].n2 > 5) ? AM : G, 15);
      w([x, 118], [x, 228]);
      w([x, 199], [x + s * 35, 199], [x + s * 35, 228]);
      pump(n === 1 ? 'fl1' : 'fr2', x, 228);
      pump(n === 1 ? 'fl2' : 'fr1', x + s * 35, 228);
      const t = (n === 1 ? q.l : q.r) - 690;
      T(g, t + '', x, 298, G, 20, 'center');
      T(g, '690', n === 1 ? 34 : 482, 298, G, 19, 'center');
      const tx = n === 1 ? 22 : 388;
      T(g, '14', tx + 22, 348, G, 18, 'right');
      T(g, '°C', tx + 32, 348, CY, 16);
      T(g, '14', tx + 88, 348, G, 18, 'right');
    });
    // 좌우를 잇는 X FEED와 APU로 가는 관
    w([119, 155], [243, 155]);
    sdV(g, 258, 155, xf, 1, G, 15);
    w([273, 155], [397, 155]);
    T(g, 'APU', 92, 156, W_, 18, 'right');
    sdTri(g, 105, 155, 'l', G, V('apum') && S.apu.n > 0, 8);
    w([249, 249], [266, 249]);
    pump('fc1', 234, 234);
    pump('fc2', 281, 234);
    if (V('fc1')) w([234, 264], [234, 283], [196, 283]);
    if (V('fc2')) w([281, 264], [281, 283], [320, 283]);
    sdTri(g, 194, 283, 'l', V('fc1') ? G : AM, 1, 5);
    sdTri(g, 322, 283, 'r', V('fc2') ? G : AM, 1, 5);
    T(g, q.c + '', 258, 312, G, 20, 'center');
    sdBox(g, 8, 416, 196, 440);
    T(g, 'FOB :', 16, 429, W_, 18);
    T(g, q.l + q.r + q.c + '', 142, 429, G, 19, 'right');
    T(g, 'KG', 156, 429, CY, 17);
    T(g, 'F.FLOW', 372, 412, W_, 17, 'center');
    T(g, '1+2', 372, 431, W_, 17, 'center');
    T(g, Math.round((S.eng[1].ff + S.eng[2].ff) / 60) + '', 444, 431, G, 19, 'right');
    T(g, 'KG/MN', 450, 431, CY, 16);
  },
  APU(g) {
    sdT(g, 'APU', 234);
    const a = S.apu,
      on = V('apum') || a.n > 0,
      ag = Q.apuGen(),
      bl = Q.apuBleed();
    if (a.avail) T(g, 'AVAIL', 256, 68, G, 22, 'center');
    if (on) {
      sdBox(g, 76, 66, 170, 160);
      if (ag) {
        sdTri(g, 123, 48, 'u', G, 0, 7);
        Ln(
          g,
          [
            [123, 55],
            [123, 66],
          ],
          G,
          2.5,
        );
      }
      [
        [ag ? Q.load('a') : 0, '%'],
        [a.avail ? 115 : 0, 'V'],
        [a.avail ? 400 : 0, 'HZ'],
      ].forEach((r, i) => {
        const ok = a.avail || i === 0;
        T(g, r[0] + '', 128, 104 + i * 21, ok ? G : AM, 18, 'right');
        T(g, r[1], 134, 104 + i * 21, CY, 16);
      });
    }
    T(g, 'APU GEN', 123, 81, W_, 17, 'center');
    if (bl) sdTri(g, 406, 48, 'u', G, 0, 7);
    Ln(
      g,
      [
        [406, 55],
        [406, 62],
      ],
      G,
      2.5,
    );
    sdV(g, 406, 77, bl, 0, G, 15);
    Ln(
      g,
      [
        [406, 92],
        [406, 110],
      ],
      G,
      2.5,
    );
    sdBox(g, 360, 110, 452, 160);
    T(g, 'BLEED', 406, 124, W_, 17, 'center');
    T(g, a.n > 95 ? '35' : '0', 404, 146, G, 18, 'right');
    T(g, 'PSI', 410, 146, CY, 16);
    Ln(
      g,
      [
        [56, 190],
        [56, 174],
        [470, 174],
        [470, 190],
      ],
      W_,
      2.5,
    );
    const dial = (y, v, hot, lab, txt, t1, t2) => {
      const A = (k) => 150 + 158 * Math.max(0, Math.min(1.12, k));
      sdArc(g, 156, y, 58, 150, 325);
      sdArc(g, 156, y, 55, A(hot), 325, RD, 5);
      sdTk(g, 156, y, 51, 58, 150);
      sdTk(g, 156, y, 51, 58, A(1));
      lab.forEach(([k, s]) => {
        const r = (A(k) * Math.PI) / 180;
        T(g, s, 156 + Math.cos(r) * 41, y + Math.sin(r) * 41, W_, 15, 'center');
        sdTk(g, 156, y, 52, 58, A(k));
      });
      if (on) sdTk(g, 156, y, 0, 60, A(v), G, 3.5);
      T(g, on ? txt : 'XX', 156, y + 24, on ? G : AM, 21, 'center');
      T(g, t1, 232, y - 32, W_, 19, 'center');
      T(g, t2, 232, y - 11, CY, 17, 'center');
    };
    dial(
      256,
      a.n / 100,
      1.02,
      [
        [0, '0'],
        [1, '10'],
      ],
      Math.round(a.n) + '',
      'N',
      '%',
    );
    dial(
      376,
      (a.egt - 300) / 700,
      1,
      [
        [0, '3'],
        [0.571, '7'],
        [1, '10'],
      ],
      Math.round(a.egt) + '',
      'EGT',
      '°C',
    );
    if (on && !(Q.ac() && (V('fl1') || V('fl2') || V('fc1')))) T(g, 'FUEL LO PR', 314, 234, AM, 19);
    if (on) T(g, 'FLAP OPEN', 314, 302, G, 19);
  },
  COND(g) {
    sdT(g, 'COND');
    T(g, 'TEMP :', 410, 24, W_, 19);
    T(g, '°C', 482, 24, CY, 18);
    const fc = V('vcab') ? W_ : AM,
      hot = V('hotair') && (Q.pack(1) || Q.pack(2)),
      hc = V('hotair') ? G : AM;
    T(g, 'FAN', 146, 70, fc, 18, 'center');
    T(g, 'FAN', 308, 70, fc, 18, 'center');
    // 기체 옆모습
    g.strokeStyle = GY;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(396, 96);
    g.quadraticCurveTo(388, 87, 378, 87);
    g.lineTo(100, 87);
    g.quadraticCurveTo(84, 87, 47, 128);
    g.quadraticCurveTo(44, 164, 90, 166);
    g.lineTo(382, 166);
    g.stroke();
    Ln(
      g,
      [
        [178, 87],
        [178, 166],
      ],
      GY,
      2,
    );
    Ln(
      g,
      [
        [288, 114],
        [288, 166],
      ],
      GY,
      2,
    );
    [
      ['CKPT', 'tck', 113],
      ['FWD', 'tfw', 233],
      ['AFT', 'taf', 346],
    ].forEach((r, i) => {
      const x = r[2],
        v = V(r[1]),
        d = 18 + v * 1.2;
      T(g, r[0], x, 103, W_, 19, 'center');
      T(g, S.tz[i].toFixed(0), x, 127, G, 21, 'center');
      T(g, d.toFixed(0), x, 151, G, 18, 'center'); // 덕트 온도
      // 뜨거운 공기를 섞는 밸브의 자리: C 찬 쪽, H 뜨거운 쪽
      sdArc(g, x, 224, 36, 222, 318);
      sdTk(g, x, 224, 36, 41, 270);
      T(g, 'C', x - 36, 204, W_, 17, 'center');
      T(g, 'H', x + 36, 204, W_, 17, 'center');
      const k = ((228 + 84 * (hot ? Math.min(1, v / 10) : 0)) * Math.PI) / 180,
        tx = x + Math.cos(k) * 33,
        ty = 224 + Math.sin(k) * 33;
      Ln(
        g,
        [
          [x, 250],
          [x, 232],
          [tx, ty],
        ],
        hc,
        2.5,
      );
      const ux = tx - x,
        uy = ty - 232,
        l = Math.hypot(ux, uy),
        nx = ux / l,
        ny = uy / l;
      g.fillStyle = hc;
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(tx - nx * 13 - ny * 5, ty - ny * 13 + nx * 5);
      g.lineTo(tx - nx * 13 + ny * 5, ty - ny * 13 - nx * 5);
      g.fill();
    });
    Ln(
      g,
      [
        [113, 250],
        [406, 250],
      ],
      hc,
      2.5,
    );
    sdV(g, 420, 250, V('hotair'), 1, hc);
    Ln(
      g,
      [
        [434, 250],
        [444, 250],
      ],
      hc,
      2.5,
    );
    T(g, 'HOT', 470, 240, W_, 18, 'center');
    T(g, 'AIR', 470, 261, W_, 18, 'center');
    // 뒤 화물칸(환기·난방 장치가 있는 기체)
    Ln(
      g,
      [
        [178, 316],
        [330, 316],
        [330, 372],
        [178, 372],
        [178, 316],
      ],
      GY,
      2,
    );
    T(g, 'AFT', 254, 331, W_, 18, 'center');
    T(g, S.tz[3].toFixed(0), 254, 356, G, 21, 'center');
    Ln(
      g,
      [
        [178, 344],
        [156, 344],
      ],
      V('cgiso') ? G : AM,
      2.5,
    );
    sdV(g, 142, 344, V('cgiso'), 1, V('cgiso') ? G : AM);
    T(g, 'ISOL', 142, 374, W_, 16, 'center');
    Ln(
      g,
      [
        [330, 344],
        [406, 344],
      ],
      V('cghot') ? G : AM,
      2.5,
    );
    sdV(g, 420, 344, V('cghot'), 1, V('cghot') ? G : AM);
    Ln(
      g,
      [
        [434, 344],
        [444, 344],
      ],
      V('cghot') ? G : AM,
      2.5,
    );
    T(g, 'HOT', 470, 334, W_, 18, 'center');
    T(g, 'AIR', 470, 355, W_, 18, 'center');
  },
  STS(g) {
    sdT(g, 'STATUS', 212);
    const k = Object.keys(S.al2);
    if (k.length) {
      T(g, 'INOP SYS', 400, 62, W_, 19, 'center');
      Ln(
        g,
        [
          [306, 62],
          [306, 430],
        ],
        W_,
        2,
      );
      k.slice(0, 9).forEach((x, i) => {
        T(g, acts(x).t, 12, 96 + i * 32, AM, 18);
      });
    } else T(g, 'NORMAL', 256, 230, G, 26, 'center');
    if (!(Q.aligned(1) && Q.aligned(2) && Q.aligned(3))) T(g, 'ADIRS NOT ALIGNED', 20, 420, W_, 18);
  },
  CRUISE(g) {
    sdT(g, 'ENG');
    const dash = (y) => {
      Ln(
        g,
        [
          [150, y + 1],
          [176, y - 1],
        ],
        GY,
        2,
      );
      Ln(
        g,
        [
          [336, y - 1],
          [362, y + 1],
        ],
        GY,
        2,
      );
    };
    [50, 122, 158, 184].forEach(dash);
    T(g, 'F.USED', 256, 44, W_, 18, 'center');
    T(g, 'KG', 256, 88, CY, 17, 'center');
    T(g, String(fuelUsed(1) + fuelUsed(2)), 256, 66, G, 21, 'center');
    T(g, 'OIL', 256, 112, W_, 18, 'center');
    T(g, 'QT', 256, 133, CY, 17, 'center');
    T(g, 'VIB  (N1)', 256, 158, W_, 17, 'center');
    T(g, 'VIB  (N2)', 256, 184, W_, 17, 'center');
    [1, 2].forEach((n) => {
      const x = n === 1 ? 104 : 408,
        e = S.eng[n];
      T(g, fuelUsed(n) + '', x, 52, G, 22, 'center');
      sdN(g, f1(15.5 - e.n2 * 0.03), x + 24, 122, 22);
      sdN(g, f1(e.n1 / 60), x + 20, 158, 21);
      sdN(g, f1(e.n2 / 130), x + 20, 184, 21);
    });
    Ln(
      g,
      [
        [6, 210],
        [506, 210],
      ],
      W_,
      2,
    );
    sdT(g, 'AIR', 12, 232, 22);
    const man = !V('pmode');
    T(g, 'LDG ELEV', 196, 236, W_, 18);
    T(g, V('ldgelev') > 0.4 ? 'MAN' : 'AUTO', 306, 236, G, 18);
    T(g, String(ldgElev()), 440, 236, G, 20, 'right');
    T(g, 'FT', 448, 236, CY, 17);
    [
      ['ΔP', f1(Math.max(0, psi(S.cz) - psi(fltAlt()))), 'PSI', 276],
      ['CAB V/S', String(Math.round(S.cvs / 50) * 50), 'FT/MN', 308],
      ['CAB ALT', String(Math.round(S.cz / 50) * 50), 'FT', 340],
    ].forEach(([t, v, u, y]) => {
      T(g, t, 250, y, W_, 18);
      v.includes('.') ? sdN(g, v, 424, y, 22) : T(g, v, 424, y, S.cz > 9550 && t === 'CAB ALT' ? RD : G, 21, 'right');
      T(g, u, 432, y, CY, 16);
    });
    if (man) T(g, 'MAN', 210, 308, G, 18, 'right');
    sdBox(g, 12, 352, 236, 436);
    ['CKPT', 'FWD', 'AFT'].forEach((t, i) => {
      T(g, t, 48 + i * 74, 372, W_, 17, 'center');
      T(g, S.tz[i].toFixed(0), 48 + i * 74, 404, G, 22, 'center');
    });
    T(g, '°C', 256, 404, CY, 17);
  },
  DOOR(g) {
    sdT(g, 'DOOR/OXY', 200, 20, 22);
    const cl = S.eng[1].n2 > 5 || S.eng[2].n2 > 5 || V('beacon') || air(),
      ox = V('crewoxy');
    T(g, 'CKPT OXY', 434, 21, W_, 17, 'center');
    T(g, '1850', 446, 41, ox ? G : AM, 20, 'right');
    T(g, 'PSI', 452, 42, CY, 16);
    if (!ox) T(g, 'REGUL LO PR', 434, 62, AM, 17, 'center');
    if (S.pax) T(g, 'PAX OXY ON', 434, 104, AM, 17, 'center');
    if (air()) {
      T(g, 'V/S', 346, 83, W_, 18);
      T(g, String(Math.round(S.fl.vs / 50) * 50), 452, 83, G, 19, 'right');
      T(g, 'FT/MN', 457, 84, CY, 14);
    }
    // 기체 윤곽
    g.strokeStyle = GY;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(234, 424);
    g.quadraticCurveTo(226, 404, 226, 380);
    g.lineTo(226, 140);
    g.bezierCurveTo(226, 80, 240, 42, 256, 42);
    g.bezierCurveTo(272, 42, 287, 80, 287, 140);
    g.lineTo(287, 380);
    g.quadraticCurveTo(287, 404, 279, 424);
    g.stroke();
    Ln(
      g,
      [
        [226, 253],
        [156, 279],
      ],
      GY,
      2,
    );
    Ln(
      g,
      [
        [287, 253],
        [357, 279],
      ],
      GY,
      2,
    );
    // [x, y, 폭, 높이, 이름, 이름이 놓일 쪽, 열림]
    [
      [247, 68, 19, 9],
      [239, 90, 10, 20],
      [264, 90, 10, 20],
      [228, 128, 9, 20, 'CABIN', -1, !cl],
      [276, 128, 9, 20],
      [254, 157, 20, 9],
      [269, 181, 16, 17],
      [228, 262, 9, 20],
      [228, 287, 9, 20],
      [276, 262, 9, 20],
      [276, 287, 9, 20],
      [269, 327, 16, 17],
      [267, 352, 10, 20],
      [228, 382, 9, 20],
      [276, 382, 9, 20],
    ].forEach((d) => {
      if (d[6]) {
        g.fillStyle = AM;
        g.fillRect(d[0], d[1], d[2], d[3]);
        const y = d[1] + d[3] / 2;
        T(g, d[4], 114, y, AM, 18, 'right');
        for (let x = 122; x < 216; x += 12)
          Ln(
            g,
            [
              [x, y],
              [x + 7, y],
            ],
            AM,
            2,
          );
      } else sdBox(g, d[0], d[1], d[0] + d[2], d[1] + d[3], G, 2);
    });
    // 비상 미끄럼대가 걸려 있으면 흰 글자
    if (cl)
      [138, 285, 392].forEach((y) => {
        T(g, 'SLIDE', 219, y, W_, 17, 'right');
        T(g, 'SLIDE', 294, y, W_, 17);
      });
  },
  WHEEL(g) {
    sdT(g, 'WHEEL', 10, 88, 22);
    const h = Q.hyd(),
      mv = S.gr > 0 && S.gr < 1,
      dn = S.gr >= 1;
    // 스포일러: 내려가 있으면 밑줄만, 올라오면 화살표
    for (let i = 0; i < 5; i++)
      for (const s of [0, 1]) {
        const x = s ? 294 + i * 30 : 104 + i * 30,
          y = s ? 45 + i * 4.5 : 63 - i * 4.5;
        Ln(
          g,
          [
            [x - 7, y],
            [x + 7, y],
          ],
          h.g || h.b || h.y ? G : AM,
          2.5,
        );
        if (S.splr > 0.05 || (V('spd') > 1 && i && i < 4)) {
          Ln(
            g,
            [
              [x, y],
              [x, y - 20],
            ],
            G,
            2.5,
          );
          sdTri(g, x, y - 26, 'u', G, 0, 6.5);
        }
      }
    // 다리 하나: 빗금 친 삼각형 둘. 초록은 내려가 잠김, 빨강은 움직이는 중, 접히면 사라진다
    const leg = (x, y, r) => {
      if (!(S.gr > 0)) return;
      const c = dn ? G : RD;
      [-1, 1].forEach((s) => {
        Ln(
          g,
          [
            [x + s * 3, y],
            [x + s * r, y],
            [x + s * 3, y + r],
            [x + s * 3, y - 1],
          ],
          c,
          2.5,
        );
        for (let k = 0.28; k < 0.95; k += 0.22) {
          const q = 3 + (r - 3) * k;
          Ln(
            g,
            [
              [x + s * q, y],
              [x + s * q, y + (r - 3) * (1 - k)],
            ],
            c,
            2,
          );
        }
      });
    };
    // 바퀴 문: 닫히면 가로로 초록, 열려 움직일 때는 비스듬한 주황
    const door = (x, y, s, l) => {
      g.strokeStyle = W_;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 4, 0, 7);
      g.stroke();
      Ln(
        g,
        [
          [x - s * 5, y],
          [x - s * 14, y],
        ],
        W_,
        2,
      );
      mv
        ? Ln(
            g,
            [
              [x - s * 2, y + 4],
              [x - s * 0.3 * l, y + l * 0.75],
            ],
            AM,
            2.5,
          )
        : Ln(
            g,
            [
              [x + s * 4, y],
              [x + s * l, y],
            ],
            G,
            2.5,
          );
    };
    leg(260, 102, 30);
    door(216, 95, 1, 40);
    door(304, 95, -1, 40);
    leg(91, 198, 31);
    door(139, 191, -1, 86);
    Ln(
      g,
      [
        [32, 191],
        [46, 191],
      ],
      W_,
      2,
    );
    leg(424, 198, 31);
    door(376, 191, 1, 86);
    Ln(
      g,
      [
        [469, 191],
        [483, 191],
      ],
      W_,
      2,
    );
    const ring = (x, y, s, c = GY) => sdArc(g, x, y + s * 40, 47, s > 0 ? 244 : 64, s > 0 ? 296 : 116, c, 3),
      psi1 = (x, y) => {
        T(g, '195', x, y, G, 18, 'center');
        ring(x, y + 8, -1);
      };
    psi1(216, 148);
    T(g, 'PSI', 260, 148, CY, 16, 'center');
    psi1(304, 148);
    if (!V('askid')) {
      g.fillStyle = '#62646c';
      g.fillRect(178, 172, 16, 20);
      T(g, 'Y', 186, 183, h.y ? G : AM, 17, 'center');
      T(g, 'N/W STEERING', 202, 183, AM, 16);
      T(g, 'ANTI SKID', 256, 284, AM, 18, 'center');
    }
    // 브레이크 온도와 타이어 압력
    const bt = S.ldg ? 165 : 25,
      rel = air() && dn;
    [54, 134, 386, 466].forEach((x, i) => {
      const t = bt + [0, 10, 5, 15][i];
      ring(x, 313, 1, i === 3 && t > 100 ? G : GY);
      T(g, t + '', x, 325, G, 19, 'center');
      T(g, i + 1 + '', x, 350, W_, 19, 'center');
      if (rel)
        [-1, 1].forEach((s) =>
          [14, 19, 24].forEach((d) =>
            Ln(
              g,
              [
                [x + s * d, 342],
                [x + s * d, 357],
              ],
              G,
              2,
            ),
          ),
        );
      psi1(x, 375);
    });
    [94, 426].forEach((x) => {
      T(g, '°C', x, 325, CY, 16, 'center');
      if (rel) T(g, 'REL', x, 350, W_, 15, 'center');
      T(g, 'PSI', x, 375, CY, 16, 'center');
    });
    if (!h.g) {
      // 초록 유압이 없으면 노랑으로, 그것도 없으면 모아 둔 압력으로 밟는다
      T(g, 'ALTN BRK', 262, 326, h.y ? G : AM, 18, 'center');
      if (!h.y) T(g, 'ACCU PRESS', 262, 350, G, 17, 'center');
    }
    const ab = V('ablo') ? 'LO' : V('abmed') ? 'MED' : V('abmax') ? 'MAX' : '';
    if (ab) {
      T(g, 'AUTO BRK', 260, 392, G, 18, 'center');
      T(g, ab, 260, 416, G, 18, 'center');
    }
  },
  'F/CTL'(g) {
    sdT(g, 'F/CTL', 18);
    const h = surfHyd(),
      on = !!(h.g || h.b || h.y),
      c = on ? G : AM,
      al = S.ail || 0,
      el = S.ele || 0,
      gl = (...p) => Ln(g, p, GY, 2);
    sdHy(g, 'GBY', 261, 23, h);
    // 스포일러 다섯 쌍. 바깥이 5번, 안쪽이 1번
    T(g, 'SPD BRK', 261, 101, W_, 18, 'center');
    [-1, 1].forEach((s) => {
      const X = (x) => 261 + s * x;
      gl([X(159), 54], [X(159), 46], [X(61), 35], [X(61), 43]);
      gl([X(135), 93], [X(135), 101], [X(61), 94], [X(61), 86]);
      [49, 73, 98, 122, 146].forEach((d, k) => {
        const y = 81 + k * 2.6,
          up = ((s < 0 ? al < -0.3 : al > 0.3) && k) || (V('spd') > 1 && k && k < 4) || S.splr > 0.5;
        Ln(
          g,
          [
            [X(d) - 6, y],
            [X(d) + 6, y],
          ],
          c,
          2.5,
        );
        if (up && on) {
          Ln(
            g,
            [
              [X(d), y],
              [X(d), y - 20],
            ],
            G,
            2.5,
          );
          sdTri(g, X(d), y - 26, 'u', G, 0, 6.5);
        }
      });
    });
    // 세로 눈금과 바늘. s는 바늘이 놓이는 쪽
    const scale = (x, y0, y1, yc, s, v) => {
      Ln(
        g,
        [
          [x, y0],
          [x, y1],
        ],
        W_,
        2,
      );
      const B = (a, b) => sdBox(g, Math.min(x, x - s * 5), a, Math.max(x, x - s * 5), b, W_, 2);
      B(y0, y0 + 20);
      B(y1 - 18, y1);
      B(yc - 3, yc + 3);
      const r = Math.min(yc - y0, y1 - yc) - 8;
      sdTri(g, x + s * 9, on ? yc - v * r : y1 - 9, s > 0 ? 'l' : 'r', c, 0, 7);
    };
    T(g, 'L', 30, 126, W_, 18, 'center');
    T(g, 'AIL', 30, 144, W_, 18, 'center');
    scale(64, 112, 227, 172, 1, -al);
    sdHy(g, 'BG', 101, 217, h);
    T(g, 'R', 494, 126, W_, 18, 'center');
    T(g, 'AIL', 494, 144, W_, 18, 'center');
    scale(462, 112, 227, 172, -1, al);
    sdHy(g, 'GB', 427, 217, h);
    // 조종 컴퓨터
    const cp = (t, x, y, n) => {
      if (n === 1) T(g, t, x - 12, y, W_, 18, 'right');
      const id = t.toLowerCase() + n;
      T(g, n + '', x, y, V(id) && Q.pwr() ? G : AM, 18, 'center');
      gl([x - (n === 1 ? 64 : 63), y + 11], [x + 9, y + 11], [x + 9, y - 10], [x - 1, y - 10]);
    };
    cp('ELAC', 191, 158, 1);
    cp('ELAC', 209, 170, 2);
    cp('SEC', 350, 158, 1);
    cp('SEC', 367, 170, 2);
    cp('SEC', 384, 182, 3);
    T(g, 'PITCH TRIM', 238, 257, W_, 18, 'center');
    sdHy(g, 'GY', 318, 257, h);
    const ths = thsAt(V('trimL'));
    sdN(g, Math.abs(ths).toFixed(1), 246, 280, 20, h.g || h.y ? G : AM);
    T(g, ths < -0.05 ? '° DN' : '° UP', 248, 280, h.g || h.y ? G : AM, 19);
    T(g, 'RUD', 261, 315, W_, 18, 'center');
    gl([230, 313], [182, 319], [182, 305], [211, 293]);
    gl([292, 313], [340, 319], [340, 305], [311, 293]);
    sdHy(g, 'GBY', 261, 339, h);
    // 방향타: 물방울 모양 바늘이 눈금 호 위를 움직인다
    const px = 261,
      py = 349,
      R = 70,
      A = (v) => 90 - v * 36;
    sdArc(g, px, py, R, 54, 126, W_, 2);
    [54, 126].forEach((a) => {
      sdTk(g, px, py, R, R + 6, a);
      sdArc(g, px, py, R + 6, a === 54 ? 54 : 119, a === 54 ? 61 : 126, W_, 2);
      sdTk(g, px, py, R, R + 6, a === 54 ? 61 : 119);
    });
    sdTk(g, px, py, R, R + 6, 88, W_, 2);
    sdTk(g, px, py, R, R + 6, 92, W_, 2);
    g.save();
    g.translate(px, py);
    g.rotate(((A(S.rudS || 0) - 90) * Math.PI) / 180);
    g.strokeStyle = c;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 24, 9, Math.PI * 0.93, Math.PI * 0.07);
    g.lineTo(0, 68);
    g.closePath();
    g.stroke();
    g.restore();
    sdTk(g, px, py, R + 2, R + 12, A((S.v.rt || 0) / 20), CY, 3);
    T(g, 'L', 115, 302, W_, 18, 'center');
    T(g, 'ELEV', 115, 320, W_, 18, 'center');
    scale(156, 287, 402, 353, 1, el);
    sdHy(g, 'BG', 121, 361, h);
    T(g, 'R', 404, 302, W_, 18, 'center');
    T(g, 'ELEV', 404, 320, W_, 18, 'center');
    scale(366, 287, 402, 353, -1, el);
    sdHy(g, 'YB', 402, 361, h);
  },
};
const DR = {
  arc(g, cx, cy, r, val, max, red, txt, ok, col) {
    const a0 = Math.PI * 1.0,
      sw = Math.PI * 1.17,
      A = (v) => a0 + sw * Math.min(1, v / max);
    g.lineWidth = 3;
    g.strokeStyle = ok ? W_ : AM;
    g.beginPath();
    g.arc(cx, cy, r, a0, A(red));
    g.stroke();
    if (ok) {
      g.lineWidth = 7;
      g.strokeStyle = RD;
      g.beginPath();
      g.arc(cx, cy, r, A(red), a0 + sw);
      g.stroke();
      const a = A(val);
      Ln(
        g,
        [
          [cx, cy],
          [cx + Math.cos(a) * r * 1.06, cy + Math.sin(a) * r * 1.06],
        ],
        G,
        4,
      );
    }
    T(g, ok ? txt : 'XX', cx + r * 0.98, cy + 17, ok ? col || G : AM, 25, 'right');
  },
  /* 위쪽 ECAM 화면. 배치는 aviationhunt.com의 E/WD 그림에서 잰 것 */
  ewd(g) {
    const A1 = (v) => (v < 20 ? 149 + v * 0.45 : v < 60 ? 158 + (v - 20) * 1.38 : 213 + (v - 60) * 2.6);
    [1, 2].forEach((n) => {
      const e = S.eng[n],
        ok = Q.fadec(n),
        x = n === 1 ? 128 : 375,
        k = ok ? W_ : AM;
      // N1
      sdArc(g, x, 76, 50, 149, ok ? 320 : 360, k);
      if (ok) {
        sdArc(g, x, 76, 47, 320, 360, RD, 7);
        [270, A1(60), A1(100)].forEach((a) => sdTk(g, x, 76, 43, 50, a));
        sdTk(g, x, 76, 46, 57, 311, AM, 3);
        T(g, '6', x - 29, 62, W_, 15, 'center');
        T(g, '10', x + 23, 52, W_, 15, 'center');
        sdTk(g, x, 76, 0, 56, A1(e.n1), G, 4);
        // 추력 레버가 요구하는 N1은 바깥의 작은 동그라미
        const a = (A1(thrN1(n) || 19.4) * Math.PI) / 180;
        g.strokeStyle = CY;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 55, 76 + Math.sin(a) * 55, 4, 0, 7);
        g.stroke();
        const rv = V('thr' + n) === 0,
          av = e.av && clk() < e.av;
        if (rv || av) {
          g.fillStyle = '#000';
          g.fillRect(x - 32, 54, 62, 24);
          sdBox(g, x - 32, 54, x + 30, 78, W_);
          T(g, rv ? 'REV' : 'AVAIL', x - 1, 67, G, 17, 'center');
        }
      } else T(g, 'XX', x + 44, 104, AM, 22, 'right');
      if (ok) {
        sdBox(g, x - 3, 91, x + 50, 116);
        sdN(g, f1(e.n1), x + 47, 105, 22);
      }
      // EGT
      sdArc(g, x, 178, 50, 180, ok ? 323 : 360, k);
      if (ok) {
        sdArc(g, x, 178, 47, 323, 360, RD, 7);
        sdTk(g, x, 178, 43, 50, 270);
        sdTk(g, x, 178, 46, 56, 312, AM, 3);
        sdTk(g, x, 178, 36, 56, 180 + Math.min(1, e.egt / 1180) * 180, G, 4);
        sdBox(g, x - 27, 167, x + 26, 191);
        T(g, Math.round(e.egt / 5) * 5 + '', x + 22, 180, G, 22, 'right');
      } else T(g, 'XX', x + 22, 180, AM, 22, 'right');
      // N2는 시동 중에 회색 바탕이 깔린다
      if (e.sv) {
        g.fillStyle = '#62646c';
        g.fillRect(x - 26, 219, 54, 25);
      }
      ok ? sdN(g, f1(e.n2), x + 26, 232, 22) : T(g, 'XX', x + 26, 232, AM, 22, 'right');
      T(g, ok ? Math.round(e.ff / 10) * 10 + '' : 'XX', x + 26, 281, ok ? G : AM, 22, 'right');
    });
    [
      ['N1', '%', 74],
      ['EGT', '°C', 148],
      ['N2', '%', 222],
      ['FF', 'KG/H', 272],
    ].forEach((a) => {
      T(g, a[0], 251, a[2], W_, 18, 'center');
      T(g, a[1], 251, a[2] + 20, CY, 16, 'center');
    });
    [232, 281].forEach((y) =>
      [0, 5].forEach((d) => {
        Ln(
          g,
          [
            [190, y + d],
            [215, y - 4 + d],
          ],
          GY,
          1.5,
        );
        Ln(
          g,
          [
            [287, y - 4 + d],
            [312, y + d],
          ],
          GY,
          1.5,
        );
      }),
    );
    const on = S.eng[1].run && S.eng[2].run,
      t = Math.max(V('thr1'), V('thr2')),
      auto = V('athr') && air() && t === 3;
    if (on && S.eng[1].n1 < 21 && S.eng[2].n1 < 21 && t <= 1) T(g, 'IDLE', 251, 44, G, 19, 'center');
    if (V('mode') === 2 || S.eng[1].n2 > 5 || S.eng[2].n2 > 5) {
      // 추력 한계 방식과 그 N1
      const m = air() ? (t === 5 ? 'TOGA' : 'CLB') : t === 5 ? 'TOGA' : 'FLX';
      T(g, m, 440, 20, CY, 18);
      sdN(g, { CLB: '85.0', FLX: '88.0', TOGA: '95.0' }[m], 488, 42, 20);
      T(g, '%', 492, 43, CY, 16);
      if (m === 'FLX') T(g, '50°C', 440, 63, CY, 17);
      if (auto) T(g, 'A/THR', 12, 20, G, 17);
    }
    const q = Q.tanks();
    T(g, 'FOB:', 42, 342, W_, 18);
    T(g, q.l + q.r + q.c + '', 146, 342, G, 20, 'right');
    T(g, 'KG', 153, 343, CY, 17);
    // 슬랫(왼쪽)과 플랩(오른쪽): 흰 네모가 멈추는 자리, 초록이 지금 자리
    const f = V('flap'),
      sl = [
        [0, 0],
        [-37, 14],
        [-56, 19],
        [-56, 19],
        [-71, 24],
      ],
      fp = [
        [0, 0],
        [37, 15],
        [56, 20],
        [71, 25],
        [91, 31],
      ],
      ox = 401,
      oy = 312;
    Ln(
      g,
      [
        [ox - 13, oy + 10],
        [ox - 9, oy],
        [ox + 9, oy],
        [ox + 13, oy + 10],
        [ox - 13, oy + 10],
      ],
      f ? GY : G,
      2,
    );
    if (f) {
      T(g, 'S', ox - 55, 306, W_, 18, 'center');
      T(g, 'F', ox + 55, 306, W_, 18, 'center');
      [...sl.slice(1).filter((_, i) => i !== 2), ...fp.slice(1)].forEach((d) =>
        sdBox(g, ox + d[0] - 4, oy + d[1] - 3, ox + d[0] + 4, oy + d[1] + 2, W_, 1.5),
      );
      [
        [sl[f], -1],
        [fp[f], 1],
      ].forEach(([d, s]) => {
        const x = ox + d[0],
          y = oy + d[1];
        Ln(
          g,
          [
            [ox + s * 9, oy],
            [x + s * 9, y - 9 + (s > 0 ? 2 : 2)],
          ],
          G,
          2.5,
        );
        Ln(
          g,
          [
            [x - s * 7, y - 11],
            [x + s * 9, y - 7],
            [x + s * 6, y + 9],
            [x - s * 6, y + 5],
            [x - s * 7, y - 11],
          ],
          G,
          2.5,
        );
      });
      T(g, ['', '1+F', '2', '3', 'FULL'][f], ox, 346, G, 19, 'center');
    }
    Ln(
      g,
      [
        [5, 364],
        [318, 364],
      ],
      W_,
      3,
    );
    Ln(
      g,
      [
        [348, 364],
        [506, 364],
      ],
      W_,
      3,
    );
    Ln(
      g,
      [
        [333, 380],
        [333, 502],
      ],
      W_,
      3,
    );
    let L = [],
      R = [];
    const act = Object.keys(S.al2)
      .filter((k) => !S.al2[k].clr && !S.sup[k])
      .sort((a, b) => (S.al2[a].lv === 'w' ? 0 : 1) - (S.al2[b].lv === 'w' ? 0 : 1));
    if (Object.keys(S.ft).length) {
      const k = Object.keys(S.ft)[0];
      L.push([k === 'A' ? 'APU FIRE' : `ENG ${k} FIRE`, RD], ['TEST', W_]);
    } else if (act.length) {
      for (const k of act) {
        const a = acts(k);
        L.push([a.t, a.lv === 'w' ? RD : AM]);
        a.act().forEach((x) => !x[1] && L.push([' -' + x[0], x[2] || CY]));
      }
    } else if (S.rclT > 0) L.push(['NORMAL', G]);
    else if (S.memo && !air() && !S.ldg)
      [
        ['T.O AUTO BRK', V('abmax'), 'MAX'],
        ['    SIGNS', V('seatb') && V('nosmk'), 'ON'],
        ['    CABIN', S.cab, 'READY'],
        ['    SPLRS', V('spd') === 1, 'ARM'],
        ['    FLAPS', V('flap') > 0 && V('flap') < 4, 'T.O'],
        ['    T.O CONFIG', S.toOK, 'NORM'],
      ].forEach((m) => L.push(m[1] ? [m[0] + ' ' + m[2], G] : [(m[0] + '........').slice(0, 17) + m[2], CY]));
    else if (S.fl.on === 'ld' && S.fl.alt < 2000 && !S.ldg)
      [
        ['LDG LDG GEAR', S.gr === 1, 'DN'],
        ['    SIGNS', V('seatb') && V('nosmk'), 'ON'],
        ['    CABIN', S.cab, 'READY'],
        ['    SPLRS', V('spd') === 1, 'ARM'],
        V('gf3') ? ['    FLAPS', V('flap') >= 3, 'CONF 3'] : ['    FLAPS', V('flap') === 4, 'FULL'],
      ].forEach((m) => L.push(m[1] ? [m[0] + ' ' + m[2], G] : [(m[0] + '........').slice(0, 17) + m[2], CY]));
    else {
      const al = [1, 2, 3].filter((n) => S.al[n] > 0 && S.al[n] < 1);
      if (al.length)
        L.push([`IRS IN ALIGN ${Math.max(1, Math.ceil((1 - Math.min(...al.map((n) => S.al[n]))) * 7))} MN`, G]);
      if (V('spd') === 1) L.push(['GND SPLRS ARMED', G]);
      if (V('seatb')) L.push(['SEAT BELTS', G]);
      if (V('nosmk')) L.push(['NO SMOKING', G]);
      if (V('strobe') === 0) L.push(['STROBE LT OFF', G]);
      if (V('ai1') || V('ai2')) L.push(['ENG A.ICE', G]);
      if (V('aiw')) L.push(['WING A.ICE', G]);
    }
    // 이륙과 착륙의 바쁜 순간에는 급하지 않은 경고를 미뤄 둔다
    if (Math.max(V('thr1'), V('thr2')) > 3 && S.fl.alt < 1500) R.push(['T.O INHIBIT', '#ff6bd6']);
    else if (S.fl.on === 'ld' && S.fl.alt < 800 && !S.ldg) R.push(['LDG INHIBIT', '#ff6bd6']);
    if (V('park')) R.push(['PARK BRK', G]);
    if (V('ext')) R.push(['EXT PWR', G]);
    if (S.apu.avail) R.push([V('apubl') ? 'APU BLEED' : 'APU AVAIL', G]);
    if (V('spd') > 1) R.push(['SPEED BRK', AM]);
    if (S.rat) R.push(['RAT OUT', air() ? G : AM]);
    if (Q.eg()) R.push(['EMER GEN', G]);
    if (V('ramair')) R.push(['RAM AIR ON', G]);
    if (V('gf3')) R.push(['GPWS FLAP 3', G]);
    if (S.pax) R.push(['OXY PAX SYS', AM]);
    if (V('mode') === 2) R.push(['IGNITION', G]);
    L.slice(0, 6).forEach((t, i) => T(g, t[0], 12, 386 + i * 22, t[1], 18));
    if (/^(T\.O AUTO|LDG LDG)/.test((L[0] || [''])[0]))
      Ln(
        g,
        [
          [12, 396],
          [44, 396],
        ],
        L[0][1],
        2,
      );
    R.slice(0, 6).forEach((t, i) => T(g, t[0], 344, 386 + i * 22, t[1], 18));
  },
  page() {
    if (S.sd) return S.sd;
    const w = Object.keys(S.al2).find((k) => !S.al2[k].clr && !S.sup[k] && acts(k).sd);
    if (w) return acts(w).sd;
    if (S.fire.A) return 'APU';
    if (S.fire[1] || S.fire[2] || Math.max(V('thr1'), V('thr2')) > 3) return 'ENG';
    // 플랩과 바퀴를 올리고 나면 CRUISE, 내려오면서 바퀴를 내리면 WHEEL
    if (S.fl.on && air()) return S.gr || V('flap') || S.fl.alt < 1500 ? 'WHEEL' : 'CRUISE';
    if (S.eng[1].sv || S.eng[2].sv || V('mode') !== 1) return 'ENG';
    if (V('apum') && !(S.apu.avail && S.apu.egt < 385)) return 'APU';
    if (S.eng[1].run && S.eng[2].run && S.fct > 0) return 'F/CTL';
    return S.eng[1].run && S.eng[2].run ? 'WHEEL' : 'DOOR';
  },
  /* 아래쪽 ECAM 화면. 쪽마다 배치는 aviationhunt.com의 SD 해설 그림에서 좌표를 재어 옮겼다(SOURCES.md) */
  sd(g) {
    const p = DR.page(),
      air1 = air();
    (SDP[p] || SDP.DOOR)(g);
    // 모든 쪽에 공통인 아랫줄: 바깥 온도, 시각, 무게
    Ln(
      g,
      [
        [6, 446],
        [506, 446],
      ],
      W_,
      3,
    );
    Ln(
      g,
      [
        [192, 446],
        [192, 500],
      ],
      W_,
      3,
    );
    Ln(
      g,
      [
        [322, 446],
        [322, 500],
      ],
      W_,
      3,
    );
    const sat = 15 - (1.98 * fltAlt()) / 1000,
      mach = air1 ? machOf(S.fl.ias, fltAlt()) : 0,
      dg = (t) => (t < 0 ? '-' : '+') + Math.abs(Math.round(t));
    [
      ['TAT', (sat + 273) * (1 + 0.2 * mach * mach) - 273, 466],
      ['SAT', sat, 488],
    ].forEach((r) => {
      T(g, r[0], 28, r[2], W_, 19);
      T(g, dg(r[1]), 122, r[2], G, 19, 'right');
      T(g, '°C', 136, r[2], CY, 18);
    });
    const u = utc().split(':');
    T(g, u[0], 246, 486, G, 20, 'right');
    T(g, 'H', 257, 487, CY, 14, 'center');
    T(g, u[1], 268, 486, G, 20);
    T(g, 'GW', 334, 466, W_, 19);
    T(g, String(Math.round((66100 - S.fu[1] - S.fu[2]) / 100) * 100), 440, 466, G, 19, 'right');
    T(g, 'KG', 452, 466, CY, 18);
    T(g, 'CG', 334, 488, W_, 19);
    T(g, '28.1', 440, 488, G, 19, 'right');
    T(g, '%', 452, 488, CY, 18);
    if (V('metric')) T(g, `ALT SEL ${Math.round((1000 + V('falt') * 1000) * 0.3048)} M`, 500, 436, CY, 16, 'right');
  },
  pfd(g, sd = 'L') {
    const ok = Q.aligned(srcOf(sd, 'swatt')),
      f = S.fl,
      cx = 221,
      cy = 262,
      k = 5.9,
      BG = '#4b505c',
      YE = '#ffe11a',
      MG = '#ff6bd6';
    const clip = (x, y, w, h, fn) => {
        g.save();
        g.beginPath();
        g.rect(x, y, w, h);
        g.clip();
        fn();
        g.restore();
      },
      ln = (c, w, ...p) => Ln(g, p, c, w),
      box = (c, x, y, w, h) => ((g.fillStyle = c), g.fillRect(x, y, w, h)),
      tri = (c, ...p) => {
        g.fillStyle = c;
        g.beginPath();
        p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
        g.fill();
      };
    const run = S.eng[1].run || S.eng[2].run;
    if (ok) {
      // 자세계: 양옆이 잘린 둥근 창
      g.save();
      g.beginPath();
      g.rect(cx - 116, cy - 136, 232, 272);
      g.clip();
      g.beginPath();
      g.arc(cx, cy, 135, 0, 7);
      g.clip();
      g.translate(cx, cy);
      g.rotate((-f.roll * Math.PI) / 180);
      const o = f.pitch * k;
      box('#3d96ec', -300, -900 + o, 600, 900);
      box('#a2492a', -300, o, 600, 900);
      ln(W_, 2, [-300, o], [300, o]);
      for (let v = Math.ceil((f.hdg - 24) / 10) * 10; v < f.hdg + 24; v += 10)
        ln(W_, 2, [(v - f.hdg) * k, o], [(v - f.hdg) * k, o + 7]);
      g.save();
      g.beginPath();
      g.rect(-116, -106, 232, 212);
      g.clip();
      for (let a = -30; a <= 30; a += 2.5) {
        if (!a) continue;
        const w = a % 10 === 0 ? 24 : a % 5 === 0 ? 12 : 6;
        ln(W_, 2, [-w, o - a * k], [w, o - a * k]);
        if (w === 24) for (const e of [-1, 1]) T(g, Math.abs(a) + '', e * 42, o - a * k, W_, 15, 'center');
      }
      g.restore();
      // 롤 지침과 그 아래 미끄럼 표시
      ln(W_, 2, [-90, -106], [90, -106]);
      ln(YE, 2.2, [0, -133], [-9, -119], [9, -119], [0, -133]);
      ln(YE, 2.2, [-10, -116], [10, -116], [13, -110], [-13, -110], [-10, -116]);
      g.restore();
      // 롤 눈금. 30도까지는 작은 네모, 45도는 줄
      for (const a of [-45, -30, -20, -10, 10, 20, 30, 45]) {
        g.save();
        g.translate(cx, cy);
        g.rotate((a * Math.PI) / 180);
        g.strokeStyle = W_;
        g.lineWidth = 2;
        if (Math.abs(a) === 45) ln(W_, 2, [0, -137], [0, -146]);
        else g.strokeRect(-3, -137 - (Math.abs(a) === 30 ? 13 : 8), 6, Math.abs(a) === 30 ? 13 : 8);
        g.restore();
      }
      ln(YE, 2.4, [cx, cy - 137], [cx - 8, cy - 150], [cx + 8, cy - 150], [cx, cy - 137]);
      // 롤 67도 보호 한계
      for (const a of [-67, 67]) {
        g.save();
        g.translate(cx, cy);
        g.rotate((a * Math.PI) / 180);
        for (const d of [-3, 3]) ln(G, 2, [d, -137], [d, -145]);
        g.restore();
      }
      if (V('fd' + sd) && f.on) {
        const dy = Math.max(-60, Math.min(60, (f.pitch - f.fdp) * k)),
          dx = Math.max(-60, Math.min(60, (f.fdr - f.roll) * 2));
        ln(G, 3.4, [cx - 66, cy + dy], [cx + 66, cy + dy]);
        if (f.on === 'to' && f.alt < 30) ln(G, 3.4, [cx + dx, cy + 8], [cx + dx, cy + 74]);
        else ln(G, 3.4, [cx + dx, cy - 66], [cx + dx, cy + 66]);
      }
      // 비행기 모양: 검은 바탕에 노란 테두리
      for (const e of [-1, 1]) {
        const p = [
          [100, -4],
          [54, -4],
          [54, 15],
          [62, 15],
          [62, 4],
          [100, 4],
          [100, -4],
        ].map(([x, y]) => [cx + e * x, cy + y]);
        tri('#000', ...p);
        ln(YE, 2.2, ...p);
      }
      box('#000', cx - 4.5, cy - 4.5, 9, 9);
      g.strokeStyle = YE;
      g.lineWidth = 2.2;
      g.strokeRect(cx - 4.5, cy - 4.5, 9, 9);
      if (f.alt < 2500) {
        // 전파고도: 50ft까지는 10씩, 10ft까지는 5씩, 그 아래는 1씩
        const a = f.alt,
          q = a < 10 ? 1 : a < 50 ? 5 : 10;
        T(g, Math.round(a / q) * q + '', cx, cy + 119, a <= 400 ? AM : G, 23, 'center', 1);
      }
      if (run && !air()) {
        // 지상에서 엔진이 돌면 스틱 위치를 흰 십자로 보여 준다
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            ln(W_, 2, [cx + a * 84, cy + b * 62], [cx + a * 84, cy + b * 78], [cx + a * 68, cy + b * 78]);
        const x = cx + S.stk[0] * 80,
          y = cy - S.stk[1] * 74;
        ln(W_, 3.4, [x - 12, y], [x + 12, y]);
        ln(W_, 3.4, [x, y - 12], [x, y + 12]);
      }
    } else T(g, 'ATT', cx, cy, RD, 32, 'center', 1);

    // 속도 띠
    const air1 = adrOn(srcOf(sd, 'swair')) && ok,
      sp = Math.max(30, f.ias),
      al = f.alt,
      top = cy - 136,
      bot = cy + 136;
    if (air1) {
      box(BG, 8, top, 50, 272);
      const Y = (v) => cy + (sp - v) * 3.1;
      clip(0, top, 104, 272, () => {
        const y0 = Y(30);
        if (y0 < bot) box('#000', 8, y0, 50, 300);
        for (let v = Math.max(30, Math.ceil((sp - 46) / 10) * 10); v < sp + 46; v += 10) {
          ln(W_, 2, [50, Y(v)], [59, Y(v)]);
          if (v % 20 === 0) T(g, String(v).padStart(3, '0'), 46, Y(v), W_, 19, 'right');
        }
        ln(W_, 2, [59, top], [59, Math.min(bot, y0)]);
        if (f.on) {
          const m = V('gear') === 1 ? [280, 230, 200, 185, 177][V('flap')] : [350, 230, 200, 185, 177][V('flap')];
          for (let y = Y(m); y > top - 12; y -= 13) {
            box(RD, 61, y - 7, 8, 7);
            box('#000', 61, y - 13, 8, 6);
          }
          if (f.on === 'ld' && V('flap') > 2 && al > 50) {
            const y = Y(VS.app - 5); // 접근 속도는 VLS에 5노트를 더한 값
            ln(AM, 2, [59, y], [66, y], [66, Math.min(bot, Y(VS.app - 24))]);
          }
        }
        if (f.on === 'to' && al < 400) {
          if (f.v1) T(g, '1', 68, Y(f.v1), CY, 19, 'left', 1);
          if (f.vr) {
            g.strokeStyle = CY;
            g.lineWidth = 2.2;
            g.beginPath();
            g.arc(74, Y(f.vr), 5, 0, 7);
            g.stroke();
          }
        }
        // 10초 뒤 속도를 가리키는 노란 화살표
        const d = (DR.trd[sd] = DR.trd[sd] || { t: clk(), v: sp, a: 0 }),
          n = clk();
        if (n - d.t > 200) {
          d.a += (Math.max(-9, Math.min(9, ((sp - d.v) / (n - d.t)) * 1000)) - d.a) * 0.35;
          d.v = sp;
          d.t = n;
        }
        const e = d.a * 10;
        if (Math.abs(e) > 2 && sp > 31) {
          const y = Math.max(top + 4, Math.min(bot - 4, Y(sp + e)));
          ln(YE, 2.4, [50, cy], [50, y]);
          ln(YE, 2.4, [45, y + Math.sign(e) * 8], [50, y], [55, y + Math.sign(e) * 8]);
        }
      });
      ln(W_, 2, [8, top], [78, top]);
      if (Y(30) > bot) ln(W_, 2, [8, bot], [78, bot]);
      ln(YE, 3.4, [2, cy], [14, cy]);
      ln(YE, 3.4, [50, cy], [66, cy]);
      tri(YE, [62, cy], [76, cy - 7], [76, cy + 7]);
      const tg = S.sel.spd && f.on ? 100 + V('fspd') * 20 : f.tgt,
        tc = S.sel.spd ? CY : MG;
      if (tg) {
        const y = Y(tg);
        if (y < top) T(g, tg + '', 84, top - 12, tc, 18, 'right');
        else if (y > bot) T(g, tg + '', 84, bot + 13, tc, 18, 'right');
        else ln(tc, 2.4, [61, y], [80, y - 9], [80, y + 9], [61, y]);
      }
      const mc = machOf(f.ias, al);
      if (mc > 0.5) T(g, mc.toFixed(2).slice(1), 52, bot + 32, G, 21, 'right');
    } else {
      ln(RD, 2, [8, top], [60, top]);
      ln(RD, 2, [8, bot], [60, bot]);
      T(g, 'SPD', 34, cy, RD, 23, 'center');
    }

    // 고도 띠
    if (air1) {
      const Y = (v) => cy + (al - v) * 0.25,
        st = S.sel['std' + sd],
        ta = 1000 + V('falt') * 1000;
      box(BG, 366, top, 52, 272);
      clip(360, top, 90, 272, () => {
        for (let v = Math.ceil((al - 560) / 100) * 100; v < al + 560; v += 100) {
          ln(W_, 2, [411, Y(v)], [418, Y(v)]);
          if (v % 500 === 0) {
            T(g, String(Math.abs(v) / 100).padStart(3, '0'), 409, Y(v), W_, 18, 'right');
            ln(W_, 2, [366, Y(v) - 5], [373, Y(v)], [366, Y(v) + 5]);
          }
        }
        ln(W_, 2, [418, top], [418, bot]);
        if (al < 570 && ok) box('#ff2a1c', 419, Y(0), 9, 300);
        if (f.on && Math.abs(ta - al) < 560) {
          const y = Y(ta);
          ln(CY, 2.4, [372, y - 8], [372, y - 26], [404, y - 26], [404, y - 8]);
          ln(CY, 2.4, [372, y + 8], [372, y + 26], [404, y + 26], [404, y + 8]);
          ln(CY, 2.4, [372, y - 8], [380, y], [372, y + 8]);
        }
      });
      ln(W_, 2, [366, top], [440, top]);
      ln(W_, 2, [366, bot], [440, bot]);
      const far = ta - al;
      if (Math.abs(far) >= 560 || !f.on)
        T(
          g,
          st ? 'FL' + String(ta / 100).padStart(3, '0') : ta + '',
          440,
          far > 0 ? top - 12 : bot + 13,
          CY,
          18,
          'right',
        );
      // 숫자 창: 백 단위는 크게, 끝의 두 자리는 굴러간다
      const a = Math.max(0, al),
        v = a % 100;
      box('#000', 362, cy - 17, 44, 34);
      ln(YE, 2.2, [406, cy - 17], [362, cy - 17]);
      ln(YE, 2.2, [406, cy + 17], [362, cy + 17]);
      box('#000', 404, cy - 29, 34, 58);
      g.strokeStyle = YE;
      g.lineWidth = 2.2;
      g.strokeRect(404, cy - 29, 34, 58);
      if (a >= 100) T(g, Math.floor(a / 100) + '', 403, cy + 1, G, 25, 'right');
      clip(405, cy - 28, 32, 56, () => {
        for (let i = -2; i <= 3; i++) {
          const q = Math.floor(v / 20) * 20 + i * 20;
          T(g, String((((a - v + q) % 100) + 100) % 100).padStart(2, '0'), 421, cy + (v - q) * 1.05, G, 18, 'center');
        }
      });
      // 기압 기준
      if (st) {
        T(g, 'STD', 400, 446, CY, 21, 'center');
        g.strokeStyle = YE;
        g.lineWidth = 2;
        g.strokeRect(376, 433, 48, 26);
      } else {
        T(g, 'QNH', 364, 446, W_, 18);
        T(g, 1008 + V('baro' + sd) + '', 412, 446, CY, 18);
      }
    } else {
      ln(RD, 2, [366, top], [440, top]);
      ln(RD, 2, [366, bot], [440, bot]);
      T(g, 'ALT', 400, cy, RD, 23, 'center');
    }

    // 수직속도
    if (ok) {
      tri(BG, [470, cy - 164], [488, cy - 164], [501, cy - 114], [501, cy + 114], [488, cy + 164], [470, cy + 164]);
      const vp = (v) => {
        const a = Math.abs(v) / 1000,
          q = a < 1 ? a * 85 : a < 2 ? 85 + (a - 1) * 33 : 118 + (Math.min(6, a) - 2) * 8.2;
        return -Math.sign(v) * q;
      };
      for (const e of [-1, 1]) {
        for (const [v, s] of [
          [1000, '1'],
          [2000, '2'],
          [6000, '6'],
        ]) {
          T(g, s, 470, cy + vp(e * v), W_, 15);
          ln(W_, 3.6, [481, cy + vp(e * v)], [488, cy + vp(e * v)]);
        }
        for (const v of [500, 1500, 4000]) ln(W_, 1.8, [481, cy + vp(e * v)], [488, cy + vp(e * v)]);
      }
      const y = vp(f.vs),
        c = Math.abs(f.vs) > 6000 || (f.vs < -2000 && al > 1000 && al < 2500) || (f.vs < -1200 && al < 1000) ? AM : G;
      ln(YE, 2.4, [466, cy], [480, cy]);
      ln(c, 3.6, [512, cy + y * 0.35], [481, cy + y]);
      if (Math.abs(f.vs) > 200) {
        const q = cy + y + (f.vs > 0 ? -12 : 12);
        box('#000', 478, q - 9, 24, 18);
        T(g, String(Math.round(Math.abs(f.vs) / 100)).padStart(2, '0'), 490, q, c, 16, 'center');
      }
    } else T(g, 'V/S', 488, cy, RD, 17, 'center');

    // 방위 띠
    if (ok) {
      const h = f.hdg,
        X = (v) => cx + v * 4.6;
      box(BG, cx - 110, 459, 220, 38);
      clip(cx - 110, 457, 220, 50, () => {
        for (let v = Math.ceil((h - 25) / 5) * 5; v < h + 25; v += 5) {
          const n = ((v % 360) + 360) % 360;
          ln(W_, 2, [X(v - h), 459], [X(v - h), n % 10 ? 465 : 471]);
          if (n % 10 === 0) T(g, n / 10 + '', X(v - h), 483, W_, n % 30 ? 15 : 20, 'center');
        }
      });
      ln(W_, 2, [cx - 110, 497], [cx - 110, 459], [cx + 110, 459], [cx + 110, 497]);
      const s = S.sel.hdg ? ((V('fhdg') * 30 - h + 540) % 360) - 180 : null;
      if (s !== null) {
        if (Math.abs(s) < 24) ln(CY, 2.4, [X(s), 458], [X(s) - 7, 445], [X(s) + 7, 445], [X(s), 458]);
        else
          T(g, String(V('fhdg') * 30).padStart(3, '0'), cx + Math.sign(s) * 110, 448, CY, 17, s > 0 ? 'right' : 'left');
      }
      if (f.ias > 30 || f.on) ln(G, 2.2, [cx, 459], [cx - 5, 466], [cx, 473], [cx + 5, 466], [cx, 459]);
      ln(YE, 4, [cx, 443], [cx, 467]);
      if (V('ls' + sd) && f.on === 'ld') {
        for (const d of [-62, -31, 31, 62]) {
          g.strokeStyle = W_;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(cx + d * 1.15, 424, 4, 0, 7);
          g.moveTo(354, cy + d * 1.5);
          g.arc(350, cy + d * 1.5, 4, 0, 7);
          g.stroke();
        }
        const dy = Math.max(-93, Math.min(93, (f.gsd || 0) * 46)),
          dia = (x, y, a, b) => ln(MG, 2.6, [x - a, y], [x, y - b], [x + a, y], [x, y + b], [x - a, y]);
        ln(YE, 3, [cx, 414], [cx, 434]);
        ln(YE, 3, [340, cy], [360, cy]);
        dia(cx, 424, 12, 7);
        dia(350, cy + dy, 7, 12);
      }
    } else T(g, 'HDG', cx, 484, RD, 23, 'center');

    // 비행 모드 표시줄
    for (const x of [106, 206, 312, 416]) ln('#c9ced2', 1.6, [x, 6], [x, 76]);
    if (ok) {
      (f.fma || []).forEach((c, i) =>
        (c || []).forEach((t, j) => t && T(g, t[0], [53, 156, 259, 364][i], 18 + j * 24, t[1] || G, 17, 'center')),
      );
      const ap = V('ap1') && V('ap2') ? 'AP1+2' : V('ap1') ? 'AP1' : V('ap2') ? 'AP2' : '';
      if (ap) T(g, ap, 464, 18, W_, 18, 'center');
      if (V('fdL') || V('fdR')) T(g, `${V('fdL') ? 1 : '-'} FD ${V('fdR') ? 2 : '-'}`, 464, 42, W_, 18, 'center');
      if (V('athr')) T(g, 'A/THR', 464, 66, W_, 18, 'center');
    }
  },
  trd: {},
  nd(g, sd = 'L') {
    let ndHi = -1;
    const ok = Q.aligned(srcOf(sd, 'swatt')),
      f = S.fl,
      m = V('ndm' + sd),
      r = [10, 20, 40, 80, 160, 320][V('ndr' + sd)],
      YE = '#ffe11a',
      MG = '#ff6bd6',
      tas = Math.round(tasOf(f.ias, Math.max(0, f.alt))),
      gs = Math.round((f.gs || 0) * 1.944),
      ln = (c, w, ...p) => Ln(g, p, c, w);
    T(g, 'GS', 10, 18, W_, 15);
    T(g, gs + '', 70, 18, G, 19, 'right');
    T(g, 'TAS', 84, 18, W_, 15);
    T(g, f.ias > 60 ? tas + '' : '---', 152, 18, G, 19, 'right');
    T(g, '---/---', 10, 40, G, 17);
    if (!ok) {
      T(g, 'HDG', 256, 200, RD, 30, 'center', 1);
      T(g, 'MAP NOT AVAIL', 256, 300, RD, 24, 'center', 1);
      return;
    }
    const arc = m === 3,
      c = arc ? 413 : 264,
      R = arc ? 328 : 166,
      D = (a) => (a * Math.PI) / 180,
      hd = m === 4 ? 0 : f.hdg,
      at = (a, d) => [256 + Math.sin(a) * d, c - Math.cos(a) * d];
    // 지도가 그려지는 범위. ARC는 부채꼴 안쪽만
    const field = () => {
      g.beginPath();
      if (arc) {
        g.arc(256, c, R, D(-90 - 51), D(-90 + 51));
        g.lineTo(512, 417);
        g.lineTo(0, 417);
      } else g.rect(0, 56, 512, 420);
      g.clip();
    };
    // 지도는 위도·경도로 그린다. PLAN은 북쪽이 위
    const h = D(f.yaw),
      [la, lo] = posLL(),
      q = m === 4 ? 0 : D(ORG[f.ap].b - f.yaw),
      pt = (lat, lon) => {
        const e = ((lon - lo) * ME_((lat + la) / 2)) / 1852,
          n = ((lat - la) * MN) / 1852,
          px = e * Math.cos(q) - n * Math.sin(q),
          pz = e * Math.sin(q) + n * Math.cos(q);
        return [256 + (px / r) * R, c - (pz / r) * R];
      };
    const ter = V('terr' + sd),
      wx = !ter && m < 4 && V('wxsys') !== 1;
    g.save();
    field();
    if (ter && m < 4) {
      // 지형: 지도의 실제 땅 높이를 내 고도와 견주어 점무늬로. 색은 높이 차이에 따른다
      let hi = -1;
      const px = R / 46;
      for (let j = 1; j <= 46; j++)
        for (let i = -46; i <= 46; i++) {
          const d = Math.hypot(i, j);
          if (d > 46 || (arc && Math.abs(i) > j * 1.25)) continue;
          const e = ((i * Math.cos(q) + j * Math.sin(q)) / 46) * r * 1852,
            n = ((j * Math.cos(q) - i * Math.sin(q)) / 46) * r * 1852,
            a = groundAt(la + n / MN, lo + e / ME_(la));
          if (a === null) continue;
          if (a > hi) hi = a;
          const v = a - f.alt,
            k = (i * 7 + j * 13) & 3;
          if (a < 0) {
            if (!((i + j * 3) & 7)) ((g.fillStyle = '#1b8fa8'), g.fillRect(256 + i * px, c - j * px, 2, 2));
            continue;
          }
          // 많이 낮은 땅은 드문 점, 가까울수록 촘촘한 점. 공항 둘레의 낮은 땅은 비운다
          if (a < 400 || v < -2000) {
            if (a < 900 || k) continue;
            g.fillStyle = '#15702a';
          } else g.fillStyle = v > 2000 ? '#f0321e' : v > -500 ? '#d9b81c' : '#1f9a38';
          const w = v > -500 && v < 1000 && k > 1 ? 2.5 : v > -2000 ? px * 0.72 : 3;
          g.fillRect(256 + i * px, c - j * px, w, w);
        }
      ndHi = hi;
    }
    if (wx) {
      // 레이더: 비구름 무리는 땅 위 한곳에 있고, 감도와 안테나 각도에 따라 보이는 정도가 달라진다
      const ga = V('wxgain') ?? 5,
        ti = ((V('wxtilt') ?? 5) - 5) * 3,
        md = V('wxmode'),
        ms = V('wxms') === 1,
        gain = ms ? 1 : 0.55 + ga * 0.09,
        lift = ms ? 1 : Math.max(0, 1 - Math.abs(ti - 1) / 11),
        px = R / 64,
        N = (x, y) => Math.sin(x * 1.7 + y * 0.6) + Math.sin(y * 2.3 - x * 0.9) + Math.sin(x * 4.1 + y * 3.7) * 0.5;
      for (let i = -64; i <= 64; i++)
        for (let j = 4; j <= 64; j++) {
          const d = Math.hypot(i, j);
          if (d > 64 || Math.abs(i) > j * 1.7) continue;
          const nx = (i / 64) * r,
            nz = (j / 64) * r,
            ax = f.x / 1852 + nx * Math.cos(h) - nz * Math.sin(h),
            az = f.z / 1852 - nx * Math.sin(h) - nz * Math.cos(h);
          let v = 0;
          if (md === 3) v = (N(ax * 0.35, az * 0.35) * 0.35 + 0.5) * gain;
          else {
            for (const [x, z, s] of [
              [-7, -16, 5],
              [9, -27, 8],
              [-16, -45, 11],
              [12, 22, 7],
              [-9, 9, 4],
            ]) {
              const q = 1 - Math.hypot(ax - x, az - z) / s;
              if (q > 0) v = Math.max(v, q);
            }
            v = v ? (v * 1.15 + N(ax * 0.9, az * 0.9) * 0.13) * gain * lift : 0;
            // 안테나를 숙이면 땅이 비친다. GCS가 켜져 있으면 걸러 낸다
            if (!ms && ti < -3 && V('wxgcs') !== 1 && nz > 12 / -ti) v = Math.max(v, 0.35 + N(ax, az) * 0.12);
          }
          const col =
            md === 2
              ? v > 0.72 && MG
              : v > 0.82
                ? (md === 1 && v > 0.95 && MG) || '#f0321e'
                : v > 0.55
                  ? '#e6cf24'
                  : v > 0.28 && '#1fae3c';
          if (!col) continue;
          g.fillStyle = col;
          g.fillRect(256 + i * px, c - j * px, px + 0.4, px + 0.4);
        }
    }
    g.restore();
    // 거리 고리와 나침반 눈금
    g.strokeStyle = W_;
    g.lineWidth = 2;
    g.beginPath();
    arc ? g.arc(256, c, R, D(-141), D(-39)) : g.arc(256, c, R, 0, 7);
    g.stroke();
    for (let v = 0; v < 360; v += 5) {
      const a = D(((v - hd + 540) % 360) - 180);
      if (arc && Math.abs(a) > D(51)) continue;
      ln(W_, 2, at(a, R), at(a, R + (v % 10 ? 6 : 11)));
      if (v % (arc ? 10 : 30)) continue;
      g.save();
      g.translate(...at(a, R + 23));
      g.rotate(a);
      T(g, v / 10 + '', 0, 0, W_, v % 30 ? 12 : 17, 'center');
      g.restore();
    }
    g.setLineDash([9, 7]);
    g.lineWidth = 1.8;
    for (const q of arc ? [0.25, 0.5, 0.75] : [0.5]) {
      g.beginPath();
      const w = q === 0.25 ? 90 : 61;
      arc ? g.arc(256, c, R * q, D(-90 - w), D(-90 + w)) : g.arc(256, c, R * q, 0, 7);
      g.stroke();
    }
    g.setLineDash([]);
    if (arc)
      for (const [q, a] of [
        [0.75, 67],
        [0.5, 68],
      ])
        for (const e of [-1, 1]) {
          const p = at(D(a * e), R * q - 9);
          T(g, r * q + '', p[0], p[1], CY, 15, 'center');
        }
    else
      for (const q of [0.5, 1]) {
        const p = at(D(-135), R * q - 11);
        T(g, r * q + '', p[0], p[1], CY, 15, 'center');
      }
    g.save();
    field();
    const has = f.ap === 'pc' || S.fms.FPLN,
      wi = wpTo();
    // 다음 지점. 이어서 나는 중이 아니면 이미 지나친 곳은 빼고 본다
    let to = null;
    if (has) {
      const w = RT[wi],
        v = legOf({ lat: la, lon: lo }, w),
        b = v.t + (f.ph === 'enr' ? magVar(la) : APT[f.ap].hdg - ORG[f.ap].b);
      if (v.l > 0.2 && (f.rt || !f.on || f.ap === 'ss' || f.z > 0))
        to = { n: w.n.replace(/^RKPC/, 'RW'), d: v.l, b: (b + 360) % 360 };
    }
    if (m >= 2) {
      if (has) {
        const A = RT.slice(f.ap === 'pc' && !f.rt ? RT.length - 2 : Math.max(0, wi - 1)).map((w) => [
          w,
          pt(w.lat, w.lon),
        ]);
        ln(G, 2.6, ...A.map((w) => w[1]));
        A.forEach(([w, p], i) => {
          if (!/^RK/.test(w.n) && Math.hypot(p[0] - 256, p[1] - c) < R * 1.1 && (i || wi < 2 || !f.on)) {
            const k = w === RT[wi] ? W_ : G;
            ln(k, 2, [p[0] - 7, p[1]], [p[0], p[1] - 7], [p[0] + 7, p[1]], [p[0], p[1] + 7], [p[0] - 7, p[1]]);
            T(g, w.n, p[0] + 12, p[1] + 10, k, 15);
          }
        });
        // 내려가기 시작하는 곳(T/D): 꺾인 흰 화살표
        if (f.rt && !f.dsc && f.ph === 'enr') {
          const w = rtAt(RLEN - TDG),
            p = pt(w.lat, w.lon);
          ln(W_, 2.4, [p[0] - 16, p[1]], [p[0], p[1]], [p[0] + 12, p[1] + 12], [p[0] + 12, p[1] + 5]);
          ln(W_, 2.4, [p[0] + 12, p[1] + 12], [p[0] + 5, p[1] + 12]);
        }
      }
      // 활주로는 두 줄로 그린다
      for (const k of ['ss', 'pc']) {
        const AP = APT[k],
          a = pt(...toLL(k, 0, 0)),
          b = pt(...toLL(k, 0, -AP.len)),
          L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          n = [(-(b[1] - a[1]) / L) * Math.max(2.5, 24 / r), ((b[0] - a[0]) / L) * Math.max(2.5, 24 / r)];
        if (Math.abs(a[0] - 256) > 300 || Math.abs(a[1] - c) > 400) continue;
        for (const e of [-1, 1]) ln(W_, 2, [a[0] + e * n[0], a[1] + e * n[1]], [b[0] + e * n[0], b[1] + e * n[1]]);
        T(g, { ss: 'RKSS', pc: 'RKPC' }[k], a[0] + 12, a[1] + 8, W_, 14);
        T(g, AP.rw, a[0] + 12, a[1] + 23, W_, 14);
      }
    } else {
      const k = m ? CY : MG,
        d = f.on === 'ld' ? 0 : 30;
      ln(k, 3, [256, c - R * 0.93], [256, c - R * 0.5]);
      ln(k, 3, [244, c - R * 0.8], [268, c - R * 0.8]);
      ln(k, 3, [256 + d, c - R * 0.46], [256 + d, c + R * 0.46]);
      ln(k, 3, [256, c + R * 0.5], [256, c + R * 0.93]);
      for (const e of [-60, -30, 30, 60]) {
        g.strokeStyle = W_;
        g.beginPath();
        g.arc(256 + e, c, 4, 0, 7);
        g.stroke();
      }
    }
    // 계기 조작판의 ADF/VOR 스위치를 올리면 공항 쪽 무선표지를 가리키는 바늘이 뜬다
    if (m < 4)
      [0, 1].forEach((i) => {
        const k = V('av' + sd + i);
        if (k === 1 || k === undefined) return;
        const a = Math.atan2(-f.x, f.z) - D(f.yaw),
          q = (d, o) => [256 + Math.sin(a) * d + Math.cos(a) * o, c - Math.cos(a) * d + Math.sin(a) * o],
          col = k ? W_ : G;
        for (const o of i ? [-5, 5] : [0]) {
          ln(col, 2, q(R * 0.62, o), q(R * 0.97, o));
          ln(col, 2, q(-R * 0.97, o), q(-R * 0.62, o));
        }
        ln(col, 2, q(R * 0.88, -9), q(R * 0.97, 0), q(R * 0.88, 9));
      });
    // 주변 비행기: 21은 2100ft 위. TCAS 선택기가 THRT면 위협이 되는 것만 남는다
    if (V('tcasm') && f.alt > 300 && V('tcast') !== 0 && r <= 40) {
      const q = at(D(28), R * 0.62);
      ln(W_, 2, [q[0] - 7, q[1]], [q[0], q[1] - 9], [q[0] + 7, q[1]], [q[0], q[1] + 9], [q[0] - 7, q[1]]);
      T(g, '+21', q[0], q[1] - 18, W_, 14, 'center');
    }
    g.restore();
    [0, 1].forEach((i) => {
      const k = V('av' + sd + i);
      if (m < 4 && k !== 1 && k !== undefined)
        T(g, (k ? 'VOR' : 'ADF') + (i + 1), i ? 502 : 10, 462, k ? W_ : G, 15, i ? 'right' : 'left');
    });
    // 고른 방위, 기수선, 비행기
    if (S.sel.hdg && m < 4) {
      const a = D(((V('fhdg') * 30 - hd + 540) % 360) - 180);
      if (!arc || Math.abs(a) < D(51))
        ln(CY, 2.4, at(a, R), at(a - 0.045 * (328 / R), R + 15), at(a + 0.045 * (328 / R), R + 15), at(a, R));
    }
    if (m < 4) {
      ln(YE, 4, [256, c - R - 13], [256, c - R + 10]);
      const a = at(0, R - 3);
      if (f.on) ln(G, 2, a, [a[0] - 5, a[1] + 7], [a[0], a[1] + 14], [a[0] + 5, a[1] + 7], a);
    }
    g.save();
    if (m === 4) {
      g.translate(256, c);
      g.rotate(D(f.hdg));
      g.translate(-256, -c);
    }
    ln(YE, 3.6, [256, c - 16], [256, c + 24]);
    ln(YE, 3.6, [236, c], [276, c]);
    ln(YE, 3.6, [247, c + 18], [265, c + 18]);
    g.restore();
    // 오른쪽 위: 다음 지점까지 방위와 거리
    if (m >= 2 && to) {
      T(g, to.n, 436, 18, W_, 17, 'right');
      T(g, String(Math.round(to.b) % 360 || 360).padStart(3, '0'), 490, 18, G, 17, 'right');
      T(g, '°', 502, 18, CY, 17, 'right');
      T(g, to.d.toFixed(to.d < 20 ? 1 : 0), 474, 40, G, 17, 'right');
      T(g, 'NM', 502, 40, CY, 15, 'right');
      // 그 지점을 지날 시각(UTC)
      if (f.gs > 60) T(g, utc(((to.d * 1852) / f.gs) * 1000).slice(0, 5), 502, 62, G, 17, 'right');
    } else if (m < 2) T(g, ['ILS1', 'VOR1'][m], 502, 18, m ? W_ : MG, 17, 'right');
    if (ter) {
      T(g, 'TERR', 502, 440, CY, 15, 'right');
      // 화면 안에서 가장 높은 땅(100 ft 단위)
      if (ndHi > 0) T(g, String(Math.round(ndHi / 100)).padStart(3, '0'), 502, 460, G, 17, 'right');
    } else if (wx) {
      T(g, 'TILT', 440, 440, W_, 14, 'right');
      const a = ((V('wxtilt') ?? 5) - 5) * 3;
      T(g, V('wxms') === 1 ? 'AUTO' : (a < 0 ? '-' : '+') + Math.abs(a).toFixed(1) + '°', 502, 440, CY, 15, 'right');
      if (V('wxms') !== 1 && V('wxgain') !== 5) T(g, 'MAN GAIN', 502, 458, W_, 13, 'right');
    }
    if (!f.on && m >= 2) {
      g.strokeStyle = W_;
      g.lineWidth = 1.6;
      g.strokeRect(126, 484, 260, 20);
      T(g, 'GPS PRIMARY', 256, 495, W_, 15, 'center');
    }
    if (S.chr != null) {
      T(g, `${(S.chr / 60) | 0}'${String((S.chr % 60) | 0).padStart(2, 0)}"`, 10, 436, W_, 20);
    }
  },
  isis(g) {
    const f = S.fl,
      k = 8,
      cx = 250,
      cy = 250,
      YE = '#ffe11a',
      sp = Math.max(30, f.ias),
      ln = (c, w, ...p) => Ln(g, p, c, w),
      box = (c, x, y, w, h) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
    g.save();
    g.beginPath();
    g.rect(110, 44, 272, 392);
    g.clip();
    g.translate(cx, cy);
    g.rotate((-f.roll * Math.PI) / 180);
    const o = f.pitch * k;
    box('#3d96ec', -400, -900 + o, 800, 900);
    box('#a2492a', -400, o, 800, 900);
    ln(W_, 4, [-400, o], [400, o]);
    for (let a = -30; a <= 30; a += 5) {
      if (!a || Math.abs(o - a * k) > 120) continue;
      const w = a % 10 ? 22 : 46;
      ln(W_, 3.5, [-w, o - a * k], [w, o - a * k]);
      if (w === 46) for (const e of [-1, 1]) T(g, Math.abs(a) + '', e * 70, o - a * k, W_, 24, 'center');
    }
    g.fillStyle = YE;
    g.beginPath();
    g.moveTo(0, -152);
    g.lineTo(-13, -130);
    g.lineTo(13, -130);
    g.fill();
    g.restore();
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const q = (a * Math.PI) / 180,
        z = a % 30 ? 168 : 178;
      if (Math.abs(Math.sin(q) * z) < 130)
        ln(W_, 3.5, [cx + Math.sin(q) * 155, cy - Math.cos(q) * 155], [cx + Math.sin(q) * z, cy - Math.cos(q) * z]);
    }
    for (const e of [-1, 1]) {
      const p = [
        [104, -7],
        [46, -7],
        [46, 24],
        [60, 24],
        [60, 7],
        [104, 7],
        [104, -7],
      ].map(([x, y]) => [cx + e * x, cy + y]);
      g.fillStyle = '#000';
      g.beginPath();
      p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      g.fill();
      ln(YE, 3.5, ...p);
    }
    box('#000', cx - 7, cy - 7, 14, 14);
    g.strokeStyle = YE;
    g.lineWidth = 3.5;
    g.strokeRect(cx - 7, cy - 7, 14, 14);
    // 속도와 고도 띠
    g.save();
    g.beginPath();
    g.rect(0, 44, 512, 392);
    g.clip();
    for (let v = Math.max(30, Math.ceil((sp - 62) / 5) * 5); v < sp + 62; v += 5) {
      const y = cy + (sp - v) * 3.3;
      if (v % 10 === 0) ln(W_, 3, [90, y], [104, y]);
      if (v % 20 === 0) T(g, v + '', 82, y, W_, 30, 'right');
    }
    for (let v = Math.ceil((f.alt - 950) / 100) * 100; v < f.alt + 950; v += 100) {
      const y = cy + (f.alt - v) * 0.215;
      if (v % 500) ln(W_, 3, [388, y], [400, y]);
      else T(g, String(Math.abs(v) / 100).padStart(3, '0'), 392, y, W_, 30);
    }
    g.fillStyle = YE;
    g.beginPath();
    g.moveTo(88, cy);
    g.lineTo(108, cy - 12);
    g.lineTo(108, cy + 12);
    g.fill();
    const a = Math.max(0, f.alt),
      v = a % 100;
    box('#000', 386, cy - 24, 126, 48);
    box('#000', 458, cy - 40, 54, 80);
    ln(YE, 3.5, [458, cy - 24], [386, cy - 24], [386, cy + 24], [458, cy + 24]);
    ln(YE, 3.5, [510, cy - 40], [458, cy - 40], [458, cy + 40], [510, cy + 40], [510, cy - 40]);
    if (a >= 100) T(g, Math.floor(a / 100) + '', 455, cy + 1, G, 36, 'right');
    g.beginPath();
    g.rect(460, cy - 38, 48, 76);
    g.clip();
    for (let i = -2; i <= 3; i++) {
      const q = Math.floor(v / 20) * 20 + i * 20;
      T(g, String((((a - v + q) % 100) + 100) % 100).padStart(2, '0'), 484, cy + (v - q) * 1.55, G, 27, 'center');
    }
    g.restore();
    T(g, S.sel.stdL ? 'STD' : 1008 + V('isbaro') + '', 250, 474, CY, 36, 'center');
    const mc = machOf(f.ias, f.alt);
    if (mc > 0.5) T(g, mc.toFixed(2).slice(1), 20, 474, G, 32);
  },
  clock(g) {
    const d = new Date(),
      n2 = (x) => String(x | 0).padStart(2, '0'),
      w = '#eef6ff',
      b = '#9fd0ff',
      day = V('ckdate');
    for (const [y, h] of [
      [64, 104],
      [352, 104],
    ]) {
      g.fillStyle = '#071426';
      g.fillRect(70, y, 372, h);
    }
    T(g, 'CHR', 256, 34, W_, 40, 'center');
    T(g, 'UTC', 256, 200, W_, 34, 'center');
    T(g, 'ET', 256, 486, W_, 40, 'center');
    if (S.ck != null) seg7(g, n2(S.ck / 60) + ':' + n2(S.ck % 60), 120, 116, 78, b);
    if (day)
      seg7(g, n2(d.getUTCDate()) + ' ' + n2(d.getUTCMonth() + 1) + ' ' + n2(d.getUTCFullYear() % 100), 26, 270, 92, w);
    else {
      seg7(g, n2(d.getUTCHours()) + ':' + n2(d.getUTCMinutes()), 22, 270, 88, w);
      seg7(g, n2(d.getUTCSeconds()), 396, 282, 60, w);
    }
    if (S.et) seg7(g, n2(S.et / 3600) + ':' + n2((S.et / 60) % 60), 120, 404, 78, b);
  },
  dcdu(g) {
    const r = typeof radioNow === 'function' && radioNow();
    if (r) {
      const w = r.split(' ');
      let L = [''];
      w.forEach((x) => ((L[L.length - 1] + x).length > 24 ? L.push(x + ' ') : (L[L.length - 1] += x + ' ')));
      L.slice(0, 8).forEach((t, i) => T(g, t, 24, 50 + i * 48, G, 30));
    } else T(g, 'NO MESSAGE', 256, 230, G, 34, 'center');
    T(g, 'RECALL', 480, 460, CY, 28, 'right');
  },
  mcdu(g) {
    const p = S.page,
      n = S.fms[p] === undefined ? 6 : S.fms[p];
    T(g, MT[p], 256, 26, W_, 30, 'center');
    (MP[p] ? MP[p]() : [['', 'PAGE NOT AVAILABLE', '', '']]).forEach((r, i) => {
      const y = 70 + i * 68,
        up = n > i, // 자동 입력이 여기까지 찼는가
        bl = (t) => (!up && t && !/^[<]|[>*]$/.test(t) ? t.replace(/[^/ ]/g, '□').slice(0, 9) : t),
        q = (t) => (/^<|[>*]$/.test(t) ? W_ : t.startsWith('ALIGN') ? AM : t.startsWith('IRS') ? G : up ? CY : AM);
      T(g, r[0], 16, y, W_, 19);
      T(g, r[2], 496, y, W_, 19, 'right');
      T(g, /^(ALIGN|IRS)/.test(r[1]) ? r[1] : bl(r[1]), 16, y + 30, q(r[1]), 29);
      T(g, /^(ALIGN|IRS)/.test(r[3]) ? r[3] : bl(r[3]), 496, y + 30, q(r[3]), 29, 'right');
    });
    T(g, S.scratch || '', 16, 490, W_, 27);
  },
};
const utc = (add = 0) => {
  const d = new Date(Date.now() + add);
  return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].map((x) => String(x).padStart(2, '0')).join(':');
};
/* 이 자리가 지금 몇 번 장비의 자료를 쓰는가. 전환 스위치를 돌리면 3번으로 바뀐다 */
function srcOf(sd, sw) {
  return V(sw) === (sd === 'L' ? 0 : 2) ? 3 : sd === 'L' ? 1 : 2;
}
const adrOn = (n) => !!(V('adr' + n) && V('ir' + n));
function drawDU(name, cv) {
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(cv.width / 512, 0, 0, cv.height / 512, 0, 0);
  if ((/^(isis|clock)$/.test(name) ? Q.pwr() : Q.ac()) && !cut(name.replace(/^mcdu.*/, 'mcdu').replace(/R$/, ''))) {
    // 켜진 액정은 검은 부분도 뒷빛이 조금 샌다
    g.fillStyle = '#08070c';
    g.fillRect(0, 0, 512, 512);
    if ((name === 'nd' && V('swnd') === 0) || (name === 'ndR' && V('swnd') === 2)) return DR.sd(g);
    DR[name.replace(/R$/, '')](g, name.endsWith('R') ? 'R' : 'L');
  }
}
