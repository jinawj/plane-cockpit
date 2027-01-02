/* 소리: 음성 말고는 녹음 파일 없이 웹 오디오로 흉내 낸다. 브라우저 규칙 때문에 화면을 한 번 건드린 뒤부터 난다 */
'use strict';
const SND = { on: true, vol: 0.6, voice: true, ctx: null };
/* PTU 소리의 파형. 사용자가 준 객실 녹음에서 잰 값(띠마다의 크기, 미끄러지는 길, 떨림)으로 계산한다. 음원을 넣은 것이 아니다.
   맞물린 이들이 서로 부딪히는 떨림과, 이가 지날 때마다 세기가 다른 마찰음이 '갈리는' 결을 만든다 */
const PTUW = {
  rec: 3.35, // 0이면 합성 소리. 아니면 sound/ptu.wav를 틀고, 끝나면 이 시각(초)부터 되풀이한다(scripts/ptu.mjs가 바꾼다)
  L: 3.3, // 처음 긴 소리의 길이(초)
  D: 0.377, // 그 뒤 '웅'의 평균 간격(초)
  P: 0.14, // '웅' 조각의 시작부터 가장 큰 곳까지(초)
  F: 285, // 첫 띠의 가운데 높이(Hz). 띠마다 1/6 옥타브씩 올라간다
  // 띠마다의 크기(1000분의 1): 처음 미끄러지는 소리, 이어지는 '우웅', '웅'
  G: [
    [
      0.318, 206, 129, 187, 306, 118, 0.0471, 30.4, 12, 192, 320, 295, 0.13, 2.84, 23, 155, 39.7, 168, 108, 103, 85.1,
      110, 0.456, 59.9, 0.0361,
    ],
    [
      0.212, 4.76, 174, 124, 260, 311, 313, 280, 302, 306, 145, 123, 76.4, 28.5, 3.33, 5.09, 0.546, 0.935, 24.2, 10.9,
      0.959, 2.42, 0.118, 0.0299, 1.34,
    ],
    [
      2.52, 277, 333, 78, 10.3, 319, 382, 480, 393, 584, 416, 301, 160, 124, 157, 88.1, 0.312, 0.545, 13, 2.44, 0.433,
      0.426, 0.0623, 0.014, 0.0189,
    ],
  ],
};
function ptuWave(sr, long) {
  const { L: LEN, P, F, G } = PTUW,
    TAU = Math.PI * 2,
    R = Math.random;
  // 꺾은선 [초, 값]
  const line = (p) => {
    let i = 1;
    return (t) => {
      while (i < p.length - 1 && t > p[i][0]) i++;
      const [a, x] = p[i - 1],
        [b, y] = p[i];
      return x + (y - x) * Math.min(1, Math.max(0, (t - a) / (b - a)));
    };
  };
  // 천천히 헤매는 값(-1~1, 초당 f번쯤 방향이 바뀐다)
  const wander = (f) => {
    let a = 0,
      b = R() * 2 - 1,
      p = R();
    return () => {
      if ((p += f / sr) >= 1) ((p -= 1), (a = b), (b = R() * 2 - 1));
      return a + (b - a) * p * p * (3 - 2 * p);
    };
  };
  const M = Math.round((long ? LEN : 0.4) * sr),
    y = new Float32Array(M),
    x = new Float32Array(M),
    r = 1 + (R() - 0.5) * 0.06,
    // 축의 빠르기(초당 바퀴 수). 긴 소리는 95에서 35로 떨어진다
    W = line(
      long
        ? [
            [0, 84],
            [0.1, 94],
            [0.16, 95.5],
            [0.24, 94],
            [0.32, 89],
            [0.4, 81],
            [0.48, 72],
            [0.56, 66.5],
            [0.64, 64],
            [0.72, 55],
            [0.8, 49.5],
            [0.88, 44.5],
            [0.96, 40],
            [1.04, 34.8],
          ]
        : [
            [0, 30],
            [P - 0.05, 35.4],
            [0.25, 34.8],
            [0.4, 31],
          ],
    ),
    E = line(
      long
        ? [
            [0, 0],
            [0.08, 0.5],
            [0.16, 1],
            [1, 0.9],
            [1.3, 0.85],
            [2.2, 0.7],
            [LEN - 0.25, 1],
            [LEN - 0.08, 0.5],
            [LEN, 0],
          ]
        : [
            [0, 0],
            [P - 0.1, 0.16],
            [P - 0.06, 0.42],
            [P - 0.02, 0.95],
            [P, 1],
            [P + 0.04, 0.8],
            [P + 0.08, 0.58],
            [P + 0.12, 0.33],
            [P + 0.16, 0.16],
            [P + 0.2, 0.06],
            [0.4, 0],
          ],
    ),
    // [축 한 바퀴에 몇 번, 처음 세기, 나중 세기]: 9개와 11개가 맞물려 서로 부딪히며 떤다
    H = [
      [9, 1, 1],
      [11, 0.9, 0.3],
      [13, 0.3, 0.45],
      [15.7, 0.2, 0.35],
      [18, 0.35, 0.3],
      [20.7, 0.2, 0.5],
      [22, 0.4, 0.2],
      [33, 0.3, 0.2],
    ].map(([h, a, b]) => ({ h, a, b, p: R() * TAU, w: wander(50), v: wander(25 + R() * 70) })),
    slow = wander(20),
    gust = wander(24);
  let tooth = 0,
    hit = 1;
  for (let i = 0; i < M; i++) {
    const t = i / sr,
      k = long ? Math.min(1, Math.max(0, (t - 0.6) / 0.35)) : 1,
      w = W(t) * r * (1 + (0.02 + 0.045 * k) * slow());
    let s = 0;
    for (const o of H) {
      o.p += ((TAU * o.h * w) / sr) * (1 + 0.03 * o.w());
      s += (o.a + (o.b - o.a) * k) * (1 + 0.85 * o.v()) * Math.sin(o.p);
    }
    // 이가 하나 지날 때마다 세기가 다른 마찰음이 터진다
    tooth += (9 * w) / sr;
    if (tooth >= 1) ((tooth -= 1), (hit = 0.2 + R() * 1.6));
    x[i] =
      (Math.tanh(1.5 * s) * 0.5 + (R() * 2 - 1) * hit * Math.exp(-2 * tooth) * (0.35 + 0.75 * k)) * (1 + 0.45 * gust());
  }
  // 1/6 옥타브 띠로 나눠 녹음에서 잰 크기로 다시 더한다(띠마다 두 번 걸러 옆 띠로 새지 않게 한다)
  G[0].forEach((_, n) => {
    const f = (TAU * F * 2 ** (n / 6)) / sr,
      a = Math.sin(f) / 2 / 5,
      c = -2 * Math.cos(f),
      g0 = (long ? G[0] : G[2])[n],
      g1 = (long ? G[1] : G[2])[n],
      z = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < M; i++) {
      const u = (a * (x[i] - z[1]) - c * z[2] - (1 - a) * z[3]) / (1 + a),
        v = (a * (u - z[3]) - c * z[4] - (1 - a) * z[5]) / (1 + a);
      z[1] = z[0];
      z[0] = x[i];
      z[3] = z[2];
      z[2] = u;
      z[5] = z[4];
      z[4] = v;
      const k = Math.min(1, Math.max(0, (i / sr - 0.6) / 0.35));
      y[i] += v * (g0 + (g1 - g0) * k);
    }
  });
  for (let i = 0; i < M; i++) y[i] *= E(i / sr) / 1000;
  return y;
}
{
  let A,
    out,
    dst, // 지금 내는 짧은 소리가 나갈 곳. 평소에는 out, 장치를 누를 때는 그 장치가 있는 쪽
    noiseBuf,
    L = {};
  const now = () => A.currentTime;
  const osc = (type, f, to) => {
    const o = A.createOscillator(),
      g = A.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = 0;
    o.connect(g).connect(to || out);
    o.start();
    return { o, g };
  };
  const noise = (type, f, q, to) => {
    const s = A.createBufferSource(),
      b = A.createBiquadFilter(),
      g = A.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b)
      .connect(g)
      .connect(to || out);
    s.start(0, Math.random());
    return { s, b, g };
  };
  // 짧은 음 하나
  const beep = (f, t, d, v = 0.2, type = 'sine') => {
    const o = A.createOscillator(),
      g = A.createGain(),
      t0 = now() + t;
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.008);
    g.gain.setValueAtTime(v, t0 + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    o.connect(g).connect(dst);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  };
  let vr = 1, // 스위치를 만질 때마다 조금씩 다른 높이와 크기(snd가 정한다)
    vg = 1;
  const burst = (f, q, t, d, v, type = 'bandpass') => {
    const s = A.createBufferSource(),
      b = A.createBiquadFilter(),
      g = A.createGain(),
      t0 = now() + t;
    s.buffer = noiseBuf;
    b.type = type;
    b.frequency.value = f * vr;
    b.Q.value = q;
    g.gain.setValueAtTime(v * vg, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    s.connect(b).connect(g).connect(dst);
    s.start(t0, Math.random(), d + 0.05);
  };
  // 종을 친 듯한 차임: 치는 순간이 가장 크고 바로 사그라든다
  const bell = (f, t, d, v) => {
    const o = A.createOscillator(),
      g = A.createGain(),
      t0 = now() + t;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + d);
    o.connect(g).connect(dst);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  };
  const ding = (f, t, d, v) => (
    bell(f, t, d, v),
    bell(f * 2, t, d * 0.7, v * 0.35),
    bell(f * 2.76, t, d * 0.4, v * 0.2),
    bell(f * 5.4, t, d * 0.15, v * 0.1)
  );
  // 여러 겹을 한꺼번에: [높이, 좁기, 늦게, 길이, 크기, 종류]
  const hit = (...a) => a.forEach((x) => burst(...x));
  /* 재질의 울림. 쇠는 서로 어긋난 높은 음이 잠깐 남고(쟁), 플라스틱은 낮은 음이 곧바로 죽는다(톡).
     높이보다 얼마나 빨리 죽는지가 재질을 알려 준다(SOURCES의 Klatzky 2000). 아래 높이와 길이는 잰 값이 아닌 추정 */
  const metal = (f, t, d, v) =>
    [
      [1, 1, 1],
      [1.58, 0.6, 0.75],
      [2.36, 0.35, 0.5],
    ].forEach(([m, a, l]) => bell(f * m * vr, t, d * l, v * a * vg));
  const plast = (f, t, v) => (bell(f * vr, t, 0.022, v * vg), bell(f * 1.9 * vr, t, 0.012, v * 0.5 * vg));
  /* 반복 경고 차임: 사용자 녹음에서 잰 값. 1000Hz와 홀수 배음(3000은 -10dB, 5000은 -21dB), 0.24초마다 다시 치고 그사이 5dB만 준다 */
  const chime = (t, d, v, drop = 5) =>
    [
      [1000, 1],
      [3000, 0.32],
      [5000, 0.09],
    ].forEach(([f, k]) => {
      const o = A.createOscillator(),
        g = A.createGain(),
        t0 = now() + t;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(v * k, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(v * k * 10 ** (-drop / 20), t0 + d - 0.008);
      g.gain.linearRampToValueAtTime(0, t0 + d);
      o.connect(g).connect(dst);
      o.start(t0);
      o.stop(t0 + d + 0.02);
    });
  /* 스위치 소리(press, tog, knob, relay, mast, flap, spd, park)의 높이와 길이는 사용자 영상(7지시)에서
     장치마다 재서 맞췄다. 음원을 자른 것이 아니라 잰 값으로 만든 소리다 */
  const TOUCH = /^(press|key|togs?|knobL?|pot|mast|flap|spd|park|guard|cbout|cbin|lever|det)$/;
  const ONE = {
    click: () => burst(2600, 1.2, 0, 0.035, 0.5),
    // 들어가는 '틱'과 나오는 '틱'. 아주 짧고 높다
    press: () => hit([7000, 1.1, 0, 0.026, 0.85], [320, 1, 0, 0.03, 0.22], [7400, 1.1, 0.11, 0.022, 0.6]),
    // 글자판: 얇은 플라스틱이 눌리는 '톡'. 버튼보다 낮고 돌아오는 소리가 작다
    key: () => (
      hit([4600, 1, 0, 0.02, 0.6], [420, 1, 0, 0.028, 0.25], [5200, 1.1, 0.085, 0.016, 0.28]),
      plast(950, 0, 0.05)
    ),
    // 오버헤드의 쇠 토글: 딱 하고 쇠 울림이 아주 잠깐 남는다
    tog: () => (
      hit([3400, 2.2, 0, 0.05, 1.1], [6300, 1.2, 0, 0.028, 0.5], [900, 1.2, 0.002, 0.045, 0.45]),
      metal(2950, 0.002, 0.085, 0.035)
    ),
    // 페데스탈의 작은 토글: 더 가볍고 높다
    togs: () => (
      hit([4100, 2, 0, 0.036, 0.8], [7000, 1.2, 0, 0.022, 0.4], [1200, 1.2, 0.002, 0.032, 0.25]),
      metal(3900, 0.002, 0.05, 0.022)
    ),
    knob: () => (
      hit([6600, 0.8, 0, 0.03, 0.5], [2000, 0.9, 0, 0.04, 0.5], [500, 1, 0, 0.035, 0.3]),
      plast(1250, 0, 0.045)
    ),
    // 칸마다 힘이 드는 큰 선택기: 속이 찬 낮은 '턱'
    knobL: () => (
      hit([5600, 0.8, 0, 0.03, 0.45], [1500, 0.9, 0, 0.046, 0.6], [360, 1, 0, 0.05, 0.5]),
      plast(820, 0, 0.07)
    ),
    // 칸이 없는 노브: 딸깍 소리 없이 옅은 마찰음만
    pot: () => burst(620, 0.8, 0, 0.07, 0.07, 'lowpass'),
    lift: () => burst(900, 1.5, 0, 0.07, 0.5),
    lever: () => (burst(480, 1, 0, 0.12, 1), burst(1300, 1.5, 0.05, 0.05, 0.5)),
    det: () => (burst(700, 0.8, 0, 0.035, 0.35), burst(240, 0.9, 0.004, 0.06, 0.5, 'lowpass')),
    // 전원이 이어질 때 접촉기가 붙는 '턱'
    relay: () => (
      beep(250, 0, 0.06, 0.3),
      beep(250, 0, 0.22, 0.09),
      burst(300, 1.2, 0, 0.15, 1.4),
      burst(2500, 1.2, 0, 0.03, 0.3),
      beep(250, 0.17, 0.07, 0.13)
    ),
    // ENG MASTER: 들었다가 '딱' 놓고, 곧 낮게 '탁' 걸린다
    mast: () => (
      hit(
        [2700, 1.2, 0, 0.04, 1.1],
        [6000, 1, 0, 0.022, 0.4],
        [480, 1.2, 0.15, 0.05, 1.3],
        [1900, 1, 0.15, 0.03, 0.35],
      ),
      metal(2100, 0.002, 0.12, 0.04),
      metal(1500, 0.152, 0.09, 0.035)
    ),
    flap: () => hit([260, 1, 0, 0.09, 1.9], [620, 1, 0.08, 0.11, 1.5], [1500, 1, 0.08, 0.05, 0.45]),
    spd: () =>
      hit([3900, 1, 0, 0.13, 0.55], [800, 1, 0, 0.12, 0.5], [1000, 1.4, 0.11, 0.06, 1.1], [3600, 1, 0.11, 0.05, 0.4]),
    park: () =>
      hit([2100, 1, 0, 0.03, 0.9], [1000, 1.2, 0.17, 0.05, 1.5], [450, 1, 0.17, 0.06, 0.8], [1500, 1, 0.51, 0.08, 0.9]),
    // 플라스틱 덮개가 젖혀져 끝에 닿는다
    guard: () => (hit([3000, 1.2, 0, 0.05, 0.45], [1500, 1, 0.07, 0.03, 0.4]), plast(1050, 0.07, 0.07)),
    cbout: () => (burst(2200, 2, 0, 0.04, 0.9), beep(330, 0, 0.03, 0.12, 'square')),
    cbin: () => (burst(1300, 2, 0, 0.05, 0.9), beep(240, 0, 0.03, 0.12, 'square')),
    fire: () => (burst(700, 1, 0, 0.14, 1.2), burst(1800, 1, 0.06, 0.05, 0.6)),
    agent: () => (beep(70, 0, 0.3, 0.5), burst(1800, 0.5, 0.02, 1.4, 0.7, 'highpass')),
    spray: () => (burst(3800, 0.7, 0, 0.5, 0.35, 'highpass'), burst(900, 1, 0, 0.06, 0.4)),
    sc: () => chime(0.01, 0.38, 0.3, 4),
    // 객실 표시등 차임: 전자 차임이라 배음이 적고, 조종실에서는 문 너머로 작고 먹먹하게 들린다
    dong: () => {
      const g = A.createGain(),
        f = A.createBiquadFilter(),
        d = A.createDelay(0.3),
        e = A.createGain(),
        t = now() + 0.02;
      f.type = 'lowpass';
      f.frequency.value = 760;
      f.Q.value = 0.4;
      e.gain.value = 0.28;
      d.delayTime.value = 0.085;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.014);
      g.gain.setValueAtTime(0.2, t + 0.12);
      g.gain.setTargetAtTime(0, t + 0.12, 0.42);
      [1, 2, 3].forEach((n) => {
        const o = A.createOscillator(),
          h = A.createGain();
        o.frequency.value = 486 * n; // 사용자 영상에서 SEAT BELTS를 켤 때 잰 높이
        h.gain.value = [1, 0.16, 0.06][n - 1];
        o.connect(h).connect(g);
        o.start(t);
        o.stop(t + 2.6);
      });
      g.connect(f).connect(out);
      f.connect(d).connect(e).connect(out);
    },
    call: () => (ding(740, 0, 0.9, 0.2), ding(590, 0.5, 1.2, 0.2)),
    call3: () => [1.4, 2, 2.6].forEach((t) => ding(880, t, 0.5, 0.2)),
    tone: () => beep(600, 0, 1.3, 0.13),
    // 자동조종이 꺼질 때: 830Hz가 빠르게 떠는 소리 세 번(사용자 녹음에서 잰 값. 이 소리가 맞는지는 추정)
    cavalry: () =>
      [0, 0.41, 0.82].forEach((t) => {
        for (let i = 0; i < 6; i++)
          (beep(830, t + i * 0.04, 0.042, i % 2 ? 0.12 : 0.17), beep(2490, t + i * 0.04, 0.042, 0.06));
      }),
    sq: () => burst(1900, 0.7, 0, 0.12, 0.16),
    touch: () => (beep(55, 0, 0.4, 0.7), burst(900, 0.6, 0.02, 0.55, 0.9), burst(160, 1, 0, 0.5, 1.4, 'lowpass')),
    ok: () => (ding(784, 0, 0.35, 0.14), ding(1047, 0.12, 0.6, 0.14)),
  };
  function start() {
    if (sim.pause) return;
    if (SND.ctx || !SND.on) return SND.ctx && SND.ctx.state === 'suspended' && SND.on && SND.ctx.resume();
    const K = window.AudioContext || window.webkitAudioContext;
    if (!K) return;
    A = SND.ctx = new K();
    const c = A.createDynamicsCompressor();
    out = A.createGain();
    out.gain.value = SND.vol;
    dst = out;
    out.connect(c).connect(A.destination);
    noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const pan = (x) => {
      if (!A.createStereoPanner) return out;
      const p = A.createStereoPanner();
      p.pan.value = x;
      p.connect(out);
      return p;
    };
    L = { fan: noise('lowpass', 480, 0.3), fanT: osc('sine', 400), pack: noise('bandpass', 1200, 0.4) };
    L.apuN = noise('bandpass', 900, 0.8);
    L.apuT = osc('sawtooth', 300);
    L.wind = noise('lowpass', 500, 0.3);
    L.rum = noise('lowpass', 90, 1);
    L.gear = noise('bandpass', 420, 0.5); // 열린 문과 다리에 부딪히는 바람
    L.gearM = osc('sawtooth', 118); // 유압 모터
    L.gearW = osc('sine', 410);
    [1, 2].forEach((n) => {
      const p = pan(n === 1 ? -0.55 : 0.55);
      L['r' + n] = noise('lowpass', 200, 0.5, p);
      L['w' + n] = osc('sine', 200, p);
      L['v' + n] = osc('triangle', 90, p);
      L['s' + n] = noise('bandpass', 2400, 3, p);
    });
    L.rub = noise('lowpass', 520, 0.4);
    // 플랩·슬랫을 돌리는 유압 모터. 벽과 바닥을 지나 오므로 높은 소리를 깎는다
    L.flapF = A.createBiquadFilter();
    L.flapF.type = 'lowpass';
    L.flapF.connect(out);
    L.flapM = osc('sawtooth', 120, L.flapF);
    L.flapW = osc('triangle', 300, L.flapF);
    L.flapN = noise('bandpass', 700, 0.8, L.flapF);
    // PTU: 계산해 둔 조각 → 벽을 지난 먹먹함(ptF) → 켜고 끄기(ptG)
    L.ptF = A.createBiquadFilter();
    L.ptG = A.createGain();
    L.ptG.gain.value = 0;
    L.ptF.type = 'lowpass';
    L.ptF.connect(L.ptG).connect(out);
    ptuBuild();
    if (PTUW.rec)
      fetch('sound/ptu.wav')
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((b) => A.decodeAudioData(b))
        .then((b) => (ptR = b))
        .catch(() => {}); // 못 읽으면 합성 소리를 쓴다
    L.trim = osc('triangle', 210);
  }
  // 조각을 한 번에 하나씩 만든다(한꺼번에 만들면 화면이 잠깐 멈춘다). 0번은 처음 긴 소리, 나머지는 '웅'
  const PTB = [],
    PTR = 24000;
  const ptuBuild = () => {
    const w = ptuWave(PTR, !PTB.length),
      b = A.createBuffer(1, w.length, PTR);
    b.getChannelData(0).set(w);
    PTB.push(b);
    if (PTB.length < 7) setTimeout(ptuBuild, 120);
  };
  let ptR = null; // 직접 녹음한 소리
  let ptS = []; // 걸어 둔 조각. 멎을 때 함께 끊는다
  const ptuPlay = (b, t, v) => {
    const s = A.createBufferSource(),
      g = A.createGain();
    s.buffer = b;
    g.gain.value = v;
    s.connect(g).connect(L.ptF);
    s.start(t);
    s.onended = () => (ptS = ptS.filter((q) => q !== s));
    ptS.push(s);
    return s;
  };
  const set = (p, v, tc = 0.12) => p.setTargetAtTime(v, now(), tc);
  let pw,
    gr0 = null,
    crcT = 0,
    crcN = 0,
    evT = 0,
    ptN = 0, // 다음 PTU 소리가 날 때
    ptI = -1, // 이번에 몇 번째인가. -1이면 멎어 있다
    fp0 = 0, // 플랩이 실제로 와 있는 자리(레버보다 늦다)
    fpS = null,
    fpT = 0;
  /* 화면과 같은 상태값(S)을 보고 계속 나는 소리의 크기와 높이를 맞춘다 */
  function tick() {
    if (!A || A.state !== 'running') return;
    duck();
    const f = S.fl,
      ac = Q.ac();
    if (pw !== undefined && Q.pwr() !== pw) snd('relay');
    pw = Q.pwr();
    if (f.on) preAir();
    const gsp = (V('gasp1') || 0) + (V('gasp2') || 0);
    set(
      L.fan.g.gain,
      ac ? (V('vblow') && V('vextr') ? 0.05 : 0.028) + (Q.pack(1) || Q.pack(2) ? gsp * 0.003 : 0) : 0,
      0.9,
    );
    set(L.fanT.g.gain, ac ? 0.006 : 0, 0.5);
    set(L.trim.g.gain, S.rtm ? 0.05 : 0, 0.03);
    // 공중에서는 바람이 덮으므로 환기 소리를 낮춘다. 팩이 열릴 때는 천천히 차오르고 닫힐 때는 빨리 잦아든다(크기와 시간은 잰 값이 아닌 어림)
    const pk = 0.027 - 0.01 * Math.min(1, f.ias / 200),
      pv = (Q.pack(1) ? pk : 0) + (Q.pack(2) ? pk : 0);
    set(L.pack.g.gain, pv, pv > L.pack.g.gain.value ? 2 : 0.8);
    // APU는 꼬리 끝에 있어 조종실에서는 환기 소리에 묻힌다. 바깥에서 볼 때만 크게 낸다
    const a = S.apu.n / 100,
      ak = SND.ext ? 1 : 0.25;
    set(L.apuN.g.gain, a * 0.05 * ak);
    set(L.apuN.b.frequency, 300 + a * 900);
    set(L.apuT.g.gain, a > 0.02 ? (0.003 + a * 0.005) * ak : 0);
    set(L.apuT.o.frequency, 60 + a * 820);
    [1, 2].forEach((n) => {
      const e = S.eng[n],
        x = e.n1 / 100,
        y = e.n2 / 100;
      set(L['r' + n].g.gain, x * 0.14 + x * x * 0.42);
      set(L['r' + n].b.frequency, 120 + x * 900);
      set(L['w' + n].g.gain, y > 0.02 ? 0.006 + y * 0.012 : 0);
      set(L['w' + n].o.frequency, 80 + y * 1500);
      set(L['v' + n].g.gain, x > 0.02 ? 0.02 + x * 0.05 : 0);
      set(L['v' + n].o.frequency, 30 + x * 130);
      set(L['s' + n].g.gain, e.sv ? 0.03 : x > 0.7 ? 0.02 : 0);
    });
    const v = f.ias / 250;
    // 바람: 속도가 으뜸이고, 플랩과 스포일러가 나와 있으면 더 거칠어진다
    const fp = Math.min(4, V('flap') || 0) / 4,
      dirt = (0.05 * fp + 0.07 * (S.splr || 0)) * Math.min(1, v * 1.8);
    set(L.wind.g.gain, v ** 1.8 * 0.46 + dirt, 0.4);
    set(L.wind.b.frequency, 260 + v * 820 + dirt * 1800, 0.4);
    set(L.rum.g.gain, !air() && (f.gs || f.ias) > 2 ? 0.15 + Math.min(1, f.ias / 120) * 0.7 : 0);
    /* 랜딩기어: 잠금이 풀리는 철컥, 움직이는 동안 유압 모터 웅 소리와 문으로 드는 바람, 잠기는 쿵.
       객실은 바퀴 바로 위라 훨씬 크게 들린다 */
    const gm = S.gr > 0 && S.gr < 1 && hydOn(),
      cb = SND.cab ? 1.9 : 1,
      gw = air() ? Math.min(1, f.ias / 200) : 0;
    SND.gearOn = gm;
    set(L.gearM.g.gain, gm ? 0.05 * cb : 0, 0.1);
    set(L.gearW.g.gain, gm ? 0.016 * cb : 0, 0.1);
    set(L.gearM.o.frequency, gm ? 112 + Math.sin(S.gr * 9) * 7 : 70, 0.25);
    set(L.gearW.o.frequency, gm ? 400 + Math.sin(S.gr * 9) * 26 : 240, 0.25);
    set(L.gear.g.gain, (gm ? 0.34 * gw + 0.05 : S.gr === 1 ? 0.11 * gw : 0) * cb, 0.35);
    if (gr0 !== null && S.gr !== gr0 && Math.abs(S.gr - gr0) < 0.3) {
      if (gr0 === 0 || gr0 === 1) SND.thud(0.55 * cb, 0);
      else if (S.gr === 0 || S.gr === 1) SND.thud(1 * cb, 1);
    }
    gr0 = S.gr;
    const k = ringing(),
      t = now();
    if (k === 'crc' && t > crcT) {
      // tick은 0.25초마다 온다. 다음 묶음이 끊기지 않게 조금 먼저 건다
      const t0 = Math.max(t + 0.02, crcN);
      for (let i = 0; i < 4; i++) chime(t0 - t + i * 0.24, 0.24, 0.26);
      crcN = t0 + 0.96;
      crcT = crcN - 0.4;
    }
    if (k === 'evac' && t > evT) {
      beep(520, 0.01, 0.35, 0.16, 'square');
      beep(430, 0.37, 0.35, 0.16, 'square');
      evT = t + 0.76;
    }
    flapRun();
    ptuRun(t);
  }
  /* 플랩·슬랫이 움직이는 동안의 '위이잉'. 빠르기는 own.js에서 날개의 플랩이 움직이는 빠르기와 같다 */
  function flapRun() {
    const c = clk() / 1000,
      to = V('flap') || 0;
    if (fpS !== S) ((fpS = S), (fp0 = to)); // 절차를 새로 시작하면 그 자리에서 시작한다
    const on = fp0 !== to && hydOn(),
      up = to < fp0,
      k = on ? (SND.ext ? 1.5 : 1) : 0,
      ld = Math.min(1, S.fl.ias / 200) * (up ? -12 : 12); // 바람을 안고 펼 때는 힘들어 조금 낮다
    if (on) {
      const d = Math.min(1, Math.max(0, c - fpT)) * (sim.ff || 1) * 0.3;
      fp0 += Math.max(-d, Math.min(d, to - fp0));
    }
    fpT = c;
    SND.flapOn = on;
    const w = Math.sin(c * 5) * 2;
    set(L.flapF.frequency, SND.ext ? 2200 : 1100);
    set(L.flapM.g.gain, 0.06 * k, on ? 0.16 : 0.2);
    set(L.flapW.g.gain, 0.05 * k, on ? 0.2 : 0.16);
    set(L.flapN.g.gain, 0.07 * k, 0.2);
    set(L.flapM.o.frequency, on ? 196 - ld + w : 90, on ? 0.3 : 0.25);
    set(L.flapW.o.frequency, on ? 588 - ld * 3 + w * 3 : 270, on ? 0.3 : 0.25);
  }
  /* PTU가 내는 '개 짖는' 소리: 처음에 길게 '위이이잉' 하고 '웅, 웅, 웅' 되풀이한다.
     언제 도는지는 sim.js의 Q.ptu가 정한다. 오래 돌 때는 열두 번쯤 짖고 잠깐 쉰다(쉬는 길이는 어림).
     조종석은 실제로 객실보다 훨씬 작게 들린다고 하지만, 알아듣도록 조금 키웠다 */
  function ptuRun(t) {
    if (!Q.ptu() || PTB.length < 7) {
      if (ptI >= 0) (set(L.ptG.gain, 0, 0.07), ptS.forEach((s) => s.stop(t + 0.4)));
      return void (ptI = -1);
    }
    if (ptI < 0) {
      ptI = 0;
      if (ptR) {
        const s = ptuPlay(ptR, t + 0.05, 1);
        s.loopStart = PTUW.rec;
        s.loopEnd = ptR.duration;
        s.loop = true;
        ptN = Infinity; // 녹음이 스스로 되풀이하므로 '웅'을 더 걸지 않는다
      } else {
        ptuPlay(PTB[0], t + 0.05, 1);
        ptN = t + 0.05 + PTUW.L + 0.12;
      }
    }
    set(L.ptG.gain, SND.ext ? 1.3 : 0.85, 0.02);
    set(L.ptF.frequency, SND.ext ? 9000 : 4500);
    // tick은 0.25초마다 온다. 간격이 흔들리지 않게 조금 먼저 건다. 간격은 녹음처럼 0.34~0.41초로 조금씩 다르다
    while (ptN < t + 0.6) {
      if (ptN < t) ptN = t + 0.02;
      ptuPlay(PTB[1 + Math.floor(Math.random() * 6)], ptN, 0.88 + Math.random() * 0.24);
      ptN += PTUW.D + (Math.random() - 0.5) * 0.07;
      if (++ptI % 12 === 0) ptN += 1.5 + Math.random() * 2.5;
    }
  }
  /* 기어 잠금 소리. end: 다 움직여 잠기는 쿵(왼쪽, 오른쪽, 앞이 조금씩 어긋난다) */
  SND.thud = (v, end) => {
    if (!A || A.state !== 'running') return;
    for (const t of end ? [0, 0.13, 0.31] : [0]) {
      burst(85, 0.8, t, 0.3, 2.6 * v, 'lowpass');
      beep(end ? 52 : 74, t, 0.2, 0.34 * v);
      burst(620, 1.2, t + 0.01, 0.07, 0.5 * v);
    }
  };
  SND.wipe = () => {
    if (!A || A.state !== 'running') return;
    burst(700, 0.7, 0, 0.3, 0.1);
    burst(140, 1, 0.02, 0.06, 0.5, 'lowpass');
  };
  /* 레버가 미끄러지는 소리: 움직이는 동안만 빠르기에 맞춰 낮게 난다 */
  SND.rub = (v) => {
    if (!A || A.state !== 'running') return;
    const g = L.rub.g.gain,
      t = now();
    g.cancelScheduledValues(t);
    g.setTargetAtTime(Math.min(0.11, v), t, 0.03);
    g.setTargetAtTime(0, t + 0.07, 0.06);
  };
  /* x: 소리가 나는 쪽(-1 왼쪽, 1 오른쪽). 이어폰에서 어색하지 않게 절반만 나눈다 */
  snd = (n, x = 0) => {
    if (!A || A.state !== 'running' || !ONE[n]) return;
    if (Math.abs(x) > 0.05 && A.createStereoPanner) {
      const p = A.createStereoPanner();
      p.pan.value = Math.max(-0.5, Math.min(0.5, x * 0.5));
      p.connect(out);
      dst = p;
    }
    // 높이 ±2.5%, 크기 ±8%: 같은 소리가 기계처럼 되풀이되지 않게
    if (TOUCH.test(n)) ((vr = 0.975 + Math.random() * 0.05), (vg = 0.92 + Math.random() * 0.16));
    ONE[n]();
    vr = vg = 1;
    dst = out;
  };
  /* 포장 이음매를 밟는 소리. 바로 밑의 앞바퀴는 '툭', 12.6m 뒤의 주바퀴는 멀고 더 낮고 작다.
     v: 속도(m/s), q: 그 이음매가 튀는 정도(0~1, app.js의 jolt) */
  SND.joint = (v, main, q = 1) => {
    if (!A || A.state !== 'running') return;
    // 아주 빠르면 낱낱이 들리지 않고 구르는 소리에 묻힌다
    const k = q * Math.min(1, 0.25 + v / 30) * (v > 45 ? Math.max(0.25, 1 - (v - 45) / 30) : 1),
      p = 0.88 + Math.random() * 0.24; // 같은 소리가 되풀이되지 않게 높이를 조금씩 바꾼다
    burst((main ? 62 : 88) * p, 0.8, 0, main ? 0.2 : 0.15, (main ? 1.1 : 1.6) * k, 'lowpass');
    if (!main) burst(240 * p, 0.8, 0.004, 0.06, 0.22 * k);
  };
  SND.start = start;
  SND.tick = tick;
  SND.set = (on, vol = SND.vol) => {
    SND.on = on;
    SND.vol = vol;
    if (!on) (stop(shout), hush(), SND.paHush());
    if (!on && window.speechSynthesis) speechSynthesis.cancel();
    if (on) start();
    if (A) {
      on && !sim.pause ? A.resume() : A.suspend();
      set(out.gain, vol, 0.03);
    }
  };
  SND.pause = (p) => {
    const sp = window.speechSynthesis;
    if (sp) p ? sp.pause() : sp.resume();
    if (A) p || !SND.on ? A.suspend() : A.resume();
  };
  /* 미리 만들어 둔 목소리(voice/). 무전이면 좁은 대역과 찌그러짐과 잡음을 더한다 */
  const clips = new Map();
  let talk = null, // 무전과 사람 말
    shout = null, // 조종실 호출(비행기 음성, 부기장). 무전과 겹쳐도 서로 끊지 않는다
    rxOut = null; // 무전이 지나는 곳. 호출이 나는 동안 줄인다
  const busy = (x) => x && (!x.end || x.end > now());
  const clip = (f) => {
    if (!clips.has(f))
      clips.set(
        f,
        fetch('voice/' + f)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then((b) => new Promise((ok, no) => A.decodeAudioData(b, ok, no)))
          .catch(() => (clips.delete(f), null)),
      );
    return clips.get(f);
  };
  const stop = (x) => {
    for (const q of x?.src || [])
      try {
        q.stop();
      } catch (e) {
        /* 이미 끝난 소리 */
      }
  };
  const hush = () => {
    stop(talk);
    talk = null;
    duck();
  };
  /* 기내방송: 무전과 따로 흐르고, 조종실에서는 작게 들린다. 누가 말하는 동안에는 더 줄인다 */
  let paOut = null,
    paNow = null;
  const duck = () => {
    if (paOut) paOut.gain.setTargetAtTime(busy(talk) || busy(shout) ? 0.14 : 0.5, now(), 0.08);
    if (rxOut) rxOut.gain.setTargetAtTime(busy(shout) ? 0.45 : 1, now(), 0.04);
  };
  SND.paHush = () => {
    try {
      paNow?.q?.stop();
    } catch (e) {
      /* 이미 끝난 소리 */
    }
    paNow = null;
  };
  SND.pa = (who, text) => {
    SND.paHush();
    if (!SND.on || !SND.voice || !A) return 0;
    const v = vox({ who }, text);
    if (!v) return synth(text, { ko: /[가-힣]/.test(text), rate: 1 }) * text.length * 0.17;
    if (!paOut) {
      // 작은 천장 스피커: 낮은 소리와 아주 높은 소리가 빠진다
      const hi = A.createBiquadFilter(),
        lo = A.createBiquadFilter(),
        g = A.createGain();
      hi.type = 'highpass';
      hi.frequency.value = 260;
      lo.type = 'lowpass';
      lo.frequency.value = 4800;
      g.gain.value = 0.5;
      hi.connect(lo).connect(g).connect(out);
      paOut = { in: hi, gain: g.gain };
    }
    const me = (paNow = {});
    clip(v[0]).then((b) => {
      if (paNow !== me || !b) return;
      me.q = A.createBufferSource();
      me.q.buffer = b;
      me.q.connect(paOut.in);
      duck();
      me.q.start();
    });
    return v[1];
  };
  function play(buf, radio) {
    const t = now() + 0.02,
      q = A.createBufferSource();
    q.buffer = buf;
    talk = { src: [q], end: t + buf.duration + 0.3 };
    duck();
    const g = A.createGain();
    if (radio) {
      if (!rxOut) (rxOut = A.createGain()).connect(out);
      g.connect(rxOut);
    } else g.connect(out);
    // 스피커 음량 노브와 VHF1 수신 버튼을 그대로 따른다
    const ld = Math.min(1.4, (V('bL2') ?? 5) / 5);
    if (!radio) {
      g.gain.value = 1.1;
      q.connect(g);
      return q.start(t);
    }
    const fl = (type, f) => {
        const b = A.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        return b;
      },
      w = A.createWaveShaper(),
      c = new Float32Array(257);
    for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.6) * 0.75;
    w.curve = c;
    g.gain.value = radio === 1 || V('acpLr0') ? ld : 0;
    q.connect(fl('highpass', 380)).connect(w);
    return radioTail(q, w, fl, g, t, buf.duration);
  }
  function radioTail(q, w, fl, g, t, d) {
    const hi = fl('highpass', 320),
      lo = fl('lowpass', 2900);
    w.connect(hi).connect(lo).connect(g);
    // 송신 단추를 누르고 있는 동안만 깔리는 잡음
    const n = A.createBufferSource(),
      ng = A.createGain();
    n.buffer = noiseBuf;
    n.loop = true;
    ng.gain.setValueAtTime(0.035, t);
    ng.gain.setValueAtTime(0.035, t + d + 0.12);
    ng.gain.linearRampToValueAtTime(0, t + d + 0.16);
    n.connect(ng).connect(hi);
    n.start(t);
    n.stop(t + d + 0.2);
    talk.src.push(n);
    q.start(t + 0.06);
  }
  /* 사용자가 준 녹음을 자른 것(voice/real). 권리자가 따로 있어 공개 사이트에는 없고, 개발 서버로 열 때만 있으면 먼저 쓴다 */
  let real = {};
  fetch('voice/real/list.json')
    .then((r) => (r.ok ? r.json() : {}))
    .then((j) => (real = j))
    .catch(() => {});
  const vox = (o, text) => {
    const k = o.who + '|' + text;
    return real[k] || (typeof VOX !== 'undefined' && VOX[k]);
  };
  // 비행이 시작되면 비행기 음성을 모두 받아 둔다(고도 호출은 1초도 안 되는 사이로 이어진다)
  let airGot = 0;
  const preAir = () => {
    if (airGot || !SND.voice || typeof VOX === 'undefined') return;
    airGot = 1;
    for (const k in VOX) /^(AIR|CALL)\|/.test(k) && SND.pre(...k.split('|'));
  };
  // 곧 나올 문구를 미리 받아 둔다
  // 처음으로 돌아갈 때: 하던 말을 끊는다
  SND.hush = () => {
    stop(shout);
    shout = null;
    hush();
    SND.paHush();
    window.speechSynthesis && speechSynthesis.cancel();
  };
  SND.pre = (who, text) => {
    const q = vox({ who }, text);
    A && SND.on && SND.voice && q && clip(q[0]);
  };
  /* 무전과 호출. 읽는 데 걸리는 시간(초)을 돌려준다. 파일이 없으면 기기 목소리로 읽고, 그것도 없으면 자막만 나온다 */
  SND.say = (text, o = {}) => {
    const q = vox(o, text);
    if (!SND.on || !SND.voice || !A) return 0;
    if (!q) return synth(text, o) * (1 + text.length * 0.065);
    if (o.who === 'AIR' || o.who === 'CALL') return (cockpit(q[0]), q[1]);
    hush();
    window.speechSynthesis && speechSynthesis.cancel();
    const me = (talk = { src: [] });
    clip(q[0]).then((b) => {
      if (talk !== me) return; // 그사이 다른 말이 시작됐다
      b ? play(b, radioKind(text + o.who)) : synth(text, o);
    });
    return q[1];
  };
  // 2: 관제 무전(VHF1), 1: 인터폰과 공항 정보 방송. 같은 헤드셋 소리지만 VHF1 수신 버튼을 따르지 않는다
  const radioKind = (t) => (/지상 직원|ATIS/.test(t) ? 1 : /GARAM|관제|허가|승무원|다른 비행기/.test(t) ? 2 : 0);
  const cockpit = (file) => {
    stop(shout); // 호출끼리는 새것이 앞의 것을 대신한다
    const me = (shout = { src: [] });
    clip(file).then((b) => {
      if (shout !== me || !b) return;
      const q = A.createBufferSource(),
        g = A.createGain();
      q.buffer = b;
      g.gain.value = 1.1;
      q.connect(g).connect(out);
      me.src.push(q);
      me.end = now() + b.duration;
      duck();
      q.start();
    });
  };
  const synth = (text, o) => {
    const sp = window.speechSynthesis;
    if (!SND.on || !SND.voice || !sp || !A) return 0;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = o.ko ? 'ko-KR' : 'en-US';
    u.rate = o.rate || 1.05;
    u.pitch = o.pitch || 1;
    u.volume = Math.min(1, SND.vol * 1.4);
    const en = sp.getVoices().filter((v) => (o.ko ? /^ko/i : /^en/i).test(v.lang)),
      good = en.filter((v) => /natural|neural|premium|enhanced|google/i.test(v.name)),
      vs = good.length ? good : en; // 자연스러운 목소리가 있으면 그것만 쓴다
    if (vs.length) u.voice = vs[(o.v || 0) % vs.length];
    if (o.now) sp.cancel();
    sp.speak(u);
    return 1;
  };
  // 다른 탭으로 가면 소리를 멈춘다
  document.addEventListener('visibilitychange', () => {
    if (!A) return;
    document.hidden ? A.suspend() : SND.on && !sim.pause && A.resume();
    if (document.hidden && window.speechSynthesis) speechSynthesis.cancel();
  });
}
