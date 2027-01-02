/* 기내방송 말투 만들기. 음색은 그대로 두고 높이와 길이만 바꾼다(TD-PSOLA). scripts/voices.mjs가 쓴다.
   끝올림은 글에 쉼표가 있는 곳에서만 작게 한다. 말 중간의 짧은 틈에서는 올리지 않고, 문장 끝은 내려온다
   (사용자가 2027-01-02에 정함: 올라갈 자리가 아닌데 올라가면 안 된다) */
const st = (r) => 12 * Math.log2(r),
  med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
// 10ms마다 목소리 높이(Hz, 없으면 0)와 크기
export function track(x, sr) {
  const hop = Math.round(sr / 100),
    W = Math.round(sr * 0.032),
    lo = Math.floor(sr / 420),
    hi = Math.ceil(sr / 110),
    f = [],
    en = [];
  for (let i = 0; i + W + hi < x.length; i += hop) {
    let e0 = 0;
    for (let j = 0; j < W; j += 2) e0 += x[i + j] ** 2;
    en.push(Math.sqrt((e0 * 2) / W));
    if (en.at(-1) < 0.008) {
      f.push(0);
      continue;
    }
    const c = new Float32Array(hi + 2);
    let mx = 0;
    for (let L = lo; L <= hi; L++) {
      let a = 0,
        b = 0;
      for (let j = 0; j < W; j += 2) {
        a += x[i + j] * x[i + j + L];
        b += x[i + j + L] ** 2;
      }
      c[L] = a / Math.sqrt(e0 * b + 1e-9);
      mx = Math.max(mx, c[L]);
    }
    let best = 0; // 가장 짧은 뚜렷한 주기: 한 옥타브 아래로 잘못 잡는 것을 막는다
    if (mx > 0.6)
      for (let L = lo + 1; L < hi && !best; L++) if (c[L] > mx * 0.93 && c[L] >= c[L - 1] && c[L] >= c[L + 1]) best = L;
    f.push(best ? sr / best : 0);
  }
  const g = f.map((v, i) => {
    const w = f.slice(Math.max(0, i - 3), i + 4).filter(Boolean);
    return v && w.length > 2 ? med(w) : 0;
  });
  return { f: g, en, hop };
}
// 글의 쉼표·마침표와 소리의 쉼을 짝짓는다. [시작 칸, 끝 칸, 부호]의 목록, 짝이 안 맞으면 null
export function clauses(en, text) {
  const on = (e) => e > 0.012,
    a = en.findIndex(on),
    z = en.findLastIndex(on) + 1,
    gaps = [];
  for (let i = a, s = -1; i < z; i++) {
    if (!on(en[i])) s < 0 && (s = i);
    else if (s >= 0) {
      if (i - s > 9) gaps.push([s, i]);
      s = -1;
    }
  }
  const parts = text.match(/[^,.]+[,.]/g),
    len = parts.map((p) => p.replace(/[\s,.]/g, '').length),
    sum = len.reduce((p, q) => p + q, 0),
    out = [];
  let from = a,
    n = 0;
  for (let k = 0; k < parts.length - 1; k++) {
    n += len[k];
    const at = a + ((z - a) * n) / sum,
      g = gaps
        .filter((g) => g[0] > from + 15 && Math.abs((g[0] + g[1]) / 2 - at) < Math.max(45, (z - a) * 0.13))
        .sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0];
    if (!g || g[1] - g[0] < 14) return null;
    out.push([from, g[0], parts[k].at(-1)]);
    from = g[1];
  }
  out.push([from, z, parts.at(-1).at(-1)]);
  return out;
}
const endOf = (f, a, b) => {
  const w = f.slice(a, b).filter(Boolean);
  return w.length > 12 ? st(med(w.slice(-8)) / med(w)) : 0;
};
// 쉼표 앞이 아닌데 끝나기 직전이나 말 중간에서 높이 솟은 곳의 벌점. 작을수록 고르다
export function odd(x, sr, text) {
  const { f, en } = track(x, sr),
    cl = clauses(en, text);
  if (!cl) return { bad: 99 };
  const ends = cl.map(([a, b]) => +endOf(f, a, b).toFixed(1));
  let bad = 0,
    peak = 0;
  cl.forEach(([a, b, p], k) => {
    const e = ends[k];
    bad += p === ',' ? Math.max(0, e - 2.5) + Math.max(0, -1.5 - e) : Math.max(0, e + 0.5) * 2 + Math.max(0, -6 - e);
    const m = med(f.slice(a, b).filter(Boolean));
    // 덩어리의 중간부터 끝 250ms 앞까지에서 가장 높이 솟은 곳
    for (let i = Math.round(a + (b - a) * 0.4); i < b - 25; i++) if (f[i]) peak = Math.max(peak, st(f[i] / m));
  });
  // 말머리도 너무 날카로우면 벌점
  const top = Math.round(Math.max(...f));
  bad += Math.max(0, st(top / 380)) * 1.5;
  return {
    bad: bad + Math.max(0, peak - 4) * 1.5,
    top,
    ends,
    peak: +peak.toFixed(1),
    marks: cl.map((c) => c[2]).join(''),
  };
}
/* o: hz 맞출 목소리 높이(문장마다 들쭉날쭉하지 않게), wide 높낮이 폭(배), top 이보다 높이 솟으면 누른다(반음), mid 쉼표 앞 끝 높이, end 문장 끝 높이(반음),
   hold 끝음절 늘림(배), gap 쉼표 쉼, stop 마침표 쉼(초) */
