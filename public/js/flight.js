/* 정해진 길을 따라가는 지상 활주, 이륙, 착륙. 손으로 조종하는 비행 모형이 아니다.
   조종사가 할 일을 제때 하지 않으면 그 자리에서 시간을 멈추고 기다린다(S.fl.wait).
   공항마다 좌표가 따로 있다(S.fl.ap: ss 김포, pc 제주). 쓰는 활주로의 시작이 원점, 활주 방향이 -z, 단위는 m.
   방위 = 활주로 자방위 - yaw. 길은 airports.js의 실제 유도로 중심선을 따라 골랐다 */
'use strict';
const FT = 0.3048,
  NM = 1852,
  KT = 0.5144;
/* 모서리를 둥글린 길을 1m 간격 점으로 만든다 */
function mkPath(pts, r) {
  const out = [];
  let a = pts[0];
  const seg = (p, q) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = Math.max(1, Math.round(d));
    for (let i = 0; i < n; i++) out.push([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]);
  };
  for (let i = 1; i < pts.length - 1; i++) {
    const c = pts[i],
      b = pts[i + 1],
      u = Math.hypot(c[0] - a[0], c[1] - a[1]),
      w = Math.hypot(b[0] - c[0], b[1] - c[1]),
      k = Math.min(r, u * 0.95, w * 0.95),
      p = [c[0] - ((c[0] - a[0]) / u) * k, c[1] - ((c[1] - a[1]) / u) * k],
      q = [c[0] + ((b[0] - c[0]) / w) * k, c[1] + ((b[1] - c[1]) / w) * k];
    seg(a, p);
    const n = Math.round(k * 1.6);
    for (let j = 0; j < n; j++) {
      const t = j / n,
        m = 1 - t;
      out.push([m * m * p[0] + 2 * m * t * c[0] + t * t * q[0], m * m * p[1] + 2 * m * t * c[1] + t * t * q[1]]);
    }
    a = q;
  }
  seg(a, pts[pts.length - 1]);
  out.push(pts[pts.length - 1]);
  return out;
}
// 김포: 7번 주기장 → R → A → 활주로 32R
// 제주: 활주로 07 → P6 → P → R → 터미널
const P6 = [
  [0, -1540],
  [4, -1589],
  [12, -1626],
  [24, -1665],
  [45, -1719],
  [88, -1796],
  [133, -1875],
  [162, -1929],
  [178, -1979],
];
const ROUTE = {
  push: {
    p: mkPath(
      [
        [543, -1026],
        [412, -1026],
        [412, -1135],
      ],
      45,
    ),
    v: 3,
    back: 1,
  },
  taxi: {
    p: mkPath(
      [
        [412, -1135],
        [412, -925],
        [379, -800],
        [375, -300],
        [374, -17],
        [95, -17],
      ],
      45,
    ),
    v: 15,
  },
  line: {
    p: mkPath(
      [
        [95, -17],
        [0, -17],
        [0, -110],
      ],
      55,
    ),
    v: 6,
  },
  vacate: { p: mkPath([[0, -1300], ...P6], 20), v: 15 },
  stand: {
    p: mkPath(
      [
        [178, -1979],
        [180, -2051],
        [352, -2051],
        [352, -2202],
        [476, -2202],
      ],
      40,
    ),
    v: 9,
  },
};
const VS = { v1: 135, vr: 138, v2: 142, F: 155, S: 190, app: 137 };
const thrHi = (k) => V('thr1') >= k && V('thr2') >= k;
const sayCall = (en, who) => {
  if (typeof SND !== 'undefined' && !sim.skip) SND.say(en, { who, now: 1, rate: 1, pitch: 0.8 });
};
// 부기장이 불러 주는 말
const callout = (en, ko) => {
  S.fl.call = { en, ko, by: '부기장', t: 3.5 };
  sayCall(en, 'CALL');
};
// 비행기가 스스로 읽어 주는 말(고도, Minimum, Retard)
const auto = (en, ko) => {
  S.fl.call = { en, ko, by: '비행기 음성', t: 3.5 };
  sayCall(en, 'AIR');
};
/* 저절로 나오는 짧은 말의 줄. [말하는 쪽, 영어, 한국어 뜻]. app.js의 cueTick이 다른 말이 끝난 뒤 하나씩 튼다 */
const cues = [];
// 호출에 내가(조종사) 답하는 말
const mine = (en, ko) => sim.skip || cues.push([ME, en, ko]);
/* 비행 상황 놓기. 계통 상태(스위치)는 app.js의 hot()이 먼저 맞춘다 */
function flSet(on, ph, o) {
  Object.assign(
    S.fl,
    {
      on,
      ph,
      wait: '',
      waits: 0,
      t: 0,
      d: 0,
      run: '',
      wpi: 0,
      thr: null,
      call: null,
      said: {},
      fma: [],
      tgt: 0,
      fdp: 0,
      fdr: 0,
      gsd: 0,
      ias: 0,
      alt: 0,
      vs: 0,
      pitch: 0,
      roll: 0,
      v1: VS.v1,
      vr: VS.vr,
      rt: 0, // 1: 항로를 따라 제주까지 이어 간다(route.js)
      cap: 0,
      dsc: 0,
    },
    o,
  );
  S.fl.hdg = hdgOf(S.fl.yaw);
}
// 항로에서는 자북과 진북의 차이가 위도를 따라 조금씩 바뀐다
const hdgOf = (y) => {
  const f = S.fl;
  return (((f.rt && f.ph === 'enr' ? trkOf(f) + magVar(f.lat) : APT[f.ap].hdg - y) % 360) + 360) % 360;
};
const onPath = (r, end) => {
  const p = ROUTE[r].p,
    i = end ? p.length - 1 : 0,
    a = p[Math.max(0, i - 1)],
    b = p[Math.max(1, i)],
    k = ROUTE[r].back ? -1 : 1;
  return { x: p[i][0], z: p[i][1], yaw: (Math.atan2(-(b[0] - a[0]) * k, -(b[1] - a[1]) * k) * 180) / Math.PI };
};
/* 주기장의 탑승교(jk: 0 물러남, 1 문에 붙음)와 견인차(tk: 0 비켜섬, 1 연결됨)
   탑승교는 제자리에 서서 엔진과 비컨이 꺼져 있을 때만 붙고, jbo가 1이면 떼어 낸다 */
