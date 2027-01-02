// 지상 차량이 비행기나 서로에게 부딪치지 않는지 계산으로만 본다(화면 없이 1초쯤)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = ['panels', 'sim', 'displays', 'airports', 'flight', 'traffic', 'routemap', 'route', 'steps']
  .map((f) => readFileSync(new URL(`../public/js/${f}.js`, import.meta.url), 'utf8'))
  .join('\n');
const X = vm.runInNewContext(
  `${src}\n;resetSim();({ flSet, flGo, flStep, gvHit, gvPose, gvAt, GV, GVR, ROUTE, mkPath, P6, S: () => S })`,
  { console, performance },
);
let bad = 0;
const fail = (t) => (bad++, console.log('실패 ' + t)),
  dt = 0.1,
  arg = (k) => process.argv.find((a) => a.startsWith(k + '='))?.slice(k.length + 1);
let tick = 0;
/* 겹침을 한 번만 적는다 */
function watch(tag, seen) {
  const f = X.S().fl,
    G = X.GV[f.ap];
  if (!G || tick++ % 3) return;
  const q = X.gvPose(f.x, f.z, f.yaw),
    B = G.L.map((m) => {
      const o = [];
      for (let d = 0; d <= m.len; d += 1) o.push(X.gvAt(m.R, m.s - d));
      return o;
    });
  B.forEach((b, i) => {
    if (b.some((p) => X.gvHit(p[0], p[1], q, 1.3, f.run === 'push')) && !seen.has('a' + i)) {
      seen.add('a' + i);
      fail(
        `${tag}: ${G.L[i].kind}${i}가 비행기와 겹침 (${b[0].map(Math.round)}) 비행기 ${Math.round(f.x)},${Math.round(f.z)} d ${Math.round(f.d)}`,
      );
    }
    for (let j = 0; j < i; j++) {
      if (seen.has(i + '-' + j) || (b[0][0] - B[j][0][0]) ** 2 + (b[0][1] - B[j][0][1]) ** 2 > 1600) continue;
      if (b.some((p) => B[j].some((r) => (p[0] - r[0]) ** 2 + (p[1] - r[1]) ** 2 < 6.25))) {
        seen.add(i + '-' + j);
        fail(`${tag}: ${G.L[i].kind}${i}와 ${G.L[j].kind}${j}가 겹침 (${b[0].map(Math.round)})`);
      }
    }
  });
  G.L.forEach((m) => (m.w = m.v < 0.3 ? (m.w || 0) + dt * 3 : 0));
}
const long = process.argv.includes('-v');
for (const [ap, runs] of [
  ['ss', ['push', 'taxi']],
  ['pc', ['vacate', 'stand']],
])
  // 시작 시점을 달리해 여러 번: node test/traffic.mjs -v ap=pc n=0-7
  for (let [n, e] = (arg('n') || '0-1').split('-').map(Number); n <= e; n++) {
    if (arg('ap') && arg('ap') !== ap) continue;
    const seen = new Set(),
      tag = `${ap} ${n}`,
      r0 = X.ROUTE[runs[0]].p[0];
    X.flSet('', '', { ap, x: r0[0], z: r0[1], yaw: 0, alt: 0, gs: 0, on: 1 });
    const f = X.S().fl;
    // 착륙해서 선 자리에 따라 나오는 길의 길이가 달라진다(flight.js의 roll)
    if (ap === 'pc') X.ROUTE.vacate.p = X.mkPath([[0, -1300 - (n % 4) * 75], ...X.P6], 20);
    X.S().v.park = 0;
    const go = (sec) => {
      for (let t = 0; t < sec; t += dt) (X.flStep(dt), watch(tag, seen));
    };
    go(((n * 7) % 11) * 23);
    let wait = 0;
    for (const r of runs) {
      X.flGo(r);
      let t = 0;
      for (; f.run && t < 900; t += dt) {
        X.flStep(dt);
        watch(tag, seen);
        if (f.wait) wait += dt;
      }
      if (long)
        console.log(
          tag,
          r,
          '걸린 시간',
          Math.round(t),
          '초, 비행기',
          Math.round(f.x),
          Math.round(f.z),
          '차',
          X.GV[ap].L.map((m) => `${m.kind}${Math.round(m.s)}/${m.R.N} v${m.v.toFixed(1)}`).join(' '),
        );
      if (f.run) fail(`${tag}: ${r}가 끝나지 않음 (d ${Math.round(f.d)}, ${f.wait})`);
      go(20);
    }
    // 비행기가 선 다음에도 차가 계속 돌아야 한다
    go(240);
    const stuck = X.GV[ap].L.map((m, i) => [m.kind + i, Math.round(m.w)]).filter(([, w]) => w > 90);
    if (stuck.length) fail(`${tag}: 오래 멈춘 차 ${stuck.join(' ')}`);
    if (long) console.log(tag, '비행기가 기다린 시간', Math.round(wait), '초', stuck.join(' '));
  }
console.log(bad ? `지상 차량 문제 ${bad}건` : '통과: 지상 차량 충돌 없음');
process.exit(bad ? 1 : 0);
