/* 3D 조종석: 패널 하나에 캔버스 한 장. 버튼은 같은 캔버스를 입힌 입체 조각으로 합쳐 그린다 */
'use strict';
const X3 = window.THREE,
  v3 = (x, y, z) => new X3.Vector3(x, y, z);
const scene = new X3.Scene(),
  cam3 = new X3.PerspectiveCamera(60, 1, 0.02, 12);
let gl,
  need = true;
const pickables = [],
  movers = {},
  duTex = {},
  PW = {},
  PALH = 10;
const PAL = ['#0c0e10', '#a81c17', '#23282b', '#5f6e76', '#9aa5ab', '#e9ecec'];
const COL = { base: '#425a69', mod: '#54707f', edge: '#7592a3', line: '#2f434f', ink: '#f5f8f8' };
/* ── 패널 캔버스 ── */
function txt(g, s, x, y, z, c = COL.ink, al = 'center', b = 1, mw) {
  if (/[가-힣]/.test(s)) return; // 실제 패널에는 영어만 있다. 한글 위치 이름은 설명 카드에만 쓴다
  g.fillStyle = c;
  g.textAlign = al;
  g.textBaseline = 'middle';
  let f = z;
  g.font = `${b ? 700 : 400} ${f}px "B612","IBM Plex Sans KR",sans-serif`;
  if (mw) {
    const w = g.measureText(s).width;
    if (w > mw) {
      f *= mw / w;
      g.font = `${b ? 700 : 400} ${f}px "B612","IBM Plex Sans KR",sans-serif`;
    }
  }
  g.fillText(s, x, y);
}
const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};
const angOf = (c) => {
  if (c.id === 'ldgelev') return (V(c.id) || 0) * 30;
  if (/^ndr/.test(c.id)) return (V(c.id) - 2) * 45; // 40이 맨 위, 320은 오른쪽 아래
  if (!c.pos) return V(c.id) === undefined ? 0 : -135 + 27 * V(c.id);
  const n = c.pos.length,
    st = Math.min(45, 240 / Math.max(1, n - 1));
  return (V(c.id) - (n - 1) / 2) * st;
};
/* 액정의 일곱 칸 숫자. 작은 o는 아래쪽 네 칸만 켠다 */
const SEG = { 0: 63, 1: 6, 2: 91, 3: 79, 4: 102, 5: 109, 6: 125, 7: 7, 8: 127, 9: 111, '-': 64, o: 92, ' ': 0 };
function seg7(g, t, x, y, h, col, st = h * 0.84) {
  const w = h * 0.56,
    b = h / 2,
    k = h * 0.045;
  g.strokeStyle = g.fillStyle = col;
  g.lineWidth = h * 0.15;
  for (const ch of String(t)) {
    if (ch === '.' || ch === '•') {
      g.beginPath();
      g.arc(x - st * 0.12, ch === '.' ? y + b : y, h * (ch === '.' ? 0.09 : 0.17), 0, 7);
      g.fill();
      if (ch === '•') x += st * 0.5;
      continue;
    }
    if (ch === '+') {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w, y);
      g.moveTo(x + w / 2, y - w / 2);
      g.lineTo(x + w / 2, y + w / 2);
      g.stroke();
    } else if (ch in SEG) {
      const m = SEG[ch];
      g.beginPath();
      [
        [0, -b, w, -b, 1],
        [w, -b, w, 0, 0],
        [w, 0, w, b, 0],
        [0, b, w, b, 1],
        [0, 0, 0, b, 0],
        [0, -b, 0, 0, 0],
        [0, 0, w, 0, 1],
      ].forEach(([ax, ay, bx, by, hz], i) => {
        if (!(m & (1 << i))) return;
        g.moveTo(x + ax + (hz ? k : 0), y + ay + (hz ? 0 : k));
        g.lineTo(x + bx - (hz ? k : 0), y + by - (hz ? 0 : k));
      });
      g.stroke();
    }
    x += st;
  }
}
const LCD = '#fff0a2';
/* FCU 창: 왼쪽은 속도와 방위, 가운데는 방식, 오른쪽은 고도와 수직속도 */
function drawFcu(g) {
  rr(g, 269, 13, 322, 26, 1.5);
  g.fillStyle = '#0c1210';
  g.fill();
  g.strokeStyle = '#10181d';
  g.lineWidth = 1;
  g.stroke();
  for (const [x, w] of [
    [270.5, 160],
    [434.5, 155],
  ]) {
    g.fillStyle = Q.ac() ? '#121c16' : '#121a17';
    g.fillRect(x, 14.5, w, 23);
  }
  if (!Q.ac()) return;
  const q = S.sel,
    tst = V('annlt') === 2,
    n = (x, k = 3) => String(x).padStart(k, '0'),
    t = (s, x, y = 19.2, z = 5) => txt(g, s, x, y, z, LCD),
    kt = 100 + V('fspd') * 20;
  if (!q.mach || tst) t('SPD', 283);
  if (q.mach || tst) t('MACH', 305);
  seg7(g, tst ? '888' : q.spd ? (q.mach ? '.' + (kt / 661).toFixed(2).slice(2) : n(kt)) : '---•', 281, 30, 12, LCD);
  if (!q.trk || tst) t('HDG', 346);
  if (q.trk || tst) t('TRK', 361);
  t('LAT', 377);
  seg7(g, tst ? '888' : q.hdg ? n(V('fhdg') * 30) : '---•', 341, 30, 12, LCD);
  if (!q.trk || tst) (t('HDG', 418, 24), t('V/S', 447, 24));
  if (q.trk || tst) (t('TRK', 418, 32), t('FPA', 447, 32));
  t('ALT', 490);
  t('LVL/CH', 528);
  g.lineWidth = 0.7;
  g.beginPath();
  for (const d of [-1, 1]) {
    g.moveTo(528 + d * 12, 19);
    g.lineTo(528 + d * 24, 19);
    g.lineTo(528 + d * 24, 22);
  }
  g.stroke();
  t(q.trk ? 'FPA' : 'V/S', 567);
  seg7(g, tst ? '88888' : n(1000 + V('falt') * 1000, 5), 472, 30, 12, LCD);
  if (!q.alt) seg7(g, '•', 526, 30, 12, LCD);
  if (!q.vs && !tst) return seg7(g, '-----', 536, 30, 12, LCD);
  const d = tst ? 1 : V('fvs') - 5;
  seg7(g, d < 0 ? '-' : '+', 536, 30, 12, LCD);
  seg7(g, tst ? '8888' : q.trk ? (Math.abs(d) * 0.5).toFixed(1) : n(Math.abs(d) * 5, 2) + 'oo', 546, 30, 12, LCD);
}
function digit(c) {
  const id = c.id,
    ok = Q.pwr();
  if (id === 'bv1' || id === 'bv2') {
    const n = id[2],
      ch = Q.ac();
    return [V('bat' + n) ? (ch ? '28.0' : '25.9') : '26.4', '#ffb52e'];
  } // 전압계는 배터리에 직접 연결
  if (!ok) return ['', G];
  if (id === 'dlsel')
    return [
      ['FMGC 1', 'FMGC 2', 'ACARS', 'FCDC', 'CFDIU', 'TERR DB'][S.dl || 0] + (S.dlk === (S.dl || 0) ? '*' : ''),
      G,
    ];
  if (id === 'fcud') {
    // 점은 관리 모드, 숫자는 직접 고른 값
    const q = S.sel,
      mc = (100 + V('fspd') * 20) / 661,
      n3 = (x, n = 3) => String(x).padStart(n, '0');
    if (!Q.ac()) return ['', AM];
    return [
      (q.mach ? 'MACH ' : 'SPD ') +
        (q.spd ? (q.mach ? mc.toFixed(2).slice(1) : n3(100 + V('fspd') * 20)) + ' ' : '---•') +
        (q.trk ? '    TRK ' : '    HDG ') +
        (q.hdg ? n3(V('fhdg') * 30) + ' ' : '---•') +
        '         ALT ' +
        n3(1000 + V('falt') * 1000, 5) +
        (q.alt ? ' ' : '•') +
        (q.trk ? '    FPA ' : '    V/S ') +
        (q.vs
          ? (V('fvs') >= 5 ? '+' : '-') +
            (q.trk ? (Math.abs(V('fvs') - 5) * 0.5).toFixed(1) : n3(Math.abs(V('fvs') - 5) * 500, 4))
          : '-----'),
      AM,
    ];
  }
  if (/^qnh/.test(id)) return Q.ac() ? [String(1013 + V('baro' + id[3]) - 5), AM] : ['', AM];
  if (/^ract/.test(id)) return V('ron' + id[4]) && !(id[4] === 'L' && cut('rmp1')) ? [S.rf[id[4]].a, AM] : ['', AM];
  if (/^rsby/.test(id)) return V('ron' + id[4]) && !(id[4] === 'L' && cut('rmp1')) ? [S.rf[id[4]].b, AM] : ['', AM];
  if (id === 'squawk') return [cut('atc1') ? '' : S.sq, AM];
  if (id === 'rtd')
    return [(Math.abs(S.v.rt || 0) < 0.05 ? '' : S.v.rt < 0 ? 'L ' : 'R ') + Math.abs(S.v.rt || 0).toFixed(1), AM];
  return ['', G];
}
/* 글레어실드 날개: 안쪽부터 스톱워치, 경고등, 자동착륙 등. 왼쪽만 사이를 세로 줄로 나눈다(사진의 오른쪽 판에는 줄이 없다) */
/* 날개 판은 바깥으로 갈수록 가늘다. 바깥 끝에서 잰 가로 위치의 윗변 높이 */
const wingTop = (x) => 52 * (1 - x / 470);
function wing(g, d) {
  const X = (x) => (d > 0 ? x : 470 - x);
  const on = Q.pwr(),
    ink = on ? '#f3d3b4' : '#dcc9b6';
  g.fillStyle = ink;
  for (const x of d > 0 ? [63, 250] : []) {
    const y = wingTop(x) + 5;
    g.fillRect(X(x) - 0.8, y, 1.6, 101 - y);
  }
  txt(g, 'SIDE STICK PRIORITY', X(421), 58, 4.4, ink);
  for (const [x, y] of [[14, 76], [336, 86], [444, 13], ...(d > 0 ? [] : [[168, 60]])]) {
    g.fillStyle = '#131c21';
    g.beginPath();
    g.arc(X(x), y, 4, 0, 7);
    g.fill();
    g.fillStyle = '#6d7c85';
    g.beginPath();
    g.arc(X(x), y, 3, 0, 7);
    g.fill();
    g.strokeStyle = '#1b2226';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(X(x), y - 2.2);
    g.lineTo(X(x), y + 2.2);
    g.stroke();
  }
}
function drawPanel(p) {
  const { cv, s } = PW[p.id],
    g = cv.getContext('2d'),
    W = p.w * s,
    H = p.h * s,
    dk = /^(ovhd|aft|rear)$/.test(p.id),
    K = dk
      ? { base: '#2b4657', mod: '#3a5b70', edge: '#567a8f', line: '#1c303c', bl: '#35566b' }
      : { ...COL, bl: '#4b6574' };
  g.setTransform(1, 0, 0, 1, 0, 0);
  PAL.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(i * 20, cv.height - PALH, 20, PALH);
  });
  g.setTransform(s, 0, 0, s, 0, 0);
  g.fillStyle = K.base;
  g.fillRect(0, 0, p.w, p.h);
  if (p.plates) drawPlates(g, p, K);
  else
    for (const m of p.mods) {
      rr(g, m.x + 0.6, m.y + 0.6, m.w - 1.2, m.h - 1.2, 2);
      g.fillStyle = m.blank ? K.bl : K.mod;
      g.fill();
      g.lineWidth = 0.7;
      g.strokeStyle = K.edge;
      g.stroke();
      g.strokeStyle = K.line;
      g.lineWidth = 0.5;
      rr(g, m.x + 1.2, m.y + 1.2, m.w - 2.4, m.h - 2.4, 1.6);
      g.stroke();
      for (const [a, b] of [
        [4, 4],
        [m.w - 4, 4],
        [4, m.h - 4],
        [m.w - 4, m.h - 4],
        ...(dk && m.h > 90
          ? [
              [4, m.h / 2],
              [m.w - 4, m.h / 2],
            ]
          : []),
      ]) {
        // 움푹한 구멍 안에 박힌 나사
        g.fillStyle = '#0d1418';
        g.beginPath();
        g.arc(m.x + a, m.y + b, 2.7, 0, 7);
        g.fill();
        g.fillStyle = '#6d7c85';
        g.beginPath();
        g.arc(m.x + a, m.y + b, 1.8, 0, 7);
        g.fill();
        g.strokeStyle = '#1d2326';
        g.lineWidth = 0.5;
        g.beginPath();
        g.moveTo(m.x + a - 1.1, m.y + b - 0.8);
        g.lineTo(m.x + a + 1.1, m.y + b + 0.8);
        g.stroke();
      }
      if (m.v) {
        // 가운데 계통 이름은 양옆에 세로로 쓴다
        const L = [...m.t.replace(' ', '')],
          d = Math.min(8, (m.h - 26) / L.length);
        for (const x of [m.x + 4.6, m.x + m.w - 4.6])
          L.forEach((t, i) => txt(g, t, x, m.y + m.h / 2 + (i - (L.length - 1) / 2) * d, 5));
      } else if (m.t) {
        txt(g, m.t, m.x + m.w / 2, m.y + 6.4, 5.2);
        const w = g.measureText(m.t).width;
        g.strokeStyle = COL.ink;
        g.lineWidth = 0.5;
        g.beginPath();
        if (m.w - w > 50) {
          g.moveTo(m.x + 12, m.y + 6);
          g.lineTo(m.x + m.w / 2 - w / 2 - 4, m.y + 6);
          g.moveTo(m.x + m.w / 2 + w / 2 + 4, m.y + 6);
          g.lineTo(m.x + m.w - 12, m.y + 6);
          g.stroke();
        }
      }
    }
  DECO[p.id] && DECO[p.id](g, p);
  for (const c of p.cs) drawCtl(g, c);
  PW[p.id].tex.needsUpdate = true;
  need = true;
}
/* 오버헤드: 큰 판 몇 장과 흰 줄, 줄 아래 가운데에 놓인 제목 */
function drawPlates(g, p, K) {
  const dz = (x, y) => {
    // 판을 고정하는 검은 잠금 나사
    g.fillStyle = '#0a0f12';
    g.beginPath();
    g.arc(x, y, 3.7, 0, 7);
    g.fill();
    g.strokeStyle = '#4f6c7e';
    g.lineWidth = 0.5;
    g.stroke();
    g.fillStyle = '#39464e';
    g.beginPath();
    g.arc(x, y, 1.9, 0, 7);
    g.fill();
  };
  for (const [x, y, w, h, b] of p.plates) {
    rr(g, x + 0.7, y + 0.7, w - 1.4, h - 1.4, 2.4);
    g.fillStyle = b ? K.bl : K.mod;
    g.fill();
    g.strokeStyle = '#0d171d';
    g.lineWidth = 1.5;
    g.stroke();
    g.strokeStyle = K.edge;
    g.lineWidth = 0.45;
    rr(g, x + 1.8, y + 1.8, w - 3.6, h - 3.6, 1.8);
    g.stroke();
    const ys =
      h < 50
        ? [y + h / 2]
        : p.id === 'aft'
          ? h < 160
            ? [y + 7, y + h - 7]
            : [y + 7, y + h * 0.36, y + h * 0.68, y + h - 7]
          : h < 200
            ? [y + 6, y + h - 6]
            : x < 138
              ? [y + 6, 484, 642, y + h - 6]
              : x > 500
                ? [y + 6, 562, 694, y + h - 6]
                : [y + 6, y + h / 2, y + h - 6];
    for (const e of ys) for (const q of [x + 5.2, x + w - 5.2]) dz(q, e);
  }
  for (const m of p.mods) {
    if (m.v) {
      const L = [...m.t.replace(' ', '')],
        d = Math.min(8.4, (m.h - 34) / L.length);
      for (const q of [0, 1]) {
        const x = q ? m.x + m.w - 6.4 : m.x + 6.4,
          y = m.y + m.h / 2;
        L.forEach((t, i) => txt(g, t, x, y + (i - (L.length - 1) / 2) * d, 6, COL.ink, 'center', 0));
      }
    } else if (m.t && !m.nt)
      m.t
        .split('\n')
        .forEach((t, i) =>
          txt(g, t, m.x + m.w / 2, m.y + 7 + i * 6, /PROBE/.test(m.t) ? 4.9 : 5.6, COL.ink, 'center', 0),
        );
  }
}
/* 세로로 쓴 작은 글자 */
const vtx = (g, s, x, y, z = 3.5) =>
  [...s].forEach((t, i) => txt(g, t, x, y + (i - (s.length - 1) / 2) * z * 1.12, z, COL.ink, 'center', 0));