const OWN = { ss: [543, -1026], pc: [476, -2202] };
const atGate = () => {
  const f = S.fl,
    o = OWN[f.ap];
  return o && !f.run && !f.ph && Math.hypot(f.x - o[0], f.z - o[1]) < 2;
};
const jbWant = () => (atGate() && !S.fl.jbo && !V('beacon') && S.eng[1].n2 < 6 && S.eng[2].n2 < 6 ? 1 : 0);
function gate(dt) {
  const f = S.fl,
    w = jbWant(),
    go = (v, t, d) => v + Math.max(-d, Math.min(d, t - v));
  if (f.jk === undefined) f.jk = w;
  if (f.tk === undefined) f.tk = f.tow || 0;
  const a = f.jk,
    b = f.tk;
  f.jk = go(a, w, dt / 13);
  f.tk = go(b, f.tow || 0, dt / 9);
  // 비행기에 붙어 있는 동안은 함께 움직이고, 떼면 그 자리에서 떠난다
  if (f.tk === 1 || !f.tb) f.tb = [f.x, f.z, f.yaw, f.did === 'push' ? -1 : 1];
  f.gm = f.jk !== a || f.tk !== b ? 1 : 0;
  return f.gm;
}
function flGo(r) {
  if (r === 'push') S.fl.tow = S.fl.tk = 1;
  else S.fl.tow = 0;
  Object.assign(S.fl, { run: r, d: 0, ias: 0 });
}
const near = (v, t, r, dt) => v + Math.sign(t - v) * Math.min(Math.abs(t - v), r * dt);
/* 할 일이 안 되어 있으면 멈추고 이유를 남긴다 */
function hold(ok, why, free) {
  const f = S.fl;
  if (ok) return false;
  if (f.wait !== why && !free) f.waits++;
  f.wait = why;
  return true;
}
function flStep(dt) {
  const f = S.fl;
  let busy = false;
  if (f.call && (f.call.t -= dt) <= 0) {
    f.call = null;
    busy = true;
  }
  if (gate(dt)) busy = true;
  gvStep(dt);
  if (!f.on || f.stop) return busy;
  if (!f.run && !f.ph) controls(f, dt, [f.roll, f.pitch, f.yaw], 0);
  const was = f.wait;
  f.wait0 = was;
  const o = [f.roll, f.pitch, f.yaw],
    r = f.run ? follow(f, dt) : f.ph ? FPH[f.ph](f, dt) : 0;
  controls(f, dt, o, r && r !== 'hold');
  if (r !== 'hold') f.wait = '';
  const trimmed = autoTrim(f, dt);
  f.hdg = hdgOf(f.yaw);
  return busy || !!r || trimmed || was !== f.wait;
}
/* 자동 피치 트림. 뜨면 느려질수록 UP, 빨라질수록 DN으로 천천히 돌고(폭은 어림), 착륙해 기수가 내려오면 0으로 돌아간다.
   50 ft 아래 공중에서는 멈춘다 */