export function shape(x, sr, text, o) {
  const { f, en, hop } = track(x, sr),
    cl = clauses(en, text),
    n = f.length,
    m = med(f.filter(Boolean)),
    len = new Float32Array(n).fill(1),
    sm = (t) => t * t * (3 - 2 * t);
  if (!cl) return null;
  // 높이를 바꿀 양(반음)
  const d = new Float32Array(n).fill(Math.max(-1, Math.min(3.5, st(o.hz / m))));
  cl.forEach(([a, b, p], k) => {
    const c = med(f.slice(a, b).filter(Boolean)),
      T = Math.min(p === ',' ? 26 : 36, (b - a) >> 1),
      e = endOf(f, a, b) * o.wide,
      add = Math.max(-5, Math.min(4, (p === ',' ? o.mid : o.end) - e));
    for (let i = a; i < b; i++) {
      if (f[i]) {
        const v = st(f[i] / c),
          w = Math.max(-5, Math.min(5, v)) * (o.wide - 1),
          q = v * o.wide;
        d[i] += w - Math.max(0, q - o.top) * 0.7;
      }
      const u = (i - (b - T)) / T;
      if (u > 0) {
        d[i] += add * sm(Math.min(1, u * 1.4));
        if (u > 0.4) len[i] = o.hold;
      }
    }
    if (cl[k + 1]) {
      const g = cl[k + 1][0] - b,
        want = (p === ',' ? o.gap : o.stop) * 100;
      if (g < want) for (let i = b; i < b + g; i++) len[i] = want / g;
    }
  });
  const ratio = d.map((_, i) => {
    const w = d.slice(Math.max(0, i - 4), i + 5);
    return 2 ** (w.reduce((p, q) => p + q, 0) / w.length / 12);
  });
  // 목소리 주기마다 표시
  const mk = [];
  for (let t = 0; t < x.length - 1;) {
    const i = Math.min(n - 1, Math.floor(t / hop)),
      P = sr / (f[i] || 200);
    if (f[i]) {
      const c = Math.round(t),
        r = Math.round(P * (mk.at(-1)?.v ? 0.18 : 0.5));
      let b = c;
      for (let j = Math.max(0, c - r); j <= Math.min(x.length - 1, c + r); j++) if (x[j] > x[b]) b = j;
      t = Math.max(b, mk.length ? mk.at(-1).t + P * 0.5 : 0);
    }
    mk.push({ t, P, v: !!f[i], i });
    t += P;
  }
  const acc = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) acc[i + 1] = acc[i] + hop * len[i];
  const y = new Float32Array(Math.ceil(acc[n])),
    sum = new Float32Array(y.length);
  for (let T = 0, k = 0, c = 0; T < acc[n];) {
    while (c < n - 1 && acc[c + 1] <= T) c++;
    const src = c * hop + (T - acc[c]) / len[c];
    while (k < mk.length - 1 && Math.abs(mk[k + 1].t - src) <= Math.abs(mk[k].t - src)) k++;
    const g = mk[k],
      H = Math.round(g.P);
    for (let j = -H; j <= H; j++) {
      const a = Math.round(g.t) + j,
        b = Math.round(T) + j;
      if (a < 0 || a >= x.length || b < 0 || b >= y.length) continue;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * j) / H);
      y[b] += x[a] * w;
      sum[b] += w;
    }
    T += g.v ? g.P / ratio[g.i] : g.P;
  }
  return y.map((v, i) => (sum[i] > 0.3 ? v / sum[i] : v));
}