/* 버튼 안의 두 줄 글자. 켜지면 글자 자리가 통째로 빛나고 둘레로 번진다 */
function legend(g, c, i, lit) {
  const t = c.lg[i],
    col = lcol(c, i),
    w = Math.min(c.w * 0.76, c.h * 0.95),
    h = c.h * 0.31,
    y = c.y + (i ? 0.2 : -0.2) * c.h,
    z = Math.min(c.h * 0.235, 5.4),
    boxed = i === 1 && !c.red,
    s = PW[c.p].s;
  if (!lit) {
    txt(g, t, c.x, y, z, '#4a5358', 'center', 1, w - 1);
    if (boxed && c.k !== 'mom') {
      g.strokeStyle = '#3a4247';
      g.lineWidth = 0.4;
      g.strokeRect(c.x - w / 2, y - h / 2, w, h);
    }
    return;
  }
  g.save();
  g.shadowColor = col === '#ffffff' ? '#9cc4f2' : col;
  g.shadowBlur = c.h * 0.22 * s;
  if (boxed && /^#(fff|6cc)/.test(col)) {
    const wh = col === '#ffffff';
    rr(g, c.x - w / 2, y - h / 2, w, h, 0.5);
    g.fillStyle = wh ? '#ffffff' : '#1a7fc4';
    g.fill();
    g.shadowBlur = 0;
    if (!wh) {
      g.strokeStyle = '#8fe0ff';
      g.lineWidth = 0.7;
      g.stroke();
    }
    txt(g, t, c.x, y + 0.1, z, wh ? '#3b4145' : '#ffffff', 'center', 1, w - 1.4);
  } else {
    g.globalAlpha = 0.3;
    g.fillStyle = col;
    g.fillRect(c.x - w / 2, y - h / 2, w, h);
    g.globalAlpha = 1;
    txt(g, t, c.x, y, z * 1.06, col, 'center', 1, w - 0.4);
  }
  g.restore();
}
function label(g, s, x, yb, z = 3.3, mw = 40) {
  const L = s.split('\n');
  L.forEach((t, i) => txt(g, t, x, yb - (L.length - 1 - i) * z * 1.12 - z * 0.5, z, COL.ink, 'center', 1, mw));
}
/* 글레어실드의 버튼: 아래쪽에 글자, 켜지면 위쪽에 초록 막대. 둥근 것은 밝은 테를 두른 검은 구멍 */
function glareKey(g, c, on) {
  const ink = on ? '#ecc19a' : '#cdb298',
    x0 = c.x - c.w / 2,
    y0 = c.y - c.h / 2;
  if (c.hole) {
    g.fillStyle = '#0a0c0e';
    g.strokeStyle = ink;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(c.x, c.y, c.w / 2 + 1, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = V(c.id) && c.tgl ? '#272d31' : '#15191c';
    g.beginPath();
    g.arc(c.x, c.y, c.w * 0.34, 0, 7);
    g.fill();
    return;
  }
  g.fillStyle = '#07090a';
  g.fillRect(x0 - 0.8, y0 - 0.8, c.w + 1.6, c.h + 1.6);
  g.fillStyle = '#15191b';
  rr(g, x0 + 1, y0 + 1, c.w - 2, c.h - 2, 1.2);
  g.fill();
  const lit = on && ((c.tgl && V(c.id)) || (c.rad && V(c.rad) === c.si));
  if (lit) {
    g.fillStyle = '#8dff2e';
    if (/^(ap|athr|floc|fexp|fappr)/.test(c.id))
      for (const i of [-1, 0, 1]) g.fillRect(c.x + i * c.w * 0.24 - c.w * 0.1, y0 + c.h * 0.2, c.w * 0.2, c.h * 0.17);
    else (rr(g, c.x - c.w * 0.29, y0 + c.h * 0.17, c.w * 0.58, c.h * 0.22, 0.8), g.fill());
  }
  txt(g, c.tx, c.x, y0 + c.h * (c.rad ? 0.64 : 0.7), 5, ink, 'center', 1, c.w - 3);
}
function drawCtl(g, c) {
  const x0 = c.x - c.w / 2,
    y0 = c.y - c.h / 2,
    on = Q.pwr();
  if (c.hid) return;
  if (c.t === 'pb') {
    const rd = c.round,
      ov = c.p === 'ovhd',
      ring = on ? '#ecc19a' : '#a5835f';
    if (!rd && !c.nr && !/^bat[12]$/.test(c.id)) {
      // 버튼 둘레에 새어 나오는 호박색 테두리
      g.save();
      if (on) {
        g.shadowColor = '#ff9a3c';
        g.shadowBlur = 1.3 * PW[c.p].s;
      }
      g.strokeStyle = ring;
      g.lineWidth = ov ? 1.1 : 0.8;
      rr(g, x0 - 1, y0 - 1, c.w + 2, c.h + 2, 1.3);
      g.stroke();
      g.restore();
    }
    if (rd) {
      g.fillStyle = '#0c0f11';
      g.beginPath();
      g.arc(c.x, c.y, c.w / 2, 0, 7);
      g.fill();
      if (!c.nr) {
        g.strokeStyle = ring;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(c.x, c.y, c.w / 2 + 0.8, 0, 7);
        g.stroke();
      }
      g.fillStyle = '#2a3136';
      g.beginPath();
      g.arc(c.x, c.y, c.w * 0.27, 0, 7);
      g.fill();
    } else {
      g.fillStyle = c.red && c.lg.every((t) => !t) ? '#a81c17' : '#0b0e10';
      g.fillRect(x0, y0, c.w, c.h);
      if (!c.red) {
        // 안쪽 뚜껑은 조금 밝고, 가운데가 갈라져 있다
        g.fillStyle = '#1d2327';
        g.fillRect(x0 + c.w * 0.1, y0 + c.h * 0.1, c.w * 0.8, c.h * 0.8);
        g.strokeStyle = '#30393e';
        g.lineWidth = 0.35;
        g.strokeRect(x0 + c.w * 0.1, y0 + c.h * 0.1, c.w * 0.8, c.h * 0.8);
      }
    }
    if (/^fire/.test(c.id)) {
      const k = lights(c)[1] && on;
      g.fillStyle = k ? '#d41f14' : '#3a100e';
      g.fillRect(x0 + 3, y0 + 3, c.w - 6, c.h - 6);
      txt(g, 'FIRE', c.x, c.y - 3, 11, k ? '#fff1ea' : '#7d2a25');
      txt(g, 'PUSH', c.x, c.y + 8, 5, k ? '#ffd7cc' : '#6b2722');
    } else {
      const L = lights(c);
      [0, 1].forEach((i) => c.lg[i] && legend(g, c, i, L[i]));
    }
    if (c.tx && !c.lg[0]) txt(g, c.tx, c.x, c.y, 3.4, '#dfe5e6', 'center', 1, c.w - 2);
    if (c.rad2) label(g, c.tx, c.x, y0 + c.h + 5, 3.2);
    if (c.av) vtx(g, 'AUTO', c.x + c.w / 2 + 5, c.y);
    if (c.l) label(g, c.l, c.x, y0 - (ov && c.g ? 6.2 : 3.6), ov ? 4.3 : 3.7, ov ? 44 : 32);
  } else if (c.t === 'key') {
    if (c.hole || (c.p === 'glare' && !c.round)) return glareKey(g, c, on);
    if (c.wk) {
      // 흰 단추는 입체 조각이 색판에서 색을 가져온다
      return;
    }
    g.fillStyle = '#1b2023';
    if (c.round) {
      g.beginPath();
      g.arc(c.x, c.y, c.w / 2, 0, 7);
      g.fill();
    } else g.fillRect(x0, y0, c.w, c.h);
    const lit =
      on &&
      ((c.tgl && V(c.id)) ||
        (c.rad && V(c.rad) === c.si) ||
        (c.sel && V(c.sel) === c.si) ||
        (c.sdk && DR.page() === c.sdk && Q.ac()));
    const L = (c.tx || '').split('\n'),
      z = Math.min((c.h * 0.42) / (L.length > 1 ? 1.15 : 1), c.ch ? 5.6 : 4.4);
    L.forEach((t, i) =>
      txt(
        g,
        t,
        c.x,
        c.y + (i - (L.length - 1) / 2) * z * 1.1 + (c.tgl || c.rad || c.sel ? c.h * 0.08 : 0),
        z,
        '#f1f4f4',
        'center',
        1,
        c.w - 1.4,
      ),
    );
    const ped = /^ped/.test(c.p);
    if (ped && (/^ec(clr2?|sts)$/.test(c.id) || (c.ch && /^[ENSW]$/.test(c.ch)) || /^acp.pa$/.test(c.id))) {
      // 흰 테를 두른 키: CLR, STS, 방위 글자, PA
      g.strokeStyle = '#e8ecec';
      g.lineWidth = 0.55;
      g.strokeRect(x0 + 0.9, y0 + 0.9, c.w - 1.8, c.h - 1.8);
    }
    if (c.round && c.tall) {
      // 눌러서 튀어나오는 음량 노브: 흰 지침, 켜지면 둘레가 밝다
      g.strokeStyle = lit ? '#f4f4f0' : '#2c3438';
      g.lineWidth = 0.9;
      g.beginPath();
      g.arc(c.x, c.y, c.w * 0.36, 0, 7);
      g.stroke();
      g.fillStyle = '#e4e7e5';
      g.fillRect(c.x - 0.6, c.y - c.w * 0.36, 1.2, c.w * 0.36);
    } else if (c.rad && (ped || /^rv/.test(c.id))) {
      // 키 위의 작은 세모가 초록으로 켜진다
      g.fillStyle = lit ? '#4fe06a' : '#6b7a82';
      g.beginPath();
      g.moveTo(c.x - 2, y0 - 1);
      g.lineTo(c.x + 2, y0 - 1);
      g.lineTo(c.x, y0 - 4);
      g.fill();
    } else if (c.round && c.tgl) {
      // 튀어나온 수신 버튼은 둘레가 밝게 켜진다
      g.strokeStyle = lit ? '#f4f4f0' : '#3a4347';
      g.lineWidth = 0.9;
      g.beginPath();
      g.arc(c.x, c.y, c.w * 0.3, 0, 7);
      g.stroke();
    } else if (c.tgl || c.rad || c.sel || c.sdk) {
      g.fillStyle = lit ? '#4fe06a' : '#3a4347';
      g.fillRect(c.x - c.w * 0.3, y0 + 0.7, c.w * 0.6, Math.max(0.8, c.h * 0.1));
    }
    if (c.sub && !c.tall) txt(g, c.sub, c.x, c.y + c.h / 2 + 2.6, 2.7);
  } else if (c.t === 'knob') {
    if (c.wheel || /^(glare|main|pedF|pedA)$/.test(c.p)) return;
    const cap = c.cap || (c.pos ? (c.lt ? c.l : '') : c.l);
    if (c.pos && !c.small) {
      const n = c.pos.length,
        st = Math.min(45, 240 / Math.max(1, n - 1));
      c.pos.forEach((t, i) => {
        const a = ((i - (n - 1) / 2) * st * Math.PI) / 180,
          ov = c.p === 'ovhd',
          R = c.r + (ov ? 4.6 : 3.4) + Math.abs(Math.sin(a)) * t.length * (ov ? 1.1 : 0.75);
        if (/^wx|^nd|^sw|^ir\d$|^ad(disp|sys)$|^tc|^atc|^mode|^x|^p|^w|^rt/.test(c.id))
          txt(g, t, c.x + Math.sin(a) * R, c.y - Math.cos(a) * R, ov ? 3.8 : c.lt ? 2.4 : 2.9);
        g.strokeStyle = COL.ink;
        g.lineWidth = 0.4;
        g.beginPath();
        g.moveTo(c.x + Math.sin(a) * (c.r + 0.4), c.y - Math.cos(a) * (c.r + 0.4));
        g.lineTo(c.x + Math.sin(a) * (c.r + 1.6), c.y - Math.cos(a) * (c.r + 1.6));
        g.stroke();
      });
    }
    if (c.cont && c.id !== 'ldgelev') {
      g.strokeStyle = COL.ink;
      g.lineWidth = 0.5;
      g.beginPath();
      g.arc(c.x, c.y, c.r + 1.6, Math.PI * 0.75, Math.PI * 2.25);
      g.stroke();
      if (c.auto) txt(g, 'AUTO', c.x - c.r - 3, c.y + c.r + 2.4, 2.6);
    }
    if (cap) label(g, cap, c.x, c.y - c.r - (c.pos && !c.lt ? 6 : c.lt ? 6.4 : 2.6), 3.6, 36);
  } else if (c.t === 'tog' && c.p === 'ovhd' && c.w === 17) {
    // 검은 고무 덮개와 호박색 타원 테두리
    g.save();
    if (on) {
      g.shadowColor = '#ff9a3c';
      g.shadowBlur = 1.3 * PW[c.p].s;
    }
    g.fillStyle = '#0b0e10';
    g.strokeStyle = on ? '#ecc19a' : '#a5835f';
    g.lineWidth = 1.1;
    g.beginPath();
    g.ellipse(c.x, c.y, 9.4, 8, 0, 0, 7);
    g.fill();
    g.stroke();
    g.restore();
    const n = c.pos.length,
      ko = (t) => (t === '중립' ? '' : t),
      tp = ko(c.pos[n - 1]),
      bt = ko(c.pos[0]);
    if (c.rt) {
      txt(g, tp, c.x + 13.5, c.y - 6, 3.6, COL.ink, 'center', 0);
      txt(g, bt, c.x + 13.5, c.y + 6, 3.6, COL.ink, 'center', 0);
    } else {
      txt(g, tp, c.x, c.y - 11.6, 3.6, COL.ink, 'center', 0);
      txt(g, bt, c.x, c.y + 11.6, 3.6, COL.ink, 'center', 0, 26);
    }
    const md = n === 3 ? ko(c.pos[1]) : '';
    if (md === 'AUTO') vtx(g, md, c.x + 13, c.y, 3.3);
    else if (md) txt(g, md, c.x + 11.2, c.y, 3.4, COL.ink, 'left', 0, 11);
    if (c.l) label(g, c.l, c.x, c.y - (c.rt ? 11 : 15), 4, 34);
  } else if (c.t === 'tog' && /^(main|pedA)$/.test(c.p)) return;
  else if (c.t === 'tog') {
    g.fillStyle = '#4c5961';
    rr(g, x0, y0 + 5, c.w, c.h - 10, 2);
    g.fill();
    const n = c.pos.length;
    if (c.l) label(g, c.l, c.x, y0 - 1, 3.6, 37);
    const ko = (t) => (t === '중립' ? '' : t);
    txt(g, ko(c.pos[n - 1]), c.x, y0 + 2.4, 2.7, COL.ink, 'center', 1, 20);
    txt(g, ko(c.pos[0]), c.x, y0 + c.h - 1.6, 2.7, COL.ink, 'center', 1, 20);
    if (n === 3) txt(g, ko(c.pos[1]), c.x + c.w / 2 + 1, c.y, 2.4, COL.ink, 'left', 1, 11);
  } else if (c.t === 'lev' && c.l) {
    if (/^mst/.test(c.id)) txt(g, c.l, c.x, c.y - 47, 4);
    else label(g, c.l, c.x, y0 - 2, 4, 40);
  } else if (c.t === 'cb') {
    if (c.p === 'aft') return; // 이름과 홈은 DECO.aft, 암페어는 손잡이에 쓴다
    if (c.mon) {
      g.fillStyle = '#2f9a52';
      g.beginPath();
      g.arc(c.x, c.y, 8, 0, 7);
      g.fill();
    }
    g.fillStyle = '#0d1012';
    g.beginPath();
    g.arc(c.x, c.y, 6, 0, 7);
    g.fill();
    label(g, c.l, c.x, y0 - 1.6, 2.9, 27);
    if (c.amp) txt(g, String(c.amp), c.x + 11, c.y + 6, 3.1, '#ffd27a');
  } else if (c.t === 'ann') drawAnn(g, c, on);
}
function drawAnn(g, c, on) {
  if (c.eq) return; // 비상 장비는 입체 모형이 따로 있다
  const x0 = c.x - c.w / 2,
    y0 = c.y - c.h / 2;
  if (c.id === 'fcud') return drawFcu(g);
  if (/^qnh/.test(c.id)) {
    rr(g, x0, y0, c.w, c.h, 1.5);
    g.fillStyle = '#0c1210';
    g.fill();
    if (!on || !Q.ac()) return;
    g.fillStyle = '#121c16';
    g.fillRect(x0 + 1.5, y0 + 1.5, c.w - 3, c.h - 3);
    const t = V('annlt') === 2;
    if (S.sel['std' + c.id[3]] && !t) return txt(g, 'Std', c.x + 2, c.y + 1, 13, LCD);
    txt(g, 'QNH', c.x + 11, y0 + 5.2, 4.6, LCD);
    seg7(g, t ? '8888' : digit(c)[0], c.x - 16 + (digit(c)[0].length < 4 ? 9 : 0), c.y + 3.6, 11, LCD);
    return;
  }
  if (/^sp[LR]$/.test(c.id)) {
    g.fillStyle = '#0b0e10';
    g.fillRect(x0, y0, c.w, c.h);
    g.fillStyle = '#1d2327';
    g.fillRect(x0 + 2, y0 + 2, c.w - 4, c.h - 4);
    const k = on && (V('annlt') === 2 || (c.id === 'spL' ? V('stickR') : V('stickL')));
    txt(g, c.id === 'spL' ? 'CAPT' : 'F/O', c.x, c.y + 5, 6, on && V('annlt') === 2 ? '#62d86c' : '#2b3338');
    g.fillStyle = k ? '#ff3a24' : '#2b3338';
    g.beginPath();
    g.moveTo(c.x - 8, c.y - 4);
    g.lineTo(c.x - 1, c.y - 8);
    g.lineTo(c.x - 1, c.y - 5.4);
    g.lineTo(c.x + 8, c.y - 5.4);
    g.lineTo(c.x + 8, c.y - 2.6);
    g.lineTo(c.x - 1, c.y - 2.6);
    g.lineTo(c.x - 1, c.y);
    g.fill();
    return;
  }
  if (c.dig) {
    if (/^bv/.test(c.id)) {
      g.fillStyle = '#1c2c36';
      g.fillRect(x0 - 2, y0 - 2, c.w + 4, c.h + 4);
      g.strokeStyle = '#0a1115';
      g.lineWidth = 0.9;
      g.strokeRect(x0 - 2, y0 - 2, c.w + 4, c.h + 4);
    }
    g.fillStyle = '#090b0c';
    g.fillRect(x0, y0, c.w, c.h);
    const [t, col] = digit(c);
    if (V('annlt') === 2 && on) txt(g, '88.88', c.x, c.y, c.h * 0.66, col);
    else {
      g.font = `700 ${c.h * 0.62}px "B612 Mono",monospace`;
      g.fillStyle = col;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, c.x, c.y + 0.4, c.w - 4);
    }
    if (c.cap) txt(g, c.cap, c.x, y0 + c.h + 3, 2.6);
    return;
  }
  if (c.gauge) {
    g.save();
    g.translate(c.x, c.y);
    g.scale(c.w / 60, c.h / 60);
    g.fillStyle = '#0b0d0e';
    g.beginPath();
    g.arc(0, 0, 29, 0, 7);
    g.fill();
    g.strokeStyle = '#93a2aa';
    g.lineWidth = 1.2;
    g.stroke();
    const ik = on ? '#f3d3b4' : '#dcc9b6',
      pk = V('park') ? 0.7 : 0,
      arc = (x, y, r, a0, a1, col, w) => {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.arc(x, y, r, a0, a1);
        g.stroke();
      },
      nd = (x, y, a, r0, r1) => {
        g.strokeStyle = '#fbfcfc';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
        g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        g.stroke();
      };
    txt(g, 'ACCU', -13, -19, 4, ik);
    txt(g, 'PRESS', 13, -19, 4, ik);
    txt(g, 'BRAKES', 0, 22.5, 4, ik);
    txt(g, 'PSI x1000', 0, 17.4, 2.6, ik);
    // 위: 축압기. 아래로 휜 눈금 위를 바늘이 오간다
    arc(0, -21, 18, 0.22 * Math.PI, 0.78 * Math.PI, ik, 1.1);
    arc(0, -21, 18, 0.3 * Math.PI, 0.42 * Math.PI, '#62d86c', 2.2);
    nd(0, -21, (0.75 - 0.39) * Math.PI, 5, 16.5);
    [0, 2, 4].forEach((n, i) => {
      const a = (0.75 - i * 0.25) * Math.PI;
      txt(g, String(n), Math.cos(a) * 13, -21 + Math.sin(a) * 13, 3.6, ik);
    });
    // 아래: 좌우 브레이크
    for (const d of [-1, 1]) {
      const at = (q) => (d < 0 ? 0.3 - q * 0.6 : 0.7 + q * 0.6) * Math.PI; // 아래에서 위로
      arc(d * 21, 8, 15, d < 0 ? -0.3 * Math.PI : 0.7 * Math.PI, d < 0 ? 0.3 * Math.PI : 1.3 * Math.PI, ik, 1.1);
      arc(d * 21, 8, 15, d < 0 ? 0.1 * Math.PI : 0.7 * Math.PI, d < 0 ? 0.3 * Math.PI : 0.9 * Math.PI, '#62d86c', 2.2);
      nd(d * 21, 8, at(pk), 2, 13.5);
      txt(g, '0', d * 14.5, 16, 3.2, ik);
      txt(g, '3', d * 14.5, 0.4, 3.2, ik);
    }
    g.restore();
    return;
  }
  if (c.gearl) {
    g.fillStyle = '#07090a';
    g.fillRect(x0 - 1, y0 - 1, c.w + 2, c.h + 2);
    for (const i of [-1, 0, 1]) {
      const x = c.x + i * 16.7,
        tst = on && V('annlt') === 2,
        dn = tst || (on && S.gr >= 1),
        ul = tst || (on && S.gr > 0 && S.gr < 1);
      g.fillStyle = '#14191b';
      g.fillRect(x - 7.6, y0 + 0.6, 15.2, c.h - 1.2);
      txt(g, 'UNLK', x, y0 + 4, 3.9, ul ? '#ff4a3d' : '#333c40');
      g.save();
      if (dn) {
        g.fillStyle = 'rgba(40,190,80,.34)';
        g.fillRect(x - 7.6, y0 + 6.6, 15.2, c.h - 7.2);
        g.shadowColor = '#3cf06a';
        g.shadowBlur = 2 * PW[c.p].s;
      }
      g.strokeStyle = dn ? '#8dffa8' : '#333c40';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x - 4.6, y0 + 8);
      g.lineTo(x + 4.6, y0 + 8);
      g.lineTo(x, y0 + 13.8);
      g.closePath();
      g.stroke();
      g.restore();
    }
    return;
  }
  if (c.printer) {
    // 움푹한 홈 속의 검은 막대와 종이가 나오는 틈
    g.fillStyle = '#22323b';
    g.fillRect(x0, y0, c.w, c.h);
    g.fillStyle = '#3b515d';
    g.fillRect(x0 + 3, y0 + 3, c.w - 6, 11);
    g.fillStyle = '#1d2327';
    g.fillRect(x0 + 5, y0 + 13, c.w - 10, 10);
    g.fillStyle = '#0c0f11';
    g.fillRect(x0 + 2, y0 + 23, c.w - 4, 16);
    g.fillStyle = '#5b5d59'; // 밤에 글자처럼 빛나지 않을 밝기
    g.fillRect(x0 + 9, y0 + 29.5, c.w - 18, 0.9);
    g.strokeStyle = '#30383c';
    g.lineWidth = 0.8;
    g.strokeRect(x0 + 7, y0 + 27.5, c.w - 14, 5);
    return;
  }
  if (c.handset) return; // 페데스탈 뒤쪽 벽에 걸린 입체 모형이 따로 있다
  if (c.dim) {
    g.strokeStyle = COL.line;
    g.lineWidth = 1;
    rr(g, x0, y0, c.w, c.h, 3);
    g.fillStyle = '#5d6b74';
    g.fill();
    g.stroke();
    txt(g, c.tx, c.x, c.y, 7, '#d5dcdf');
    return;
  }
  if (c.led) {
    // 까만 구멍 속의 호박색 작은 등
    const k = on && V('annlt') === 2;
    g.fillStyle = '#06080a';
    g.beginPath();
    g.arc(c.x, c.y, 4.2, 0, 7);
    g.fill();
    g.save();
    if (k) ((g.shadowColor = '#ffab2e'), (g.shadowBlur = 4 * PW[c.p].s));
    g.fillStyle = k ? '#ffc054' : '#3a2a14';
    g.beginPath();
    g.arc(c.x, c.y, 2.2, 0, 7);
    g.fill();
    g.restore();
    return;
  }
  g.fillStyle = '#14181a';
  g.fillRect(x0, y0, c.w, c.h);
  if (/^(ovhd|aft)$/.test(c.p)) {
    g.strokeStyle = '#05080a';
    g.lineWidth = 1.6;
    g.strokeRect(x0 - 0.8, y0 - 0.8, c.w + 1.6, c.h + 1.6);
  }
  const L = c.tx.split('\n'),
    tst = on && V('annlt') === 2;
  let lit = tst;
  if (c.id === 'onbat') lit = tst || (Q.batt() && !Q.ac() && [1, 2, 3].some((n) => V('ir' + n)));
  if (c.id === 'toilet') lit = tst || (on && S.wc);
  if (c.id === 'exoff') lit = tst || (on && V('emexit') !== 1);
  // 비행 중 교류 버스를 모두 잃었는데 비상 발전기가 돌지 않을 때
  if (c.id === 'ratgen') lit = tst || (on && air() && !Q.ac() && !Q.eg());
  if (c.id === 'paxoxy') lit = tst || (on && S.pax);
  if (/^mfl/.test(c.id)) lit = tst || S.ft[c.id[3]];
  L.forEach((t, i) =>
    txt(
      g,
      t,
      c.x,
      c.y + (i - (L.length - 1) / 2) * 5,
      3.6,
      lit ? (/OCCPD|SYS ON/.test(t) ? '#f4f6f4' : /FAULT|ON BAT|OFF/.test(t) ? '#ffab2e' : '#ff4a3d') : '#454e53',
      'center',
      1,
      c.w - 2,
    ),
  );
  if (c.id === 'ratgen') label(g, 'RAT &\nEMER GEN', c.x, y0 - 3.4, 3.9, 30);
  if (c.id === 'paxoxy') label(g, 'PASSENGER', c.x, y0 - 3.4, 4.3, 40);
}
/* 모서리를 깎은 팔각형 길. 계기 테두리, 기어 레버 판 따위에 쓴다 */
function octP(g, x, y, w, h, k) {
  g.beginPath();
  [
    [x + k, y],
    [x + w - k, y],
    [x + w, y + k],
    [x + w, y + h - k],
    [x + w - k, y + h],
    [x + k, y + h],
    [x, y + h - k],
    [x, y + k],
  ].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
  g.closePath();
}
/* 주계기판: 판 이음매, 나사, 주황 테두리, 글자. 좌표는 panels.js와 같은 mm */
function mainDeco(g, p) {
  const on = Q.pwr(),
    ink = on ? '#f3d3b4' : '#dcc9b6',
    ring = on ? '#ecc19a' : '#a5835f',
    dk = '#131c21',
    hi = '#5d7c8c',
    t = (s, x, y, z = 4, al = 'center', c = ink) => txt(g, s, x, y, z, c, al),
    ln = (c, w, ...ps) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      ps.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      g.stroke();
    },
    glowOn = (f) => {
      g.save();
      if (on) ((g.shadowColor = '#ff9a3c'), (g.shadowBlur = 1.5 * PW.main.s));
      g.strokeStyle = ring;
      f();
      g.restore();
    },
    sc = (x, y, r = 2.5, c = '#55646c') => {
      g.fillStyle = dk;
      g.beginPath();
      g.arc(x, y, r + 0.7, 0, 7);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      ln('#1b2226', 0.6, [x - r * 0.6, y - r * 0.5], [x + r * 0.6, y + r * 0.5]);
    },
    // 판을 끼운 자리: 어두운 틈과 아래쪽 밝은 모서리
    seam = (path, fill) => {
      g.save();
      g.translate(0.7, 0.9);
      path();
      g.strokeStyle = hi;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
      path();
      if (fill) ((g.fillStyle = fill), g.fill());
      g.strokeStyle = dk;
      g.lineWidth = 1.3;
      g.stroke();
    },
    poly = (L) => () => {
      g.beginPath();
      L.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    },
    hole = (x, y, r) =>
      glowOn(() => {
        g.fillStyle = '#0b0e10';
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        g.lineWidth = 1.5;
        g.stroke();
      });
  g.fillStyle = COL.mod;
  g.fillRect(0, 0, p.w, p.h);
  for (const s of ['L', 'R']) {
    const X = (x) => (s === 'L' ? x : p.w - x);
    // 바깥 판과 가운데 기둥의 이음매
    seam(
      poly([
        [X(468), 0],
        [X(468), 203],
        [X(464), 207],
        [X(457), 207],
        [X(456), 212],
        [X(456), 400],
      ]),
    );
    ln(dk, 1, [X(592), 0], [X(592), 400]);
    // 밝기 노브 묶음
    const b = (i) => C['b' + s + i],
      f = C['cf' + s],
      gs = C['gsw' + s];
    g.lineCap = 'round';
    glowOn(() => {
      g.lineWidth = 1.1;
      for (const L of [
        [
          [121, 74],
          [30, 74],
          [14, 91],
          [14, 145],
          [121, 145],
        ],
        [
          [14, 108],
          [121, 108],
        ],
        [
          [51.5, 74],
          [51.5, 108],
        ],
        [
          [87, 74],
          [87, 108],
        ],
        [
          [48, 108],
          [48, 145],
        ],
        [
          [88, 108],
          [88, 145],
        ],
      ]) {
        g.beginPath();
        L.forEach((q, i) => (i ? g.lineTo(X(q[0]), q[1]) : g.moveTo(X(q[0]), q[1])));
        g.stroke();
      }
    });
    g.lineCap = 'butt';
    for (const i of [0, 1, 2]) {
      hole(b(i).x, b(i).y, 10.4);
      t(['PFD', 'ND', 'LOUD SPEAKER'][i], b(i).x, b(i).y - 13.6, i > 1 ? 3.4 : 3.8);
      t('OFF', b(i).x - 11, b(i).y + 13.2, 3.5);
      t(i > 1 ? 'MAX' : 'BRT', b(i).x + 11, b(i).y + 13.2, 3.5);
    }
    t('PFD/ND', X(69), 77.6, 3.5);
    t('XFR', X(69), 81.2, 3.3);
    hole(f.x, f.y, 8.6);
    t('CONSOLE/FLOOR', X(68), 112.4, 3.4);
    ['BRT', 'DIM', 'OFF'].forEach((q, i) => t(q, f.x + 10.6, f.y - 7 + i * 7, 3.3, 'left'));
    // 창틀 쪽 손잡이 막대 밑 그늘은 입체 모형이 만든다. 나사 세 개
    for (const [x, y] of [
      [62, 213],
      [393, 213],
      [448, 235],
    ])
      sc(X(x), y, 3.4, '#5d7684');
    g.beginPath();
    g.strokeStyle = dk;
    // 데이터링크 화면 판
    const dx = s === 'L' ? 468 + 54 : 768 + 62;
    rr(g, dx - 55, 313 - 42, 110, 84, 3);
    seam(() => rr(g, dx - 55, 313 - 42, 110, 84, 3), '#597a8c');
    for (const a of [-1, 1]) {
      for (const e of [-1, 1]) {
        g.fillStyle = dk;
        g.fillRect(dx + a * 50 - 4.6, 313 + e * 37 - 4.6, 9.2, 9.2);
        sc(dx + a * 50, 313 + e * 37, 3);
      }
      for (const y of [-31, -11, 6, 17.5, 28.5]) ln('#34505f', 0.7, [dx + a * 34, 313 + y], [dx + a * 51, 313 + y]);
    }
    // TERR ON ND
    const q = C['terr' + s];
    t('TERR ON ND', q.x, q.y - 12.4, 4.1);
  }
  const L0 = 468,
    R0 = 768;
  /* 왼쪽 기둥 */
  const w = '#eef1f1';
  // ISIS 틀
  seam(() => octP(g, L0 + 52, 101, 67, 75, 10), '#3f5866');
  g.fillStyle = '#0a0d0f';
  rr(g, L0 + 61, 113, 50, 52, 2);
  g.fill();
  t('ATT', L0 + 66, 170, 3, 'right', w);
  t('BARO', L0 + 101, 171.6, 3, 'right', w);
  // 빈 자리(예비 계기가 들어갔던 움푹한 곳)
  const gr = g.createLinearGradient(0, 184, 0, 266);
  gr.addColorStop(0, '#39505c');
  gr.addColorStop(0.16, '#56717f');
  gr.addColorStop(1, '#5a7888');
  seam(() => octP(g, L0 + 51, 184, 66, 80, 10), gr);
  octP(g, L0 + 51, 184, 66, 80, 10);
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(16,26,32,.55)';
  g.lineWidth = 7;
  g.shadowColor = '#16222a';
  g.shadowBlur = 5 * PW.main.s;
  octP(g, L0 + 50, 182, 69, 84, 10);
  g.stroke();
  g.restore();
  // TERR ON ND 판
  seam(
    poly([
      [L0 + 7, 158],
      [L0 + 46, 158],
      [L0 + 46, 216],
      [L0 + 17, 216],
      [L0 + 14, 213],
      [L0 + 14, 209],
      [L0 + 10, 208],
      [L0 + 7, 205],
      [L0 + 7, 158],
    ]),
    '#587684',
  );
  t('TERR ON ND', L0 + 26, 163, 4.1);
  sc(L0 + 12.5, 169);
  sc(L0 + 41, 210);
  /* 오른쪽 기둥 */
  seam(
    poly([
      [R0 + 4, 30],
      [R0 + 106, 30],
      [R0 + 106, 37],
      [R0 + 109, 41],
      [R0 + 116, 42],
      [R0 + 116, 147],
      [R0 + 110, 149],
      [R0 + 109, 156],
      [R0 + 84, 156],
      [R0 + 84, 106],
      [R0 + 78, 101],
      [R0 + 10, 101],
      [R0 + 4, 97],
      [R0 + 4, 30],
    ]),
    '#56707f',
  );
  sc(R0 + 11, 50);
  sc(R0 + 110, 64);
  sc(R0 + 90, 150);
  t('LDG GEAR', R0 + 45, 37.5, 4.4);
  t('AUTO BRK', R0 + 44, 66.6, 4.4);
  ln(ink, 1, [R0 + 8, 61], [R0 + 104, 61]);
  ln(ink, 1, [R0 + 78, 34], [R0 + 78, 58]);
  ln(ink, 1, [R0 + 78, 64], [R0 + 78, 94]);
  ln(ink, 1, [R0 + 12, 97], [R0 + 112, 97]);
  for (const [a, x] of [
    ['LO', 24],
    ['MED', 41],
    ['MAX', 65],
  ])
    t(a, R0 + x, 72.6, 3.5);
  glowOn(() => {
    g.lineWidth = 1.2;
    rr(g, R0 + 15, 75, 35, 18, 1.4);
    g.stroke();
    rr(g, R0 + 56, 75, 18, 18, 1.4);
    g.stroke();
  });
  hole(R0 + 95, 85, 8.6);
  t('A/SKID &', R0 + 95, 66.6, 3.9);
  t('N/W STRG', R0 + 95, 71, 3.9);
  t('ON', R0 + 106, 78, 3.5, 'left');
  t('OFF', R0 + 105, 92, 3.5, 'left');
  t('TERR ON ND', R0 + 99, 120.6, 4);
  // 시계 틀
  seam(() => octP(g, R0 + 5, 104, 76, 70, 11), '#4b6473');
  g.fillStyle = '#0a0d0f';
  rr(g, R0 + 20, 109, 44, 58, 3);
  g.fill();
  t('RST', R0 + 13, 113.6, 3.2, 'center', w);
  t('CHR', R0 + 71, 113.6, 3.2, 'center', w);
  t('DATE', R0 + 13, 148, 3, 'center', w);
  t('SET', R0 + 13, 134.6, 3, 'center', w);
  t('GPS INT SET', R0 + 71.6, 129.4, 2.2, 'center', w);
  t('RUN STP RST', R0 + 71.6, 148.2, 2.2, 'center', w);
  // 기어 레버 판
  seam(() => octP(g, R0 + 5, 181, 54, 85, 10), '#56707f');
  sc(R0 + 48, 189);
  sc(R0 + 12, 258);
  g.fillStyle = '#07090a';
  rr(g, R0 + 19, 202, 10, 60, 4);
  g.fill();
  t('UP', R0 + 43, 198.6, 4.6);
  t('DOWN', R0 + 43, 259.6, 4.4);
  g.strokeStyle = ink;
  g.lineWidth = 1.1;
  for (const [y0, y1] of [
    [221, 203],
    [226, 255],
  ]) {
    const d = Math.sign(y1 - y0),
      x = R0 + 43;
    g.beginPath();
    [
      [x - 1.6, y0],
      [x + 1.6, y0],
      [x + 1.6, y1 - d * 6],
      [x + 3.8, y1 - d * 6],
      [x, y1],
      [x - 3.8, y1 - d * 6],
      [x - 1.6, y1 - d * 6],
    ].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.closePath();
    g.stroke();
  }
  seam(() => octP(g, R0 + 64, 215, 50, 50, 12), '#587684');
}
/* 패널마다 덧그리는 선과 글자 */
const DECO = {
  ovhd(g) {
    const ln = (c, w, ...ps) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      ps.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.stroke();
    };
    g.save();
    for (const [x, y, a] of [
      [154, 320, 0.3],
      [386, 228, 1.4],
      [236, 372, 0.9],
      [411, 372, 2],
      [153, 449, 1.1],
      [271, 460, 0.5],
      [204, 530, 1.9],
      [436, 582, 0.7],
      [189, 620, 0.2],
      [184, 786, 1.2],
      [291, 688, 0.6],
      [448, 622, 2.2],
      [452, 745, 1.5],
      [100, 380, 0.4],
      [22, 493, 1.7],
      [88, 560, 0.9],
      [20, 720, 1.3],
      [68, 782, 0.5],
      [528, 448, 1.9],
      [571, 594, 0.6],
      [571, 782, 1.1],
    ]) {
      g.fillStyle = '#1b262d';
      g.beginPath();
      g.arc(x, y, 2.9, 0, 7);
      g.fill();
      g.fillStyle = '#56646d';
      g.beginPath();
      g.arc(x, y, 2.2, 0, 7);
      g.fill();
      ln('#10171b', 0.8, [x - Math.cos(a) * 2, y - Math.sin(a) * 2], [x + Math.cos(a) * 2, y + Math.sin(a) * 2]);
    }
    const N = '#7dea55',
      w = 1.25,
      I = COL.ink,
      t0 = (t, x, y, z = 4.1) => txt(g, t, x, y, z, I, 'center', 0),
      // 흰 테두리를 두른 이름표
      bx = (t, x, y, k = 4.1) => {
        t0(t, x, y, k);
        const q = g.measureText(t).width / 2 + 1.8;
        g.strokeStyle = I;
        g.lineWidth = 0.5;
        g.strokeRect(x - q, y - k * 0.74, q * 2, k * 1.48);
      },
      tri = (x, y, a) => {
        // a: 0 위, 1 오른쪽, 2 아래, 3 왼쪽
        g.save();
        g.translate(x, y);
        g.rotate((a * Math.PI) / 2);
        g.fillStyle = N;
        g.beginPath();
        g.moveTo(0, -2.9);
        g.lineTo(-2, 0.9);
        g.lineTo(2, 0.9);
        g.fill();
        g.restore();
      },
      go = (...q) => ln(N, w, ...q),
      wl = (...q) => ln(I, 0.7, ...q),
      // 버튼 이름 위를 덮는 초록 괄호
      cap = (x, y, h = 16) => go([x - h, y + 3], [x - h, y], [x + h, y], [x + h, y + 3]);
    // 왼쪽·오른쪽 큰 판의 구역 줄
    for (const y of [418, 484, 540, 586, 642, 694]) wl([10, y], [128, y]);
    for (const y of [502, 562, 620, 694]) wl([512, y], [630, y]);
    wl([71, 9], [71, 40]);
    wl([41, 444], [41, 480]);
    wl([87, 608], [87, 638]);
    wl([571, 434], [571, 496]);
    // ADIRS 선택기 위의 묶음 선과 이름
    wl([10, 89], [10, 85], [34, 85]);
    wl([68, 85], [85, 85], [85, 89]);
    t0('DISPLAY', 51, 85, 4.1);
    t0('DATA', 31, 92, 3.5);
    // 세 번째 오디오 패널의 PA
    t0('PA', 608.5, 67, 3.6);
    // 세 번째 RMP: 주파수 창 이름, SEL 자리, STBY NAV 줄, 전원 스위치 표시
    t0('ACTIVE', 538, 133, 3.2);
    t0('STBY/CRS', 604, 133, 3.2);
    g.fillStyle = '#10161a';
    g.beginPath();
    g.arc(540.5, 184, 4.2, 0, 7);
    g.fill();
    wl([516, 196], [540, 196]);
    wl([574, 196], [598, 196]);
    t0('STBY NAV', 557, 196, 3.2);
    t0('ON', 624, 195, 3.2);
    t0('OFF', 624, 222, 3.2);
    t0('RAIN RPLNT', 38, 727, 4.6);
    t0('WIPER', 94, 719, 4.6);
    t0('RAIN RPLNT', 602, 727, 4.6);
    t0('WIPER', 546, 719, 4.6);
    for (const [x, t] of [
      [539.5, 'MAN START'],
      [602.5, 'N1 MODE'],
    ]) {
      t0(t, x, 643, 4.1);
      wl([x - 24, 651], [x - 24, 643], [x - 15, 643]);
      wl([x + 15, 643], [x + 24, 643], [x + 24, 651]);
    }
    g.translate(138, 0);
    // 화재: 엔진과 APU 사이 세로줄
    for (const x of [144, 220]) wl([x, 52], [x, 142]);
    t0('ENG 1', 81, 62, 9);
    t0('APU', 181, 55, 8.4);
    t0('ENG 2', 284, 62, 9);
    t0('AGENT', 181, 133, 4.3);
    // 유압
    wl([8, 259], [171, 259]);
    wl([195, 259], [356, 259]);
    bx('GREEN', 78, 159);
    bx('BLUE', 182, 159);
    bx('YELLOW', 288, 159);
    for (const [x, y] of [
      [78, 211],
      [182, 211],
      [288, 211],
    ]) {
      go([x, y], [x, 166]);
      tri(x, 166, 0);
      cap(x, y);
    }
    go([78, 176], [174, 176]);
    g.strokeStyle = N;
    g.lineWidth = w;
    g.beginPath();
    g.arc(182, 176, 8, 0, Math.PI);
    g.stroke();
    go([190, 176], [224, 176]);
    go([248, 176], [288, 176]);
    go([228, 171], [225, 171], [225, 181], [228, 181]);
    go([244, 171], [247, 171], [247, 181], [244, 181]);
    t0('PTU', 236, 176.3, 4.4);
    tri(118, 176, 3);
    tri(207, 176, 3);
    tri(268, 176, 1);
    go([149, 196], [152, 196], [152, 206], [149, 206]);
    go([152, 201], [182, 201]);
    tri(168, 201, 1);
    tri(166, 201, 3);
    go([288, 184], [330, 184], [330, 209]);
    tri(312, 184, 1);
    tri(310, 184, 3);
    cap(330, 209, 15);
    // 연료
    bx('ENG 1', 76, 266);
    bx('APU', 128, 266);
    bx('ENG 2', 290, 266);
    go([76, 303], [76, 273]);
    go([290, 303], [290, 273]);
    go([128, 288], [128, 273]);
    [76, 128, 290].forEach((x) => tri(x, 273, 0));
    go([76, 288], [171, 288]);
    go([195, 288], [290, 288]);
    go([146, 288], [146, 303]);
    go([223, 288], [223, 303]);
    for (const [a, b] of [
      [49, 103],
      [263, 317],
    ])
      go([a, 306], [a, 303], [b, 303], [b, 306]);
    go([138, 306], [138, 303], [152, 303]);
    go([217, 303], [231, 303], [231, 306]);
    t0('L TK PUMPS', 76, 309);
    t0('CTR TK', 155, 309);
    t0('CTR TK', 213, 309);
    t0('R TK PUMPS', 290, 309);
    // 전기
    for (const [x, n, s] of [
      [78, 1, 1],
      [280, 2, -1],
    ]) {
      bx('DC BUS ' + n, x, 365);
      go([x, 370], [x, 402]);
      tri(x, 380, 2);
      tri(x, 384, 0);
      bx('AC BUS ' + n, x, 407);
      go([x, 412], [x, 447]);
      cap(x, 447, 14);
      go([x, 441], [179 - s * 12, 441]);
      go([x + s * 15, 407], [179 - s * 19, 407]);
      tri(179 - s * 21, 407, s > 0 ? 1 : 3);
      go([x - s * 12, 467], [x - s * 25, 467]);
    }
    bx('AC ESS BUS', 179, 407);
    // 배터리 버튼 두 개는 한 테두리 안에 붙어 있다
    g.strokeStyle = Q.pwr() ? '#ecc19a' : '#a5835f';
    g.lineWidth = 1.1;
    rr(g, 146, 374, 42.5, 22, 1.3);
    g.stroke();
    t0('BAT 1', 117, 367, 4.3);
    t0('1   BAT   2', 167, 367, 4.3);
    t0('BAT 2', 217, 367, 4.3);
    go([147, 468], [174, 468], [174, 455]);
    go([184, 455], [184, 468], [210, 468]);
    // 공기
    t0('PACK FLOW', 40, 499);
    for (const [x, t] of [
      [121, 'COCKPIT'],
      [177, 'FWD CABIN'],
      [234, 'AFT CABIN'],
    ]) {
      bx(t, x, 499);
      go([x, 536], [x, 546]);
      t0('COLD', x - 18.5, 537, 3.7);
      t0('HOT', x + 18, 537, 3.7);
    }
    go([78, 549], [78, 546], [280, 546], [280, 549]);
    bx('PACK 1', 78, 554);
    bx('PACK 2', 280, 554);
    go([78, 570], [78, 559]);
    go([280, 570], [280, 559]);
    go([78, 565], [225.6, 565]);
    go([232.4, 565], [280, 565]);
    // X BLEED 밸브 표시
    g.strokeStyle = N;
    g.lineWidth = w;
    g.beginPath();
    g.arc(229, 565, 3.4, 0, 7);
    g.stroke();
    go([131, 565], [131, 569]);
    go([178, 565], [178, 571]);
    tri(78, 560, 0);
    tri(280, 560, 0);
    for (const x of [78, 280]) {
      go([x - 20, 578], [x - 20, 570], [x + 20, 570], [x + 20, 578]);
    }
    go([107, 565], [107, 571]);
    tri(107, 569, 0);
    t0('START', 107, 577, 3.1);
    go([154, 565], [154, 571]);
    tri(154, 569, 0);
    t0('GND HP', 154, 578, 3.2);
    go([256, 565], [256, 571]);
    tri(256, 569, 0);
    t0('X BLEED', 229, 556, 4);
    // 맨 아래 판의 구역 줄
    wl([8, 680], [356, 680]);
    wl([206, 738], [356, 738]);
    for (const [x, a, b] of [
      [49, 626, 676],
      [80, 626, 676],
      [153, 615, 677],
      [209, 615, 677],
      [162, 684, 790],
      [202, 684, 790],
      [272, 742, 790],
    ])
      wl([x, a], [x, b]);
    t0('OVHD INTEG LT', 226, 695, 4);
    t0('OFF', 213, 725, 3.5);
    t0('BRT', 237, 725, 3.5);
    // 착륙 공항 표고 눈금
    ['AUTO', '-2', '0', '2', '4', '6', '8', '10', '12', '14'].forEach((t, i) => {
      const a = (i * 30 * Math.PI) / 180,
        p = (r) => [301 + Math.sin(a) * r, 655 - Math.cos(a) * r];
      wl(p(14), p(15.6));
      t0(t, p(18.8)[0], p(18.2)[1], 3.4);
    });
    t0('LDG ELEV', 301, 629, 4);
    g.restore();
  },
  glare(g) {
    const on = Q.pwr(),
      ink = on ? '#f3d3b4' : '#dcc9b6',
      t = (s, x, y, z = 4.6, al = 'center') => txt(g, s, x, y, z, ink, al),
      ring = (x, y, r, dk) => {
        g.save();
        if (on) ((g.shadowColor = '#ff9a3c'), (g.shadowBlur = 1.6 * PW.glare.s));
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fillStyle = dk ? '#0b0e10' : '#8d979b';
        g.fill();
        g.strokeStyle = on ? '#ecc19a' : '#a5835f';
        g.lineWidth = 1.7;
        g.stroke();
        g.restore();
      },
      around = (x, y, r, L) => {
        g.strokeStyle = ink;
        g.lineWidth = 0.9;
        for (const [s, a, al = 'center', dx = 0, dy = 0] of L) {
          const q = (a * Math.PI) / 180,
            X = Math.sin(q),
            Y = -Math.cos(q);
          g.beginPath();
          g.moveTo(x + X * r, y + Y * r);
          g.lineTo(x + X * (r + 2.6), y + Y * (r + 2.6));
          g.stroke();
          t(s, x + X * (r + 4.4) + dx, y + Y * (r + 4.8) + dy, 4.6, al);
        }
      };
    for (const k of ['L', 'R']) {
      const m = C['ndm' + k],
        r = C['ndr' + k],
        b = C['baro' + k];
      ring(m.x, m.y, 18.6);
      around(m.x, m.y, 18.6, [
        ['LS', -90, 'right'],
        ['VOR', -45, 'right', 1.5],
        ['NAV', 0],
        ['ARC', 45, 'left', -1.5],
        ['PLAN', 90, 'left'],
      ]);
      // ROSE 세 자리를 묶는 활
      g.lineWidth = 0.9;
      for (const [a0, a1] of [
        [-176, -143],
        [-112, -88],
      ]) {
        g.beginPath();
        g.arc(m.x, m.y, 33.5, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180);
        g.stroke();
      }
      t('ROSE', m.x - 23, m.y - 24.5, 4.4);
      ring(r.x, r.y, 18.6);
      around(r.x, r.y, 18.6, [
        ['10', -90, 'right'],
        ['20', -45, 'right', 1.5],
        ['40', 0],
        ['80', 45, 'left', -1.5],
        ['160', 90, 'left'],
        ['320', 135, 'left', -2, 1],
      ]);
      for (const i of [0, 1]) {
        const a = C['av' + k + i];
        g.strokeStyle = ink;
        g.lineWidth = 1.2;
        g.fillStyle = '#20272b';
        g.beginPath();
        g.arc(a.x, a.y, 8.6, 0, 7);
        g.fill();
        g.stroke();
        t(String(i + 1), a.x, a.y - 12);
        t('ADF', a.x - 12, a.y, 4.6, 'right');
        t('VOR', a.x + 12, a.y, 4.6, 'left');
        t('OFF', a.x, a.y + 13);
      }
      ring(b.x, b.y, 18, 1);
      t('in Hg', b.x - 13, b.y - 22, 4.4);
      t('hPa', b.x + 15, b.y - 22, 4.4);
      g.fillStyle = ink;
      g.fillRect(k === 'L' ? 77.4 : 776.4, 66, 1.6, 57);
    }
    for (const id of ['fspd', 'fhdg', 'falt', 'fvs']) ring(C[id].x, C[id].y, 18.6, id === 'falt');
    g.fillStyle = ink;
    for (const x of [393.4, 466.4]) g.fillRect(x, 50, 1.8, 72);
    t('SPD', 253, 73);
    t('MACH', 253, 79);
    t('HDG', 415, 52, 4.4, 'right');
    t('TRK', 415, 58, 4.4, 'right');
    t('V/S', 445, 52, 4.4, 'left');
    t('FPA', 445, 58, 4.4, 'left');
    t('METRIC', 536, 73);
    t('ALT', 536, 79);
    around(498, 76, 18.6, [
      ['100', -38, 'center', -1],
      ['1000', 38, 'center', 2],
    ]);
    t('UP', 577, 51);
    t('DN', 577, 98);
    ['PUSH', 'TO', 'LEVEL', 'OFF'].forEach((s, i) => t(s, 608, 68 + i * 5.4, 4.2));
    // 오르내림 방향을 알리는 활 화살표
    g.strokeStyle = g.fillStyle = ink;
    g.lineWidth = 1;
    for (const d of [-1, 1]) {
      g.beginPath();
      g.arc(577, 76, 23, Math.PI + d * 0.18, Math.PI + d * 1.05, d < 0);
      g.stroke();
      const a = Math.PI + d * 1.05,
        ex = 577 + Math.cos(a) * 23,
        ey = 76 + Math.sin(a) * 23;
      g.beginPath();
      g.moveTo(ex + 5, ey - d * 1.6);
      g.lineTo(ex - 1.5, ey - 2.6);
      g.lineTo(ex + 0.5, ey + 3.4);
      g.fill();
    }
  },
  glareL: (g) => wing(g, 1),
  glareR: (g) => wing(g, -1),
  main: (g, p) => mainDeco(g, p),
  rear(g, p) {
    for (const m of p.mods)
      [...(m.rows || '')].forEach((r, j) => {
        for (const x of [m.x + 14, m.x + m.w - 12]) txt(g, r, x, m.y + 32 + j * 35, 6);
        g.strokeStyle = COL.line;
        g.lineWidth = 0.5;
        g.beginPath();
        g.moveTo(m.x + 24, m.y + 32 + j * 35 + 17);
        g.lineTo(m.x + m.w - 24, m.y + 32 + j * 35 + 17);
        g.stroke();
      });
  },
  aft(g, p) {
    const ik = Q.pwr() ? '#f3d3b4' : '#dcc9b6', // 뒤에서 빛나는 글자
      ln = (c, w, ...q) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        q.forEach((e, i) => (i ? g.lineTo(...e) : g.moveTo(...e)));
        g.stroke();
      },
      // 글자 양옆으로 줄을 긋고 끝을 아래로 꺾는다
      brk = (t, x0, x1, y, z, c = COL.ink, d = 3) => {
        txt(g, t, (x0 + x1) / 2, y, z, c, 'center', 1, x1 - x0 + 5);
        const w = g.measureText(t).width / 2 + 2,
          m = (x0 + x1) / 2;
        if (m - w > x0) ln(c, 0.55, [x0, y + d], [x0, y], [m - w, y]);
        if (m + w < x1) ln(c, 0.55, [x1, y + d], [x1, y], [m + w, y]);
      },
      scr = (x, y) => {
        g.fillStyle = '#0a0f12';
        g.beginPath();
        g.arc(x, y, 3.1, 0, 7);
        g.fill();
        g.fillStyle = '#4c5b64';
        g.beginPath();
        g.arc(x, y, 2.3, 0, 7);
        g.fill();
        ln('#0c1215', 0.9, [x - 0.5, y - 2.1], [x + 0.5, y + 2.1]);
      };
    let i = 0;
    for (const r in CBS) {
      const q = CBS[r],
        m = p.mods.find((e) => e.cbr === r),
        y = m.y + 47,
        X = (n) => m.x + cbX(r, n),
        ends =
          r === 'HA'
            ? [
                [X(1) - 16, X(12) + 16],
                [X(14) - 16, X(14) + 16],
              ]
            : [[X(1) - 14, X(14) + 17]];
      // 차단기가 박힌 깊은 홈: 위쪽은 그늘, 아래쪽 모서리는 밝다
      for (const [a, b] of ends) {
        const gr = g.createLinearGradient(0, y - 10, 0, y + 10);
        gr.addColorStop(0, '#0b1218');
        gr.addColorStop(0.5, '#172531');
        gr.addColorStop(1, '#22374a');
        rr(g, a, y - 10.5, b - a, 21, 1.4);
        g.fillStyle = gr;
        g.fill();
        ln('#0a1116', 0.8, [a, y + 10], [a, y - 10.5], [b, y - 10.5]);
        ln('#5d7e93', 0.6, [a + 1, y + 10.6], [b, y + 10.6], [b, y - 9]);
      }
      txt(g, r, m.x + (r === 'HA' ? 5 : 5), y, 6);
      txt(g, r, m.x + m.w - 5, y, 6);
      for (const [n, l] of q.c) {
        // 홈 위쪽의 작은 파임
        g.fillStyle = '#05080a';
        rr(g, X(n) - 1.6, y - 11.6, 3.2, 3, 0.8);
        g.fill();
        l && label(g, l, X(n), y - 11.4, 3.9, 23.4);
      }
      for (const [t, a, b, k] of q.s) {
        const yy = y - 13.4 - k * 4.37;
        brk(t, X(a) - 9, X(b) + 9, yy, 3.9, COL.ink, 1.8);
      }
      for (const [t, a, b] of q.g) brk(t, X(a) - 10.5, X(b) + 10.5, y - 30.5 - (r === 'G' ? 1 : 0), 5.6, COL.ink, 3);
      i++;
    }
    for (let n = 1; n <= 14; n++) txt(g, String(n), 138 + cbX('A', n), 535, 6);
    for (const [x, y] of [
      [250, 544],
      [390, 544],
    ])
      scr(x, y);
    // 맨 위의 붉은 경고 띠
    rr(g, 262, 7, 116, 8.6, 3);
    g.fillStyle = '#8f1d17';
    g.fill();
    txt(g, 'HIGH VOLTAGE INSIDE', 320, 11.6, 5.4, '#d8d3cf');
    // 정비용 판
    brk('OXYGEN', 515, 545, 37, 4.8);
    txt(g, 'HEAD SET', 592, 16, 3.6);
    txt(g, 'CVR', 592, 11.5, 3.6);
    for (const [r, c] of [
      [6, '#0a0d0f'],
      [4.6, '#9aa4a8'],
      [2.4, '#0a0d0f'],
    ]) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(614, 15, r, 0, 7);
      g.fill();
    }
    brk('HYD', 514, 630, 100, 5.2);
    txt(g, 'LEAK MEASUREMENT VALVES', 589, 109, 3.4, COL.ink, 'center', 1, 72);
    brk('APU', 514, 570, 174, 5.2);
    txt(g, 'AUTO EXTING', 545, 181, 3.4);
    brk('ENG', 579, 628, 174, 5.2);
    txt(g, 'FADEC GND PWR', 603, 181, 3.4);
    ln(COL.ink, 0.6, [574, 170], [574, 218]);
    // 구조 신호기와 문 제어판
    {
      const x = 4,
        y = 30;
      brk('ELT', x + 14, x + 116, y + 13, 5.4, ik, 5);
      rr(g, x + 56, y + 40, 18, 8, 1);
      g.fillStyle = '#07090a';
      g.fill();
      ln('#33424c', 0.7, [x + 60, y + 44], [x + 70, y + 44]);
      txt(g, 'TEST/RESET', x + 100, y + 60, 3.9, ik);
      txt(g, 'CKPT DOOR CONT', 69, 116, 5.2);
      ['TOP', 'MID', 'BOT'].forEach((t, k) => txt(g, t, 46, 136 + k * 20, 4));
      txt(g, 'STRIKE', 30, 126, 4);
      txt(g, 'CHAN', 108, 126, 4);
      [1, 2].forEach((t) => txt(g, String(t), 95, 116 + t * 20, 4));
      for (const [a, b] of [
        [69, 138],
        [69, 158],
        [108, 176],
      ]) {
        // 손가락 크기의 빈 구멍
        const gr = g.createRadialGradient(a, b + 1, 1, a, b, 5);
        gr.addColorStop(0, '#0a0e11');
        gr.addColorStop(0.7, '#141d23');
        gr.addColorStop(1, '#4b6678');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(a, b, 5, 0, 7);
        g.fill();
      }
    }
    // 독서등 노브 둘레의 주황 글자와 화살표
    for (const id of ['readL', 'readR']) {
      const { x, y, r } = C[id],
        R = r + 4;
      g.strokeStyle = ik;
      g.lineWidth = 0.9;
      g.beginPath();
      g.arc(x, y, R, Math.PI * 0.8, Math.PI * 1.9);
      g.stroke();
      g.fillStyle = ik;
      const a = Math.PI * 1.9,
        ax = x + Math.cos(a) * R,
        ay = y + Math.sin(a) * R;
      g.beginPath();
      g.moveTo(ax - 2.6, ay - 1);
      g.lineTo(ax + 2.6, ay - 1.4);
      g.lineTo(ax + 1, ay + 4.4);
      g.fill();
      txt(g, 'READING LT', x - 1, y - 24, 4.4, ik, 'center', 1, 44);
      txt(g, 'BRT', x + 15, y - 17, 4.2, ik);
      txt(g, 'OFF', x - 6, y + 21, 4.2, ik);
    }
    // 데이터 넣기 판과 덮개
    txt(g, 'DATA LOADING', 571, 350, 6);
    scr(540, 322);
    scr(602, 378);
    txt(g, 'DATA LOADING', 590, 580, 4.6);
    txt(g, 'SELECTOR', 590, 586.5, 4.6);
    brk('SYS', 590 - 30, 590 + 30, 595, 3.8, COL.ink, 2);
    // 천장등 둘레의 넓은 홈
    {
      const gr = g.createRadialGradient(320, 592, 26, 320, 588, 40);
      gr.addColorStop(0, '#1a2b36');
      gr.addColorStop(0.72, '#31505f');
      gr.addColorStop(0.9, '#5a8097');
      gr.addColorStop(1, '#0b1116');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(320, 592, 39, 0, 7);
      g.fill();
    }
    txt(g, 'TOILET', C.toilet.x, C.toilet.y - 15, 4.6, ik);
    {
      const { x, y } = C.audsw;
      g.strokeStyle = ik;
      g.lineWidth = 0.9;
      g.strokeRect(x - 38, y - 42, 76, 72);
      txt(g, 'AUDIO SWITCHING', x, y - 35, 6, ik, 'center', 1, 71);
      txt(g, 'NORM', x, y - 25, 4.4, ik);
      [-1, 0, 1].forEach((d) => {
        const a = d * 0.785;
        ln(ik, 1.2, [x + Math.sin(a) * 14, y - Math.cos(a) * 14], [x + Math.sin(a) * 18, y - Math.cos(a) * 18]);
      });
      txt(g, 'CAPT', x - 23, y - 19, 4.4, ik);
      txt(g, '3', x - 23, y - 14, 4.4, ik);
      txt(g, 'F/O', x + 23, y - 19, 4.4, ik);
      txt(g, '3', x + 23, y - 14, 4.4, ik);
    }
  },
  pedF: (g, p) => pedFDeco(g, p),
  pedA: (g, p) => pedADeco(g, p),
  conL(g, p) {
    // 가죽 윗면이 그대로 보이게 비우고 조향 핸들 둘레의 주황 눈금만 그린다
    g.clearRect(0, 0, p.w, p.h);
    const c = p.cs.find((q) => /^tiller/.test(q.id)),
      on = Q.pwr() ? '#f4a252' : '#94795c';
    g.fillStyle = '#141a20';
    g.beginPath();
    g.arc(c.x, c.y, 39, 0, 7);
    g.fill();
    g.strokeStyle = '#4b5a68';
    g.lineWidth = 1.2;
    g.stroke();
    g.strokeStyle = on;
    for (let i = -8; i <= 8; i++) {
      const a = (i * 15 * Math.PI) / 180,
        r = i % 2 ? 31.5 : 29.5;
      g.lineWidth = i ? 0.9 : 1.8;
      g.beginPath();
      g.moveTo(c.x + Math.sin(a) * r, c.y - Math.cos(a) * r);
      g.lineTo(c.x + Math.sin(a) * 34.5, c.y - Math.cos(a) * 34.5);
      g.stroke();
    }
    [-60, 60].forEach((d) => txt(g, '60', c.x + Math.sin(d / 57.3) * 26, c.y - Math.cos(d / 57.3) * 26, 4.4, on));
  },
  conR(g, p) {
    DECO.conL(g, p);
  },
  rudL(g, p) {
    g.clearRect(0, 0, p.w, p.h); // 판이 없고 페달만 서 있다
  },
  rudR(g, p) {
    DECO.rudL(g, p);
  },
};
/* 페데스탈 그림에 쓰는 붓 모음. 자리는 모두 패널 기준 mm */
function pedKit(g, p) {
  const on = Q.pwr(),
    ink = on ? '#f3d3b4' : '#dcc9b6',
    ring = on ? '#ecc19a' : '#a5835f',
    dk = '#131c21',
    K = {
      ink,
      t: (s, x, y, z = 3, al = 'center', c = ink) => txt(g, s, x, y, z, c, al),
      ln: (c, w, ...ps) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        ps.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
        g.stroke();
      },
      // 호박색으로 새는 둥근 테
      hole: (x, y, r, fill = '#0b0e10') => {
        g.save();
        if (on) ((g.shadowColor = '#ff9a3c'), (g.shadowBlur = 1.4 * PW[p.id].s));
        g.strokeStyle = ring;
        g.fillStyle = fill;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        g.lineWidth = 1.2;
        g.stroke();
        g.restore();
      },
      scr: (x, y, r = 2.3) => {
        g.fillStyle = dk;
        g.beginPath();
        g.arc(x, y, r + 0.9, 0, 7);
        g.fill();
        g.fillStyle = '#66757d';
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        K.ln('#1b2226', 0.6, [x - r * 0.6, y - r * 0.5], [x + r * 0.6, y + r * 0.5]);
      },
      // 판 한 장: 어두운 틈, 위쪽 밝은 모서리. cut은 모서리를 따낸 크기
      plate: (x, y, w, h, cut = 0, fill = COL.mod) => {
        octP(g, x + 0.5, y + 0.5, w - 1, h - 1, cut || 1.2);
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = dk;
        g.lineWidth = 1.1;
        g.stroke();
        octP(g, x + 1.5, y + 1.5, w - 3, h - 3, cut || 1);
        g.strokeStyle = '#6d8b9b';
        g.lineWidth = 0.5;
        g.stroke();
      },
      four: (x, y, w, h, d = 5) =>
        [
          [x + d, y + d],
          [x + w - d, y + d],
          [x + d, y + h - d],
          [x + w - d, y + h - d],
        ].forEach((q) => K.scr(...q)),
      // 둥근 눈금. a0~a1은 12시에서 시계 방향 각도
      arc: (x, y, r, a0, a1, n, L = 1.8) => {
        for (let i = 0; i <= n; i++) {
          const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
          K.ln(
            ink,
            0.45,
            [x + Math.sin(a) * r, y - Math.cos(a) * r],
            [x + Math.sin(a) * (r + L), y - Math.cos(a) * (r + L)],
          );
        }
      },
      slot: (x, y, w, h) => {
        rr(g, x - w / 2 - 1.2, y - 1.2, w + 2.4, h + 2.4, w / 2 + 1);
        g.fillStyle = '#2f434f';
        g.fill();
        rr(g, x - w / 2, y, w, h, w / 2);
        g.fillStyle = '#07090a';
        g.fill();
      },
    };
  return K;
}
function pedFDeco(g, p) {
  const { t, ln, hole, scr, plate, four, arc, ink } = pedKit(g, p);
  g.fillStyle = '#31454f';
  g.fillRect(0, 0, p.w, p.h);
  for (const ox of [2, 320]) {
    // MCDU: 아래쪽이 한 단 좁은 판
    g.beginPath();
    [
      [0.5, 0.5],
      [137.5, 0.5],
      [137.5, 104],
      [133, 109],
      [133, 231],
      [5, 231],
      [5, 109],
      [0.5, 104],
    ].forEach((q, i) => (i ? g.lineTo(ox + q[0], 2 + q[1]) : g.moveTo(ox + q[0], 2 + q[1])));
    g.closePath();
    g.fillStyle = COL.mod;
    g.fill();
    g.strokeStyle = '#131c21';
    g.lineWidth = 1.2;
    g.stroke();
    for (let i = 0; i < 5; i++) {
      rr(g, ox + 26 + i * 18.4, 9, 12.5, 4, 1);
      g.fillStyle = '#0b0f11';
      g.fill();
    }
    for (let i = 0; i < 6; i++)
      for (const e of [-1, 1]) {
        const x = ox + 69 + e * 54,
          y = 32 + i * 11.6;
        ln(ink, 0.6, [x, y], [x - e * 2.6, y], [x - e * 4.6, y - 2]);
      }
    [
      [5, 7],
      [133, 7],
      [10, 226],
      [128, 226],
    ].forEach((q) => scr(ox + q[0], q[1]));
    // 쪽 이름 키와 화살표를 두른 계단 모양 선
    ln(
      '#7b929e',
      0.6,
      [ox + 9.5, 110],
      [ox + 111, 110],
      [ox + 111, 136],
      [ox + 45, 136],
      [ox + 45, 172],
      [ox + 9.5, 172],
      [ox + 9.5, 110],
    );
    g.fillStyle = '#0d1113';
    g.fillRect(ox + 7.5, 176, 4.5, 44);
    g.fillRect(ox + 126, 146, 4.5, 74);
  }
  // 표시 전환
  plate(142, 2, 176, 54);
  four(142, 2, 176, 54, 5);
  t('SWITCHING', 230, 7, 3.6);
  ln(ink, 0.5, [152, 7], [215, 7]);
  ln(ink, 0.5, [245, 7], [308, 7]);
  ['ATT HDG', 'AIR DATA', 'EIS DMC', 'ECAM / ND'].forEach((s, i) => {
    const x = 166 + i * 42.7;
    t(s, x, 13.6, 3.2);
    hole(x, 38, 10.6);
    t('NORM', x, 19.3, 2.7);
    t('CAPT', x - 14.5, 27, 2.7);
    t('F/O', x + 14.5, 27, 2.7);
    arc(x, 38, 11.8, -45, 45, 2, 2);
  });
  // ECAM 조종 패널: 한 단 솟은 상자
  plate(142, 58, 176, 78);
  plate(145, 60.5, 170, 73, 3, '#587483');
  for (const [y, s] of [
    [79, 'UPPER DISPLAY'],
    [114, 'LOWER DISPLAY'],
  ]) {
    hole(166, y, 10.2);
    arc(166, y, 11.2, -135, 135, 10, 1.4);
    t(s, 167, y - 14.7, 2.7);
    t('OFF', 155.5, y + 12, 2.6);
    t('BRT', 176.5, y + 12, 2.6);
  }
  t('EMER CANC', 295.5, 71, 2.9);
  t('ECAM', 244, 71, 3.6);
  // 추력 레버 앞의 빈 덮개
  plate(142, 138, 176, 96);
  four(142, 138, 176, 96, 6);
}
function pedADeco(g, p) {
  const { t, ln, hole, scr, plate, four, arc, slot, ink } = pedKit(g, p);
  const R = (x, y, w, h, c) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
  g.fillStyle = '#31454f';
  g.fillRect(0, 0, p.w, p.h);
  for (const ox of [2, 320]) {
    const s = ox === 2 ? 'L' : 'R';
    // RMP
    plate(ox, 2, 138, 78, 4);
    t('ACTIVE', ox + 38.5, 9, 2.8);
    t('STBY/CRS', ox + 106.5, 9, 2.8);
    for (const x of [38.5, 106.5]) {
      rr(g, ox + x - 22.5, 11, 45, 14, 1);
      g.fillStyle = '#2a3b45';
      g.fill();
    }
    hole(ox + 98, 48, 13);
    g.fillStyle = '#10161a';
    g.beginPath();
    g.arc(ox + 38.5, 51, 4.2, 0, 7);
    g.fill();
    ln(ink, 0.5, [ox + 15, 61.5], [ox + 45, 61.5]);
    ln(ink, 0.5, [ox + 67, 61.5], [ox + 84, 61.5]);
    t('STBY NAV', ox + 56, 61.5, 2.8);
    t('ON', ox + 124, 50, 2.9);
    t('OFF', ox + 124, 77, 2.9);
    four(ox, 2, 138, 78, 6);
    // 오디오 패널: 앞이 솟은 상자
    plate(ox, 82, 138, 82, 4);
    plate(ox + 13, 84, 112, 29, 2, '#587483');
    plate(ox + 13, 138, 112, 18, 2, '#587483');
    t('INT', ox + 24, 116, 2.8);
    t('RAD', ox + 24, 136, 2.8);
    t('PA', ox + 91, 116.2, 2.8);
    t('PA', ox + 115, 120, 2.8);
    ['VOR1', 'VOR2', 'MKR', 'ILS', 'MLS', 'ADF1', 'ADF2'].forEach((k, i) => t(k, ox + 22 + i * 15.8, 159.5, 2.7));
    four(ox, 82, 138, 82, 6);
    void s;
  }
  // 조명
  plate(2, 166, 138, 46);
  four(2, 166, 138, 46, 5);
  for (const [x, a, b] of [
    [35, 'FLOOD LT', 'MAIN PNL'],
    [76, 'INTEG LT', 'MAIN PNL & PED'],
    [350, 'FLOOD LT', ''],
  ]) {
    if (x === 350) (plate(320, 166, 138, 46), four(320, 166, 138, 46, 5));
    t(a, x, 172, 3);
    b && t(b, x, 176.2, 2.5);
    hole(x, 193, 11);
    arc(x, 193, 12.2, -135, 135, 10, 1.4);
    t('OFF', x - 12.5, 205, 2.7);
    t('BRT', x + 12.5, 205, 2.7);
  }
  ln(ink, 0.6, [371, 171], [371, 207]);
  ln(ink, 0.6, [408, 171], [408, 207]);
  t('AIDS PRINT', 389, 177, 3);
  t('DFDR EVENT', 428, 177, 3);
  hole(389, 193, 9);
  hole(427, 193, 9);
  // 기상 레이더
  plate(2, 214, 138, 72);
  four(2, 214, 138, 72, 4.5);
  t('GAIN', 28, 219, 3);
  t('CAL', 28, 226.5, 2.5);
  arc(28, 241, 9.8, -140, 140, 14, 1.5);
  t('MIN', 17, 252.5, 2.5);
  t('MAX', 39, 252.5, 2.5);
  t('MULTISCAN', 58, 218, 2.6);
  t('MAN', 47.5, 225, 2.4);
  t('AUTO', 69, 225, 2.4);
  t('GCS', 87, 218, 2.6);
  t('OFF', 77.5, 225, 2.4);
  t('AUTO', 96.5, 225, 2.4);
  t('TILT', 112, 219, 3);
  arc(112, 241, 9.8, -120, 120, 12, 1.5);
  t('0', 112, 227, 2.6);
  t('UP', 126, 235, 2.6);
  t('15', 123.5, 250, 2.6);
  t('DN', 98, 235, 2.6);
  t('15', 100.5, 250, 2.6);
  t('SYS', 38, 259, 2.8);
  t('1', 28.5, 268, 3);
  t('2', 47.5, 268, 3);
  t('OFF', 38, 277.5, 2.5);
  arc(69, 260, 9.8, -67.5, 67.5, 3, 1.6);
  t('WX', 54.5, 255, 2.7);
  t('WX/T', 62, 246.5, 2.5);
  t('TURB', 76, 246.5, 2.5);
  t('MAP', 84.5, 255, 2.7);
  t('PWS', 100, 259, 2.8);
  t('OFF', 89.5, 268, 2.5);
  t('AUTO', 111.5, 268, 2.5);
  // ATC / TCAS
  plate(320, 214, 138, 72);
  four(320, 214, 138, 72, 4);
  for (const [y, b] of [
    [
      229,
      [
        ['STBY', -45],
        ['AUTO', 0],
        ['ON', 45],
      ],
    ],
    [
      249,
      [
        ['1', -22.5],
        ['2', 22.5],
      ],
    ],
    [
      269,
      [
        ['THRT', -67.5],
        ['ALL', -22.5],
        ['ABV', 22.5],
        ['BLW', 67.5],
      ],
    ],
  ])
    for (const [s, d] of b) {
      const a = (d * Math.PI) / 180,
        q = 8.2 + Math.abs(Math.sin(a)) * s.length * 0.6;
      t(s, 338 + Math.sin(a) * q, y - Math.cos(a) * 8.6, 2);
    }
  t('SYS', 338, 237.4, 2);
  R(397.5, 222, 41, 22, '#20303a');
  t('ATC', 418, 219, 3);
  t('IDENT', 446.5, 230.4, 2.4);
  hole(446.5, 239, 4.8);
  R(442.5, 250, 8, 5, '#1a2023');
  t('ATC FAIL', 446.5, 258, 2.1);
  arc(421, 266, 9.4, -45, 45, 2, 1.6);
  t('STBY', 408.5, 257, 2.5);
  t('TA', 421, 253.5, 2.5);
  t('TA/RA', 433.6, 257, 2.3);
  // 추력 레버 둘레. 레버 각도 1도가 2mm이고 IDLE(0)이 y 132에 온다
  plate(140, 2, 180, 210);
  R(184, 4, 92, 206, '#4f6c7c');
  const yel = '#f5cf3a',
    tri = (x, y, d, c = ink, r = 2.6) => {
      // d 쪽을 가리키는 세모
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x + d * r, y);
      g.lineTo(x - d * r, y - r);
      g.lineTo(x - d * r, y + r);
      g.fill();
    };
  for (const d of [-1, 1]) {
    const X = (q) => 230 + d * q;
    slot(X(79), 9, 19, 196);
    // 피치 트림 눈금: 바깥쪽 CG, 안쪽 UP/DN, 초록 이륙 구간
    R(Math.min(X(46.5), X(67.5)), 4, 21, 206, '#1d262b');
    R(Math.min(X(48.2), X(50.6)), 64, 2.4, 105, '#39c25a');
    ln(ink, 0.6, [X(51.4), 38], [X(51.4), 181]);
    [
      ['4', 44],
      ['3', 58.5],
      ['2', 76],
      ['1', 98],
      ['0', 118],
      ['1', 139.5],
      ['2', 161.5],
      ['3', 176.5],
    ].forEach(([s, y], i) => {
      ln(ink, 0.7, [X(51.4), y], [X(53.4), y]);
      t(s, X(55.4), y - (i === 4 ? 0 : 1.2), 2.9);
      i !== 4 && t(i < 4 ? 'UP' : 'DN', X(55.2), y + 2.3, 2.2);
    });
    ln(ink, 0.6, [X(51.4), 64], [X(58.6), 64], [X(58.6), 169], [X(51.4), 169]);
    [
      ['17', 64, '10.5'],
      ['20', 85],
      ['25', 106],
      ['30', 127],
      ['35', 148],
      ['40', 169, 0, '43'],
    ].forEach(([s, y, a, b]) => {
      ln(ink, 0.7, [X(58.6), y], [X(60), y]);
      t('CG', X(63.2), y - (a ? 6 : 3.1), 2.3);
      a && t(a, X(63.2), y - 3, 2.3);
      t(s, X(63), y, 2.6);
      b && t(b, X(63), y + 3.1, 2.4);
    });
    // 레버 자리 이름
    for (const [y, a, b] of [
      [42, 'TO', 'GA'],
      [62, 'FLX', 'MCT'],
      [82, 'CL'],
    ]) {
      t(a, X(39.6), b ? y - 1.7 : y, 3);
      b && t(b, X(39.6), y + 1.7, 3);
      tri(X(32.8), y, -d);
    }
    ln(ink, 0.7, [X(34.6), 82], [X(34.6), 132], [X(29.6), 132]);
    [...'A/THR'].forEach((s, i) => t(s, X(39.4), 93 + i * 6.6, 4.4));
    t('0', X(38), 132, 3.2);
    tri(X(43.2), 132, d, ink, 2.9);
    // 역추력 구간: 빗금은 글자를 피해 양옆에만 긋는다
    g.save();
    g.beginPath();
    g.rect(Math.min(X(34.6), X(43)), 138, 8.4, 36);
    g.clip();
    for (let i = 0; i < 12; i++) ln(yel, 0.6, [X(43.5), 136 + i * 3.6], [X(34), 128 + i * 3.6]);
    g.restore();
    R(X(38.4) - 2.3, 143.5, 4.6, 21, '#4f6c7c');
    [...'REV'].forEach((s, i) => t(s, X(38.4), 147.5 + i * 6.5, 4.6, 'center', yel));
    ln(yel, 0.8, [X(34.6), 145], [X(34.6), 172]);
    tri(X(32.8), 172, -d, yel);
    t('FULL', X(37.5), 179.5, 3.2, 'center', yel);
    // 레버가 지나가는 홈
    rr(g, X(17.75) - 10, 31, 20, 172, 2);
    g.fillStyle = '#131a1f';
    g.fill();
    g.strokeStyle = '#86a2b0';
    g.lineWidth = 0.6;
    g.stroke();
    R(X(17.75) - 8.2, 33, 16.4, 167, '#232e35');
  }
  // 가운데 눈금: REV FULL이 0, CL이 45
  for (let a = 0; a <= 45; a++) {
    const y = 172 - a * 2,
      w = a % 5 ? 1.5 : 2.3;
    for (const e of [-1, 1]) ln(ink, a % 5 ? 0.35 : 0.5, [230 + e * 6.2, y], [230 + e * (6.2 - w), y]);
    a % 5 || t(String(a), 230, y, 3.1);
  }
  // 엔진 시동
  plate(184, 214, 92, 72);
  four(184, 214, 92, 72, 4.5);
  for (const [x, n, e] of [
    [208, 1, -1],
    [252, 2, 1],
  ]) {
    hole(x, 239, 8.4);
    t('ON', x + e * 14, 231, 3);
    t('OFF', x + e * 14, 247, 3);
    t(String(n), x + e * 7.5, 281.2, 3.4);
    R(x + e * 7.5 - 9.5, 258.5, 19, 19, '#26363f');
  }
  t('ENG', 230, 224, 3.4);
  t('MODE', 230, 241.5, 2.7);
  t('NORM', 230, 246, 2.7);
  t('CRANK', 217, 256, 2.6);
  t('IGN', 242.5, 253.6, 2.5);
  t('START', 244.5, 256.9, 2.5);
  arc(230, 267, 11.5, -45, 45, 2, 1.5);
  // 옆 기둥의 좁은 덮개
  for (const x of [140, 276]) {
    plate(x, 214, 44, 72);
    scr(x + 22, 221);
    scr(x + 22, 279);
  }
  // 스피드 브레이크
  plate(53, 289, 129, 89);
  four(53, 289, 129, 89, 6);
  t('SPEED', 99, 327, 6);
  t('BRAKE', 99, 334.5, 6);
  slot(155, 301, 10, 70);
  g.strokeStyle = ink;
  g.lineWidth = 0.6;
  g.strokeRect(133.5, 291.5, 43, 5.6);
  t('GND SPLRS ARMED', 155, 294.5, 3.6, 'center', ink);
  for (const e of [-1, 1]) {
    const X = (q) => 155 + e * q;
    ln(ink, 0.6, [X(8.5), 297], [X(8.5), 363]);
    for (const y of [307, 320.5, 334, 348.5, 363])
      ln(ink, 0.6, [X(8.5), y], [X(y === 320.5 || y === 348.5 ? 10.5 : 12), y]);
    t('RET', X(17.5), 307, 3.8);
    t('1/2', X(17.5), 334, 3.8);
    t('FULL', X(18), 363, 3.8);
  }
  // 플랩: 위로 볼록한 눈금판(입체는 pedExtra의 arch)
  plate(278, 289, 129, 89);
  four(278, 289, 129, 89, 6);
  R(284.5, 298, 39, 76, '#4a6473');
  slot(304, 299, 9, 74);
  for (const e of [-1, 1]) {
    const X = (q) => 304 + e * q;
    ln(ink, 0.9, [X(7), 300], [X(7), 365]);
    [
      ['0', 300],
      ['1', 311],
      ['2', 326],
      ['3', 344],
      ['FULL', 365],
    ].forEach(([s, y]) => {
      ln(ink, 0.9, [X(7), y], [X(10), y]);
      t(s, X(14), y, s.length > 1 ? 3.1 : 4);
    });
  }
  t('FLAPS', 362, 331, 6);
  // 가운데 줄: 러더 트림, 주차 브레이크
  plate(184, 289, 92, 203);
  [
    [190, 295],
    [230, 293.5],
    [270, 295],
    [201, 404],
    [255, 404],
    [190, 485],
    [221, 488],
    [270, 485],
  ].forEach((q) => scr(...q));
  for (const y of [341, 397, 433]) ln(ink, 0.7, [187, y], [273, y]);
  R(194, 344.5, 36, 17, '#223039');
  t('+ -', 190, 350.5, 2.8);
  t('20°', 190, 355.5, 2.8);
  t('RUD TRIM', 250, 344.6, 3.8);
  t('NOSE', 236, 349.5, 3);
  t('L', 236, 353.5, 3);
  t('NOSE', 264, 349.5, 3);
  t('R', 264, 353.5, 3);
  t('RESET', 212, 370.5, 3.4);
  hole(212, 382, 8.2);
  t('PARKING BRK', 207, 437.5, 4.2);
  t('PULL & TURN', 209, 444, 3.2);
  t('OFF', 249, 441, 3.4);
  t('ON', 269, 468, 3.4);
  // 조종실 문
  plate(53, 380, 129, 54);
  [
    [60, 385],
    [172, 385],
    [60, 428],
    [132, 430],
    [176, 412],
  ].forEach((q) => scr(...q));
  t('COCKPIT DOOR', 106, 384.5, 4.6);
  hole(73, 413, 0.1);
  R(63.5, 403.5, 19, 19, '#26363f');
  t('UNLOCK', 111, 403, 3.4, 'left');
  t('NORM', 111, 412, 3.4, 'left');
  t('LOCK', 111, 421, 3.4, 'left');
  t('VIDEO', 141, 400.5, 3.4);
  hole(141, 413, 8.2);
  // 빈 덮개 두 장
  for (const [y, h] of [
    [436, 65],
    [503, 65],
  ]) {
    plate(53, y, 129, h);
    four(53, y, 129, h, 7);
  }
  // 프린터
  plate(278, 380, 129, 188);
  [
    [284, 426],
    [401, 426],
    [284, 541],
    [401, 541],
  ].forEach((q) => scr(...q));
  ln('#22323c', 1, [279, 436], [406, 436]);
  // 바퀴 수동 내리기
  plate(184, 493, 92, 75);
  [
    [203, 499],
    [257, 499],
    [203, 561],
    [257, 561],
  ].forEach((q) => scr(...q));
  for (const e of [-1, 1]) {
    const x = 230 + e * 36;
    [...'GEAR'].forEach((c, i) => t(c, x, 516 + i * 4.6, 4.2));
    g.strokeStyle = ink;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(230, 527, 30, e < 0 ? Math.PI * 0.9 : -Math.PI * 0.1, e < 0 ? Math.PI * 1.13 : Math.PI * 0.13);
    g.stroke();
    const a = e < 0 ? Math.PI * 1.15 : Math.PI * 0.15,
      ax = 230 + Math.cos(a) * 30,
      ay = 527 + Math.sin(a) * 30;
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(ax - e * 0.6, ay + e * 2.4);
    g.lineTo(ax - 2.2, ay - e * 1.4);
    g.lineTo(ax + 2.2, ay - e * 1.4);
    g.fill();
  }
  R(49, 569, 362, 31, '#1c262c');
}
/* ── 입체 버튼 합치기 ── */
function mergedButtons(p) {
  const { s, cv } = PW[p.id],
    pos = [],
    uv = [],
    nor = [],
    HP = cv.height,
    WP = cv.width;
  const U = (x, y) => [(x * s) / WP, 1 - (y * s) / HP],
    pal = (i) => [(i * 20 + 10) / WP, 4 / HP];
  const X = (x) => (x - p.w / 2) / 1000,
    Y = (y) => (p.h / 2 - y) / 1000;
  const tri = (a, b, c, ua, ub, uc, n) => {
    pos.push(...a, ...b, ...c);
    uv.push(...ua, ...ub, ...uc);
    nor.push(...n, ...n, ...n);
  };
  const quad = (a, b, c, d, ua, ub, uc, ud, n) => {
    tri(a, b, c, ua, ub, uc, n);
    tri(a, c, d, ua, uc, ud, n);
  };
  const box = (x, y, w, h, z0, z1, side, top, ch = 0) => {
    if (ch) {
      // 모서리를 비스듬히 깎아 빛을 받게 한다
      const a = [X(x - w / 2), X(x + w / 2), Y(y + h / 2), Y(y - h / 2)],
        k = ch / 1000,
        q = pal(side),
        lo = (z1 - ch) / 1000,
        hi = z1 / 1000,
        P4 = [
          [0, 2, 1, 2, 0, -1],
          [1, 3, 0, 3, 0, 1],
          [1, 2, 1, 3, 1, 0],
          [0, 3, 0, 2, -1, 0],
        ],
        inn = (i, j) => [a[i] + (i ? -k : k), a[j] + (j === 2 ? k : -k), hi];
      for (const [i, j, m, n, nx, ny] of P4)
        quad([a[i], a[j], lo], [a[m], a[n], lo], inn(m, n), inn(i, j), q, q, q, q, [nx * 0.7, ny * 0.7, 0.7]);
      box(x, y, w, h, z0, z1 - ch, side, side);
      box(x, y, w - ch * 2, h - ch * 2, z1 - ch, z1, side);
      return;
    }
    const x0 = X(x - w / 2),
      x1 = X(x + w / 2),
      y0 = Y(y + h / 2),
      y1 = Y(y - h / 2),
      z = z1 / 1000,
      b = z0 / 1000,
      q = pal(side);
    const t =
      top !== undefined
        ? [pal(top), pal(top), pal(top), pal(top)]
        : [U(x - w / 2, y + h / 2), U(x + w / 2, y + h / 2), U(x + w / 2, y - h / 2), U(x - w / 2, y - h / 2)];
    quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], ...t, [0, 0, 1]);
    quad([x0, y0, b], [x1, y0, b], [x1, y0, z], [x0, y0, z], q, q, q, q, [0, -1, 0]);
    quad([x1, y1, b], [x0, y1, b], [x0, y1, z], [x1, y1, z], q, q, q, q, [0, 1, 0]);
    quad([x1, y0, b], [x1, y1, b], [x1, y1, z], [x1, y0, z], q, q, q, q, [1, 0, 0]);
    quad([x0, y1, b], [x0, y0, b], [x0, y0, z], [x0, y1, z], q, q, q, q, [-1, 0, 0]);
  };
  // 둥근 버튼
  const disc = (c, z, n) => {
    const r = c.w / 2,
      q = pal(2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832,
        A = [c.x + Math.cos(a) * r, c.y - Math.sin(a) * r],
        B = [c.x + Math.cos(b) * r, c.y - Math.sin(b) * r],
        P3 = (t, zz) => [X(t[0]), Y(t[1]), zz];
      tri(
        P3([c.x, c.y], z),
        P3(A, z),
        P3(B, z),
        ...(c.wk ? [pal(5), pal(5), pal(5)] : [U(c.x, c.y), U(...A), U(...B)]),
        [0, 0, 1],
      );
      const m = (a + b) / 2;
      quad(P3(A, 0), P3(B, 0), P3(B, z), P3(A, z), q, q, q, q, [Math.cos(m), Math.sin(m), 0]);
    }
  };
  // 눌리는 움직임에 쓰려고 버튼마다 꼭짓점 범위를 적어 둔다
  const mark = (id, s0) => {
    const e = pos.length / 3;
    PW[p.id].btn[id] = { s: s0, e, z: Array.from({ length: e - s0 }, (_, i) => pos[(s0 + i) * 3 + 2]), d: 0 };
  };
  for (const c of p.cs) {
    const s0 = pos.length / 3;
    if (c.hid) continue;
    if (c.t === 'pb') {
      if (c.round) disc(c, 0.005, 24);
      else box(c.x, c.y, c.w, c.h, 0, 4.4, 0, undefined, 0.9);
      mark(c.id, s0);
      if (c.g) {
        const k = c.red ? 1 : 2,
          a = c.w + (c.red ? 3.6 : 0.2),
          b = c.h + (c.red ? 3.6 : 0.2);
        [
          [0, -b / 2, a, 1.6],
          [0, b / 2, a, 1.6],
          [-a / 2, 0, 1.6, b],
          [a / 2, 0, 1.6, b],
        ].forEach((q) => box(c.x + q[0], c.y + q[1], q[2], q[3], 0, c.red ? 7 : 5.4, k, k));
      }
    } else if (c.t === 'key') {
      if (!c.round) {
        box(c.x, c.y, c.w, c.h, 0, 3, 2);
        mark(c.id, s0);
      } else {
        disc(c, c.tall ? 0.0085 : 0.0035, c.hole || c.tall ? 24 : 16);
        mark(c.id, s0);
      }
    } else if (c.t === 'du') {
      if (p.id === 'main') {
        // 검은 안쪽 테. 바깥 틀은 duFrames가 만든다
        const a = c.w + 3,
          b = c.h + 3;
        [
          [0, -b / 2, a + 3, 3],
          [0, b / 2, a + 3, 3],
          [-a / 2, 0, 3, b],
          [a / 2, 0, 3, b],
        ].forEach((q) => box(c.x + q[0], c.y + q[1], q[2], q[3], 0, 3.4, 0, 0));
        continue;
      }
      const a = c.w + 6,
        b = c.h + 6;
      [
        [0, -b / 2, a + 5, 5],
        [0, b / 2, a + 5, 5],
        [-a / 2, 0, 5, b],
        [a / 2, 0, 5, b],
      ].forEach((q) => box(c.x + q[0], c.y + q[1], q[2], q[3], 0, 6, 2, 2));
    }
  }
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new X3.Float32BufferAttribute(nor, 3));
  return g;
}
/* 주계기판 판: 바깥 위 모서리는 비스듬히, 바깥 아래는 테이블 홈 밑에서 잘려 있다 */
/* 주계기판 윗변: 가운데는 곧고 바깥 모서리만 어깨처럼 조금 꺾인다(사진에서 역산) */
const mainTop = (x) => {
  const c = Math.min(x, 1360 - x);
  return c < 16 ? 87 - (c / 16) * 38 : c < 112 ? 49 - ((c - 16) / 96) * 27 : 22;
};
const MAINP = [
  [112, 22],
  [1248, 22],
  [1344, 49],
  [1360, 87],
  [1360, 250],
  [904, 250],
  [904, 400],
  [456, 400],
  [456, 250],
  [0, 250],
  [0, 87],
  [16, 49],
];
function mainPlate(p) {
  const xs = [],
    ys = [],
    run = (L, a, b, n) => {
      for (let i = 0; i < n; i++) L.push(a + ((b - a) * i) / n);
    };
  run(xs, 0, 112, 7);
  run(xs, 112, 456, 11);
  run(xs, 456, 904, 16);
  run(xs, 904, 1248, 11);
  run(xs, 1248, 1360, 7);
  xs.push(1360);
  run(ys, 0, 96, 6);
  run(ys, 96, 250, 6);
  run(ys, 250, 400, 6);
  ys.push(400);
  const pos = [],
    uv = [],
    nor = [],
    ix = [],
    n = xs.length;
  for (const y0 of ys)
    for (const x of xs) {
      const y = Math.max(y0, mainTop(x));
      pos.push((x - p.w / 2) / 1000, (p.h / 2 - y) / 1000, 0);
      uv.push(x / p.w, 1 - y / p.h);
      nor.push(0, 0, 1);
    }
  for (let j = 0; j < ys.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i,
        b = a + n;
      if (ys[j] >= 250 && (xs[i] < 456 || xs[i] >= 904)) continue;
      ix.push(b, b + 1, a + 1, a, b, a + 1);
    }
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new X3.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  return g;
}
/* 글레어실드 날개 판: 아랫변은 곧고 윗변이 바깥으로 낮아지는 사다리꼴 */
function wingPlate(p) {
  const g = new X3.PlaneGeometry(p.w / 1000, p.h / 1000, 14, 4),
    a = g.attributes.position,
    u = g.attributes.uv;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i) * 1000 + p.w / 2,
      t = wingTop(p.id === 'glareL' ? x : p.w - x),
      v = u.getY(i),
      y = t + (1 - v) * (p.h - t);
    a.setY(i, (p.h / 2 - y) / 1000);
    u.setY(i, 1 - y / p.h);
  }
  return g;
}
function mainBack() {
  const s = new X3.Shape(MAINP.map(([x, y]) => new X3.Vector2((x - 680) / 1000, (200 - y) / 1000)));
  return mesh(new X3.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: false }), mBlk, 0, 0, -0.0295);
}
/* 화면 여섯 개의 바깥 틀(위 차양, 양옆 밝은 레일, 아래 모서리 나사)과 계기 테두리, 손잡이 막대 */
function duFrames(p, grp) {
  const q = new X3.Group(),
    X = (x) => (x - p.w / 2) / 1000,
    Y = (y) => (p.h / 2 - y) / 1000,
    hood = Mt('#60798a', 0.55, 0.1, 0.34),
    rail = Mt('#9fb0b8', 0.5, 0.2, 0.34),
    body = Mt('#56707f', 0.6, 0.1, 0.34);
  for (const k of ['pfdL', 'ndL', 'ewd', 'sd', 'ndR', 'pfdR']) {
    const c = C[k],
      b = c.h / 2;
    for (const e of [-1, 1]) {
      q.add(
        tile(0.0068, 0.153, 0.011, 0.002, rail, X(c.x + e * 80.2), Y(c.y + 1), 0),
        tile(0.0032, 0.15, 0.006, 0.001, mBlk, X(c.x + e * 75.9), Y(c.y + 1), 0),
        tile(0.0105, 0.0105, 0.0125, 0.002, mBlk, X(c.x + e * 78.6), Y(c.y + b + 3), 0),
        Cy(0.0032, 0.0032, 0.0012, mMet, X(c.x + e * 78.6), Y(c.y + b + 3), 0.0128, 16).rotateX(Math.PI / 2),
      );
    }
    q.add(tile(0.15, 0.0045, 0.006, 0.001, mBlk, X(c.x), Y(c.y + b + 4.4), 0));
  }
  for (const [x, y, w] of [
    [298.5, 44, 342],
    [1061.5, 44, 342],
    [680, 37, 171],
    [680, 202, 171],
  ])
    q.add(tile(w / 1000, 0.0125, 0.0185, 0.003, hood, X(x), Y(y), 0));
  // 손으로 짚는 가로 막대
  for (const x of [55, 379, 981, 1305])
    q.add(
      tile(
        0.098,
        0.0065,
        0.009,
        0.003,
        hood,
        X(x === 55 || x === 1305 ? x + (x < 99 ? 4 : -4) : x),
        Y(x > 99 && x < 1300 ? 210 : 199),
        0,
      ),
    );
  // 팔각 테두리
  const oct = (x, y, w, h, k, t) => {
    const f = (m) =>
      [
        [x + k + m * 0.4, y + m],
        [x + w - k - m * 0.4, y + m],
        [x + w - m, y + k + m * 0.4],
        [x + w - m, y + h - k - m * 0.4],
        [x + w - k - m * 0.4, y + h - m],
        [x + k + m * 0.4, y + h - m],
        [x + m, y + h - k - m * 0.4],
        [x + m, y + k + m * 0.4],
      ].map(([a, b]) => new X3.Vector2(X(a), Y(b)));
    const s = new X3.Shape(f(0));
    s.holes.push(new X3.Path(f(t)));
    q.add(
      mesh(
        new X3.ExtrudeGeometry(s, { depth: 0.0035, bevelSize: 0.0007, bevelThickness: 0.001, bevelSegments: 2 }),
        body,
      ),
    );
  };
  // 속도 제한 표: 밤에 저절로 빛나지 않는 붙임판
  const tb = pattern(380, 440, (g) => {
    const w = '#eef1f1';
    g.fillStyle = '#33505f';
    g.fillRect(0, 0, 380, 440);
    g.scale(10, 10);
    txt(g, 'LIMIT', 3, 4, 3.5, w, 'left');
    txt(g, 'SPD(IAS)', 36, 4, 3.5, w, 'right');
    [
      ['VLE', '', '280KT/M.67'],
      ['VLO', 'EXT', '250KT'],
      ['', 'RET', '220KT'],
      0,
      ['VFE', '1', '230KT'],
      ['', '1+F', '215KT'],
      ['', '2', '200KT'],
      ['', '3', '185KT'],
      ['', 'FULL', '177KT'],
    ].forEach((r, i) => {
      const y = 8.8 + i * 4;
      g.fillStyle = w;
      if (!r) return g.fillRect(2, y - 0.2, 34, 0.5);
      txt(g, r[0], 2, y, 3.5, w, 'left');
      txt(g, r[1], 16, y, 3.5, w);
      txt(g, r[2], 36, y, 3.5, w, 'right');
    });
  });
  const lim = mesh(new X3.PlaneGeometry(0.038, 0.044), Tx(tb, 0.7, 0.4), X(553), Y(74), 0.0008);
  grp.add(lim);
  oct(520, 101, 67, 75, 10, 2.6);
  oct(773, 104, 76, 70, 11, 2.6);
  oct(832, 215, 50, 50, 12, 3);
  bake(q);
  grp.add(q);
}
/* ── 손잡이류 ── */
const glow = []; // 밝기를 시간대에 맞춰 바꿀 재질
/* 조종석 음영. 꼭짓점마다 구워 둔 값 lt(x: 창빛이 모자란 정도, y: 구석진 정도)로 은은한 빛을 줄인다.
   값이 없는 물체(움직이는 손잡이)는 0으로 읽혀 그대로 밝다. k는 줄이는 세기 */