function autoTrim(f, dt) {
  const now = thsAt(V('trimL'));
  let to = null;
  if (f.alt > 50) to = Math.max(-3, Math.min(4, (S.ths0 ?? THS_TO) + 2.2 * ((154 / Math.max(120, f.ias)) ** 2 - 1)));
  else if (f.alt > 0) return false;
  else if (S.ldg) {
    S.thsT = f.pitch < 2.5 ? (S.thsT || 0) + dt : 0;
    if (S.thsT > 5) to = 0;
  } else S.ths0 = now; // 이륙 전에 맞춘 값
  if (to === null || Math.abs(to - now) < 0.001) return false;
  S.v.trimL = S.v.trimR = 30 + near(now, to, 0.25, dt) * 10;
  return true;
}
/* 비행기가 움직인 만큼 조종면과 조종 장치를 맞춘다.
   자동조종 중에는 조종면만 움직이고 스틱과 페달은 가운데에 가만히 있다 */
function controls(f, dt, [r0, p0, y0], on) {
  const ap = V('ap1') || V('ap2'),
    taxi = !!f.run,
    gnd = taxi || /^(lined|roll|roll2)$/.test(f.ph),
    c = [0, 0, 0],
    h = [0, 0, 0, 0];
  if (on && dt > 0) {
    f.ct = (f.ct || 0) + dt;
    const w = (a, b) => Math.sin(f.ct * a) * 0.6 + Math.sin(f.ct * b + 1.3) * 0.4,
      yr = (((f.yaw - y0 + 540) % 360) - 180) / dt;
    if (taxi) {
      // 땅에서는 조향 핸들로 돈다. 밀어 줄 때는 끄는 차가 방향을 잡는다
      // 완만한 방향 수정은 페달로 하고, 크게 돌 때는 조향 핸들을 함께 쓴다
      if (!ROUTE[f.run].back) {
        h[3] = Math.abs(yr) > 2.5 ? Math.max(-1, Math.min(1, -yr / 9)) : 0;
        h[2] = Math.max(-0.55, Math.min(0.55, -yr / 7)) + (f.gs > 2 ? w(0.7, 1.7) * 0.07 : 0);
      }
    } else {
      if (!gnd || f.pitch > 1) {
        c[0] = (f.roll - r0) / dt / 11;
        c[1] = (f.pitch - p0) / dt / 6;
      }
      if (!ap) {
        // 손으로 조종하면 바람에 흔들리는 만큼 조금씩 고쳐 잡는다
        if (!gnd) {
          c[0] += w(1.9, 3.1) * 0.13;
          c[1] += w(1.3, 2.3) * 0.08 + 0.03;
        } else if (f.ias > 25) h[2] = w(1.1, 2.7) * (f.ph === 'roll2' ? 0.34 : 0.28);
        // 내려앉기 직전에는 기수를 활주로에 맞추느라 페달을 쓴다
        if (f.ph === 'flare') h[2] = w(1.3, 2.1) * 0.3;
        h[0] = c[0];
        h[1] = c[1];
      }
      // 선회할 때 러더를 조금 섞는 것은 컴퓨터가 한다. 페달은 따라 움직이지 않는다
      if (!gnd) c[2] = (f.roll / 22) * 0.14 + c[0] * 0.14;
    }
  }
  const k = 1 - Math.exp(-dt * 4),
    to = (A, B) =>
      A.forEach(
        (v, i) => (A[i] = Math.abs(B[i] - v) < 1e-3 ? B[i] : v + (Math.max(-0.7, Math.min(0.7, B[i])) - v) * k),
      );
  to(S.cmd, c);
  to(S.hand, h);
}
function follow(f, dt) {
  const R = ROUTE[f.run],
    p = R.p,
    N = p.length - 1;
  if (hold(!V('park'), '주차 브레이크를 풀어야 움직입니다', 1)) {
    f.ias = 0;
    return 'hold';
  }
  // 앞길에 차가 있으면 먼저 지나가기를 기다린다(traffic.js). 차도 비행기를 보고 미리 멈추므로 드물다
  const car = gvBlock(f, R);
  if (car && f.gs < 0.05) {
    hold(0, '앞을 지나는 차가 비키기를 기다립니다', 1);
    f.gs = f.ias = 0;
    return 'hold';
  }
  const left = N - f.d,
    tv = Math.min(R.v, Math.max(0.5, left * 0.14)) * (car || V('toeL') || V('toeR') ? 0 : 1);
  f.gs = near(f.gs, tv, R.back ? 0.6 : 1.3, dt);
  f.d = Math.min(N, f.d + f.gs * dt);
  const i = Math.min(N - 1, f.d | 0),
    t = f.d - i,
    a = p[i],
    b = p[i + 1],
    k = R.back ? -1 : 1;
  f.x = a[0] + (b[0] - a[0]) * t;
  f.z = a[1] + (b[1] - a[1]) * t;
  // 앞뒤 몇 m를 보고 부드럽게 방향을 잡는다
  const j = p[Math.min(N, i + 9)],
    h = p[Math.max(0, i - 9)],
    y = (Math.atan2(-(j[0] - h[0]) * k, -(j[1] - h[1]) * k) * 180) / Math.PI;
  let dy = ((y - f.yaw + 540) % 360) - 180;
  f.yaw += Math.sign(dy) * Math.min(Math.abs(dy), 9 * dt);
  f.ias = f.gs / KT;
  if (f.d >= N - 0.05) {
    f.did = f.run;
    f.run = '';
    f.gs = f.ias = 0;
  }
  return 1;
}
const once = (f, k, fn) => {
  if (!f.said[k]) {
    f.said[k] = 1;
    fn();
  }
};
const G_ = '#57e06f',
  C_ = '#3fd0e8',
  W1 = '#f2f5f5';