/* 조종석 안의 작은 광원들. three.js 조명으로 만들면 무거워서 재질 셰이더가 한꺼번에 더한다.
   [x, y, z, 닿는 거리, 색, 방향(없으면 사방), 퍼지는 각의 코사인] */
const LS = {
  fldL: [-0.44, 1.1, -0.815, 0.62, '#dbe9ff'], // 글레어실드 밑 조명 세 개
  fldC: [0, 1.1, -0.83, 0.55, '#dbe9ff'],
  fldR: [0.44, 1.1, -0.815, 0.62, '#dbe9ff'],
  pfdL: [-0.45, 0.93, -0.74, 0.62, '#9fb8e6'], // 화면에서 번지는 빛
  ndL: [-0.3, 0.93, -0.74, 0.5, '#8fb0a8'],
  pfdR: [0.45, 0.93, -0.74, 0.62, '#9fb8e6'],
  ndR: [0.3, 0.93, -0.74, 0.5, '#8fb0a8'],
  ewd: [0, 1.0, -0.74, 0.55, '#a8c4a4'],
  sd: [0, 0.82, -0.72, 0.5, '#a8c4a4'],
  mcL: [-0.16, 0.78, -0.6, 0.34, '#9fd0a8'],
  mcR: [0.16, 0.78, -0.6, 0.34, '#9fd0a8'],
  fcu: [0, 1.19, -0.72, 0.42, '#ffb257'], // 글자 뒤에서 새는 호박색 빛
  ped: [0, 0.76, -0.2, 0.55, '#ffab4c'],
  cfL: [-0.6, 0.7, -0.25, 0.85, '#ffe6c2'], // CONSOLE/FLOOR
  cfR: [0.6, 0.7, -0.25, 0.85, '#ffe6c2'],
  ftL: [-0.45, 0.77, -0.74, 0.75, '#ffe0b4'], // 페달 위
  ftR: [0.45, 0.77, -0.74, 0.75, '#ffe0b4'],
  ovA: [0, 1.52, -0.3, 0.75, '#ffab4c'],
  ovB: [0, 1.66, 0.05, 0.75, '#ffab4c'],
  pedF: [0, 1.5, -0.25, 1.35, '#ffe2b8', [0, -1, -0.12], 0.9], // 페데스탈을 비추는 천장 조명
  bncL: [-0.5, 1.05, 0.1, 1.5, '#e9f2fa'], // 낮에 바닥과 옆벽에서 되비치는 빛
  bncR: [0.5, 1.05, 0.1, 1.5, '#e9f2fa'],
  domL: [-0.6, 1.58, 0.43, 2.6, '#fff1da'], // 천장의 네모난 등 두 개
  domR: [0.6, 1.58, 0.43, 2.6, '#fff1da'],
  emL: [-0.022, 0.645, -0.322, 0.09, '#ff9a2e'], // ENG MASTER 밑동
  emR: [0.022, 0.645, -0.322, 0.09, '#ff9a2e'],
  rdL: [-0.3, 1.86, 0.62, 2.2, '#ffe9c4', [-0.16, -0.9, -0.74], 0.93],
  rdR: [0.3, 1.86, 0.62, 2.2, '#ffe9c4', [0.16, -0.9, -0.74], 0.93],
};
/* 밤에 바뀌는 색. 낮에는 위 표의 색 그대로이고 해질녘에는 그 사이다 */
const LSN = {
  fldL: '#ff6a24',
  fldC: '#ff6a24',
  fldR: '#ff6a24',
  pedF: '#cfe4ee',
  domL: '#ff9650',
  domR: '#ff9650',
};
const LK = Object.keys(LS),
  SH = {
    uDay: { value: 1 },
    uFx: { value: 1 }, // 재질 단계(QLT의 fx): 0 그대로, 1 창 반사, 2 광원의 반짝임과 칠 알갱이까지
    uSky: { value: new X3.Color('#ffffff') },
    uNk: { value: new X3.Vector3() }, // 밤에 창으로 들어오는 옅은 빛
    uLp: { value: LK.map((k) => new X3.Vector4(...LS[k].slice(0, 4))) },
    uLc: { value: LK.map(() => new X3.Vector3()) },
    uLd: {
      value: LK.map((k) => {
        const d = new X3.Vector3(...(LS[k][5] || [0, 1, 0])).normalize();
        return new X3.Vector4(d.x, d.y, d.z, LS[k][6] || -2);
      }),
    },
  };
const lsSet = (k, v) => {
  const c = new X3.Color(LS[k][4]);
  if (LSN[k]) c.lerp(new X3.Color(LSN[k]), NL.nt.value);
  SH.uLc.value[LK.indexOf(k)].set(c.r * v, c.g * v, c.b * v);
};
/* 밤 조명: 패널 바탕은 어둡고 새긴 글자(호박색)와 켜진 표시등만 빛난다.
   흰 글자는 가장 어두운 색 성분으로, 표시등은 색의 진하기로 골라낸다. 멀리서 글자가 뭉개져도 섞인 만큼 빛난다 */
const NL = { ov: { value: 0 }, mn: { value: 0 }, an: { value: 0 }, nt: { value: 0 } };
function backlit(m, id, pal) {
  const f = m.onBeforeCompile;
  m.onBeforeCompile = (o) => {
    f(o);
    o.uniforms.uInt = /^(ovhd|aft|rear)$/.test(id) ? NL.ov : NL.mn;
    o.uniforms.uAnn = NL.an;
    o.uniforms.uNt = NL.nt;
    o.uniforms.uPal = { value: pal };
    o.uniforms.uInk = { value: new X3.Vector3(1, ...(/^(ovhd|aft|glare)/.test(id) ? [0.6, 0.15] : [0.52, 0.08])) };
    o.fragmentShader = o.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uInt, uAnn, uNt, uPal; uniform vec3 uInk; vec3 blt=vec3(0.);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 em=texture2D(emissiveMap,vUv).rgb;
        totalEmissiveRadiance*=em;
        float mx=max(em.r,max(em.g,em.b)), mn=min(em.r,min(em.g,em.b)), on=step(uPal,vUv.y);
        float wt=clamp((mn-.37)/.3,0.,1.), wh=step(.985,mn);
        // 흐린 단계의 무늬를 한 번 더 읽어 글자 둘레에 옅은 번짐을 만든다
        vec3 hz=texture2D(emissiveMap,vUv,3.2).rgb;
        vec3 wd=texture2D(emissiveMap,vUv,6.).rgb;
        float hm=min(hz.r,min(hz.g,hz.b)), ow=${/^(ovhd|aft)$/.test(id) ? '1.-smoothstep(.5,.62,min(wd.r,min(wd.g,wd.b)))' : '1.'}, ha=clamp((hm-.34)*1.5,0.,.5)*ow;
        wt*=ow;
        float cl=clamp((mx-mn-.24)/.3,0.,1.)*smoothstep(.64,.82,mx);
        blt=on*(uInk*(min(1.,wt*2.2)*(1.-wh)*mix(.1,1.55,uNt)+ha*uNt*.9)*uInt+em*(cl+wh)*uAnn*mix(.35,1.,uNt));`,
      )
      .replace(
        'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
        'gl_FragColor = vec4( outgoingLight + blt, diffuseColor.a );',
      );
  };
  m.customProgramCacheKey = () => 'bl' + /^(ovhd|aft)$/.test(id);
  return m;
}
/* o.vc: 꼭짓점 색을 쓰는 재질(노브). 한꺼번에 그리는 회로차단기도 이 재질을 쓴다
   o.cap: 패널. 판은 무광 칠, 앞으로 솟은 버튼 머리는 반광 플라스틱으로 나눈다 */
function shade(m, k = 1, { vc, cap } = {}) {
  m.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, SH);
    o.vertexShader = o.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 lt; varying vec2 vLt; varying vec3 vWp, vWn; varying float vPz;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 ip=vec4(position,1.); vec3 inl=normal;
        #ifdef USE_INSTANCING
        ip=instanceMatrix*ip; inl=mat3(instanceMatrix)*inl;
        #endif
        vLt=lt; vPz=position.z; vWp=(modelMatrix*ip).xyz; vWn=mat3(modelMatrix)*inl;`,
      );
    o.fragmentShader = o.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vLt; uniform float uDay, uFx; uniform vec3 uSky, uNk;
float gh(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); } varying vec3 vWp, vWn; varying float vPz;
uniform vec4 uLp[${LK.length}], uLd[${LK.length}]; uniform vec3 uLc[${LK.length}];`,
      )
      .replace(
        '#include <aomap_fragment>',
        `float wl=1.-vLt.x, ao=1.-vLt.y;
        vec3 bk=mix(vec3(.45+.65*ao), vec3(.3,.3,.32)+.34*ao+uSky*.85*wl, uDay);
        bk=mix(vec3(1.),bk,${k.toFixed(2)}*step(.0001,vLt.x+vLt.y));
        reflectedLight.indirectDiffuse*=bk; totalEmissiveRadiance*=bk;
        vec3 wn=normalize(vWn)*(gl_FrontFacing?1.:-1.), sm=vec3(0.), sp=vec3(0.);
        vec3 ve=normalize(cameraPosition-vWp); float rg=${cap ? 'mix(roughnessFactor,.34,smoothstep(.0012,.002,vPz))' : 'roughnessFactor'}, ex=mix(140.,10.,rg);
        for(int i=0;i<${LK.length};i++){
          vec3 L=uLp[i].xyz-vWp; float d2=dot(L,L), q=1.-d2/(uLp[i].w*uLp[i].w);
          if(q<=0.) continue;
          L*=inversesqrt(d2+1e-5);
          float a=q*q/(.35+d2*6.)*max(0.,dot(wn,L)*.85+.15);
          if(uLd[i].w>-1.) a*=smoothstep(uLd[i].w,uLd[i].w+.06,dot(-L,uLd[i].xyz));
          sm+=uLc[i]*a;
          if(uFx>1.5) sp+=uLc[i]*a*pow(max(0.,dot(wn,normalize(L+ve))),ex)*(ex+8.)*.05;
        }
        // 밤의 윤곽: 앞창과 옆창 쪽을 향한 면만 옅게 받는다
        if(uDay<.5){
          vec3 A=vec3(clamp(vWp.x,-.7,.7),1.4,-1.05)-vWp, B=vec3(vWp.x<0.?-1.15:1.15,1.35,clamp(vWp.z,-.6,.3))-vWp;
          float a2=dot(A,A), b2=dot(B,B);
          sm+=uNk*wl*wl*(max(0.,dot(wn,A*inversesqrt(a2+1e-4)))/(.5+a2*2.2)+.6*max(0.,dot(wn,B*inversesqrt(b2+1e-4)))/(.5+b2*3.));
        }
        float gr=1.;
        if(uFx>.5){
          // 반사: 되비친 시선이 옆 창이나 앞창 자리에 닿으면 하늘빛, 아니면 어두운 실내. 거칠수록 창 모양이 번진다
          vec3 F0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor), rr=reflect(-ve,wn);
          vec3 F=F0+(max(vec3(1.-rg),F0)-F0)*pow(1.-clamp(dot(wn,ve),0.,1.),5.);
          float bl=.06+rg*.55, sx=rr.x<0.?-1.:1., t1=(sx*1.05-vWp.x)/(abs(rr.x)<.001?.001*sx:rr.x), t2=(-1.05-vWp.z)/min(rr.z,-.001);
          vec3 h1=vWp+rr*t1, h2=vWp+rr*t2;
          float w1=smoothstep(1.15-bl,1.15+bl,h1.y)*(1.-smoothstep(1.55-bl,1.55+bl,h1.y))*smoothstep(-.95-bl,-.95+bl,h1.z)*(1.-smoothstep(.45-bl,.45+bl,h1.z));
          float w2=step(rr.z,-.001)*smoothstep(1.24-bl,1.24+bl,h2.y)*(1.-smoothstep(1.62-bl,1.62+bl,h2.y))*(1.-smoothstep(.95-bl,.95+bl,abs(h2.x)));
          float oc=(1.-.8*vLt.y)*(1.-.55*vLt.x);
          // 금속은 제 빛깔이 옅고 둘레를 비춘다: 밝은 천장, 창 높이의 띠, 어두운 바닥이 한 줄씩 보인다
          float mt=smoothstep(.3,.6,metalnessFactor), en=.14+.1*rr.y;
          en=mix(en,.1+.5*smoothstep(-.1,.75,rr.y)+.34*smoothstep(.34,.0,abs(rr.y+.3))+(rr.x<0.?.75:.45)*smoothstep(.25,.8,abs(rr.x)),mt);
          totalEmissiveRadiance*=1.-.6*mt;
          reflectedLight.indirectSpecular+=F*oc*(uSky*uDay*(max(w1,w2)*1.5+en)+sp);
          if(uFx>1.5){ // 가까이 보면 칠의 고운 알갱이가 보인다
            vec3 gp=vWp*1400.; float gf=1.-smoothstep(.35,1.,max(fwidth(gp.x),max(fwidth(gp.y),fwidth(gp.z))));
            if(gf>0.) gr+=(gh(floor(gp))-.5)*${vc ? '.025' : '.09'}*gf;
          }
        }
        reflectedLight.indirectDiffuse*=gr;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*sm*(1.-.6*vLt.y)*gr${vc ? '*.4' : ''};`,
      );
  };
  if (vc) {
    const f = m.onBeforeCompile;
    // 노브 겉색만큼 스스로 밝아 낮에 회색으로 죽지 않는다
    m.onBeforeCompile = (o) => {
      f(o);
      o.fragmentShader = o.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance *= vColor;',
      );
    };
  }
  m.customProgramCacheKey = () => 'ck' + k + (vc ? 'v' : '') + (cap ? 'c' : '');
  return m;
}
const Mt = (c, r = 0.6, m = 0.1, e = 0.3) => {
  const t = new X3.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: r, metalness: m });
  t.userData.e0 = e;
  glow.push(t);
  return shade(t);
};
let mStl, mHnd, mTog, mBlk, mGry, mWht, mLev, mRed, mMet, mGls, knobMat;
/* 잡고 있는 동안의 상태: LIFT는 뽑아 든 손잡이 */
const LIFT = {};
const act3 = new Map();
/* 손잡이는 목표 자리까지 부드럽게 움직인다. T: 목표값, A: 그 값을 모양에 적용 */
function motion(id, T, A, rate = 18) {
  const cur = T();
  A(cur);
  movers[id] = () => {
    const t = T();
    if (t.some((v, i) => Math.abs(v - cur[i]) > 1e-5)) {
      act3.set(id, { cur, t, A, rate });
      need = true;
    }
  };
  return cur;
}
/* 목표 위치를 비쳐 보이는 노란 모양으로 겹쳐 보여 준다 */
const GHO = {};
let mGho;
function ghost(id, val) {
  const G = GHO[id],
    keep = S.v[id],
    l = LIFT[id],
    ly = LIFT[id + 'y'];
  mGho =
    mGho ||
    new X3.MeshBasicMaterial({
      color: '#ffd400',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      depthTest: false,
    });
  delete LIFT[id];
  delete LIFT[id + 'y'];
  S.v[id] = val;
  G.A(G.T());
  S.v[id] = keep;
  if (l !== undefined) LIFT[id] = l;
  if (ly !== undefined) LIFT[id + 'y'] = ly;
  const g = G.pv.clone();
  g.traverse((m) => {
    if (m.isMesh) {
      m.material = mGho;
      m.renderOrder = 8;
    }
  });
  G.A(G.cur);
  G.o.add(g);
  return g;
}
function stepMovers(dt) {
  if (!act3.size) return;
  for (const [id, o] of act3) {
    const k = 1 - Math.exp(-dt * o.rate);
    let far = 0;
    o.cur.forEach((v, i) => {
      const d = o.t[i] - v;
      if (Math.abs(d) < 2e-4) o.cur[i] = o.t[i];
      else ((o.cur[i] = v + d * k), (far = 1));
    });
    o.A(o.cur);
    if (!far) act3.delete(id);
  }
  need = true;
}
/* 여러 조각을 정점 색으로 합친다 */
function mergeCol(list) {
  const parts = list.map(([g0, col]) => {
    const g = g0.index ? g0.toNonIndexed() : g0,
      n = g.attributes.position.count,
      c = new Float32Array(n * 3),
      q = new X3.Color(col);
    for (let i = 0; i < n; i++) c.set([q.r, q.g, q.b], i * 3);
    return [g.attributes.position.array, g.attributes.normal.array, c];
  });
  const g = new X3.BufferGeometry();
  ['position', 'normal', 'color'].forEach((a, j) => {
    const F3 = new Float32Array(parts.reduce((s, q) => s + q[j].length, 0));
    let o = 0;
    parts.forEach((q) => {
      F3.set(q[j], o);
      o += q[j].length;
    });
    g.setAttribute(a, new X3.BufferAttribute(F3, 3));
  });
  return g;
}
const kGeo = {};
/* 톱니가 있는 노브. 흰 손잡이(w)는 선택기, 검은 것은 음량·밝기 */
function knobGeo(r, w) {
  const k = r.toFixed(1) + w;
  if (kGeo[k]) return kGeo[k];
  const R = r / 1000,
    h = Math.min(0.02, R * 1.6);
  const ridge = (r1, r2, hh, z) => {
    const g = new X3.CylinderGeometry(r1, r2, hh, 48).rotateX(Math.PI / 2).toNonIndexed(),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        q = Math.hypot(x, y);
      if (q > r1 * 0.9) {
        const m = 1 + (Math.round((Math.atan2(y, x) / Math.PI) * 24) % 2 ? 0.045 : -0.045);
        p.setXY(i, x * m, y * m);
      }
    }
    g.computeVertexNormals();
    return g.translate(0, 0, z);
  };
  const cap = w ? '#f1f3f1' : '#2b3135',
    ln = w ? '#11161a' : '#ffffff';
  return (kGeo[k] = mergeCol([
    [
      new X3.CylinderGeometry(R, R * 1.05, h * 0.28, 24).rotateX(Math.PI / 2).translate(0, 0, h * 0.14),
      w ? '#b9c0c0' : '#15191b',
    ],
    [ridge(R * 0.76, R * 0.86, h * 0.78, h * 0.66), cap],
    [new X3.BoxGeometry(R * 0.16, R * 0.72, 0.0008).translate(0, R * 0.38, h * 1.055), ln],
  ]));
}
/* 길쭉한 지침 모양 선택기(전환 스위치, 기상 레이더 따위) */
const tri3 = (s, a, b, c) => (s.moveTo(-a, b), s.lineTo(a, b), s.lineTo(0, c), s.lineTo(-a, b), s);
/* 글레어실드 노브 네 가지: 거리·모드 선택기, 방위, 고도·기압, 속도·수직속도 */
function glareKnob(id) {
  const k = /^nd/.test(id) ? 'gn' : /^fhdg/.test(id) ? 'gh' : /^(falt|baro)/.test(id) ? 'ga' : 'gs';
  if (kGeo[k]) return kGeo[k];
  const cy = (a, b, h, z, n = 40) =>
      new X3.CylinderGeometry(a, b, h, n).rotateX(Math.PI / 2).translate(0, 0, z + h / 2),
    L = [];
  if (k === 'gn') {
    // 넓은 원판 위의 납작한 손잡이
    L.push([cy(0.0155, 0.0168, 0.005, 0), '#b4bbbb'], [cy(0.0145, 0.0155, 0.0008, 0.005), '#cdd2d1']);
    for (const q of [-1, 1]) {
      const s = new X3.Shape();
      s.absarc(0, 0, 0.0144, Math.asin(0.31), Math.PI - Math.asin(0.31));
      L.push([
        new X3.ExtrudeGeometry(s, { depth: 0.0035, bevelEnabled: false, curveSegments: 20 })
          .rotateZ(q > 0 ? -Math.PI / 2 : Math.PI / 2)
          .translate(0, 0, 0.0055),
        '#dfe3e1',
      ]);
    }
    L.push(
      [
        new X3.ExtrudeGeometry(rrShape(0.0092, 0.0285, 0.0022), {
          depth: 0.011,
          bevelSize: 0.0006,
          bevelThickness: 0.0009,
          bevelSegments: 2,
          curveSegments: 5,
        }).translate(0, 0, 0.005),
        '#f1f3f1',
      ],
      [new X3.BoxGeometry(0.0016, 0.012, 0.0005).translate(0, 0.0078, 0.0171), '#11161a'],
    );
  } else {
    const dk = k === 'ga',
      R = dk ? 0.0095 : 0.0104;
    L.push([cy(0.0148, 0.0164, 0.0055, 0), dk ? '#15191b' : '#c3c9c8']);
    // 홈이 팬 굵은 원통
    const c = cy(R, R * 1.08, dk ? 0.021 : 0.018, 0.0055, 48).toNonIndexed(),
      p = c.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i);
      if (Math.hypot(x, y) < R * 0.9) continue;
      const m = Math.round((Math.atan2(y, x) / Math.PI) * 24) % 2 ? 1.03 : 0.97;
      p.setXY(i, x * m, y * m);
    }
    c.computeVertexNormals();
    const top = dk ? 0.0265 : 0.0235;
    L.push([c, '#e6e9e7'], [cy(R * 0.8, R * 0.97, 0.0016, top), '#f4f6f4']);
    if (k === 'gh') {
      // 방위 노브 머리에 새긴 파란 세모
      const s = tri3(new X3.Shape(), 0.0056, 0.004, -0.0062),
        h = tri3(new X3.Path(), 0.0032, 0.0026, -0.0034);
      s.holes.push(h);
      L.push([new X3.ShapeGeometry(s).translate(0, 0, top + 0.0019), '#2b6fb8']);
    } else L.push([new X3.BoxGeometry(0.0012, 0.005, 0.0004).translate(0, 0.005, top + 0.0017), '#5b676c']);
  }
  return (kGeo[k] = mergeCol(L));
}
/* 둥근 모서리 네모 */
function rrShape(w, h, r) {
  const s = new X3.Shape(),
    a = w / 2 - r,
    b = h / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2);
  s.absarc(-a, b, r, Math.PI / 2, Math.PI);
  s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
  s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  return s;
}
/* 기상 레이더 노브: 눈금이 새겨진 회색 받침에 검은 머리와 흰 지침 */
function wxKnob(c) {
  const k = 'wx' + +!!c.pos;
  if (kGeo[k]) return kGeo[k];
  const R = c.r / 1000,
    cy = (a, b, h, z) => new X3.CylinderGeometry(a, b, h, 32).rotateX(Math.PI / 2).translate(0, 0, z);
  return (kGeo[k] = mergeCol([
    [cy(R * 0.95, R * 1.03, 0.004, 0.002), '#aab3b6'],
    ...(c.pos
      ? [
          [cy(R * 0.6, R * 0.9, 0.006, 0.007), '#8f999d'],
          [new X3.BoxGeometry(R * 0.72, R * 1.9, 0.011).translate(0, R * 0.05, 0.0125), '#23292c'],
        ]
      : [
          [cy(R * 0.72, R * 0.78, 0.012, 0.01), '#9aa4a8'],
          [cy(R * 0.66, R * 0.7, 0.0025, 0.017), '#1a1f22'],
        ]),
    [new X3.BoxGeometry(R * 0.12, R * 0.75, 0.0008).translate(0, c.pos ? R * 0.6 : R * 0.36, 0.0183), '#f4f6f4'],
  ]));
}
function pointGeo(r) {
  const k = 'p' + r.toFixed(1);
  if (kGeo[k]) return kGeo[k];
  const R = r / 1000;
  const h = Math.min(0.022, R * 1.9),
    sh = new X3.Shape();
  sh.moveTo(0, R * 1.3);
  sh.quadraticCurveTo(R * 0.34, R * 1.2, R * 0.42, R * 0.5);
  sh.lineTo(R * 0.46, -R * 0.55);
  sh.quadraticCurveTo(R * 0.4, -R * 1.02, 0, -R * 1.04);
  sh.quadraticCurveTo(-R * 0.4, -R * 1.02, -R * 0.46, -R * 0.55);
  sh.lineTo(-R * 0.42, R * 0.5);
  sh.quadraticCurveTo(-R * 0.34, R * 1.2, 0, R * 1.3);
  const fin = new X3.ExtrudeGeometry(sh, {
    depth: h * 0.62,
    bevelSize: R * 0.09,
    bevelThickness: R * 0.14,
    bevelSegments: 3,
    curveSegments: 6,
  }).translate(0, 0, h * 0.3);
  return (kGeo[k] = mergeCol([
    [
      new X3.CylinderGeometry(R * 1.02, R * 1.08, h * 0.16, 32).rotateX(Math.PI / 2).translate(0, 0, h * 0.08),
      '#c9cfce',
    ],
    [
      new X3.CylinderGeometry(R * 0.62, R * 0.98, h * 0.32, 32).rotateX(Math.PI / 2).translate(0, 0, h * 0.32),
      '#eef1ef',
    ],
    [fin, '#f4f6f4'],
    [new X3.BoxGeometry(R * 0.13, R * 1.15, 0.0006).translate(0, R * 0.66, h * 0.92 + R * 0.145), '#11161a'],
  ]));
}
const mesh = (g, m, x = 0, y = 0, z = 0) => {
  const a = new X3.Mesh(g, m);
  a.position.set(x, y, z);
  return a;
};
/* 모서리를 살짝 깎은 상자. 깎인 면이 빛을 받아 각진 물체가 장난감처럼 보이지 않는다 */
function chamfer(w, h, d) {
  const k = Math.min(0.0012, Math.min(w, h, d) * 0.14);
  if (k < 0.0003) return new X3.BoxGeometry(w, h, d);
  const H = [w / 2, h / 2, d / 2],
    pos = [],
    nor = [],
    uv = [],
    sg = [-1, 1],
    // 꼭짓점 (부호 셋)에서 f축 면에 놓인 점
    at = (s, f) => s.map((e, i) => e * (H[i] - (i === f ? 0 : k))),
    put = (L, n) => {
      const l = Math.hypot(...n),
        [a, b, c] = L,
        u = b.map((e, i) => e - a[i]),
        v = c.map((e, i) => e - a[i]),
        cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) L = [...L].reverse();
      for (let i = 1; i < L.length - 1; i++)
        for (const p of [L[0], L[i], L[i + 1]]) {
          pos.push(...p);
          nor.push(n[0] / l, n[1] / l, n[2] / l);
          uv.push(p[0] / w + 0.5, p[1] / h + 0.5);
        }
    },
    mk = (o) => [0, 1, 2].map((i) => o[i] || 0);
  for (let f = 0; f < 3; f++) {
    const a = (f + 1) % 3,
      b = (f + 2) % 3;
    for (const s of sg) {
      put(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([p, q]) => at(mk({ [f]: s, [a]: p, [b]: q }), f)),
        mk({ [f]: s }),
      );
      // f축과 a축 면 사이의 모서리
      for (const t of sg) {
        const e = [-1, 1].map((q) => mk({ [f]: s, [a]: t, [b]: q }));
        put([at(e[0], f), at(e[1], f), at(e[1], a), at(e[0], a)], mk({ [f]: s, [a]: t }));
      }
    }
  }
  for (const x of sg)
    for (const y of sg)
      for (const z of sg)
        put(
          [0, 1, 2].map((f) => at([x, y, z], f)),
          [x, y, z],
        );
  const g = new X3.BufferGeometry();
  for (const [n, q, c] of [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(n, new X3.Float32BufferAttribute(q, c));
  return g;
}
const Bx = (w, h, d, m, x, y, z) => mesh(chamfer(w, h, d), m, x, y, z),
  Cy = (r1, r2, h, m, x, y, z, n = 20) => mesh(new X3.CylinderGeometry(r1, r2, h, n), m, x, y, z);
/* 글자를 새긴 작은 판 */
function plate(w, h, lines, bg, fg, z = 1) {
  const c = document.createElement('canvas'),
    k = 256 / Math.max(w, h);
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  lines.forEach((t, i) =>
    txt(
      g,
      t,
      c.width / 2,
      (c.height * (i + 0.5)) / lines.length,
      (c.height / lines.length) * 0.66 * z,
      fg,
      'center',
      1,
      c.width * 0.9,
    ),
  );
  const m = new X3.MeshStandardMaterial({ map: new X3.CanvasTexture(c), emissiveMap: null, roughness: 0.5 });
  m.emissive = new X3.Color('#ffffff');
  m.emissiveMap = m.map;
  m.emissiveIntensity = m.userData.e0 = 0.5;
  glow.push(m);
  return mesh(new X3.PlaneGeometry(w, h), m);
}
/* 밀고 당기는 레버의 자리(패널 위쪽이 +, 단위 m). app.js의 끌기도 이 값을 쓴다 */
const SLIDE = {
  thr: [-0.084, -0.044, -0.019, 0.006, 0.026, 0.046], // 1도에 2mm: REV FULL -20, IDLE 0, CL 25, FLX/MCT 35, TO GA 45
  spd: [0.027, 0.019, 0, -0.029],
  flap: [0.034, 0.023, 0.008, -0.01, -0.031],
  gear: [0.024, -0.016],
  mst: [-0.012, 0.012],
};
const slideOf = (id) => SLIDE[id] || SLIDE[id.replace(/\d$/, '')];
/* 뽑거나 들어야 움직이는 것 */
const NEEDPULL = /^(mst\d|flap|park|gear|gravity)$/;
/* 단면을 이어 만든 매끈한 몸통. 단면마다 [x, y, z, 가로 반지름, 세로 반지름] */
function loft(S0, n = 28, e = 0.86) {
  const cv = new X3.CatmullRomCurve3(S0.map((q) => v3(q[0], q[1], q[2]))),
    rows = (S0.length - 1) * 4,
    pos = [],
    idx = [],
    f = (q) => Math.sign(q) * Math.abs(q) ** e;
  for (let i = 0; i <= rows; i++) {
    const u = (i / rows) * (S0.length - 1),
      k = Math.min(S0.length - 2, u | 0),
      t = u - k,
      w = t * t * (3 - 2 * t),
      c = cv.getPoint(i / rows),
      rx = S0[k][3] + (S0[k + 1][3] - S0[k][3]) * w,
      ry = S0[k][4] + (S0[k + 1][4] - S0[k][4]) * w;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      pos.push(c.x + f(Math.cos(a)) * rx, c.y + f(Math.sin(a)) * ry, c.z);
      if (i < rows) {
        const A = i * n + j,
          B = i * n + ((j + 1) % n);
        idx.push(A, B, B + n, A, B + n, A + n);
      }
    }
  }
  const q = cv.getPoint(1);
  pos.push(q.x, q.y, q.z);
  for (let j = 0; j < n; j++) idx.push(rows * n + j, rows * n + ((j + 1) % n), (rows + 1) * n);
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/* 점들을 부드럽게 잇는 관 */
function tube(L, r, m) {
  return mesh(new X3.TubeGeometry(new X3.CatmullRomCurve3(L.map((q) => v3(...q))), 40, r, 14), m);
}
/* 모서리를 둥글린 판. 바닥이 z에 놓이고 위로 h만큼 솟는다 */
function tile(w, d, h, r, m, x, y, z) {
  const b = Math.min(h * 0.35, 0.003),
    s = rrect(new X3.Shape(), 0, 0, w - b * 2, d - b * 2, Math.max(0.001, r - b));
  return mesh(
    new X3.ExtrudeGeometry(s, {
      depth: h - b * 2,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: 3,
      curveSegments: 6,
    }),
    m,
    x,
    y,
    z + b,
  );
}
/* 레버가 움직이는 둥근 언덕(원의 일부). y는 패널 안 세로 자리(m), c 가운데, a 반 길이, h 높이 */
const arcR = (a, h) => (a * a + h * h) / (2 * h);
const arcZ = (y, c, a, h) => {
  const R = arcR(a, h),
    d = Math.abs(y - c);
  return d < a ? Math.sqrt(R * R - d * d) - R + h : 0;
};
const hump = (y) => arcZ(y, 0.193, 0.103, 0.04), // 추력 레버
  humpT = (y) => arcZ(y, 0.193, 0.103, 0.034), // 그 옆 트림 눈금
  humpF = (y) => arcZ(y, -0.036, 0.038, 0.011); // 플랩 눈금판
/* 단면 [반지름, 높이]를 z축 둘레로 돌린 모양 */
const turn = (L, m, n = 36) =>
  mesh(
    new X3.LatheGeometry(
      L.map((q) => new X3.Vector2(q[0] / 1000, q[1] / 1000)),
      n,
    ).rotateX(Math.PI / 2),
    m,
  );
function buildMover(p, c, grp) {
  const o = new X3.Group(),
    pv = new X3.Group();
  o.position.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0);
  o.add(pv);
  grp.add(o);
  const id = c.id,
    z90 = Math.PI / 2,
    up = () => (LIFT[id] ? 0.007 : 0),
    sl = slideOf(id);
  const tube = (L, r, m) => mesh(new X3.TubeGeometry(new X3.CatmullRomCurve3(L.map((q) => v3(...q))), 40, r, 14), m);
  let T = () => [0],
    A = () => {};
  if (/^gasp/.test(id)) {
    // 도톰한 테 안의 검은 구멍에 원통이 솟아 있다. 둘레 위쪽에 잔홈, 앞면은 막힌 평면
    const kn = new X3.CylinderGeometry(0.0197, 0.0197, 0.0042, 144, 1, true),
      q = kn.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const k = (i % 145) % 2 ? 0.965 : 1;
      q.setXYZ(i, q.getX(i) * k, q.getY(i), q.getZ(i) * k);
    }
    kn.computeVertexNormals();
    o.add(
      turn(
        [
          [36, 0],
          [34, 0.8],
          [31, 2.6],
          [28.5, 3.3],
          [27, 2.6],
          [26.2, 0],
        ],
        Mt('#3d5f77', 0.75, 0, 0.5),
        48,
      ),
      mesh(new X3.CircleGeometry(0.0266, 40), Mt('#050607', 0.9, 0, 0.1), 0, 0, 0.0007),
    );
    pv.add(
      turn(
        [
          [22, 0],
          [21, 11],
          [19.6, 21],
          [19.2, 21.6],
        ],
        mGls,
        48,
      ),
      mesh(kn.rotateX(z90), mBlk, 0, 0, 0.0238),
      turn(
        [
          [19.4, 25.8],
          [19.2, 26.5],
          [18.4, 26.9],
          [17.8, 26.5],
          [17.4, 25.9],
          [0, 25.6],
        ],
        mGls,
        48,
      ),
    );
    T = () => [(-angOf(c) * Math.PI) / 180];
    A = (q) => (pv.rotation.z = q[0]);
  } else if (/^(cf[LR]|askid)$/.test(id) || (c.t === 'tog' && p.id === 'pedA')) {
    // 위아래로 젖히는 은빛 토글
    o.add(Cy(0.0052, 0.0058, 0.004, mMet, 0, 0, 0.002, 6).rotateX(z90));
    const st = Cy(0.0035, 0.0023, 0.018, mMet, 0, 0, 0.011);
    st.rotation.x = z90;
    pv.add(st, mesh(new X3.SphereGeometry(0.0036, 14, 10), mMet, 0, 0, 0.02));
    if (c.h < 22) o.scale.setScalar(0.72);
    T = () => [(V(id) / (c.pos.length - 1) - 0.5) * (c.hz ? 1 : -1)];
    A = (q) => (pv.rotation[c.hz ? 'y' : 'x'] = q[0]);
  } else if (/^av[LR]\d/.test(id)) {
    // 좌우로 젖히는 은빛 토글
    o.add(Cy(0.0052, 0.0058, 0.004, mMet, 0, 0, 0.002, 6).rotateX(z90));
    const st = Cy(0.0032, 0.0021, 0.017, mMet, 0, 0, 0.0105);
    st.rotation.x = z90;
    pv.add(st, mesh(new X3.SphereGeometry(0.0033, 14, 10), mMet, 0, 0, 0.019));
    T = () => [(V(id) - 1) * 0.5];
    A = (q) => (pv.rotation.y = q[0]);
  } else if (c.t === 'knob' && !c.wheel && !/^padj/.test(id)) {
    const ptr =
        /^(sw|wxsys|wxmode|tcas|atcm|xbl|mode$|pflow|audsw|ndm|ndr|ir\d|rtk|av)/.test(id) && !/^ndm|^ndr/.test(id),
      ov = p.id === 'ovhd' && c.pos | c.cont && !/integ|dome/.test(id),
      ped = /^ped/.test(p.id),
      dark = /^(padj|gasp)/.test(id) || (!ped && /^(fld|integ|ecb)/.test(id));
    pv.add(
      mesh(
        /^wx/.test(id)
          ? wxKnob(c)
          : p.id === 'glare'
            ? glareKnob(id)
            : ptr || ov || /^(b[LR]\d|ck)/.test(id)
              ? pointGeo(c.r)
              : knobGeo(c.r, dark ? 0 : 1),
        knobMat,
      ),
    );
    if (/^rfq/.test(id)) pv.add(Cy(0.0062, 0.0068, 0.009, mWht, 0, 0, 0.0245, 28).rotateX(z90));
    T = () => [(-angOf(c) * Math.PI) / 180, LIFT[id] ? 0.005 : S.sel && FCUK[id] && S.sel[FCUK[id]] ? 0.0025 : 0];
    A = (q) => ((pv.rotation.z = q[0]), (pv.position.z = q[1]));
  } else if (c.wheel) {
    // 큰 피치 트림 휠: 검은 테와 흰 표시
    const R = 0.104,
      w = mesh(new X3.TorusGeometry(R, 0.0092, 16, 96), mGls);
    w.rotation.y = z90;
    const hub = Cy(R - 0.004, R - 0.004, 0.008, mBlk, 0, 0, 0, 64);
    hub.rotation.z = z90;
    pv.position.z = -0.046;
    pv.add(w, hub);
    for (let i = 0; i < 8; i++) {
      // 테에 박힌 흰 표시
      const k = mesh(new X3.TorusGeometry(R, 0.0095, 16, 2, Math.PI / 24), mWht);
      k.rotation.set(0, z90, 0);
      const t = new X3.Group();
      t.add(k);
      t.rotation.x = (i * Math.PI) / 4;
      pv.add(t);
    }
    bake(pv);
    // 옆 눈금을 가리키는 흰 바늘. 볼록한 눈금면 위를 따라 움직인다
    const dx = (id === 'trimL' ? 29.6 : -29.6) / 1000,
      mark = Bx(0.0095, 0.0024, 0.0016, mWht, dx, 0, 0);
    o.add(mark);
    T = () => [(V(id) - 30) * 0.1, thsY(thsAt(V(id)))]; // UP은 휠 윗면이 조종사 쪽으로
    A = (q) => {
      pv.rotation.x = q[0];
      mark.position.y = (c.y - q[1]) / 1000;
      mark.position.z = humpT((p.h / 2 - q[1]) / 1000) + 0.0016;
    };
  } else if (c.t === 'tog') {
    const big = p.id === 'ovhd' && c.w === 17,
      ov = big ? 1.5 : 1;
    o.add(
      Cy(0.0044 * ov, 0.0048 * ov, 0.003, big ? mGls : mMet, 0, 0, 0.0015, big ? 20 : 6).rotateX(z90),
      Cy(0.0068 * (big ? 1.12 : 1), 0.0072 * (big ? 1.12 : 1), 0.0014, mBlk, 0, 0, 0.0007, 24).rotateX(z90),
    );
    const st = Cy(0.0026, 0.0019, 0.016 * ov, mTog, 0, 0, 0.0085 * ov);
    st.rotation.x = z90;
    pv.add(st);
    if (!big) pv.add(Bx(0.0085, 0.0036, 0.006, mWht, 0, 0, 0.0175));
    // 손잡이 끝: 납작한 판, 넓은 가로대, 굵은 원통, 가는 봉
    else if (/^(strobe|beacon|navl|dome)$/.test(id)) pv.add(tile(0.0095, 0.0032, 0.019, 0.0012, mTog, 0, 0, 0.013));
    else if (/^land/.test(id)) pv.add(tile(0.018, 0.0052, 0.0075, 0.0018, mTog, 0, 0, 0.022));
    else if (id === 'emexit') pv.add(Cy(0.0042, 0.0036, 0.013, mTog, 0, 0, 0.024).rotateX(z90));
    else pv.add(mesh(new X3.SphereGeometry(0.0027, 14, 10), mTog, 0, 0, 0.0245));
    T = () => [-(V(id) / (c.pos.length - 1) - 0.5) * 1.0];
    A = (q) => (pv.rotation.x = q[0]);
  } else if (/^thr/.test(id)) {
    // s는 바깥쪽. 팔은 머리 바로 밑에서 안쪽이 파여 있고, 아래에는 홈을 덮는 휜 판이 붙어 함께 움직인다
    const s = id === 'thr1' ? -1 : 1,
      R = arcR(0.103, 0.04),
      sh = new X3.Shape(),
      U = (k, u, z, ...a) => sh[k](...[u, z, ...a].map((q, i) => (q * (i % 2 ? 1 : s)) / 1000));
    U('moveTo', 5.5, -12);
    U('lineTo', 5.5, 82);
    U('lineTo', -1, 82);
    U('lineTo', -1, 58);
    U('quadraticCurveTo', -1, 50, -7, 50);
    U('lineTo', -10, 50);
    U('quadraticCurveTo', -12, 50, -12, 47);
    U('lineTo', -12, -12);
    const arm = new X3.ExtrudeGeometry(sh, {
      depth: 0.019,
      bevelSize: 0.0012,
      bevelThickness: 0.0015,
      bevelSegments: 2,
      curveSegments: 8,
    })
      .rotateX(z90)
      .translate(0, 0.0095, 0);
    const cov = new X3.PlaneGeometry(0.0205, 0.104, 1, 26).translate(-s * 0.00275, -0.011, 0),
      q = cov.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const a = q.getY(i) / R;
      q.setY(i, Math.sin(a) * (R + 0.0016));
      q.setZ(i, Math.cos(a) * (R + 0.0016) - R);
    }
    cov.computeVertexNormals();
    const hd = turn(
      [
        [0, -17.2],
        [13.8, -17.2],
        [15.6, -16.7],
        [16.2, -15.6],
        [15.8, -14.2],
        [15, -13.2],
        [14.7, 0],
        [15, 13.2],
        [15.8, 14.2],
        [16.2, 15.6],
        [15.6, 16.7],
        [13.8, 17.2],
        [0, 17.2],
      ],
      mHnd,
    );
    hd.rotation.y = z90;
    hd.position.z = 0.08;
    const at = Cy(0.0048, 0.0048, 0.004, mRed, s * 0.0186, 0, 0.08);
    at.rotation.z = z90;
    pv.add(mesh(arm, mHnd), mesh(cov, mBlk), hd, at);
    T = () => [LIFT[id] ?? sl[V(id)]];
    // 언덕의 둥근 면에 늘 수직으로 선다
    A = (q) => {
      const y = o.position.y + q[0];
      pv.position.y = q[0];
      pv.position.z = hump(y);
      pv.rotation.x = -Math.asin((y - 0.193) / R);
    };
  } else if (/^mst/.test(id)) {
    // 금속 기둥 위에 얇은 네모 금속판. 윗면만 검고 조종사 쪽으로 기울었다
    const cap = new X3.Group(),
      n = plate(0.0152, 0.0142, ['ENG', id[3]], '#15181a', '#e9e6df');
    n.position.z = 0.00475;
    cap.add(
      tile(0.0188, 0.0178, 0.004, 0.0028, mStl, 0, 0, 0),
      tile(0.0166, 0.0156, 0.0008, 0.0022, mBlk, 0, 0, 0.0038),
      n,
    );
    cap.position.z = 0.0305;
    cap.rotation.x = 0.3;
    cap.updateMatrix();
    for (const m of [...cap.children]) {
      m.applyMatrix4(cap.matrix);
      pv.add(m);
    }
    pv.add(
      turn(
        [
          [6.4, 0],
          [6.4, 6],
          [7.2, 6.4],
          [7.2, 8.4],
          [6.2, 8.9],
          [6.2, 11],
          [7.2, 11.6],
          [7.9, 15],
          [8, 19],
          [7.2, 23.5],
          [5.6, 27.5],
          [5, 31],
        ],
        mStl,
      ),
    );
    // 밑동을 축으로 앞뒤로 젖혀진다
    T = () => [LIFT[id + 'y'] ?? sl[V(id)], up()];
    A = (q) => ((pv.rotation.x = -q[0] * 24), (pv.position.z = q[1]));
  } else if (id === 'spd' || id === 'flap') {
    pv.add(Bx(0.007, 0.012, 0.046, mBlk, 0, 0, 0.02));
    if (id === 'spd')
      // 위로 갈수록 넓어지는 납작한 손잡이
      pv.add(
        mesh(
          loft([
            [0, 0, 0.03, 0.005, 0.0055],
            [0, 0, 0.036, 0.0095, 0.0075],
            [0, 0, 0.055, 0.0135, 0.0095],
            [0, 0, 0.066, 0.0155, 0.0105],
            [0, 0, 0.071, 0.0145, 0.0095],
            [0, 0, 0.073, 0.011, 0.007],
          ]),
          mHnd,
        ),
      );
    else {
      // 가로로 길고 둥글게 솟은 손잡이. 밑의 작은 판 두 장이 당겨 올리는 걸쇠다
      pv.add(
        mesh(
          loft(
            [
              [0, 0, 0.0445, 0.017, 0.0105],
              [0, 0, 0.0452, 0.0208, 0.0138],
              [0, 0, 0.0475, 0.0213, 0.0142],
              [0, 0.0006, 0.0515, 0.0202, 0.0128],
              [0, 0.0012, 0.0555, 0.0165, 0.0095],
              [0, 0.0016, 0.0578, 0.0098, 0.0052],
              [0, 0.0016, 0.0584, 0.002, 0.001],
            ],
            40,
            0.62,
          ),
          mHnd,
        ),
        tile(0.029, 0.021, 0.0042, 0.005, mHnd, 0, -0.001, 0.0325),
        tile(0.017, 0.015, 0.0035, 0.004, mHnd, 0, 0, 0.0235),
        Cy(0.0032, 0.0032, 0.03, mMet, 0, 0, 0.03, 18).rotateX(z90),
      );
    }
    T = () => [LIFT[id + 'y'] ?? sl[V(id)], up() + (id === 'spd' && V(id) === 1 ? 0.009 : 0)];
    A = (q) => {
      pv.position.y = q[0];
      pv.position.z = q[1] + (id === 'flap' ? humpF(o.position.y + q[0]) : 0);
      pv.rotation.x = -q[0] * (id === 'flap' ? 7 : 2.4);
    };
  } else if (id === 'gear') {
    // 바퀴 모양 손잡이
    const w = Cy(0.0135, 0.0135, 0.013, mBlk, 0, 0, 0.041, 32),
      h1 = Cy(0.0062, 0.0062, 0.0136, mGls, 0, 0, 0.041, 20);
    w.rotation.z = h1.rotation.z = z90;
    pv.add(Bx(0.006, 0.007, 0.036, mGls, 0, 0, 0.018), w, h1);
    T = () => [LIFT[id + 'y'] ?? sl[V(id)], up()];
    A = (q) => ((pv.position.y = q[0]), (pv.position.z = q[1]), (pv.rotation.x = -q[0] * 5));
  } else if (id === 'park') {
    // 글자가 가로로 읽히면 OFF, 시계 방향으로 돌려 세로가 되면 ON
    o.add(Cy(0.0125, 0.0135, 0.004, mBlk, 0, 0, 0.002, 28).rotateX(z90));
    const bar = tile(0.05, 0.0155, 0.011, 0.002, mGls, 0, -0.014, 0.018),
      n = plate(0.044, 0.0115, ['PARK BRK'], '#14181a', '#ffffff', 1.1);
    n.position.set(0, -0.014, 0.0294);
    pv.add(
      bar,
      n,
      Cy(0.0062, 0.0068, 0.022, mMet, 0, 0, 0.011).rotateX(z90),
      mesh(
        loft([
          [0, -0.008, 0.015, 0.012, 0.007],
          [0, -0.002, 0.02, 0.0105, 0.0105],
          [0.001, 0.002, 0.024, 0.008, 0.0115],
          [0.001, 0.003, 0.0265, 0.004, 0.008],
        ]),
        mGls,
      ),
    );
    T = () => [V(id) ? -z90 : 0, up()];
    A = (q) => ((pv.rotation.z = q[0]), (pv.position.z = q[1]));
  } else if (id === 'gravity') {
    o.add(Cy(0.0255, 0.0262, 0.004, mBlk, 0, 0, 0.002, 48).rotateX(z90));
    const n = plate(0.0215, 0.044, ['GRAVITY', 'GEAR', 'EXTN', 'PULL', '&', 'TURN'], '#c03a30', '#ffffff');
    n.position.set(0, -0.015, 0.0112);
    pv.add(
      tile(0.029, 0.034, 0.005, 0.004, mGls, 0, -0.004, 0.004),
      tile(0.0235, 0.046, 0.007, 0.0015, mRed, 0, -0.015, 0.004),
      n,
    );
    T = () => [up()];
    A = (q) => (pv.position.z = q[0]);
  } else if (/^stick/.test(id)) {
    // 계단처럼 쌓인 고무 주름 다섯 단과 네모난 검은 받침. 그립은 앞쪽 안으로 기울었다
    // 고무는 바닥에 붙은 채 위로 갈수록 스틱을 따라 기운다(아래 flex). 그래서 받침이 고무를 뚫지 않는다
    const sd = id === 'stickL' ? 1 : -1;
    // 사진에서 잰 크기. 더 크면 기장석에서 스피커 판과 창틀 앞부분을 가린다
    o.scale.set(0.88, 0.88, 0.74);
    [0, 1, 2, 3, 4].forEach((i) => {
      const w = 0.134 - i * 0.0105;
      o.add(tile(w, w, 0.0105, 0.015 - i * 0.001, mBel, 0, i * 0.001, i * 0.0098));
    });
    pv.add(
      tile(0.07, 0.07, 0.007, 0.006, mGls, 0, 0.004, 0.0495),
      tile(0.046, 0.05, 0.008, 0.01, mBlk, 0, 0.005, 0.054),
    );
    pv.add(
      mesh(
        loft([
          [0, 0.005, 0.055, 0.0175, 0.022],
          [sd * 0.001, 0.01, 0.07, 0.014, 0.0185],
          [sd * 0.003, 0.018, 0.092, 0.0135, 0.018],
          [sd * 0.006, 0.028, 0.116, 0.0148, 0.0195],
          [sd * 0.009, 0.038, 0.14, 0.0162, 0.0212],
          [sd * 0.011, 0.045, 0.16, 0.0185, 0.0235],
          [sd * 0.0125, 0.05, 0.178, 0.0205, 0.0265],
        ]),
        mGls,
      ),
      // 각진 머리
      mesh(
        loft(
          [
            [sd * 0.011, 0.045, 0.163, 0.0165, 0.022],
            [sd * 0.0125, 0.049, 0.174, 0.0225, 0.0295],
            [sd * 0.0135, 0.052, 0.19, 0.0235, 0.0305],
            [sd * 0.014, 0.054, 0.202, 0.0215, 0.0285],
            [sd * 0.014, 0.0545, 0.207, 0.0175, 0.0245],
          ],
          32,
          0.55,
        ),
        mGls,
      ),
    );
    // 윗면의 잿빛 무전 스위치
    pv.add(
      tile(0.027, 0.036, 0.004, 0.009, mBlk, sd * 0.014, 0.0545, 0.2055),
      tile(0.021, 0.029, 0.0045, 0.007, mGry, sd * 0.014, 0.0545, 0.208),
      tile(0.011, 0.016, 0.004, 0.0045, mBlk, sd * 0.014, 0.0545, 0.2112),
    );
    // 안쪽 면의 빨간 우선권 버튼
    const hs = Cy(0.0092, 0.0105, 0.006, mGls, sd * 0.036, 0.04, 0.187, 24),
      rb = Cy(0.0066, 0.007, 0.007, mRed, sd * 0.039, 0.0385, 0.1875, 24);
    for (const k of [hs, rb]) {
      k.rotation.z = -sd * (z90 - 0.12);
      k.rotation.y = -sd * 0.5;
    }
    pv.add(hs);
    rb.userData.own = 'takeover' + id[5];
    rb.userData.ctl = rb.userData.own;
    pv.add(rb);
    // 방아쇠 모양 무전 버튼
    pv.add(mesh(new X3.SphereGeometry(0.009, 16, 12).scale(0.8, 0.8, 1.6), mBlk, sd * 0.01, 0.064, 0.15));
    T = () => {
      const v = V(id),
        ap = S.stkS === id[5] ? 1 : 0, // 지금 끌고 있는 쪽만 움직인다
        hd = id === 'stickL' ? S.hand : [0, 0];
      return [
        (S.stk[1] * ap || (v === 1 ? -1 : v === 2 ? 1 : hd[1])) * 0.32,
        (S.stk[0] * ap || (v === 3 ? -1 : v === 4 ? 1 : hd[0])) * 0.32,
      ];
    };
    const H = 0.0497; // 고무 윗면 높이. 여기서 받침과 똑같이 기운다
    let bel, p0, n0;
    const flex = (rx, ry) => {
      if (!bel) {
        bel = o.children.find((m) => m.material === mBel);
        p0 = bel.geometry.attributes.position.array.slice();
        n0 = bel.geometry.attributes.normal.array.slice();
        bel.geometry.computeBoundingSphere();
        bel.geometry.boundingSphere.radius += 0.03;
      }
      const P1 = bel.geometry.attributes.position,
        N1 = bel.geometry.attributes.normal;
      for (let i = 0; i < p0.length; i += 3) {
        const u = Math.min(1, Math.max(0, p0[i + 2] / H)),
          cx = Math.cos(rx * u),
          sx = Math.sin(rx * u),
          cy = Math.cos(ry * u),
          sy = Math.sin(ry * u);
        for (const [a, b] of [
          [p0, P1.array],
          [n0, N1.array],
        ]) {
          const x = a[i],
            y = a[i + 1],
            z = a[i + 2],
            w = z * cy - x * sy;
          b[i] = x * cy + z * sy;
          b[i + 1] = y * cx - w * sx;
          b[i + 2] = y * sx + w * cx;
        }
      }
      P1.needsUpdate = N1.needsUpdate = true;
    };
    A = (q) => {
      pv.rotation.set(q[0], q[1], 0);
      flex(q[0], q[1]);
    };
  } else if (/^(rud|toe)[LR]$/.test(id)) {
    // 따로 서 있는 페달 두 장이 반대로 움직인다. 윗부분을 누르면 발끝 브레이크(toe)다
    const who = id[3],
      W = 0.126,
      H = 0.24,
      rb = mRib || (mRib = ribs('#3c4b55', '#1d262c')),
      hp = (x0, y0, x1, y1, r) => {
        // 위쪽 모서리만 둥근 발판
        const s = new X3.Shape();
        s.moveTo(x0, y0);
        s.lineTo(x1, y0);
        s.lineTo(x1, y1 - r);
        s.quadraticCurveTo(x1, y1, x1 - r, y1);
        s.lineTo(x0 + r, y1);
        s.quadraticCurveTo(x0, y1, x0, y1 - r);
        return new X3.ShapeGeometry(s, 8);
      },
      rim = [];
    for (let i = 0; i < 40; i++) {
      // 둘레를 도는 도톰한 테
      const a = (i / 40) * Math.PI * 2,
        e = (q) => Math.sign(q) * Math.abs(q) ** 0.22;
      rim.push(v3((e(Math.cos(a)) * (W - 0.008)) / 2, H / 2 + (e(Math.sin(a)) * (H - 0.008)) / 2, 0.012));
    }
    if (id[0] === 'r') {
      const Ps = [-1, 1].map((q) => {
        const k = new X3.Group(),
          t = new X3.Group(),
          tp = mesh(hp(-W / 2 + 0.008, 0.16, W / 2 - 0.008, H - 0.007, 0.018), rb, 0, 0, 0.0126);
        k.position.x = q * 0.146;
        tp.userData.own = 'toe' + who;
        t.add(
          tile(W, H, 0.012, 0.022, mBlk, 0, H / 2, 0),
          mesh(hp(-W / 2 + 0.008, 0.007, W / 2 - 0.008, 0.16, 0), rb, 0, 0, 0.0126),
          tp,
          mesh(new X3.TubeGeometry(new X3.CatmullRomCurve3(rim, true), 120, 0.0052, 10, true), mGls),
          Bx(0.03, 0.14, 0.03, mBlk, 0, 0.09, -0.018),
          Cy(0.011, 0.011, 0.09, mGls, 0, 0.02, -0.014, 18).rotateZ(z90),
        );
        k.add(t);
        pv.add(k);
        k.traverse((m) => (m.userData.side = q));
        return { k, t };
      });
      T = () => [
        // 트림을 돌리면 페달의 가운데도 함께 옮겨 간다
        Math.max(-1, Math.min(1, (S.rudA || 0) + (S.v.rt || 0) / 20)),
        ((V('padj' + who) ?? 5) - 5) * 0.004,
        V('toe' + who) & 1 ? 1 : 0,
        V('toe' + who) >= 2 ? 1 : 0,
      ];
      A = ([r, ad, bl, br]) =>
        Ps.forEach((p, i) => {
          const q = i ? 1 : -1;
          p.k.position.y = q * r * 0.038 + ad - 0.078;
          p.k.position.z = 0.052 - q * r * 0.012;
          p.t.rotation.x = 0.24 - (i ? br : bl) * 0.3;
        });
    }
  } else if (/^padj/.test(id)) {
    // 두 페달 사이의 검은 몸통: 원판 위 T자 손잡이, 흰 눈금창, 골진 발 받침 두 줄
    const s = new X3.Shape(),
      hs = Mt('#1b2126', 0.5, 0.1, 0.3),
      rb = mRib || (mRib = ribs('#3c4b55', '#1d262c')),
      z = 0.062;
    [
      [-0.026, 0.05],
      [0.026, 0.05],
      [0.07, -0.078],
      [0.07, -0.25],
      [0.008, -0.25],
      [0.008, -0.1],
      [-0.008, -0.1],
      [-0.008, -0.25],
      [-0.07, -0.25],
      [-0.07, -0.078],
    ].forEach((q, i) => (i ? s.lineTo(...q) : s.moveTo(...q)));
    o.add(
      mesh(
        new X3.ExtrudeGeometry(s, { depth: 0.084, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3 }),
        hs,
        0,
        0,
        z - 0.087,
      ),
      Bx(0.02, 0.16, 0.05, mBlk, 0, -0.17, z - 0.05),
      Cy(0.034, 0.035, 0.005, mGls, 0, 0, z + 0.0025, 40).rotateX(z90),
      tile(0.03, 0.03, 0.004, 0.004, mBlk, 0, -0.06, z),
      tile(0.021, 0.021, 0.003, 0.002, mWht, 0, -0.06, z + 0.002),
      Bx(0.021, 0.0016, 0.001, mBlk, 0, -0.06, z + 0.0053),
      ...[40, 140, 270].map((a) =>
        Cy(0.0026, 0.0026, 0.002, mMet, Math.cos(a / 57.3) * 0.028, Math.sin(a / 57.3) * 0.028, z + 0.0055, 10).rotateX(
          z90,
        ),
      ),
    );
    for (const q of [-1, 1]) {
      const fr = mesh(
        new X3.ShapeGeometry(rrect(new X3.Shape(), 0, 0, 0.05, 0.11, 0.002)),
        rb,
        q * 0.039,
        -0.165,
        z + 0.0042,
      );
      o.add(tile(0.052, 0.12, 0.004, 0.003, mBlk, q * 0.039, -0.165, z), fr);
      for (const y of [-0.097, -0.234]) {
        o.add(tile(0.054, 0.028, 0.007, 0.003, mGls, q * 0.039, y, z));
        for (const e of [-1, 1])
          o.add(Cy(0.003, 0.003, 0.002, mMet, q * 0.039 + e * 0.017, y, z + 0.0075, 10).rotateX(z90));
      }
    }
    const t1 = plate(0.054, 0.018, ['PULL', 'TO ADJUST'], '#15191c', '#e6eae8'),
      t2 = plate(0.012, 0.044, [...'PEDALS'], '#15191c', '#e6eae8');
    t1.position.set(0, 0.031, z + 0.0262);
    t2.position.set(0, -0.0025, z + 0.0262);
    pv.add(
      tile(0.06, 0.022, 0.014, 0.004, mGls, 0, 0.031, z + 0.012),
      tile(0.018, 0.056, 0.014, 0.004, mGls, 0, 0.001, z + 0.012),
      Cy(0.008, 0.008, 0.02, mMet, 0, 0.012, z + 0.006, 16).rotateX(z90),
      t1,
      t2,
    );
    T = () => [LIFT[id] ? 0.016 : 0, ((V(id) ?? 5) - 5) * 0.0011];
    A = (q) => pv.position.set(0, q[1], q[0]);
  } else if (/^tiller/.test(id)) {
    // 둥근 몸통에서 갈고리처럼 휘어 나온 손잡이
    const sd = id === 'tillerL' ? 1 : -1;
    o.add(Cy(0.026, 0.029, 0.01, mGls, 0, 0, 0.005, 36).rotateX(z90));
    pv.add(
      mesh(
        loft([
          [0, 0, 0.008, 0.024, 0.024],
          [0, 0, 0.018, 0.021, 0.021],
          [0, 0, 0.03, 0.02, 0.02],
          [0, 0, 0.042, 0.021, 0.021],
          [0, 0, 0.05, 0.018, 0.018],
          [0, 0, 0.0535, 0.011, 0.011],
        ]),
        mGls,
      ),
      tube(
        [
          [0, 0, 0.042],
          [-sd * 0.02, 0.006, 0.046],
          [-sd * 0.036, 0.022, 0.047],
          [-sd * 0.03, 0.042, 0.047],
          [-sd * 0.008, 0.05, 0.047],
          [sd * 0.014, 0.046, 0.046],
          [sd * 0.026, 0.042, 0.044],
        ],
        0.0098,
        mGls,
      ),
      mesh(new X3.SphereGeometry(0.0112, 16, 12), mGls, sd * 0.027, 0.0415, 0.0438),
    );
    const pd = Cy(0.0125, 0.0135, 0.006, mBlk, 0, 0, 0.0565, 28).rotateX(z90),
      pt = plate(0.018, 0.009, ['PEDAL', 'DISC'], '#14181b', '#e6eae8');
    pt.position.set(0, 0, 0.0602);
    pt.rotation.z = -sd * 0.5;
    pd.userData.own = pt.userData.own = 'pdisc' + id[6];
    const pg = new X3.Group();
    pg.add(pd, pt);
    pv.add(pg);
    motion(
      pd.userData.own,
      () => [V(pd.userData.own) ? -0.0028 : 0],
      (q) => (pg.position.z = q[0]),
      30,
    );
    T = () => [V(id) === 1 ? 0.8 : V(id) === 2 ? -0.8 : id === 'tillerL' ? -S.hand[3] : 0];
    A = (q) => (pv.rotation.z = q[0]);
  }
  bake(pv);
  bake(o);
  o.traverse((m) => {
    if (m.isMesh) {
      m.userData.ctl = m.userData.own || id;
      pickables.push(m);
    }
  });
  GHO[id] = { o, pv, T, A, cur: motion(id, T, A) };
}
let _mg, mBel, mRib, mNvy, mLow;
/* 가로로 골이 진 발판. 도형의 좌표(m)를 그대로 무늬 좌표로 쓴다 */
function ribs(a, b) {
  const t = pattern(
    8,
    32,
    (c) => {
      c.fillStyle = a;
      c.fillRect(0, 0, 8, 32);
      c.fillStyle = b;
      c.fillRect(0, 18, 8, 14);
      c.fillStyle = '#5d6f7a';
      c.fillRect(0, 2, 8, 3);
    },
    1,
    200,
  );
  return Tx(t, 0.55, 0.3);
}
const mGlow = () => _mg || (_mg = new X3.MeshBasicMaterial({ color: '#d99a3c' }));
const GM = {};
/* 덮개: 위쪽 경첩으로 열린다 */
function buildGuard(p, c, grp) {
  const o = new X3.Group(),
    w = c.w / 1000 + (c.red ? 0.006 : 0.0018),
    h = c.h / 1000 + (c.red ? 0.006 : 0.0018),
    red = c.g === 'r',
    open = !red || c.red || c.gf, // 속이 보이는 살 모양 덮개
    m = GM[c.g] || (GM[c.g] = Mt(red ? '#bf2a20' : '#1c2124', 0.4, 0, red ? 0.38 : 0.5));
  o.position.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000 + h / 2, 0.0075);
  const d = 0.005;
  o.add(
    ...(open
      ? [
          Bx(w, h * 0.16, 0.0016, m, 0, -h * 0.08, d),
          Bx(w, h * (c.red ? 0.1 : 0.07), 0.0016, m, 0, -h * 0.96, d),
          ...(c.red
            ? [Cy(0.0028, 0.0028, w * 0.55, mBlk, 0, -0.003, d + 0.001, 14).rotateZ(Math.PI / 2)]
            : [Bx(w, h * 0.06, 0.0014, m, 0, -h * 0.55, d), Bx(w * 0.06, h, 0.0014, m, 0, -h / 2, d)]),
          ...[-1, 1].map((q) => Bx(w * 0.07, h, 0.0016, m, q * w * 0.465, -h / 2, d)),
        ]
      : [Bx(w, h, 0.0016, m, 0, -h / 2, d)]),
    Bx(w, 0.0012, d, m, 0, -h, d / 2),
    // 손가락을 거는 아래쪽 혀와 세로 골
    Bx(w * (c.red ? 0.3 : 0.5), c.red ? 0.009 : 0.005, 0.0016, m, 0, -h - (c.red ? 0.004 : 0.002), d + 0.0012).rotateX(
      0.5,
    ),
    Bx(0.0012, h, d, m, -w / 2, -h / 2, d / 2),
    Bx(0.0012, h, d, m, w / 2, -h / 2, d / 2),
    Cy(0.0012, 0.0012, w, mMet, 0, 0, d / 2, 8).rotateZ(Math.PI / 2),
  );
  bake(o);
  grp.add(o);
  motion(
    'gd:' + c.id,
    () => [S.gd[c.id] ? -1.95 : 0],
    (q) => (o.rotation.x = q[0]),
  );
}
/* 회로차단기 손잡이: 검은 몸통은 같은 모양을 한꺼번에, 숫자가 적힌 머리는 한 덩어리로 그린다 */
const CBA = ['3', '5', '7½', '10', '15', '']; // 머리에 적는 암페어. 빈칸은 이름을 모르는 것
function buildCBs(p, grp) {
  const L = p.cs.filter((c) => c.t === 'cb'),
    cy = (r1, r2, h, z) => new X3.CylinderGeometry(r1, r2, h, 26).rotateX(Math.PI / 2).translate(0, 0, z),
    k = p.id === 'aft' ? 1 : 0.9,
    X = (c) => (c.x - p.w / 2) / 1000,
    Y = (c) => (p.h / 2 - c.y) / 1000,
    mt = new X3.Matrix4(),
    inst = (g, n) => {
      const im = new X3.InstancedMesh(g, knobMat, n);
      im.frustumCulled = false;
      grp.add(im);
      return im;
    },
    base = inst(
      mergeCol([
        [cy(0.0088, 0.0096, 0.003, 0.0015), '#0c0f11'],
        [new X3.TorusGeometry(0.0084, 0.0011, 8, 26).translate(0, 0, 0.003), '#1b2023'],
      ]),
      L.length,
    ),
    stem = inst(
      mergeCol([
        [cy(0.0058, 0.0058, 0.014, 0), '#e9ebe8'],
        [cy(0.0066, 0.0074, 0.0052, 0.0076), '#0e1214'],
        [new X3.TorusGeometry(0.0064, 0.0009, 8, 26).translate(0, 0, 0.0101), '#15191b'],
      ]),
      L.length,
    ),
    at = pattern(64 * CBA.length, 128, (c) => {
      for (const q of [0, 1])
        CBA.forEach((t, i) => {
          c.fillStyle = q ? '#0c4630' : '#0c0f11';
          c.fillRect(i * 64, q * 64, 64, 64);
          c.strokeStyle = q ? '#1d8a5c' : '#2b3236';
          c.lineWidth = 3;
          c.beginPath();
          c.arc(i * 64 + 32, q * 64 + 32, 27, 0, 7);
          c.stroke();
          txt(c, t, i * 64 + 32, q * 64 + 34, t.length > 1 ? 28 : 36, '#eef1ef');
        });
    }),
    cap = new X3.CircleGeometry(0.0062 * k, 22).toNonIndexed(),
    n = cap.attributes.position.count,
    g = new X3.BufferGeometry(),
    pos = new Float32Array(L.length * n * 3),
    nor = new Float32Array(L.length * n * 3),
    uv = new Float32Array(L.length * n * 2);
  L.forEach((c, i) => {
    const a = Math.max(0, CBA.indexOf(c.amp ? String(c.amp) : ''));
    for (let j = 0; j < n; j++) {
      const q = (i * n + j) * 3;
      pos[q] = cap.attributes.position.getX(j) + X(c);
      pos[q + 1] = cap.attributes.position.getY(j) + Y(c);
      nor[q + 2] = 1;
      uv[(i * n + j) * 2] = (a + cap.attributes.uv.getX(j)) / CBA.length;
      uv[(i * n + j) * 2 + 1] = ((c.mon ? 0 : 1) + cap.attributes.uv.getY(j)) / 2;
    }
  });
  g.setAttribute('position', new X3.BufferAttribute(pos, 3));
  g.setAttribute('normal', new X3.BufferAttribute(nor, 3));
  g.setAttribute('uv', new X3.BufferAttribute(uv, 2));
  const top = mesh(g, Tx(at, 0.35, 0.42));
  top.frustumCulled = false;
  grp.add(top);
  const sc = new X3.Vector3(k, k, 1),
    q0 = new X3.Quaternion();
  L.forEach((c, i) => {
    base.setMatrixAt(i, mt.compose(v3(X(c), Y(c), 0), q0, sc));
    motion(
      c.id,
      () => [V(c.id) ? 0.0075 : 0],
      (q) => {
        stem.setMatrixAt(i, mt.compose(v3(X(c), Y(c), q[0]), q0, sc));
        stem.instanceMatrix.needsUpdate = true;
        for (let j = 0; j < n; j++) pos[(i * n + j) * 3 + 2] = 0.01035 + q[0];
        g.attributes.position.needsUpdate = true;
      },
    );
  });
  if (p.id !== 'aft') return;
  // 차단기가 없는 칸을 막은 둥근 마개
  const B = Object.keys(CBS).flatMap((r) => CBS[r].b.map((n) => [r, n])),
    bl = inst(
      mergeCol([
        [
          new X3.SphereGeometry(0.0108, 26, 8, 0, 7, 0, 1.2)
            .rotateX(Math.PI / 2)
            .scale(0.95, 0.95, 0.35)
            .translate(0, 0, -0.0012),
          '#33414d',
        ],
      ]),
      B.length,
    );
  B.forEach(([r, n], i) => {
    const m = p.mods.find((e) => e.cbr === r);
    bl.setMatrixAt(i, mt.makeTranslation((m.x + cbX(r, n) - p.w / 2) / 1000, (p.h / 2 - m.y - 47) / 1000, 0));
  });
}
/* 조종석 안쪽인가. 시점이 벽, 천장, 앞유리 밖으로 나가지 않게 막는 데 쓴다 */
function ckIn({ x, y, z }) {
  const c = Math.abs(x),
    side = z < 0.12 ? 1.19 + (z - 0.12) * 0.234 : Math.min(1.34, 1.19 + (z - 0.12) * 0.203),
    // 옆 창틀 아래의 튀어나온 벽(sideFrame의 depth). 앞쪽은 계기판에서 조종사 쪽으로 더 나온다(pull)
    box =
      y > 0.88 && y < 1.14
        ? 0.09 * Math.max(0, Math.min(1, (0.12 - z) / 0.3)) + 0.05 * Math.max(0, Math.min(1, (-0.4 - z) / 0.25))
        : 0,
    wall = side - 0.07 - box - Math.max(0, y - 1.08) * 0.42,
    roof = (z < 0.2 ? 1.53 + (z + 0.54) * 0.35 : 1.79 + (z - 0.2) * 0.135) - 0.05 - Math.max(0, c - 0.34) * 0.42,
    back = x > 0 ? 1.11 : x < -0.6 ? 0.88 : 1.8,
    front = y < 1.2 ? -0.88 : -1.1 + (y - 1.17) * 0.87 + c * 0.33;
  return y > 0.1 && y < roof && c < wall && z < back && z > front;
}
/* 바라보는 점 t에서 dir 쪽으로 d만큼 물러나되, 벽에 닿기 전에 멈춘 거리 */
function ckRoom(t, dir, d) {
  const p = v3(0, 0, 0);
  let s = 0.1;
  // 패널 바로 앞은 경계에 걸쳐 있으므로 10cm 앞에서부터 잰다
  while (s < d && ckIn(p.copy(t).addScaledVector(dir, s + 0.02))) s += 0.02;
  return Math.min(s, d);
}
/* ── 전체 조립 ── */
const pedY = (z) => 0.545 + (0.03 - z) * 0.2126;
const PLACE = {
  // 중심, 위 방향, 법선
  // kx: 좌우 배율. 콘솔 안쪽 면(x 0.683)에 닿지 않는 너비
  rudL: { a: [-0.45, 0.487, -0.694], b: [-0.45, 0.692, -0.914], k: 1.14, kx: 1.05 },
  rudR: { a: [0.45, 0.487, -0.694], b: [0.45, 0.692, -0.914], k: 1.14, kx: 1.05 },
  ovhd: { a: [0, 1.52, -0.56], b: [0, 1.8, 0.18] },
  aft: { a: [0, 1.8, 0.235], b: [0, 1.885, 0.865] },
  main: { a: [0, 0.73, -0.8], b: [0, 1.12, -0.9] },
  // k: 실제 크기 배율. 날개 두 장은 X 방향으로 조종사 쪽으로 꺾인다
  // 사진에서는 세 장이 이음새만 두고 바로 붙어 있다. 배율이나 자리를 바꾸면 glareTop의 꺾이는 점도 함께 옮긴다
  glare: { a: [0, 1.1425, -0.772], b: [0, 1.2305, -0.799], k: 0.654 },
  glareL: { a: [-0.435, 1.1529, -0.758], b: [-0.435, 1.2229, -0.78], x: [0.329, -0.001, -0.035], k: 0.654 },
  glareR: { a: [0.435, 1.1529, -0.758], b: [0.435, 1.2229, -0.78], x: [0.329, 0.001, 0.035], k: 0.654 },
  // 페데스탈은 앞뒤가 한 평면이다(약 12도). pedY(z)가 그 높이
  pedF: { a: [0, 0.6697, -0.5569], b: [0, 0.7196, -0.7917] },
  pedA: { a: [0, 0.545, 0.03], b: [0, 0.6697, -0.5569] },
  conL: { a: [-0.845, 0.8186, -0.34], b: [-0.845, 0.8186, -0.72] },
  conR: { a: [0.845, 0.8186, -0.34], b: [0.845, 0.8186, -0.72] },
  rear: { a: [0.42, 1.0, 1.142], b: [0.42, 1.76, 1.142], x: -1 }, // 뒤를 보고 있다
};
const lamps = {};
/* 시간대 밝기. d: 1 낮 ~ 0 밤 */
function setLight(d) {
  const pw = Q.pwr(),
    nt = d > 0.9 ? 0 : d > 0.1 ? 0.45 : 1,
    dm = pw && !cut('dome') ? V('dome') : 0;
  NL.nt.value = nt;
  NL.ov.value = pw ? 0.25 + V('ovinteg') * 0.1 : 0;
  NL.mn.value = pw ? 0.25 + V('integ') * 0.1 : 0;
  NL.an.value = pw ? (V('annlt') ? 1 : 0.55) : 0;
  lamps.hemi.intensity = 0.03 + 0.41 * d;
  const T = TODS[TOD],
    sl = Math.max(...T.sl);
  lamps.sun.color.setRGB(...T.sl.map((q) => q / sl));
  lamps.sun.intensity = d > 0.9 ? 0.95 : d > 0.1 ? 0.8 : 0;
  SH.uDay.value = d > 0.1 ? 1 : 0;
  SH.uSky.value.set(d > 0.9 ? '#eef6ff' : '#ffdcc4');
  sunK = '';
  lamps.lamp.color.set('#fff2df').lerp(new X3.Color('#ffb066'), nt);
  lamps.lamp.intensity = 0.03 * d + [0, 0.1, 0.25][dm] * (0.35 + 0.65 * nt);
  setLamps(nt, pw, dm);
  _mg && _mg.color.set('#d99a3c').multiplyScalar(pw ? 1 : 0.35 + 0.65 * d);
  // 밤의 DOME은 물체를 스스로 빛나게 하기보다 천장등의 빛으로 밝힌다. 그래야 푸른 잿빛이 돌지 않는다
  const amb = 0.035 + 0.965 * d + [0, 0.04, 0.1][dm] * nt;
  for (const m of glow) m.emissiveIntensity = m.userData.e0 * Math.min(1, amb);
  for (const k in PW) {
    const e = PW[k].mat;
    e.emissiveIntensity = e.userData.e0 * Math.min(1, amb);
  }
  need = true;
}
/* 작은 광원들의 세기. 밝기 노브, 화면 밝기, 전원을 그대로 따른다. 낮에는 거의 묻힌다 */
function setLamps(nt, pw, dm) {
  const ac = Q.ac(),
    k = 0.12 + 0.88 * nt,
    br = (id) => (ac ? (V(id) ?? 5) / 5 : 0) * 0.16 * k,
    fl = pw ? (V('fldmain') / 10) * (0.3 + 0.7 * nt) : 0;
  for (const q of ['fldL', 'fldC', 'fldR']) lsSet(q, fl * (0.85 + 1.7 * nt));
  lsSet('pedF', (pw ? (V('fldped') / 10) * (0.3 + 0.7 * nt) : 0) * (1.3 + 1.6 * nt));
  // CONSOLE/FLOOR: 콘솔 옆과 페달 위, 두 곳에서 바닥을 비춘다
  for (const s of ['L', 'R']) {
    const c = pw ? [0, 0.34, 1][V('cf' + s) || 0] * (0.5 + 0.5 * nt) : 0;
    lsSet('cf' + s, c * 1.25);
    lsSet('ft' + s, c * 0.9);
  }
  lsSet('pfdL', br('bL0'));
  lsSet('ndL', br('bL1') * 0.5);
  lsSet('pfdR', br('bR0'));
  lsSet('ndR', br('bR1') * 0.5);
  lsSet('ewd', br('ecbu') * 0.7);
  lsSet('sd', br('ecbl') * 0.6);
  for (const q of ['mcL', 'mcR']) lsSet(q, ac ? 0.05 * nt : 0);
  for (const q of ['fcu', 'ped']) lsSet(q, NL.mn.value * 0.07 * nt);
  for (const q of ['ovA', 'ovB']) lsSet(q, NL.ov.value * 0.06 * nt);
  for (const q of ['domL', 'domR']) lsSet(q, [0, 0.35, 1][dm] * (0.35 + 0.65 * nt) * 1.1);
  for (const q of ['emL', 'emR']) lsSet(q, NL.mn.value * 0.22 * nt);
  for (const q of ['bncL', 'bncR']) lsSet(q, (1 - nt) * 0.62);
  lsSet('rdL', pw ? (V('readL') / 10) * 2.6 : 0);
  lsSet('rdR', pw ? (V('readR') / 10) * 2.6 : 0);
  lamps.dm && (lamps.dm.emissiveIntensity = 0.05 + 0.3 * SH.uDay.value + [0, 0.5, 1.3][dm]);
  if (lamps.fl) {
    lamps.fl.emissiveIntensity = 0.04 + fl * 1.1 * nt;
    lamps.fl.emissive.set('#dbe9ff').lerp(new X3.Color('#ff9a45'), nt);
  }
  if (contact.m) contact.m.opacity = 0.5 - 0.35 * nt; // 밤에는 글자 둘레의 불빛을 가리지 않게 옅게
  lamps.ceil && (lamps.ceil.emissiveIntensity = 0.03 + [0, 0.4, 1][dm] * (0.4 + 0.6 * nt));
}
/* 햇빛 방향을 비행기 안 기준으로 바꾼다. 방향이 바뀌었을 때만 그림자를 다시 그린다 */
let sunK = '';
const sunV = new X3.Vector3(),
  sunQ = new X3.Quaternion();
function cabinSun() {
  // 공항에서는 계류장 불빛이라 따뜻하고, 높이 오를수록 달빛만 남아 차갑고 어둡다
  if (!SH.uDay.value) {
    const h = Math.min(1, Math.max(0, (S.fl.alt || 0) / 2500));
    SH.uNk.value.set(0.62 - 0.5 * h, 0.58 - 0.4 * h, 0.58 - 0.27 * h);
  }
  sunV.copy(LU.uSun.value).applyQuaternion(sunQ.setFromRotationMatrix(acM).invert());
  const k = [sunV.x, sunV.y, sunV.z].map((q) => Math.round(q * QLT[QN].sq)).join() + lamps.sun.intensity;
  if (k === sunK && !movedK) return;
  sunK = k;
  movedK = 0;
  lamps.sun.position.copy(sunV).multiplyScalar(4).add(lamps.sun.target.position);
  gl.shadowMap.needsUpdate = true;
}
let movedK = 0; // 레버 따위가 움직여 그림자를 다시 그려야 하면 1
function buildScene() {
  gl.shadowMap.enabled = true;
  gl.shadowMap.autoUpdate = false;
  mBlk = Mt('#1a1e21');
  mGry = Mt('#5d7686');
  mWht = Mt('#e4e7e5', 0.5);
  mLev = Mt('#9aa5ad', 0.45, 0.1);
  mRed = Mt('#b3221b');
  mMet = Mt('#b7bfc3', 0.35, 0.6);
  mStl = Mt('#aeb1b0', 0.34, 0.65, 0.24);
  mHnd = Mt('#1d2124', 0.2, 0.05, 0.35); // 레버 손잡이: 둥근 면이 읽히도록 mGls보다 조금 밝다
  mTog = Mt('#c6c7c4', 0.26, 0.7, 0.4); // 토글: 사진에서 반짝이는 금속으로 보인다(도금 종류는 미확인)
  mGls = Mt('#101315', 0.17, 0.05, 0.35);
  mBel = Mt('#84a6bd', 0.85);
  knobMat = new X3.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    emissive: '#ffffff',
    emissiveIntensity: 0.36,
  });
  shade(knobMat, 1, { vc: 1 });
  knobMat.userData.e0 = 0.36;
  glow.push(knobMat);
  scene.add((lamps.hemi = new X3.HemisphereLight('#eef4f8', '#7d7f80', 0.44)));
  const small0 = Math.min(innerWidth, innerHeight) < 600;
  const sun = (lamps.sun = new X3.DirectionalLight('#fff2dc', 0.3));
  sun.castShadow = true;
  sun.shadow.mapSize.set(small0 ? 1024 : 2048, small0 ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 0.5, far: 7 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.004;
  sun.target.position.set(0, 1, 0);
  scene.add(sun, sun.target);
  const lamp = (lamps.lamp = new X3.PointLight('#fff2df', 0.14, 5));
  lamp.position.set(0, 1.45, 0.5);
  scene.add(lamp);
  const mx = gl.capabilities.getMaxAnisotropy(),
    mts = Math.min(4096, gl.capabilities.maxTextureSize),
    small = Math.min(innerWidth, innerHeight) < 600;
  for (const p of Object.values(P)) {
    const s = Math.min(p.s * (small ? 0.82 : 1), mts / p.w, (mts - PALH) / p.h),
      cv = document.createElement('canvas');
    cv.width = Math.floor(p.w * s);
    cv.height = Math.floor(p.h * s) + PALH;
    const tex = new X3.CanvasTexture(cv);
    tex.anisotropy = Math.min(8, mx);
    tex.generateMipmaps = true;
    const e0 = /^(ovhd|aft)$/.test(p.id) ? 0.78 : 0.52,
      mat = new X3.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: '#ffffff',
        emissiveIntensity: e0,
        roughness: 0.75,
      });
    mat.userData.e0 = e0;
    if (/^(con|rud)/.test(p.id)) ((mat.transparent = true), (mat.alphaTest = 0.35)); // 판 없이 장치만 보인다
    backlit(shade(mat, 0.6, { cap: 1 }), p.id, (PALH + 1) / cv.height);
    const pw = (PW[p.id] = { cv, s, tex, mat, btn: {} });
    const a = v3(...PLACE[p.id].a),
      b = v3(...PLACE[p.id].b),
      x0 = PLACE[p.id].x || 1,
      Xv = (x0.length ? v3(...x0) : v3(x0, 0, 0)).normalize(),
      N = new X3.Vector3().crossVectors(Xv, b.clone().sub(a)).normalize(),
      Uv = new X3.Vector3().crossVectors(N, Xv),
      grp = new X3.Group();
    grp.position.copy(a.clone().add(b).multiplyScalar(0.5));
    grp.quaternion.setFromRotationMatrix(new X3.Matrix4().makeBasis(Xv, Uv, N));
    grp.scale.setScalar(PLACE[p.id].k || 1);
    if (PLACE[p.id].kx) grp.scale.x = PLACE[p.id].kx;
    scene.add(grp);
    Object.assign(pw, { grp, U: Uv, X: Xv, N });
    const pg =
        p.id === 'main'
          ? mainPlate(p)
          : p.id === 'pedA'
            ? rectsPlate(p, PEDR)
            : /^glare[LR]$/.test(p.id)
              ? wingPlate(p)
              : new X3.PlaneGeometry(p.w / 1000, p.h / 1000, Math.ceil(p.w / 35), Math.ceil(p.h / 35)),
      uv = pg.attributes.uv,
      fh = (p.h * s) / cv.height;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - fh * (1 - uv.getY(i)));
    const pl = mesh(pg, mat);
    pl.userData.panel = p.id;
    pickables.push(pl);
    pw.bm = mesh(mergedButtons(p), mat);
    grp.add(
      pl,
      pw.bm,
      ...(p.id === 'pedA'
        ? PEDR.map(([x, y, w, h]) =>
            Bx(
              w / 1000 + 0.008,
              h / 1000 + 0.004,
              0.03,
              mBlk,
              (x + w / 2 - 230) / 1000,
              (300 - y - h / 2) / 1000,
              -0.0165,
            ),
          )
        : []),
      p.id === 'main'
        ? mainBack()
        : /^(pedA|con[LR]|rud[LR]|glare[LR])$/.test(p.id)
          ? new X3.Group()
          : Bx(p.w / 1000 + 0.012, p.h / 1000 + 0.012, 0.03, mBlk, 0, 0, -0.0165),
    );
    if (p.id === 'main') duFrames(p, grp);
    if (p.id === 'ovhd') grp.add(Bx(0.72, 0.84, 0.012, Mt('#8296a2', 0.9, 0, 0.35), 0, 0, -0.034));
    if (/^(aft|rear)$/.test(p.id)) buildCBs(p, grp);
    for (const c of p.cs)
      if (c.slot) {
        // 접이식 테이블이 들어 있는 홈: 검은 틈에 막대 두 줄
        const q = new X3.Group();
        q.add(
          tile(0.326, 0.028, 0.006, 0.004, mGls, 0, 0, 0),
          ...[0.006, -0.006].map((y) => Cy(0.0042, 0.0042, 0.31, mBlk, 0, y, 0.008, 12).rotateZ(Math.PI / 2)),
          ...[-1, 1].map((e) => tile(0.014, 0.034, 0.012, 0.004, mBlk, e * 0.157, 0, 0)),
        );
        q.position.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0);
        bake(q);
        q.children.forEach((m) => {
          m.userData.ctl = c.id;
          pickables.push(m);
        });
        grp.add(q);
      }
    contacts(p, grp);
    if (p.id === 'pedA') pedExtra(p, grp, mat, fh);
    for (const c of p.cs) {
      if (c.t === 'knob' || c.t === 'tog' || c.t === 'lev') buildMover(p, c, grp);
      if (c.t === 'pb' && c.g) buildGuard(p, c, grp);
      if (c.t === 'du') {
        if (!duTex[c.scr]) {
          const q = document.createElement('canvas');
          const z = Math.min(innerWidth, innerHeight) < 600 ? 640 : 896;
          q.width = z;
          q.height = c.scr === 'mcdu' ? z * 0.875 : z;
          const t = new X3.CanvasTexture(q);
          t.anisotropy = Math.min(8, mx);
          duTex[c.scr] = { cv: q, tex: t, mat: glassMat(t, c.w / 1000, c.h / 1000) };
        }
        const d = mesh(
          new X3.PlaneGeometry(c.w / 1000, c.h / 1000),
          duTex[c.scr].mat,
          (c.x - p.w / 2) / 1000,
          (p.h / 2 - c.y) / 1000,
          0.0015,
        );
        d.userData.ctl = c.id;
        duMesh[c.id] = d;
        pickables.push(d);
        grp.add(d);
      }
    }
  }
  shell();
  readLamps();
  bakeLight();
}
/* 노브와 스위치 밑동의 접촉 그림자. 패널마다 판 위에 얹은 얇은 얼룩을 한 장으로 합쳐 그린다 */
const contact = { m: null, L: [] };
function contacts(p, grp) {
  if (/^(con|rud)/.test(p.id)) return;
  if (!contact.m) {
    const t = pattern(64, 64, (c) => {
      const r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(0,0,0,1)');
      r.addColorStop(0.62, 'rgba(0,0,0,.85)');
      r.addColorStop(0.8, 'rgba(0,0,0,.3)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = r;
      c.fillRect(0, 0, 64, 64);
    });
    contact.m = new X3.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
  }
  const pos = [],
    uv = [];
  for (const c of p.cs) {
    if (!/^(knob|tog)$/.test(c.t) || c.w > 60) continue;
    const r = ((c.t === 'tog' ? Math.min(c.w, c.h) * 0.45 : Math.min(c.w, c.h) / 2) * 1.42) / 1000,
      x = (c.x - p.w / 2) / 1000,
      y = (p.h / 2 - c.y) / 1000 - r * 0.08;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(x + a * r, y + b * r, 0.0003);
      uv.push((a + 1) / 2, (b + 1) / 2);
    }
  }
  if (!pos.length) return;
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(uv, 2));
  const o = mesh(g, contact.m);
  grp.add(o);
  contact.L.push(o);
}
/* ── 화질 단계 ──
   pr 해상도 상한, fx 재질 단계(SH.uFx), sh 조종석 그림자, wsh 바깥 그림자, sq 햇빛이 이만큼 움직이면 그림자를 다시 그림,
   tree 나무, cloud 구름의 비율. 0은 기기 크기에 맞춘 원래 값 */
const QLT = {
  low: { n: '낮음', pr: 1.25, fx: 0, sh: 1024, wsh: 1024, sq: 25, tree: 0.4, cloud: 0.4 },
  mid: { n: '보통', pr: 2, fx: 1, sh: 0, wsh: 0, sq: 100, tree: 1, cloud: 1 },
  high: { n: '높음', pr: 2.5, fx: 2, sh: 4096, wsh: 2048, sq: 100, tree: 1, cloud: 1 },
};
let QN = 'mid';
function setQuality(k) {
  QN = QLT[k] ? k : 'mid';
  const q = QLT[QN],
    sz = Math.min(q.sh || (Math.min(innerWidth, innerHeight) < 600 ? 1024 : 2048), gl.capabilities.maxTextureSize),
    s = lamps.sun.shadow;
  SH.uFx.value = q.fx;
  contact.L.forEach((o) => (o.visible = q.fx > 0));
  if (s.mapSize.x !== sz) {
    s.mapSize.set(sz, sz);
    if (s.map) (s.map.dispose(), (s.map = null));
  }
  sunK = '';
  worldQuality(q);
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
  need = true;
}
/* 계기 화면 재질. 그림은 유리보다 3mm 안쪽에 있어 보는 각도에 따라 살짝 밀리고,
   밝은 획은 둘레로 번지며, 유리 겉면에는 옆 창의 하늘이 흐리게 비친다 */
function glassMat(t, w, h) {
  const m = new X3.MeshBasicMaterial({ map: t });
  m.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, { uDay: SH.uDay, uSky: SH.uSky, uSz: { value: new X3.Vector2(w, h) } });
    o.vertexShader = o.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp, vTx, vTy, vTn;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWp=(modelMatrix*vec4(position,1.)).xyz; mat3 mm=mat3(modelMatrix);
        vTx=normalize(mm[0]); vTy=normalize(mm[1]); vTn=normalize(mm[2]);`,
      );
    o.fragmentShader = o.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWp, vTx, vTy, vTn; uniform float uDay; uniform vec3 uSky; uniform vec2 uSz;',
      )
      .replace(
        '#include <map_fragment>',
        `vec3 ev=normalize(cameraPosition-vWp);
        vec3 lv=vec3(dot(ev,vTx),dot(ev,vTy),max(.3,dot(ev,vTn)));
        vec2 uv=(vUv-lv.xy/lv.z*.003/uSz-.5)*1.03+.5;
        vec2 ed=smoothstep(vec2(0.),vec2(.004),uv)*smoothstep(vec2(0.),vec2(.004),1.-uv);
        vec3 c=texture2D(map,uv).rgb;
        vec3 g1=texture2D(map,uv,2.2).rgb, g2=texture2D(map,uv,4.).rgb;
        // 가까이 보면 화소 줄이 드러난다
        vec2 px=uv*uSz*4200.; float fw=max(fwidth(px.x),fwidth(px.y));
        vec2 gr=abs(fract(px)-.5); float gk=1.-smoothstep(.16,.5,fw);
        c*=mix(1.,1.16-.5*smoothstep(.3,.5,max(gr.x,gr.y)),gk);
        vec3 im=(c*1.06+g1*.2+g2*.13*mix(1.35,.7,uDay))*ed.x*ed.y*diffuse*mix(.55,1.,smoothstep(.1,.75,lv.z));
        // 유리 반사: 반사된 시선이 옆 창 자리에 닿으면 하늘빛
        vec3 rr=reflect(-ev,vTn);
        float sx=rr.x<0.?-1.:1., tt=(sx*.95-vWp.x)/(abs(rr.x)<.001?.001*sx:rr.x);
        vec3 hp=vWp+rr*tt;
        float wn=smoothstep(.85,1.15,hp.y)*(1.-smoothstep(1.45,1.8,hp.y))*smoothstep(-1.1,-.6,hp.z)*(1.-smoothstep(.4,1.1,hp.z));
        float fr=.045+.5*pow(1.-clamp(lv.z,0.,1.),4.);
        vec3 gl=uSky*uDay*(vec3(.040,.034,.052)*(.8+.9*smoothstep(.0,.7,rr.y))+wn*fr*vec3(1.25,1.2,1.5))+uSky*(1.-uDay)*wn*fr*.05;
        diffuseColor.rgb=im+gl;`,
      );
  };
  m.customProgramCacheKey = () => 'glass';
  return m;
}
/* 화면마다 밝기 노브를 따르고, PFD/ND XFR을 누르면 두 화면이 자리를 바꾼다 */
const duMesh = {},
  DUB = { pfd: 'bL0', nd: 'bL1', pfdR: 'bR0', ndR: 'bR1', ewd: 'ecbu', sd: 'ecbl', ped: 'fldped' }; // ped는 화면이 아니라 천장 조명. 값이 바뀌면 빛을 다시 맞추게 하려고 넣었다