/* 단계별 움직임 */
const FPH = {
  // 활주로에 서 있음
  lined(f) {
    if (V('park') || !thrHi(2)) return 0;
    f.ph = 'roll';
    return 1;
  },
  roll(f, dt) {
    const n = (S.eng[1].n1 + S.eng[2].n1) / 2;
    if (hold(!V('park'), '주차 브레이크가 걸려 있습니다')) return 'hold';
    if (f.ias < 30 && n < 30 && !thrHi(2)) {
      f.ias = near(f.ias, 0, 4, dt);
      if (!f.ias) f.ph = 'lined';
      return 1;
    }
    if (f.ias > 40 && hold(thrHi(4), '추력 레버를 FLX/MCT로 밀어 주세요')) return 'hold';
    const to = thrHi(4);
    if (to) S.v.athr = 1;
    f.fma = [
      [
        ['MAN', W1],
        [thrHi(5) ? 'TOGA' : 'FLX 50', W1],
      ],
      [
        ['SRS', G_],
        ['CLB', C_],
      ],
      [
        ['RWY', G_],
        ['NAV', C_],
      ],
      [],
      [],
    ];
    if (!to) f.fma = [];
    f.ias = Math.min(170, f.ias + Math.max(0, (n - 20) / 68) * 4.6 * dt);
    f.gs = f.ias * KT;
    f.z -= f.gs * dt;
    f.fdp = 12;
    if (f.ias > 100)
      once(f, '100', () => {
        callout('One hundred knots', '속도 100노트. 두 조종사의 속도계가 같은지 서로 확인합니다');
        mine('Checked.', '확인했습니다.');
      });
    if (f.ias > VS.v1) once(f, 'v1', () => callout('V 1', '이제부터는 문제가 생겨도 멈추지 않고 이륙합니다'));
    if (f.ias > VS.vr) once(f, 'vr', () => callout('Rotate', '기수를 들 속도입니다. 스틱을 당기세요'));
    if (f.ias > VS.vr + 4) {
      if (
        hold(f.rot || S.stk[1] > 0.25 || V('stickL') === 2 || V('stickR') === 2, '사이드스틱을 뒤로 당겨 기수를 드세요')
      )
        return 'hold';
      f.rot = 1;
      f.pitch = near(f.pitch, 15, 3, dt);
      if (f.pitch > 7) {
        f.ph = 'climb';
        f.alt = 2.5;
      }
    }
    return 1;
  },
  climb(f, dt) {
    const apOn = V('ap1') || V('ap2'),
      cl = V('thr1') === 3 && V('thr2') === 3;
    if (f.alt > 120) once(f, 'pc', () => callout('Positive climb', '확실히 올라가고 있습니다. 바퀴를 접을 차례입니다'));
    if (f.alt > 900 && hold(!V('gear'), '착륙장치 레버를 UP으로 올려 주세요')) return 'hold';
    if (f.alt > 1900 && hold(cl, 'LVR CLB가 깜빡입니다. 추력 레버를 CL로 당기세요')) return 'hold';
    if (f.alt > 2600 && hold(apOn, '자동조종 AP1을 켜 주세요')) return 'hold';
    if (cl && V('flap') && f.ias > VS.S + 8 && hold(false, 'S 속도를 지났습니다. 플랩을 0으로 접으세요')) return 'hold';
    if (f.alt > 4200 && hold(!V('flap'), '플랩을 0으로 접으세요')) return 'hold';
    const acc = f.alt > 1500 && cl;
    f.thr = 85;
    f.fma = [
      f.alt > 1500 && !cl
        ? [
            ['MAN', W1],
            ['LVR CLB', W1],
          ]
        : cl
          ? [['THR CLB', G_]]
          : [
              ['MAN', W1],
              ['FLX 50', W1],
            ],
      f.alt > 4900
        ? [['ALT', G_]]
        : acc
          ? [
              ['CLB', G_],
              ['ALT', C_],
            ]
          : [
              ['SRS', G_],
              ['CLB', C_],
            ],
      [['NAV', G_]],
    ];
    const lvl = Math.max(0, Math.min(1, (5000 - f.alt) / 500)),
      tp = lvl < 1 ? 3 + lvl * 4 : acc ? (f.ias < 245 ? 7.5 : 9.5) : 15,
      tv = lvl < 1 ? lvl * 2200 : acc ? (f.ias < 245 ? 1500 : 2600) : 2400;
    f.pitch = near(f.pitch, tp, 2, dt);
    f.fdp = near(f.fdp, tp, 2.5, dt);
    f.vs = near(f.vs, tv, 350, dt);
    f.alt = Math.min(5000, f.alt + (f.vs / 60) * dt);
    f.ias = near(f.ias, acc ? 250 : VS.v2 + 12, acc ? 2.6 : 1.5, dt);
    f.tgt = acc ? 250 : VS.v2;
    if (lvl < 1) f.thr = 62;
    fly(f, dt, f.alt > 2600 && apOn ? course(f) : 0);
    if (f.alt >= 4990) {
      f.vs = near(f.vs, 0, 400, dt);
      f.ph = 'cruise';
    }
    return 1;
  },
  cruise(f, dt) {
    f.thr = 62;
    f.vs = near(f.vs, 0, 400, dt);
    f.alt = near(f.alt, 5000, 10, dt);
    f.ias = near(f.ias, 250, 1, dt);
    f.pitch = near(f.pitch, 2.5, 1, dt);
    f.fma = [[['SPEED', G_]], [['ALT CRZ', G_]], [['NAV', G_]]];
    fly(f, dt, course(f));
    return 1;
  },
  // 활주로까지 남은 거리 = z (m)
  app(f, dt) {
    // 항로에서 이어 왔으면 활주로 연장선에 올라설 때까지 길을 따라 돌아 들어간다
    const jn = f.rt && !f.cap,
      tt = jn && rtNav(f),
      nm = jn ? f.togo : f.z / NM,
      gp = nm * 318 + 50,
      fl = V('flap'),
      loc = f.loc;
    if (nm < 11 && hold(V('lsL') || V('lsR'), 'LS 버튼을 눌러 착륙 안내 표시를 켜세요')) return 'hold';
    if (nm < 10.6 && hold(V('fappr'), 'FCU의 APPR을 눌러 전파 활공로를 타세요')) return 'hold';
    if (nm < 10 && hold(fl >= 1, '플랩을 1로 내리세요')) return 'hold';
    if (nm < 8.8 && hold(fl >= 2, '플랩을 2로 내리세요')) return 'hold';
    if (nm < 6.4 && hold(V('gear'), '착륙장치를 내리세요')) return 'hold';
    if (nm < 5.4 && hold(fl >= 3, '플랩을 3으로 내리세요')) return 'hold';
    if (nm < 4.9 && hold(fl >= 4, '플랩을 FULL로 내리세요')) return 'hold';
    if (nm < 4.3 && hold(V('spd') === 1, '스피드 브레이크 레버를 ARM으로 당겨 두세요')) return 'hold';
    if (nm < 4.0 && hold(V('ablo') || V('abmed'), 'AUTO BRK를 LO나 MED로 고르세요')) return 'hold';
    if (f.alt < 480 && hold(!V('ap1') && !V('ap2'), '자동조종을 끄고 손으로 조종합니다. 스틱의 빨간 버튼을 누르세요'))
      return 'hold';
    f.loc = loc || (V('fappr') && (!jn || f.wi === RT.length - 1));
    const gs = f.loc && f.alt >= gp - 15;
    if (gs) f.gs1 = 1;
    if (f.loc) once(f, 'loc', () => callout('Localizer captured', '활주로 중심선을 알려 주는 전파를 탔습니다'));
    if (f.gs1) once(f, 'gsc', () => callout('Glideslope captured', '내려가는 각도를 알려 주는 전파를 탔습니다'));
    f.gsd = Math.max(-2, Math.min(2, (f.alt - gp) / 150));
    f.tgt = [210, 190, 165, 150, VS.app][fl];
    f.ias = near(f.ias, f.tgt, 1.6, dt);
    f.thr = 45 + (S.gr + fl / 4) * 5;
    f.fma = [
      [['SPEED', G_]],
      f.gs1 ? [[f.alt < 400 ? 'LAND' : 'G/S', G_]] : [['ALT', G_], V('fappr') ? ['G/S', C_] : 0],
      f.gs1 && f.alt < 400 ? [] : [[f.loc ? 'LOC' : 'NAV', G_], V('fappr') && !f.loc ? ['LOC', C_] : 0],
      [
        ['CAT 3', W1],
        ['DUAL', W1],
      ],
      [],
    ];
    const tv = f.gs1 ? -(f.ias * KT * 0.0523 * 60) / FT : Math.max(-900, (3000 - f.alt) * 3);
    f.vs = near(f.vs, tv, 300, dt);
    f.alt += (f.vs / 60) * dt;
    if (f.gs1) f.alt = near(f.alt, gp, 6, dt);
    else if (Math.abs(f.alt - 3000) < 100) f.alt = near(f.alt, 3000, 4, dt);
    f.pitch = near(f.pitch, f.gs1 ? (fl === 4 ? 2.5 : 4) : 5.5, 1, dt);
    f.fdp = f.pitch + Math.sin(f.z / 260) * 0.5;
    if (jn) {
      rtFly(f, dt, tt);
      if (f.wi === RT.length - 1 && Math.abs(f.x) < 90 && Math.abs(f.yaw) < 1.5) f.cap = 1;
    } else {
      f.fdr = Math.sin(f.z / 340) * 1.2;
      f.roll = near(f.roll, Math.sin(f.z / 300) * (f.alt < 480 ? 1.3 : 0.5), 3, dt);
      f.yaw = near(f.yaw, 0, 0.5, dt);
      fly(f, dt, 0);
      f.x = near(f.x, 0, 3, dt);
    }
    for (const [a, t, k] of [
      [2500, 'Two thousand five hundred', '지상 2,500 ft. 전파고도계가 땅까지의 높이를 재기 시작합니다'],
      [1000, 'One thousand', '지상 1,000 ft. 이때까지 속도와 자세가 안정되어 있어야 합니다'],
      [500, 'Five hundred', '지상 500 ft'],
      [400, 'Four hundred', '지상 400 ft'],
      [300, 'Hundred above', '결심고도까지 100 ft 남았습니다. 밖에서 활주로를 찾습니다'],
      [200, 'Minimum', '활주로가 보이면 계속 내려갑니다. 안 보이면 다시 올라갑니다'],
      [100, 'One hundred', '지상 100 ft'],
      [50, 'Fifty', '활주로 시작점을 지납니다'],
      [40, 'Forty', '지상 40 ft'],
    ])
      if (f.alt < a)
        once(f, t, () => {
          auto(t, k);
          if (a === 300) mine('Checked.', '확인했습니다.');
          if (a === 200) mine('Continue.', '활주로가 보입니다. 계속 내려갑니다.');
        });
    if (f.alt < 32) {
      f.ph = 'flare';
      f.ft = 0;
    }
    return 1;
  },
  flare(f, dt) {
    f.ft += dt;
    const pull = S.stk[1] > 0.15 || V('stickL') === 2 || V('stickR') === 2;
    if (pull) f.pulled = 1;
    if (f.alt < 30) once(f, '30', () => auto('Thirty', '이제 기수를 살짝 듭니다'));
    if (f.alt < 23) once(f, '20', () => auto('Twenty', '지상 20 ft'));
    // 레버를 IDLE로 당길 때까지 되풀이한다. 오래 두면 사이를 벌린다
    if (f.alt < 17) {
      const t = clk();
      if (!f.rtN) ((f.rtN = 1), (f.rtT = t + 1000), auto('Retard', '추력 레버를 IDLE로 당기라는 말입니다'));
      else if (t > f.rtT && (V('thr1') > 1 || V('thr2') > 1)) {
        f.rtN++;
        f.rtT = t + (f.rtN < 8 ? 1000 : 3000);
        sayCall('Retard', 'AIR');
      }
    }
    if (
      f.alt < 14 &&
      hold(!thrHi(2) && V('thr1') <= 1 && V('thr2') <= 1, '“RETARD” 소리가 납니다. 추력 레버를 IDLE로 당기세요')
    )
      return 'hold';
    f.vs = near(f.vs, f.pulled ? -170 : -520, 260, dt);
    f.pitch = near(f.pitch, f.pulled ? 5.5 : 3, 1.6, dt);
    f.alt = Math.max(0, f.alt + (f.vs / 60) * dt);
    f.ias = near(f.ias, 128, 1.5, dt);
    f.roll = near(f.roll, 0, 2, dt);
    f.thr = null;
    fly(f, dt, 0);
    f.x = 0;
    if (f.alt <= 0) {
      f.td = Math.round(-f.vs);
      f.alt = f.vs = 0;
      f.ph = 'roll2';
      S.ldg = 1;
      S.v.athr = 0;
      snd('touch');
    }
    return 1;
  },
  roll2(f, dt) {
    const rev = V('thr1') === 0 && V('thr2') === 0;
    // 양발 브레이크는 언제 밟아도 자동 브레이크가 풀린다. 일찍 밟은 것을 다시 밟으라고 하지 않는다
    if (!f.mb && (V('toeL') === 3 || V('toeR') === 3)) {
      f.mb = 1;
      S.v.ablo = S.v.abmed = S.v.abmax = 0;
    }
    if (V('spd') >= 1 && V('thr1') <= 1 && S.splr < 1) {
      S.splr = Math.min(1, S.splr + dt * 1.5);
      if (S.splr === 1)
        callout('Spoilers, reverse green, decel', '날개의 판이 펴지고 역추력과 자동 브레이크가 듣고 있다는 확인입니다');
    }
    f.pitch = near(f.pitch, 0, 1.6, dt);
    if (f.ias < 112 && !f.rv && hold(rev, '추력 레버를 REV로 당겨 역추력을 쓰세요')) return 'hold';
    if (rev) f.rv = 1;
    if (f.ias < 68)
      once(f, '70', () => {
        callout('Seventy knots', '역추력을 줄일 때입니다');
        mine('Checked.', '확인했습니다.');
      });
    if (f.ias < 55 && hold(!rev, '역추력을 끄고 레버를 IDLE로 되돌리세요')) return 'hold';
    if (f.ias < 38 && hold(f.mb, '양발 브레이크를 밟아 자동 브레이크를 푸세요')) return 'hold';
    S.abk = !f.mb;
    // 빠져나갈 유도로 입구(P6)를 지나치지 않게, 남은 거리가 짧으면 더 세게 줄인다
    const lft = f.z - P6[0][1] - 45,
      v2 = (f.ias * KT) ** 2 - (17 * KT) ** 2,
      need = v2 / (2 * Math.max(20, lft)) / KT;
    f.ias = Math.max(17, f.ias - Math.max(S.splr * 1.2 + (rev ? 1.4 : 0) + 2.4, Math.min(8, need)) * dt);
    f.gs = f.ias * KT;
    f.z -= f.gs * dt;
    f.fma = [];
    f.tgt = 0;
    if (f.ias <= 17 && f.mb) {
      f.ph = '';
      f.did = 'landed';
      // 그래도 입구를 지나쳤으면 뒤로 돌아가지 않고 앞쪽 점으로 바로 이어 간다
      ROUTE.vacate.p = mkPath([[0, f.z], ...P6.filter((q, i) => q[1] < f.z - 25 || i === P6.length - 1)], 20);
      const g = f.gs;
      flGo('vacate');
      f.gs = g;
    }
    return 1;
  },
};
/* 다음 출발 절차 지점을 향한 yaw. 활주로 방향으로 곧장 가다가 TD040에서 왼쪽으로 돌아 남쪽으로 간다.
   선회 반경(약 3.3km)만큼 앞에서 다음 지점으로 넘어가고, 이미 지나친 지점은 건너뛴다 */