function duLight() {
  duTex.mcdu && duTex.mcdu.mat.color.setScalar(S.mbr || 1);
  for (const k in DUB) {
    const v = V(DUB[k]) ?? 5;
    duTex[k] && duTex[k].mat.color.setScalar(v ? Math.min(1.25, 0.25 + v * 0.15) : 0);
  }
  for (const [s, e] of [
    ['L', ''],
    ['R', 'R'],
  ]) {
    const x = S.xfr[s];
    duMesh['pfd' + s].material = duTex[(x ? 'nd' : 'pfd') + e].mat;
    duMesh['nd' + s].material = duTex[(x ? 'pfd' : 'nd') + e].mat;
  }
  lamps.rd.forEach((m, i) => {
    const v = Q.pwr() ? V(i ? 'readR' : 'readL') || 0 : 0;
    m.emissiveIntensity = 0.3 * SH.uDay.value + 0.06 + v * 0.14;
  });
  lamps.cmp.emissiveIntensity = V('stbyc') && Q.pwr() && !cut('stbyc') ? 0.95 : 0.06;
  need = true;
}
/* 뒤쪽 오버헤드의 둥근 독서등. 노브를 돌린 만큼 무릎과 계기판 아래쪽을 비춘다 */
function readLamps() {
  const g = PW.aft.grp,
    p = P.aft;
  // 벌집 무늬 렌즈
  const lens = pattern(128, 128, (c) => {
      c.fillStyle = '#8d9296';
      c.fillRect(0, 0, 128, 128);
      for (let j = -1; j < 18; j++)
        for (let i = -1; i < 17; i++) {
          const x = i * 8 + (j % 2 ? 4 : 0),
            y = j * 7.2,
            r = c.createRadialGradient(x - 1, y - 1, 0, x, y, 4.2);
          r.addColorStop(0, '#ffffff');
          r.addColorStop(0.6, '#c3c8ca');
          r.addColorStop(1, '#5d6367');
          c.fillStyle = r;
          c.beginPath();
          c.arc(x, y, 3.7, 0, 7);
          c.fill();
        }
    }),
    lamp = (X, Y0, R, tilt) => {
      const m = new X3.MeshStandardMaterial({ map: lens, emissiveMap: lens, emissive: '#fff0d0', roughness: 0.25 }),
        o = new X3.Group(),
        eye = new X3.Group(),
        b = new X3.Group();
      // 렌즈 무늬를 정면에서 본 대로 입힌다
      const dome = new X3.SphereGeometry(R * 1.6, 36, 10, 0, Math.PI * 2, 0, 0.56).rotateX(Math.PI / 2),
        dq = dome.attributes;
      for (let i = 0; i < dq.uv.count; i++)
        dq.uv.setXY(i, 0.5 + dq.position.getX(i) / (R * 1.8), 0.5 + dq.position.getY(i) / (R * 1.8));
      m.emissiveIntensity = 0.06;
      // 패널에 박힌 고리와, 그 안에서 기울어지는 공 모양 등
      b.add(
        mesh(new X3.TorusGeometry(R + 0.004, 0.0042, 14, 44), mGls, 0, 0, 0.001),
        mesh(new X3.CircleGeometry(R + 0.003, 36), mBlk, 0, 0, 0.0006),
      );
      bake(b);
      eye.add(
        mesh(new X3.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 1.0, 1.05).rotateX(Math.PI / 2), mGls, 0, 0, 0),
        mesh(new X3.TorusGeometry(R * 0.88, 0.0022, 10, 40), mGls, 0, 0, R * 0.62),
        mesh(dome, m, 0, 0, -R * 0.74),
      );
      eye.position.z = -R * 0.28;
      eye.rotation.x = tilt;
      o.add(b, eye);
      o.position.set((X - p.w / 2) / 1000, (p.h / 2 - Y0) / 1000, 0);
      g.add(o);
      return m;
    };
  lamps.rd = ['readL', 'readR'].map((k) => lamp(C[k].x - 57, C[k].y, 0.031, 0.16));
  // 가운데 아래의 큰 등과 작은 스피커망
  lamps.dm = lamp(320, 592, 0.029, 0.3);
  const sp = pattern(64, 64, (c) => {
    c.fillStyle = '#aab3b7';
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#15191b';
    for (const [r, n] of [
      [0, 1],
      [10, 6],
      [20, 12],
    ])
      for (let i = 0; i < n; i++) {
        c.beginPath();
        c.arc(32 + Math.cos((i / n) * 6.2832) * r, 32 + Math.sin((i / n) * 6.2832) * r, 2.1, 0, 7);
        c.fill();
      }
  });
  const X = (187 - p.w / 2) / 1000,
    Y = (p.h / 2 - C.toilet.y - 2) / 1000;
  g.add(
    mesh(new X3.CircleGeometry(0.019, 32), Tx(sp, 0.5), X, Y, 0.0022),
    mesh(new X3.TorusGeometry(0.0198, 0.0018, 10, 36), mGls, X, Y, 0.0014),
  );
}
/* 페데스탈의 입체 부분: 추력 레버 언덕, 프린터 손잡이, 뒤쪽 주름판과 송수화기 */
/* 사각형 여러 장으로 된 패널 판. 페데스탈 뒤쪽처럼 중간에 폭이 줄어드는 모양에 쓴다 */
const PEDR = [
  [0, 0, 460, 288],
  [49, 288, 362, 312],
];
function rectsPlate(p, L) {
  const pos = [],
    uv = [],
    nor = [],
    ix = [];
  for (const [x, y, w, h] of L) {
    const nx = Math.ceil(w / 30),
      ny = Math.ceil(h / 30),
      b = pos.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const a = x + (w * i) / nx,
          c = y + (h * j) / ny;
        pos.push((a - p.w / 2) / 1000, (p.h / 2 - c) / 1000, 0);
        uv.push(a / p.w, 1 - c / p.h);
        nor.push(0, 0, 1);
        if (i < nx && j < ny) {
          const k = b + j * (nx + 1) + i,
            m = k + nx + 1;
          ix.push(k, m, k + 1, m, m + 1, k + 1);
        }
      }
  }
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new X3.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  return g;
}
function pedExtra(p, grp, mat, fh) {
  const X = (x) => (x - p.w / 2) / 1000,
    Y = (y) => (p.h / 2 - y) / 1000;
  // 패널 그림을 그대로 입혀 눈금이 언덕을 따라 휘게 한다. xa~xb, 가운데 cy, 길이 H(mm)
  const sd = Mt('#3d4d58', 0.7);
  sd.side = X3.DoubleSide;
  const arch = (xa, xb, cy, H, f) => {
    const g = new X3.PlaneGeometry((xb - xa) / 1000, H / 1000, 1, 48),
      xm = X((xa + xb) / 2),
      q = g.attributes.position,
      u = g.attributes.uv,
      n = 32,
      ps = [];
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i) + Y(cy);
      q.setZ(i, f(y) + 0.0004);
      u.setXY(i, (q.getX(i) + xm + p.w / 2000) / (p.w / 1000), 1 - fh * ((p.h / 2000 - y) / (p.h / 1000)));
    }
    g.computeVertexNormals();
    grp.add(mesh(g, mat, xm, Y(cy), 0));
    // 옆면
    for (const x of [X(xa), X(xb)])
      for (let i = 0; i < n; i++) {
        const a = Y(cy) - H / 2000 + (i / n) * (H / 1000),
          b = a + H / 1000 / n;
        ps.push(x, a, 0, x, b, 0, x, b, f(b), x, a, 0, x, b, f(b), x, a, f(a));
      }
    const e = new X3.BufferGeometry();
    e.setAttribute('position', new X3.Float32BufferAttribute(ps, 3));
    e.setAttribute('uv', new X3.Float32BufferAttribute(new Float32Array((ps.length / 3) * 2), 2));
    e.computeVertexNormals();
    grp.add(mesh(e, sd));
  };
  arch(184, 276, 107, 206, hump);
  arch(162.5, 183.5, 107, 206, humpT);
  arch(276.5, 297.5, 107, 206, humpT);
  arch(284.5, 323.5, 336, 76, humpF);
  const k = new X3.Group(),
    x0 = X(298),
    x1 = X(388),
    y0 = Y(537),
    y1 = Y(499),
    rib = Mt('#8596a1', 0.6, 0.05, 0.34),
    navy = Mt('#4d5f6c', 0.7, 0, 0.3);
  // 프린터 덮개 손잡이와 작은 노브
  k.add(
    tube(
      [
        [x0, y0, 0],
        [x0, y0, 0.012],
        [x0, y0 + 0.004, 0.02],
        [x0, y1 - 0.006, 0.022],
        [x0 + 0.007, y1, 0.022],
        [X(343), y1, 0.022],
        [x1 - 0.007, y1, 0.022],
        [x1, y1 - 0.006, 0.022],
        [x1, y0 + 0.004, 0.02],
        [x1, y0, 0.012],
        [x1, y0, 0],
      ],
      0.0048,
      mGls,
    ),
    Cy(0.0062, 0.0066, 0.012, mBlk, X(351), Y(545), 0.006, 24).rotateX(Math.PI / 2),
  );
  // 조종실 문 스위치 양옆의 보호판
  for (const e of [-1, 1]) k.add(Bx(0.0016, 0.02, 0.013, mGry, X(98 + e * 9), Y(412), 0.0065));
  // 뒤쪽 끝: 골이 진 밝은 띠 두 장과 가운데 검은 틈
  for (const q of [-1, 1]) {
    k.add(tile(0.136, 0.03, 0.02, 0.004, navy, q * 0.113, Y(585), -0.017));
    for (let i = 0; i < 5; i++) {
      const r = Cy(0.0023, 0.0023, 0.134, rib, q * 0.113, Y(573.5 + i * 5.8), 0.0035, 12);
      r.rotation.z = Math.PI / 2;
      k.add(r);
    }
  }
  k.add(tile(0.088, 0.03, 0.016, 0.004, mBlk, 0, Y(585), -0.017));
  bake(k);
  grp.add(k);
}
/* 버튼이 눌려 들어가는 움직임. 눌러서 켜는 버튼은 켜진 동안 조금 들어가 있다 */
const pressed = new Map();
function pressAnim(id) {
  if (!C[id] || !PW[C[id].p]) return;
  pressed.set(id, 0.16);
  sinkBtn(id);
}
function sinkBtn(id) {
  const c = C[id],
    w = PW[c.p],
    b = w.btn[id];
  if (!b) return;
  const n = id.slice(4),
    d = /^fire/.test(id) && S.fpb[n] ? 0.006 : pressed.has(id) ? -0.0022 : c.pos && V(id) ? -0.0009 : 0;
  if (b.d === d) return;
  const a = w.bm.geometry.attributes.position;
  for (let i = b.s; i < b.e; i++) if (b.z[i - b.s] > 0.0005) a.setZ(i, b.z[i - b.s] + d);
  b.d = d;
  a.needsUpdate = true;
  need = true;
}
function stepPress(dt) {
  for (const [id, t] of pressed)
    if (t - dt <= 0) {
      pressed.delete(id);
      sinkBtn(id);
    } else pressed.set(id, t - dt);
}
/* 네모 면들. 구운 빛이 부드럽게 번지도록 잘게 나눈다 */
/* 네 점씩의 면이 모두 조종석 안쪽을 보게 점 순서를 맞춘다 */
function toward(pts) {
  const o = [];
  for (let i = 0; i < pts.length; i += 4) {
    const f = pts.slice(i, i + 4),
      [p, q, r, s] = f.map((e) => v3(...e));
    o.push(
      ...(r
        .sub(p)
        .cross(s.sub(q))
        .dot(v3(0, 1.3, 0).sub(p)) < 0
        ? f.reverse()
        : f),
    );
  }
  return o;
}
function strip(pts, m, cell = 0.06) {
  const g = new X3.BufferGeometry(),
    a = [],
    u = [],
    n = [],
    ix = [],
    c = [],
    len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  for (let i = 0; i + 3 < pts.length; i += 4) {
    const [p, q, r, s] = pts.slice(i, i + 4),
      nu = Math.ceil(Math.max(len(p, q), len(s, r)) / cell),
      nv = Math.ceil(Math.max(len(p, s), len(q, r)) / cell),
      N = new X3.Vector3().crossVectors(v3(...r).sub(v3(...p)), v3(...s).sub(v3(...q))),
      o = a.length / 3,
      mid = [0, 1, 2].map((k) => (p[k] + q[k] + r[k] + s[k]) / 4);
    N.normalize();
    for (let y = 0; y <= nv; y++)
      for (let x = 0; x <= nu; x++) {
        const fx = x / nu,
          fy = y / nv;
        for (let k = 0; k < 3; k++)
          a.push((p[k] * (1 - fx) + q[k] * fx) * (1 - fy) + (s[k] * (1 - fx) + r[k] * fx) * fy);
        n.push(N.x, N.y, N.z);
        u.push(fx, fy);
        c.push(...mid);
        if (x < nu && y < nv) {
          const e = o + y * (nu + 1) + x;
          ix.push(e, e + 1, e + nu + 2, e, e + nu + 2, e + nu + 1);
        }
      }
  }
  g.setAttribute('position', new X3.Float32BufferAttribute(a, 3));
  g.setAttribute('normal', new X3.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  g.userData.mid = c;
  const o = mesh(g, m);
  o.userData.two = 1; // 양면. 구울 때는 조종석 안쪽을 본다
  scene.add(o);
  return o;
}
/* 모서리가 둥근 기둥. 넓은 면이 조종석 안쪽을 본다. w 너비, t 두께, off 바깥쪽으로 민 거리 */
function beam(a, b, w, m, t = w, off = 0) {
  const A = v3(...a),
    B = v3(...b),
    d = B.clone().sub(A).normalize(),
    O = A.clone()
      .add(B)
      .multiplyScalar(0.5)
      .sub(v3(0, 1.3, -0.1)),
    pos = [],
    nor = [],
    ix = [],
    nl = Math.ceil(A.distanceTo(B) / 0.06) + 1,
    K = 20;
  O.addScaledVector(d, -O.dot(d)).normalize();
  const S0 = v3(0, 0, 0).crossVectors(d, O);
  A.addScaledVector(d, -w * 0.25).addScaledVector(O, off);
  B.addScaledVector(d, w * 0.25).addScaledVector(O, off);
  for (let j = 0; j <= nl; j++)
    for (let i = 0; i <= K; i++) {
      const q = (i / K) * Math.PI * 2,
        f = (x, e) => Math.sign(x) * Math.abs(x) ** e,
        x = f(Math.cos(q), 0.45),
        y = f(Math.sin(q), 0.45),
        P0 = A.clone()
          .lerp(B, j / nl)
          .addScaledVector(S0, (x * w) / 2)
          .addScaledVector(O, (y * t) / 2),
        N = S0.clone()
          .multiplyScalar(f(Math.cos(q), 1.55) / w)
          .addScaledVector(O, f(Math.sin(q), 1.55) / t)
          .normalize();
      pos.push(P0.x, P0.y, P0.z);
      nor.push(N.x, N.y, N.z);
      if (j < nl && i < K) {
        const e = j * (K + 1) + i;
        ix.push(e, e + K + 1, e + 1, e + 1, e + K + 1, e + K + 2);
      }
    }
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new X3.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  scene.add(mesh(g, m));
}
/* 벽에 붙인 내장판: 어두운 틈을 두고 조금 떠 있다. q는 벽 네 꼭짓점, 나머지는 벽 안에서의 범위 */
function liner(q, u0, u1, v0, v1, m, gap) {
  const at = (u, v, h) => {
      const r = [0, 1, 2].map(
        (k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v,
      );
      return r.map((e, k) => e + N[k] * h);
    },
    P0 = q.map((e) => v3(...e)),
    Nv = v3(0, 0, 0).crossVectors(P0[2].clone().sub(P0[0]), P0[3].clone().sub(P0[1])).normalize(),
    c = P0[0].clone().add(P0[2]).multiplyScalar(0.5);
  if (Nv.dot(v3(0, 1.1, 0).sub(c)) < 0) Nv.negate();
  const N = [Nv.x, Nv.y, Nv.z],
    U = P0[0].distanceTo(P0[1]),
    Vv = P0[0].distanceTo(P0[3]),
    gu = 0.006 / U,
    gv = 0.006 / Vv,
    R = (a, b, c, d, h) => [at(a, c, h), at(b, c, h), at(b, d, h), at(a, d, h)],
    bu = 0.008 / U,
    bv = 0.008 / Vv,
    o = R(u0, u1, v0, v1, 0.003),
    i = R(u0 + bu, u1 - bu, v0 + bv, v1 - bv, 0.011);
  strip(R(u0 - gu, u1 + gu, v0 - gv, v1 + gv, 0.0015), gap, 0.2);
  strip([...i, ...[0, 1, 2, 3].flatMap((k) => [o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]])], m);
}
/* 창으로 들어오는 빛 굽기. 조종석을 4cm 칸으로 나눠 막힌 칸을 표시하고, 꼭짓점마다 빛줄기 여러 개를
   쏘아 창밖까지 나가는 몫(하늘빛)과 가까이서 막히는 몫(구석)을 잰다. 켤 때 한 번만 한다 */
function bakeLight() {
  const H = 0.04,
    O = [-1.44, -0.08, -1.48],
    D = [72, 54, 88],
    vox = new Uint8Array(D[0] * D[1] * D[2]),
    at = (x, y, z) => {
      const i = ((x - O[0]) / H) | 0,
        j = ((y - O[1]) / H) | 0,
        k = ((z - O[2]) / H) | 0;
      return x < O[0] || y < O[1] || z < O[2] || i >= D[0] || j >= D[1] || k >= D[2] ? -1 : i + D[0] * (j + D[1] * k);
    },
    L = [],
    panels = Object.values(PW);
  scene.updateMatrixWorld(true);
  for (const o of scene.children)
    if (!panels.some((p) => p.grp === o))
      o.traverse((m) => m.isMesh && m.material.isMeshStandardMaterial && !m.material.transparent && L.push(m));
  const pl = panels.map((p) => p.grp.children[0]),
    A = v3(0, 0, 0),
    B = v3(0, 0, 0),
    Cc = v3(0, 0, 0);
  for (const m of [...L, ...pl]) {
    const q = m.geometry.attributes.position,
      ix = m.geometry.index,
      n = ix ? ix.count : q.count;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [A, B, Cc].map((v, k) =>
          v.fromBufferAttribute(q, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld),
        ),
        st = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.022));
      for (let u = 0; u <= st; u++)
        for (let v = 0; v <= st - u; v++) {
          const e = u / st,
            f = v / st,
            w = 1 - e - f,
            t = at(a.x * w + b.x * e + c.x * f, a.y * w + b.y * e + c.y * f, a.z * w + b.z * e + c.z * f);
          if (t >= 0) vox[t] = 1;
        }
    }
  }
  // 공 위에 고르게 뿌린 방향
  const DIR = [];
  for (let i = 0; i < 96; i++) {
    const y = 1 - (2 * i + 1) / 96,
      r = Math.sqrt(1 - y * y),
      t = i * 2.39996;
    DIR.push([Math.cos(t) * r, y, Math.sin(t) * r]);
  }
  const memo = new Map(),
    light = (x, y, z, nx, ny, nz) => {
      const key = [x, y, z].map((q) => Math.round(q / 0.02)).join() + [nx, ny, nz].map((q) => Math.round(q * 4)).join();
      let r = memo.get(key);
      if (r) return r;
      const x0 = x + nx * 0.062,
        y0 = y + ny * 0.062,
        z0 = z + nz * 0.062;
      let sky = 0,
        ao = 0,
        W = 0;
      for (const d of DIR) {
        const c = d[0] * nx + d[1] * ny + d[2] * nz;
        if (c < 0.05) continue;
        W += c;
        let t = 0.01,
          hit = 0;
        for (; t < 3.4; t += t < 0.5 ? 0.03 : 0.036) {
          const v = at(x0 + d[0] * t, y0 + d[1] * t, z0 + d[2] * t);
          if (v < 0) break;
          if (vox[v]) {
            hit = 1;
            break;
          }
        }
        ao += c * (hit ? Math.min(1, t / 0.55) : 1);
        if (!hit) sky += c * (d[1] > 0 ? 1 : 0.6);
      }
      // 하늘이 절반쯤 보이면 가장 밝은 것으로 친다
      r = [1 - Math.min(1, Math.sqrt(sky / W / 0.5)), 1 - ao / W];
      memo.set(key, r);
      return r;
    };
  const put = (m, fn) => {
    const g = m.geometry,
      q = g.attributes.position,
      nn = g.attributes.normal,
      f = new Float32Array(q.count * 2),
      n3 = new X3.Matrix3().getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < q.count; i++) {
      A.fromBufferAttribute(q, i);
      B.fromBufferAttribute(nn, i);
      fn && fn(A, B);
      A.applyMatrix4(m.matrixWorld);
      B.applyMatrix3(n3).normalize();
      if (m.userData.two) {
        // 모서리에서는 면 안쪽으로 조금 들어간 자리의 빛을 쓴다
        const c = g.userData.mid;
        Cc.set(c[i * 3] - A.x, c[i * 3 + 1] - A.y, c[i * 3 + 2] - A.z);
        const l = Cc.length();
        if (B.x * -A.x + B.y * (1.05 - A.y) + B.z * (0.1 - A.z) < 0) B.negate();
        A.addScaledVector(Cc, Math.min(1, 0.045 / (l || 1)));
      }
      const r = light(A.x, A.y, A.z, B.x, B.y, B.z);
      f[i * 2] = r[0] + 0.0002;
      f[i * 2 + 1] = r[1];
    }
    g.setAttribute('lt', new X3.BufferAttribute(f, 2));
  };
  L.forEach((m) => {
    m.castShadow = m.receiveShadow = true;
    put(m);
  });
  /* 넓은 벽은 빛줄기 수가 모자라 얼룩이 진다. 같은 쪽을 보는 이웃 꼭짓점끼리 평균을 내 고르게 편다.
     창에서 먼 뒤쪽일수록 넓게 번진다 */
  const Gd = new Map(),
    cell = 0.1,
    bin = new Map(),
    done = new Map(),
    V1 = [];
  for (const m of L) {
    if (!m.userData.two && !m.userData.sm && ![RM.door, RM.blue, RM.navy].includes(m.material)) continue;
    const q = m.geometry.attributes.position.array,
      n = m.geometry.attributes.normal.array,
      f = m.geometry.attributes.lt.array;
    for (let i = 0; i < q.length / 3; i++) {
      const o = {
        p: [q[i * 3], q[i * 3 + 1], q[i * 3 + 2]],
        n: [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]],
        a: f[i * 2],
        b: f[i * 2 + 1],
        R: m.userData.sm ? 0.2 : 0,
        f,
        i,
      };
      V1.push(o);
      if (o.R) {
        // 촘촘한 창틀은 가까운 꼭짓점을 하나로 묶어 이웃 찾기를 줄인다
        const s = o.p.map((e) => Math.round(e / 0.03)) + '|' + o.n.map((e) => Math.round(e * 3)),
          z = bin.get(s);
        if (z) {
          z.a = (z.a * z.c + o.a) / (z.c + 1);
          z.b = (z.b * z.c + o.b) / ++z.c;
          continue;
        }
        bin.set(s, (o.c = 1) && o);
      }
      const k = o.p.map((e) => Math.floor(e / cell)).join();
      (Gd.get(k) || Gd.set(k, []).get(k)).push(o);
    }
  }
  for (const o of V1) {
    const dk = o.R ? o.p.map((e) => Math.round(e * 400)) + '|' + o.n.map((e) => Math.round(e * 5)) : '',
      dn = dk && done.get(dk);
    if (dn) {
      o.f[o.i * 2] = dn[0];
      o.f[o.i * 2 + 1] = dn[1];
      continue;
    }
    const R = o.R || (o.p[2] > 0.45 ? 0.3 : 0.1),
      c = o.p.map((e) => Math.floor(e / cell)),
      K = Math.ceil(R / cell);
    let w = 0,
      a = 0,
      b = 0;
    for (let x = -K; x <= K; x++)
      for (let y = -K; y <= K; y++)
        for (let z = -K; z <= K; z++)
          for (const e of Gd.get(`${c[0] + x},${c[1] + y},${c[2] + z}`) || []) {
            const nd = Math.abs(e.n[0] * o.n[0] + e.n[1] * o.n[1] + e.n[2] * o.n[2]);
            if (nd < (o.R ? 0.5 : 0.9)) continue;
            const d = ((e.p[0] - o.p[0]) ** 2 + (e.p[1] - o.p[1]) ** 2 + (e.p[2] - o.p[2]) ** 2) / (R * R);
            if (d > 1) continue;
            // 휘는 창틀은 면의 방향이 달라질수록 조금씩 덜 섞는다. 한 번에 끊으면 음영이 깃털처럼 갈라진다
            const q = (1 - d) ** 2 * (o.R ? (nd * 2 - 1) ** 3 : 1);
            w += q;
            a += e.a * q;
            b += e.b * q;
          }
    o.f[o.i * 2] = a / w;
    o.f[o.i * 2 + 1] = b / w;
    if (dk) done.set(dk, [a / w, b / w]);
  }
  for (const p of panels) {
    put(p.grp.children[0]);
    // 버튼은 그 자리 패널의 빛을 그대로 쓴다
    put(p.bm, (a, b) => (a.setZ(0), b.set(0, 0, 1)));
    p.grp.traverse((m) => {
      if (m.isMesh && m.material.isMeshStandardMaterial) m.receiveShadow = m.castShadow = true;
    });
  }
}
/* 천 무늬, 구멍 뚫린 스피커 따위의 작은 무늬 */
function pattern(w, h, fn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'));
  const t = new X3.CanvasTexture(c);
  t.wrapS = t.wrapT = X3.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}
const Tx = (map, r = 0.9, e = 0.32) => {
  const m = new X3.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: '#ffffff',
    emissiveIntensity: e,
    roughness: r,
    side: X3.DoubleSide,
  });
  m.userData.e0 = e;
  glow.push(m);
  return shade(m);
};
function shell() {
  rearMats();
  const D = (c, e = 0.36) => {
      const m = Mt(c, 0.92, 0, e);
      m.side = X3.DoubleSide;
      return m;
    },
    wall = D('#4b5f6c'),
    lin = D('#93a3ac'),
    skin0 = D('#5d7482'),
    gapm = D('#56646d'),
    dark = D('#22282c'),
    lthr = D('#26303f'),
    flr = D('#2b343c'),
    post = Mt('#5f7685', 0.8, 0.05, 0.32);
  const SF = {
    post: Mt('#4f6675', 0.85, 0, 0.26),
    navy: Mt('#55647a', 0.7, 0, 0.36),
    tray: Mt('#6a8292', 0.85, 0, 0.36),
    sil: Mt('#b9c3c9', 0.42, 0.25, 0.3),
    plug: Mt('#c9d3d6', 0.6, 0, 0.35),
    brass: Mt('#a98a4a', 0.4, 0.4, 0.3),
    seal: Mt('#0b0e12', 1, 0, 0.3),
    grip: Mt('#262b33', 0.62, 0, 0.3),
  };
  // 창 아래 선과 위 선 (왼쪽 뒤 → 앞 → 오른쪽 뒤)
  const lo = [[-1.34, 1.08, 0.86], ws('c', -1).toArray(), ws('b', -1).toArray(), WS.a, WS.b, WS.c, [1.34, 1.08, 0.86]];
  const hi = [[-1.1, 1.6, 0.86], ws('d', -1).toArray(), ws('k', -1).toArray(), WS.h, WS.k, WS.d, [1.1, 1.6, 0.86]];
  for (let i = 0; i < 7; i++) {
    const w = i === 3 ? 0.04 : 0.062;
    // 앞 기둥의 밑동은 글레어실드 덮개 속에서 끝난다. 더 내려오면 남색 판을 뚫고 나온다
    const foot = i === 2 || i === 4 ? mix3(lo[i], hi[i], 0.13) : lo[i];
    beam(foot, hi[i], w, post, 0.05);
    beam(foot, hi[i], w + 0.02, dark, 0.016, 0.028);
    if (i < 6) {
      for (const e of [lo, hi]) {
        if (e !== lo || (i !== 1 && i !== 4)) beam(e[i], e[i + 1], 0.07, post, 0.05);
        beam(e[i], e[i + 1], 0.09, dark, 0.016, 0.028);
      }
      const q = [[lo[i][0], 0, lo[i][2]], [lo[i + 1][0], 0, lo[i + 1][2]], lo[i + 1], lo[i]];
      if (i === 1) sideFrame(-1, lo[1], lo[2], hi[2], hi[1], SF);
      else if (i === 4) sideFrame(1, lo[5], lo[4], hi[4], hi[5], SF);
      else
        winFrame(
          [lo[i], lo[i + 1], hi[i + 1], hi[i]],
          RM.pale,
          i === 2 || i === 3 ? 0.032 : 0.06,
          i === 2 || i === 3 ? 0.02 : 0.075,
          // 앞유리 테두리의 바깥 아래 구석은 남색 판 뒤로 민다(글레어실드 밑으로 삐져나오지 않게)
          (v) => {
            const x = Math.abs(v.x);
            if ((i === 2 || i === 3) && x > 0.68 && v.y < 1.14) v.z = Math.min(v.z, nvyZ(x, v.y) - 0.015);
          },
        );
      if (i < 2 || i > 3) {
        // 앞쪽 끝은 스피커 판 뒤에서 끝난다
        const a = 0.05,
          b = 0.95;
        liner(q, a, b, 0.62, i === 1 || i === 4 ? 0.815 : 0.95, skin0, dark);
        liner(q, a, b, 0.08, 0.6, wall, dark);
      }
      strip(
        [[lo[i][0], 0, lo[i][2]], [lo[i + 1][0], 0, lo[i + 1][2]], lo[i + 1], lo[i]],
        i === 2 || i === 3 ? dark : wall,
      );
    }
  }
  const top = [
    [-0.34, 1.93, 0.55],
    [-0.34, 1.79, 0.18],
    [-0.34, 1.53, -0.54],
    [0, 1.5, -0.6],
    [0.34, 1.53, -0.54],
    [0.34, 1.79, 0.18],
    [0.34, 1.93, 0.55],
  ];
  for (let i = 0; i < 6; i++) {
    const q = [hi[i], hi[i + 1], top[i + 1], top[i]];
    strip(q, lin);
    liner(q, 0.06, 0.94, 0.12, 0.92, lin, gapm);
  }
  // 오버헤드 양옆의 천장등. DOME 스위치를 따라 켜진다.
  // 둥근 테 안에 우윳빛 덮개를 씌운 모양. 덮개는 가운데가 밝고 가장자리로 갈수록 어두워진다
  const glass = document.createElement('canvas');
  glass.width = glass.height = 128;
  {
    const g = glass.getContext('2d');
    g.fillStyle = '#8c8c8c';
    g.fillRect(0, 0, 128, 128);
    g.filter = 'blur(14px)';
    g.fillStyle = '#fff';
    rr(g, 24, 24, 80, 80, 24);
    g.fill();
  }
  const soft = new X3.CanvasTexture(glass);
  const ceil = (lamps.ceil = Mt('#8f8c84', 0.4, 0, 0.03));
  ceil.emissive.set('#ffd9a0');
  ceil.emissiveMap = soft;
  glow.pop();
  for (const i of [0, 5]) {
    const q = [hi[i], hi[i + 1], top[i + 1], top[i]],
      P4 = q.map((p) => v3(...p)),
      n = new X3.Vector3().crossVectors(P4[2].clone().sub(P4[0]), P4[3].clone().sub(P4[1])).normalize();
    if (n.y > 0) n.negate();
    const across = P4[1].clone().add(P4[2]).sub(P4[0]).sub(P4[3]).multiplyScalar(0.5),
      along = P4[2].clone().add(P4[3]).sub(P4[0]).sub(P4[1]).multiplyScalar(0.5),
      X = across.clone().addScaledVector(n, -across.dot(n)).normalize(),
      w = across.length() * 0.46,
      h = along.length() * 0.26,
      r = Math.min(w, h) * 0.32,
      g = new X3.Group();
    // 천장 안감(안쪽으로 12mm) 바로 위에 얹는다
    g.position
      .copy(P4[0])
      .add(P4[1])
      .add(P4[2])
      .add(P4[3])
      .multiplyScalar(0.25)
      .addScaledVector(across, i ? -0.02 : 0.02)
      .addScaledVector(n, 0.012);
    g.quaternion.setFromRotationMatrix(new X3.Matrix4().makeBasis(X, n.clone().cross(X), n));
    const lens = finer(new X3.ShapeGeometry(rrect(new X3.Shape(), 0, 0, w, h, r), 8), 0.05),
      p = lens.attributes.position,
      uv = lens.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / w + 0.5, p.getY(k) / h + 0.5);
    g.add(
      mesh(lens, ceil, 0, 0, 0.004),
      lip(0, 0, w, h, r, lin, 0.014, 0.006),
      lip(0, 0, w + 0.028, h + 0.028, r + 0.014, gapm, 0.002, 0.001),
    );
    scene.add(g);
  }
  strip(
    [
      [-0.34, 1.93, 0.55],
      [0.34, 1.93, 0.55],
      [0.34, 1.81, 0.18],
      [-0.34, 1.81, 0.18],
    ],
    lin,
  );
  // 오버헤드 패널 뒤를 막는 지붕. 패널 가장자리와 천장 사이로 하늘이 새지 않게 한다
  // 옆벽 아래 끝은 천장 안쪽 모서리(곧은 선)보다 1cm쯤 낮아야 한다. 높으면 그 사이로 하늘이 보인다
  const roof = [
    [0.55, 1.92, 1.98],
    [0.18, 1.78, 1.9],
    [-0.2, 1.643, 1.76],
    [-0.54, 1.52, 1.62],
    [-0.575, 1.53, 1.575],
  ];
  for (let i = 0; i < 4; i++) {
    const [z0, a0, b0] = roof[i],
      [z1, a1, b1] = roof[i + 1];
    strip(
      [
        [-0.35, b0, z0],
        [0.35, b0, z0],
        [0.35, b1, z1],
        [-0.35, b1, z1],
        ...[-1, 1].flatMap((q) => [
          [q * 0.34, a0 - 0.004, z0],
          [q * 0.34, a1 - 0.004, z1],
          [q * 0.35, b1, z1],
          [q * 0.35, b0, z0],
        ]),
      ],
      dark,
    );
  }
  // 오버헤드 앞쪽의 도톰한 남색 턱. 가운데가 앞으로 나오고 양옆은 비스듬히 올라간다
  skin(
    [-0.408, -0.4, -0.36, -0.2, -0.17, 0.17, 0.2, 0.36, 0.4, 0.408].map((x) => {
      const t = clampT((Math.abs(x) - 0.17) / 0.23),
        y = 1.507 + t * 0.045,
        z = -0.585 + t * 0.05,
        k = Math.abs(x) > 0.404 ? 0.2 : 1;
      return Array.from({ length: 15 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return [x, y + Math.sin(a) * 0.02 * k, z + Math.cos(a) * 0.034 * k];
      });
    }),
    lthr,
  );
  strip(
    [
      [-1.36, 0.002, 1.9],
      [1.36, 0.002, 1.9],
      [1.36, 0.002, -1.3],
      [-1.36, 0.002, -1.3],
    ],
    RM.carpet,
  );
  // 글레어실드 덮개, 계기판 옆, 페데스탈 옆면, 콘솔 몸체
  glareTop(D('#2b343b'), D('#4b6574', 0.45), D('#414e5b', 0.42));
  // 글레어실드 밑에 박힌 조명 띠
  const flm = (lamps.fl = Mt('#dfe9f5', 0.4, 0, 0.04));
  flm.emissive.set('#dbe9ff');
  glow.splice(
    glow.findIndex((m) => m.uuid === flm.uuid),
    1,
  );
  for (const q of [-1, 1]) {
    const x = q * 0.475,
      zf = -0.7575;
    for (const [w, h, m, e] of [
      [0.19, 0.03, mBlk, 0],
      [0.17, 0.016, flm, 0.0042],
    ]) {
      const o = tile(w, h, 0.005, 0.002, m, x, 1.14 - e, zf - 0.016);
      o.rotation.set(Math.PI / 2 - 0.16, 0, q * 0.11);
      scene.add(o);
    }
  }
  // 스피커 판 위에서 창틀과 글레어실드 밑으로 이어지는 남색 판, 창틀 밑의 안으로 들어간 옆벽
  mNvy || (mNvy = Mt('#2b3344', 0.58, 0.05, 0.3));
  const mNvyP = Mt('#4c5b6b', 0.8, 0, 0.44);
  const plum = D('#5a6270', 0.4);
  for (const q of [-1, 1]) {
    const m = (p) => [q * p[0], p[1], p[2]],
      on = ([x, y]) => [q * x, y, nvyZ(x, y)];
    /* 남색 덩어리: 스피커 판에 수직으로 꽂힌다. 발치는 판의 빗변과 윗변을 따라가고, 거기서 조종사 쪽으로 뻗어 나와
       창틀 앞 고무 띠 속에서 끝난다. 판과 나란한 면으로 만들면 덩어리가 아니라 판에 붙은 종이처럼 보인다 */
    {
      // 스피커 판 위의 자리 [가로, 세로]에서 판 앞으로 n만큼
      const pn = ([u, w], n) => [q * (0.681 + u), 0.925 + w * 0.9687 + n * 0.2484, -0.85 - w * 0.2484 + n * 0.9687],
        foot = [
          [0.0095, 0.112],
          [0.0365, 0.08],
          [0.061, 0.049],
          [0.1, -0.006],
          [0.18, -0.019],
        ],
        L = SF.lead[q],
        rows = [[on(FOLD[0]), on(FOLD[1])], ...foot.map((p, i) => [pn(p, -0.012), L[i]])],
        // 면 위에서도 잘게 나눠야 구운 빛이 부드럽다
        cut = rows.map(([a, b]) => [0, 0.06, 0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88, 1].map((t) => mix3(a, b, t)));
      skin(q < 0 ? cut : cut.reverse(), mNvyP, 0.02).userData.sm = 1;
      // 덩어리와 판 사이의 검은 이음새
      const gap = foot.map(([u, w]) => [pn([u - 0.012, w - 0.008], -0.01), pn([u + 0.001, w + 0.001], -0.01)]);
      skin(q < 0 ? gap : gap.reverse(), SF.seal);
    }
    // 계기판과 스피커 판 사이 홈의 바닥
    strip(
      toward(
        [
          [0.655, 1.075],
          [0.69, 1.075],
          [0.69, 0.99],
          [0.655, 0.99],
        ].map(([x, y]) => [q * x, y, -0.872 - 0.2564 * (y - 0.925)]),
      ),
      mNvyP,
    );
    // 글레어실드 끝에서 창틀 앞 고무 띠까지 이어지는 검은 마감. 없으면 기둥 밑동과 바깥이 비친다
    {
      const end = [WING.t, WING.m, WING.b, FOLD[1]].map(([x, y, z], i) => [x, y + (i ? 0 : 0.012), z - 0.002]),
        rows = [0, 0.07].map((d) => end.map(([x, y, z]) => [q * (x + d), y - d * 0.07, z - d * 0.54]));
      skin(q > 0 ? rows : rows.reverse(), SF.seal);
      // 위에서 내려다볼 때 고무 띠 뒤로 보이는 구멍을 막는다
      const lid = [
        [0.875, 1.085, -0.93],
        [0.985, 1.085, -0.955],
        [0.995, 1.178, -0.905],
        [0.908, 1.178, -0.9],
      ].map(m);
      strip([...lid, ...[...lid].reverse()], SF.seal);
    }
    // 남색 판의 윗변이 글레어실드 밑으로 꽂히는 틈. 접힌 선을 따라 검은 홈 한 줄
    {
      const P0 = FOLD[0],
        P1 = mix3(...FOLD, 1.05),
        // 판 위에서 접힌 선보다 d만큼 아래, 판 겉면에서 e만큼 앞
        dn = ([x, y], d, e) => [q * x, y - d, nvyZ(x, y - d) + e];
      strip(
        toward([dn(P0, -0.001, 0.0035), dn(P1, -0.001, 0.0035), dn(P1, 0.0028, 0.0012), dn(P0, 0.0028, 0.0012)]),
        SF.seal,
      );
    }
    strip(
      toward(
        [
          // 뒤쪽은 창틀의 튀어나온 부분이 사라지는 만큼 벽도 물러난다
          [0.853, 0.58, -0.9],
          [1.019, 0.58, -0.2],
          [1.019, 0.905, -0.2],
          [0.853, 0.905, -0.9],
          [1.019, 0.58, -0.2],
          [1.15, 0.58, 0.1],
          [1.15, 0.93, 0.1],
          [1.019, 0.905, -0.2],
          [1.15, 0.58, 0.1],
          [1.25, 0.58, 0.1],
          [1.25, 0.93, 0.1],
          [1.15, 0.93, 0.1],
        ].map(m),
      ),
      plum,
    );
  }
  strip(
    [
      [-0.228, 0.742, -0.804],
      [0.228, 0.742, -0.804],
      [0.232, 0.714, -0.788],
      [-0.232, 0.714, -0.788],
    ],
    wall,
  );
  strip(
    [
      [-0.69, 0.872, -0.853],
      [0.69, 0.872, -0.853],
      [0.67, 1.085, -0.9],
      [-0.67, 1.085, -0.9],
    ],
    wall,
  );
  strip(
    [
      [-1.05, 0, -1.02],
      [1.05, 0, -1.02],
      [1.05, 0.92, -1.02],
      [-1.05, 0.92, -1.02],
      // 앞 변은 남색 판보다 뒤에 있어야 한다
      [-0.72, 0.9, -0.905],
      [0.72, 0.9, -0.905],
      [1.05, 0.9, -1.05],
      [-1.05, 0.9, -1.05],
      [-0.212, 0.7, -0.82],
      [-0.212, 0.9, -0.86],
      [-0.212, 0.9, -1.02],
      [-0.212, 0.7, -1.02],
      [0.212, 0.7, -0.82],
      [0.212, 0.9, -0.86],
      [0.212, 0.9, -1.02],
      [0.212, 0.7, -1.02],
      [-0.236, 0, -0.79],
      [-0.236, 0.7, -0.79],
      [-0.236, 0.7, -1.02],
      [-0.236, 0, -1.02],
      [0.236, 0, -0.79],
      [0.236, 0.7, -0.79],
      [0.236, 0.7, -1.02],
      [0.236, 0, -1.02],
      // 바깥 막의 앞 변은 스피커 판보다 뒤에 있어야 한다. 앞이면 판을 뚫고 검은 선으로 보인다
      [-0.7, 0, -0.77],
      [-0.7, 0.72, -0.83],
      [-0.7, 0.72, -1.02],
      [-0.7, 0, -1.02],
      [-0.7, 0.72, -0.83],
      [-0.7, 0.9, -0.87],
      [-0.7, 0.9, -1.02],
      [-0.7, 0.72, -1.02],
      [0.7, 0, -0.77],
      [0.7, 0.72, -0.83],
      [0.7, 0.72, -1.02],
      [0.7, 0, -1.02],
      [0.7, 0.72, -0.83],
      [0.7, 0.9, -0.87],
      [0.7, 0.9, -1.02],
      [0.7, 0.72, -1.02],
    ],
    dark,
  );
  strip(
    [
      [-0.186, 0, 0.032],
      [0.186, 0, 0.032],
      [0.186, 0.537, 0.032],
      [-0.186, 0.537, 0.032],
    ],
    dark,
  );
  for (const q of [-1, 1]) {
    // 뒤쪽은 폭이 좁다. 계단진 자리까지 세 면으로 막는다
    const a = q * 0.186,
      b = q * 0.236;
    strip(
      [
        [a, 0, 0.032],
        [a, pedY(0.032) - 0.008, 0.032],
        [a, pedY(-0.277) - 0.008, -0.277],
        [a, 0, -0.277],
        [a, 0, -0.277],
        [a, pedY(-0.277) - 0.008, -0.277],
        [b, pedY(-0.277) - 0.008, -0.277],
        [b, 0, -0.277],
        [b, 0, -0.277],
        [b, pedY(-0.277) - 0.008, -0.277],
        [b, pedY(-0.81) - 0.008, -0.81],
        [b, 0, -0.81],
      ],
      wall,
    );
  }
  for (const q of [-1, 1]) {
    // 두툼한 남색 가죽 윗덩이가 안으로 들어간 아랫벽 위에 얹혀 있다
    // 윗덩이의 안쪽 면은 스피커 판 안쪽 변(x 0.683)과 나란하다
    const x0 = q * 0.704,
      x1 = q * 1.3,
      nvy = mNvy || (mNvy = Mt('#2b3344', 0.58, 0.05, 0.3)),
      low = mLow || (mLow = Mt('#29323f', 0.8, 0, 0.3));
    low.side = X3.DoubleSide;
    // 앞쪽 끝은 스피커 판을 뚫고 지나가 판 뒤에서 끝난다. 그래야 판 아랫변과 틈 없이 맞닿는다
    // 모서리 반경이 크면 판 아랫변이 둥글게 가려져 판이 휜 것처럼 보인다. 반경을 바꾸면 너비와 높이도 함께 맞춘다
    const top = cushion(0.6277, 0.2187, 0.785, 0.008, nvy, q * 0.995, 0.7025, -0.4775);
    scene.add(top);
    strip(
      [
        [x0, 0, 0.05],
        [x0, 0.605, 0.05],
        [x0, 0.605, -0.82],
        [x0, 0, -0.82],
        [x0, 0, 0.05],
        [x1, 0, 0.05],
        [x1, 0.605, 0.05],
        [x0, 0.605, 0.05],
        // 윗덩이 뒤로 한 단 낮은 선반
        [x0, 0.605, 0.05],
        [x1, 0.605, 0.05],
        [x1, 0.605, -0.12],
        [x0, 0.605, -0.12],
      ],
      low,
    );
    // 옆면에 꿰맨 타원 자국과 아랫벽의 둥근 검은 구멍
    const rg = mesh(new X3.TorusGeometry(0.014, 0.0016, 8, 28).scale(1.35, 0.8, 1), low, q * 0.683, 0.697, -0.25);
    rg.rotation.y = Math.PI / 2;
    const ho = mesh(new X3.TorusGeometry(0.056, 0.007, 12, 40), mGls, x0 - q * 0.001, 0.47, -0.66),
      hi = mesh(new X3.CircleGeometry(0.054, 36), mBlk, x0 - q * 0.002, 0.47, -0.66);
    ho.rotation.y = Math.PI / 2;
    hi.rotation.y = (-q * Math.PI) / 2;
    scene.add(rg, ho, hi);
  }
  seats();
  rear();
  tables();
  trim();
}
/* 가로줄(점 목록)을 이어 만든 매끈한 껍질. 줄마다 점 수가 같아야 한다 */
function skin(rows, m, cell = 0.05) {
  const R = [],
    pos = [],
    uv = [],
    idx = [];
  rows.forEach((r, i) => {
    R.push(r);
    const q = rows[i + 1];
    if (!q) return;
    const n = Math.ceil(Math.max(...r.map((a, k) => Math.hypot(...a.map((e, j) => e - q[k][j])))) / cell);
    for (let t = 1; t < n; t++) R.push(r.map((a, k) => a.map((e, j) => e + ((q[k][j] - e) * t) / n)));
  });
  const n = R[0].length;
  R.forEach((r, i) =>
    r.forEach((a, k) => {
      pos.push(...a);
      uv.push(a[0], a[2]);
      if (i < R.length - 1 && k < n - 1) {
        const o = i * n + k;
        idx.push(o, o + 1, o + n + 1, o, o + n + 1, o + n);
      }
    }),
  );
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const o = mesh(g, m);
  scene.add(o);
  return o;
}
/* 창 뼈대의 꼭짓점(오른쪽 기준). 앞유리 a 가운데 아래, b 바깥 아래, h 가운데 위, k 바깥 위. 옆창 뒤 기둥 c 아래, d 위.
   실제 사진 두 장의 카메라 위치를 계기 화면과 오버헤드 버튼으로 역산한 뒤, 사진 속 창 모서리로 쏜 선에서 얻었다.
   a, b, h, k는 한 평면이어야 유리가 평평하다. 바깥 기둥 b-k는 옆으로 기울지 않고 뒤로만 눕는다 */