const course = (f) => {
  const P = APT.ss.wp;
  while (f.wpi < P.length - 1) {
    const [, x, z] = P[f.wpi],
      [, nx, nz] = P[f.wpi + 1],
      [px, pz] = f.wpi ? P[f.wpi - 1].slice(1) : [0, 0],
      u = [x - px, z - pz],
      v = [nx - x, nz - z],
      turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])),
      left = ((x - f.x) * u[0] + (z - f.z) * u[1]) / Math.hypot(...u);
    if (left > 200 + 3300 * Math.tan(turn / 2)) break;
    f.wpi++;
  }
  const w = P[f.wpi];
  return (Math.atan2(-(w[1] - f.x), -(w[2] - f.z)) * 180) / Math.PI;
};
/* 공중에서 앞으로 나아가기. ty: 목표 yaw */
function fly(f, dt, ty) {
  const d = ((ty - f.yaw + 540) % 360) - 180;
  if (f.ph !== 'app' && f.ph !== 'flare') {
    const tr = Math.abs(d) < 0.3 ? 0 : -Math.sign(d) * Math.min(22, Math.abs(d) * 3);
    f.roll = near(f.roll, tr, 5, dt);
    f.fdr = tr;
    f.yaw += -f.roll * 0.11 * dt;
  }
  f.gs = tasOf(f.ias, f.alt) * KT;
  const a = (f.yaw * Math.PI) / 180;
  f.x -= Math.sin(a) * f.gs * dt;
  f.z -= Math.cos(a) * f.gs * dt;
}