const clampT = (t) => Math.max(0, Math.min(1, t));
const WS = {
    a: [0, 1.17, -1.2],
    b: [0.927, 1.085, -1.003],
    h: [0, 1.522, -0.89],
    k: [0.933, 1.591, -0.559],
    c: [1.19, 1.08, 0.12],
    d: [1.04, 1.505, 0.12],
  },
  ws = (k, q) => v3(WS[k][0] * q, WS[k][1], WS[k][2]);
/* 글레어실드 바깥 판(오른쪽 기준). 날개 판의 이음새(가로 0.5885)에서 한 번만 꺾이고, 거기서 창틀 앞변까지는 평평한 판 하나다.
   사용자 사진의 카메라 자리를 계기 화면으로 역산해, 판의 끝 모서리 세 점(위 t, 가운데 m, 아래 b)을 얻었다.
   여섯 점은 한 평면에 있어야 한다. 둥글게 말면 접합부가 휘어 보인다 */
const WING = {
    st: [0.5885, 1.19, -0.7556],
    sm: [0.5885, 1.1712, -0.7498],
    sb: [0.5885, 1.1525, -0.744],
    t: [0.8604, 1.1722, -0.9005],
    m: [0.8702, 1.1514, -0.9005],
    b: [0.8289, 1.1274, -0.87],
  },
  mix3 = (a, b, t) => a.map((e, i) => e + (b[i] - e) * t),
  /* 계기판 옆 남색 판은 평평한 판 한 장이다. 사진에서 계기판 바깥 윗모서리, 창틀 앞 꼭짓점 뒤, 스피커 판 위 세 곳으로 평면을 정했다.
     아래쪽은 스피커 판과 거의 한 면이라 판의 윗변과 틈 없이 만난다 */
  nvyZ = (x, y) => -0.896 - 0.31 * (x - 0.672) - 0.45 * (y - 1.072),
  // 글레어실드 밑면과 남색 판이 만나는 접힌 선 [계기판 모서리, 창틀 쪽 끝]. 창틀 쪽 끝은 글레어실드 끝 판의 아래 모서리 바로 뒤다
  FOLD = [
    [0.672, 1.072, -0.896],
    [0.9065, 1.1295, -0.9946],
  ],
  // 글레어실드 밑면이 뒤에서 닿는 선 [가로, 높이, 앞뒤]. 계기판 윗변을 따라가다가, 모서리부터는 남색 판과 만나는 접힌 선을 탄다
  underEnd = (c) => {
    if (c <= 0.56) return [c, 1.099, -0.897];
    if (c <= 0.672) return mix3([0.56, 1.099, -0.897], FOLD[0], (c - 0.56) / 0.112);
    return mix3(...FOLD, Math.min(1, (c - 0.672) / (WING.b[0] - 0.672)));
  };
/* 글레어실드: 가운데는 평평하고 양 날개는 조종사 쪽으로 꺾이며 낮아진다 */
function glareTop(lidM, faceM, lowM) {
  // 가운데(0)와 양쪽 바깥 판(-1, 1)을 따로 만든다. 한 장으로 이으면 이음새의 음영이 섞여 둥글게 휜 것처럼 보인다
  const three = () => ({ [-1]: [], 0: [], 1: [] }),
    lid = three(),
    face = three(),
    low = three(),
    add = (L, n, q, row) => {
      if (n <= 0.5885) L[0].push(row);
      if (n >= 0.5885) L[q].push(row);
    };
  // 날개 판 바깥은 1보다 큰 값(1 + 이음새에서 끝까지의 비율)으로 적는다. 2는 창틀 뒤 벽 속이다
  // KINK는 밑면이 계기판 바깥 윗모서리에 닿는 자리다. 여기에 세로줄이 없으면 모서리에 틈이 생긴다
  // 2.2는 덮개만 기둥 띠 속까지 늘린 끝이다
  const KINK = 1 + (FOLD[0][0] - 0.5885) / (WING.b[0] - 0.5885),
    X = [
      2.2,
      2,
      1.94,
      1.75,
      1.5,
      KINK,
      1.2,
      1.08,
      1.03,
      0.5885,
      0.58,
      0.56,
      0.45,
      0.35,
      0.2825,
      0.2805,
      0.26,
      0.24,
      0.21,
      0.175,
    ];
  for (const k of [...X.map((c) => -c), 0, ...X.reverse()]) {
    const q = Math.sign(k) || 1,
      n = Math.abs(k),
      out = n >= 1,
      t = out ? n - 1 : 0,
      c = out ? 0.5885 : n,
      ease = (a, b) => a + ((b - a) * (c - 0.2815)) / 0.307,
      W = c > 0.2815,
      // 날개: 윗변이 바깥으로 낮아진다
      zf = W ? ease(-0.776, -0.743) : -0.776,
      yt = W ? ease(1.222, 1.19) : 1.235 - 0.0085 * (Math.max(0, c - 0.175) / 0.1055) ** 1.5,
      yb = W ? ease(1.151, 1.1525) : 1.142,
      A = out ? mix3(WING.st, WING.t, t) : [c, yt, zf - (yt - yb) * 0.31 - 0.001],
      B = out ? mix3(WING.sb, WING.b, t) : [c, yb, zf - 0.001],
      // 덮개 두께: 가운데 덮개와 이음새에서 높이가 이어지고 바깥으로 갈수록 얇다
      up = W ? 0.005 * Math.max(0, 1 - (A[0] - 0.2815) / 0.5) : 0,
      w = ws('a', q)
        .lerp(ws('b', q), A[0] / WS.b[0])
        .toArray(),
      [xt, y1, z1] = A,
      zt = z1 + 0.001,
      [xu, yu, zu] = underEnd(B[0]),
      // 앞유리 쪽 끝이 밑면 아래로 처져 남색 판 앞에 보이지 않게 한다
      y0 = Math.max(w[1] - 0.012, yu + 0.01),
      // 덮개는 앞유리를 뚫지 않는다
      L = (y, z) => [q * xt, y, Math.max(z, -1.194 + 0.2933 * xt + 0.8807 * (y - 1.17))];
    add(lid, n, q, [
      [q * xt, y0, w[2]],
      L((y0 + y1) / 2 + 0.014, zt * 0.6 + w[2] * 0.4),
      L(y1 + up + 0.017, zt - 0.05),
      L(y1 + up + 0.019, zt - 0.025),
      L(y1 + up + 0.016, zt),
      [q * xt, y1 + up + 0.009, zt + 0.011],
      [q * xt, y1 + 0.001, zt + 0.011],
      [q * xt, y1 - 0.003, zt + 0.004],
    ]);
    if (t <= 1) {
      const C = out ? mix3(WING.sm, WING.m, t) : mix3(A, B, 0.5);
      add(
        face,
        n,
        q,
        [A, C, B].map((p) => [q * p[0], p[1], p[2]]),
      );
    }
    if (t > 1) continue;
    const bx = q * B[0],
      bz = B[2] + 0.001;
    add(low, n, q, [
      [bx, B[1] + 0.002, bz],
      [bx, B[1] - 0.003, bz - 0.002],
      [bx, B[1] - 0.006, bz - 0.01],
      [q * xu, yu, zu],
    ]);
  }
  for (const q of [-1, 0, 1]) {
    skin(lid[q], lidM);
    skin(face[q], faceM);
    skin(low[q], lowM);
  }
}
/* 움직이지 않는 조각을 재질별로 하나로 합친다(그리기 호출 줄이기) */
function bake(grp) {
  const by = new Map();
  for (const m of grp.children)
    if (m.isMesh && !m.isInstancedMesh) (by.get(m.material) || by.set(m.material, []).get(m.material)).push(m);
  for (const [mat, ms] of by) {
    if (ms.length < 2) continue;
    const L = ms.map((m) => {
      m.updateMatrix();
      grp.remove(m);
      return (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    });
    const g = new X3.BufferGeometry();
    for (const a of ['position', 'normal', 'uv', 'color']) {
      if (!L.every((q) => q.attributes[a])) continue;
      const n = L[0].attributes[a].itemSize,
        f = new Float32Array(L.reduce((s, q) => s + q.attributes[a].count * n, 0));
      let o = 0;
      for (const q of L) (f.set(q.attributes[a].array, o), (o += q.attributes[a].count * n));
      g.setAttribute(a, new X3.BufferAttribute(f, n));
    }
    grp.add(new X3.Mesh(g, mat));
  }
}
/* 모서리를 둥글린 쿠션 */
function cushion(w, h, d, r, m, x, y, z, rx = 0) {
  const s = new X3.Shape(),
    a = w / 2 - r,
    b = h / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2);
  s.absarc(-a, b, r, Math.PI / 2, Math.PI);
  s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
  s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  const e = Math.min(r, d / 2) * 0.7,
    g = new X3.ExtrudeGeometry(s, {
      depth: d - e * 2,
      bevelSize: 0,
      bevelThickness: e,
      bevelOffset: -e * 0.4,
      bevelSegments: 3,
      curveSegments: 5,
    });
  g.translate(0, 0, -(d - e * 2) / 2);
  g.computeVertexNormals();
  const o = mesh(g, m, x, y, z);
  o.rotation.x = rx;
  return o;
}
/* 접이식 테이블: 판이 계기판 아래에서 미끄러져 나온 뒤 위에 겹친 반쪽이 몸 쪽으로 넘어간다 */
function tables() {
  const top = Mt('#4d6472', 0.7),
    edge = Mt('#1b2024', 0.85, 0, 0.3),
    D = 0.19;
  for (const q of [-1, 1]) {
    const id = q < 0 ? 'tblL' : 'tblR',
      a = new X3.Group(),
      b = new X3.Group(),
      all = new X3.Group();
    all.position.set(q * 0.458, 0.889, -0.838);
    a.add(
      Bx(0.34, 0.012, D, top, 0, 0, D / 2),
      Bx(0.1, 0.008, 0.012, edge, 0, -0.008, D + 0.004),
      Bx(0.344, 0.004, 0.006, edge, 0, -0.005, D),
    );
    b.position.set(0, 0.0065, D);
    b.add(Bx(0.34, 0.012, D, top, 0, 0.0065, -D / 2), Bx(0.34, 0.0125, 0.004, edge, 0, 0.0065, -D));
    bake(a);
    bake(b);
    a.add(b);
    all.add(a);
    all.traverse((m) => {
      if (m.isMesh) {
        m.userData.ctl = id;
        pickables.push(m);
      }
    });
    scene.add(all);
    motion(
      id,
      () => [V(id) ? 1 : 0],
      ([x]) => {
        const s = Math.min(1, x / 0.5),
          r = Math.max(0, (x - 0.5) / 0.5);
        a.visible = x > 0.01;
        a.position.z = (s - 1) * D;
        b.rotation.x = r * Math.PI;
      },
      3.2,
    );
  }
}
/* 앞유리 와이퍼. 가운데 기둥 아래에서 부채꼴로 쓸고, 끄면 아래쪽에 눕는다 */
const WIP = [];
function wipers() {
  for (const q of [-1, 1]) {
    const A = ws('a', q),
      B = ws('b', q),
      H = ws('h', q),
      X = B.clone().sub(A).normalize(),
      n = X.clone().cross(H.clone().sub(A)).normalize();
    if (n.z > 0) n.negate();
    const Y = n.clone().cross(X).normalize();
    if (Y.y < 0) Y.negate();
    const o = new X3.Group(),
      pv = new X3.Group();
    o.matrixAutoUpdate = false;
    o.matrix
      .makeBasis(X, Y, X.clone().cross(Y))
      .setPosition(A.clone().addScaledVector(X, 0.17).addScaledVector(Y, 0.012).addScaledVector(n, 0.03));
    pv.add(
      Bx(0.3, 0.01, 0.008, mBlk, 0.15, 0, 0),
      Bx(0.34, 0.006, 0.014, mGls, 0.3, 0.008, 0),
      Cy(0.014, 0.014, 0.02, mBlk, 0, 0, 0, 16).rotateX(Math.PI / 2),
    );
    bake(pv);
    o.add(pv);
    scene.add(o);
    WIP.push({ pv, id: q < 0 ? 'wipL' : 'wipR', t: 0 });
  }
}
/* 켜 있는 동안 왕복한다. 끄면 눕는 자리까지 가서 멈춘다 */
function wipeStep(dt) {
  let on = 0;
  for (const w of WIP) {
    const v = Q.ac() ? V(w.id) : 0;
    if (!v && !w.t) continue;
    const a = w.t;
    w.t += dt * (v === 2 ? 2.1 : 1.3);
    if (Math.floor(w.t) !== Math.floor(a) && SND.wipe) SND.wipe();
    if (!v && Math.floor(w.t / 2) !== Math.floor(a / 2)) w.t = 0;
    w.pv.rotation.z = (0.5 - Math.cos(w.t * Math.PI) / 2) * 1.05;
    need = true;
    on = 1;
  }
  return on;
}
/* 가운데 기둥의 눈높이 표시구 */
function cabinBits(g) {
  // 가운데 기둥의 눈높이 표시구: 빨간 공이 흰 공을 가리면 눈높이가 맞는 것이다
  const at = [0, 1.387, -0.967];
  g.add(tile(0.062, 0.02, 0.014, 0.006, mBlk, at[0], at[1], at[2] - 0.004));
  for (const [x, z, m] of [
    [-0.02, 0, mWht],
    [0.02, 0, mWht],
    [0, 0.014, mRed],
  ])
    g.add(mesh(new X3.SphereGeometry(0.0062, 16, 12), m, at[0] + x, at[1] + 0.001, at[2] + 0.018 + z));
}
/* 난간, 발판, 발판, 손잡이, 스피커, 문 */
function trim() {
  const g = new X3.Group(),
    pad = Mt('#587083', 0.85, 0, 0.3),
    navy = Mt('#2d3746', 0.8, 0, 0.3),
    lea = Mt('#1b2024', 0.85, 0, 0.3),
    rib = Tx(
      pattern(
        32,
        32,
        (c) => {
          c.fillStyle = '#7f8b90';
          c.fillRect(0, 0, 32, 32);
          c.fillStyle = '#5f6a6f';
          c.fillRect(0, 0, 10, 32);
        },
        26,
        1,
      ),
    ),
    grille = Tx(
      pattern(
        32,
        32,
        (c) => {
          c.fillStyle = '#5d7280';
          c.fillRect(0, 0, 32, 32);
          c.fillStyle = '#1c2327';
          c.beginPath();
          c.arc(16, 16, 9, 0, 7);
          c.fill();
        },
        16,
        12,
      ),
    ),
    rod = (a, b, r, m = lea) => {
      const A = v3(...a),
        d = v3(...b).sub(A),
        o = Cy(r, r, d.length(), m, 0, 0, 0, 12);
      o.position.copy(A).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
      g.add(o, mesh(new X3.SphereGeometry(r, 10, 8), m, ...b), mesh(new X3.SphereGeometry(r, 10, 8), m, ...a));
    };
  const tube = (pts, r, m) =>
      mesh(new X3.TubeGeometry(new X3.CatmullRomCurve3(pts.map((p) => v3(...p))), pts.length * 8, r, 14), m),
    // 선반으로 깎은 모양. 옆모습 [반지름, 길이]를 돌려 만든다
    turned = (pts, m, x, y, z, rx = 0) => {
      const o = mesh(
        new X3.LatheGeometry(
          pts.map((p) => new X3.Vector2(...p)),
          28,
        ),
        m,
        x,
        y,
        z,
      );
      o.rotation.x = rx;
      return o;
    };
  // 페데스탈 둘레의 푹신한 난간
  for (const q of [-1, 1]) {
    const a = q * 0.194,
      b = q * 0.243;
    const r = (x, z) => [x, pedY(z) + 0.002, z];
    rod(r(a, 0.03), r(a, -0.264), 0.0125);
    rod(r(a, -0.264), r(b, -0.272), 0.0125);
    rod(r(b, -0.272), r(b, -0.785), 0.0125);
  }
  // 글레어실드 앞쪽 가죽 테두리와 발판
  for (const q of [-1, 1]) {
    // 발 받침: 골이 진 밝은 윗면의 양옆 두 개와 가운데 서랍 모양 몸통
    const rb = Mt('#8aa3a9', 0.6, 0.1, 0.34);
    const block = (x, w, y0, m, top) => {
      const s = new X3.Shape();
      // 옆에서 본 모양(z, y)
      s.moveTo(-0.855, y0 + 0.012);
      s.lineTo(-0.792, y0);
      s.lineTo(-0.8, y0 - 0.048);
      s.lineTo(-0.855, y0 - 0.066);
      const o = mesh(
        new X3.ExtrudeGeometry(s, { depth: w, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 })
          .rotateY(-Math.PI / 2)
          .scale(1, 1, 1),
        m,
        q * x + w / 2,
        0,
        0,
      );
      g.add(o);
      if (top) {
        const b = new X3.Group();
        b.add(Bx(w - 0.008, 0.003, 0.064, top, 0, 0, 0));
        for (let i = 0; i < 9; i++) b.add(Bx(w - 0.012, 0.0012, 0.0042, rb, 0, 0.0021, -0.028 + i * 0.007));
        b.position.set(q * x, y0 + 0.0085, -0.825);
        b.rotation.x = 0.19;
        bake(b);
        g.add(b);
      }
    };
    const fr = Mt('#6d868e', 0.6, 0.1, 0.34),
      nv = Mt('#3a4856', 0.6, 0.1, 0.32);
    block(0.68 - 0.062, 0.112, 0.862, nv, fr);
    block(0.68 - 0.371, 0.118, 0.862, nv, fr);
    block(0.68 - 0.215, 0.1, 0.858, nv);
    for (const e of [-1, 1]) block(0.68 - 0.215 + e * 0.063, 0.023, 0.858, nv);
    g.add(Bx(0.25, 0.03, 0.03, mBlk, q * (0.68 - 0.215), 0.793, -0.85));
    // 스피커와 지도 주머니, 산소마스크 상자
    // 팔각 스피커망과 동그란 공기 구멍이 있는 옅은 판
    // 메인 패널과 한 평면이고 안쪽 변이 곧게 나란하다. 바깥 변은 옆벽 속에서, 아랫변은 콘솔 윗덩이 속에서 끝난다
    const mVoid = Mt('#0b0e12', 1, 0, 0.3),
      sp = new X3.Group(),
      mp = PW.main,
      face = new X3.ExtrudeGeometry(
        rpoly(
          new X3.Shape(),
          [
            [0.0045, 0.112, 0.003],
            [0.0045, -0.123, 0.002],
            [0.172, -0.123, 0.004],
            [0.172, -0.024, 0.004],
            [0.046, -0.004, 0.004],
            [0.03, 0.03, 0.002],
            [0.055, 0.049, 0.002],
          ].map(([u, v, r]) => [q * u, v, r]),
          0.01,
        ),
        { depth: 0.012, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3, curveSegments: 6 },
      );
    sp.position.copy(mp.grp.position).addScaledVector(mp.X, q * 0.681);
    sp.quaternion.copy(mp.grp.quaternion);
    const ou = q * 0.077,
      ov = -0.062,
      au = q * 0.037,
      av = 0.022;
    sp.add(
      mesh(face, mBel, 0, 0, -0.015),
      mesh(
        new X3.CylinderGeometry(0.046, 0.046, 0.006, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2),
        mBlk,
        ou,
        ov,
        0.002,
      ),
      mesh(
        new X3.CylinderGeometry(0.0485, 0.052, 0.005, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2),
        mBel,
        ou,
        ov,
        0.0005,
      ),
      mesh(new X3.CircleGeometry(0.0415, 8, Math.PI / 8), grille, ou, ov, 0.0056),
      // 송풍구에서 판 윗변을 따라 좁아지는 그늘진 홈
      mesh(
        new X3.ShapeGeometry(
          rpoly(
            new X3.Shape(),
            [
              [0.05, 0.046],
              [0.106, -0.012],
              [0.04, -0.01],
            ].map(([u, v]) => [q * u, v]),
            0.012,
          ),
        ),
        mVoid,
        0,
        0,
        -0.0025,
      ),
      mesh(new X3.TorusGeometry(0.0178, 0.006, 14, 32), mGls, au, av, 0.003),
      Cy(0.016, 0.0125, 0.012, mBlk, au, av, 0.001, 28).rotateX(Math.PI / 2),
      ...[
        [0.021, 0.061],
        [0.146, -0.056],
      ].map(([a, b]) => Cy(0.0042, 0.0042, 0.003, mMet, a * q, b, 0.0012, 12).rotateX(Math.PI / 2)),
    );
    scene.add(sp);
    bake(sp);
    // 마스크함. 눌러 보면 설명이 나오도록 따로 둔다
    // 뒤쪽 옆벽의 판 한가운데에, 벽과 같은 각도로 붙인다
    const ox = new X3.Group(),
      lid = cushion(0.17, 0.21, 0.014, 0.012, Mt('#56707f'), 0, 0, 0.018),
      lab = plate(0.09, 0.04, ['OXYGEN', 'PRESS & PULL'], '#b3221b', '#ffffff');
    lab.position.set(0, 0.045, 0.0262);
    ox.add(tile(0.182, 0.222, 0.004, 0.016, mBlk, 0, 0, 0.0115), lid, lab);
    ox.position.set(q * 1.28, 0.848, 0.55);
    ox.rotation.y = Math.atan2(-q * 0.62, 0.12);
    bake(ox);
    ox.children.forEach((m) => {
      m.userData.ctl = 'mask' + (q < 0 ? 'L' : 'R');
      pickables.push(m);
    });
    scene.add(ox);
    // 햇빛 가리개 레일: 앞유리 위 틀에 바짝 붙은 가는 검은 봉. 가리개는 접혀 있다
    const on = (u, w) =>
        ws('a', q)
          .lerp(ws('b', q), u)
          .lerp(ws('h', q).lerp(ws('k', q), u), w),
      Nn = v3(0, 0, 0)
        .crossVectors(on(1, 0).sub(on(0, 0)), on(0, 1).sub(on(0, 0)))
        .normalize();
    if (Nn.z < 0) Nn.negate();
    const at = (u, w, h = 0.03) => on(u, w).addScaledVector(Nn, h).toArray();
    rod(at(0.2, 0.915), at(0.86, 0.915), 0.0042);
    for (const u of [0.24, 0.53, 0.82]) {
      rod(at(u, 0.915), at(u, 0.955, 0.012), 0.0036);
      rod(at(u - 0.012, 0.915), at(u + 0.012, 0.915), 0.0075);
    }
  }
  cabinBits(g);
  // 예비 나침반
  const cp = plate(0.045, 0.02, ['33 · 34 · 35'], '#101416', '#f5f8f8');
  lamps.cmp = cp.material = cp.material.clone();
  lamps.cmp.emissive.set('#ffb765');
  lamps.cmp.emissiveMap = lamps.cmp.map;
  wipers();
  // 앞유리 기둥 위 덮개 안에 들어 있는 예비 나침반
  cp.position.set(0, 1.487, -0.741);
  g.add(cushion(0.13, 0.06, 0.07, 0.02, RM.pale, 0, 1.52, -0.79), Bx(0.058, 0.032, 0.04, lea, 0, 1.487, -0.763), cp);
  bake(g);
  scene.add(g);
}
