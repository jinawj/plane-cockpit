// 패널 정의 검사: 중복 id, 구역 밖으로 나간 장치, 서로 겹친 장치, 설명 누락, 절차가 가리키는 장치
import { P, C, PROCS, PAS, TRAFFIC, targets } from './load.mjs';
const bad = [];
let n = 0;
for (const p of Object.values(P)) {
  for (const c of p.cs) {
    n++;
    if (C[c.id] !== c) bad.push(`중복 id: ${c.id}`);
    if (!c.n || !c.d) bad.push(`이름이나 설명 없음: ${c.id}`);
    const m = c.m;
    if (
      c.x - c.w / 2 < m.x - 1 ||
      c.x + c.w / 2 > m.x + m.w + 1 ||
      c.y - c.h / 2 < m.y - 1 ||
      c.y + c.h / 2 > m.y + m.h + 1
    )
      bad.push(`구역 밖: ${c.id}`);
    // hid는 다른 장치 위에 붙은 단추, mid는 두 페달 사이에 있는 손잡이
    for (const e of p.cs)
      if (
        !(c.hid || e.hid || c.mid || e.mid) &&
        e.id > c.id &&
        Math.abs(e.x - c.x) < (e.w + c.w) / 2 - 0.3 &&
        Math.abs(e.y - c.y) < (e.h + c.h) / 2 - 0.3
      )
        bad.push(`겹침: ${c.id} / ${e.id}`);
  }
}
let sn = 0;
for (const q of Object.values(PROCS))
  q.mk().forEach((s, i) => {
    sn++;
    for (const id of targets(s).concat(s.watch || [], ...(s.cl || []).map((r) => r[4] || [])))
      C[id] || bad.push(`${q.n} ${i + 1}단계가 없는 장치를 가리킴: ${id}`);
    for (const [id, v] of s.do || [])
      if (C[id] && C[id].pos && !C[id].pos[v]) bad.push(`${q.n} ${i + 1}단계의 자리 값이 없음: ${id}=${v}`);
    if (s.pa && !PAS[s.pa]) bad.push(`${q.n} ${i + 1}단계의 기내방송이 없음: ${s.pa}`);
    if (s.ph >= q.ph.length) bad.push(`${q.n} ${i + 1}단계의 구간 번호가 틀림`);
  });
// 다른 비행기 무전: 우리 순항고도를 쓰거나 이착륙 허가를 주지 않는다. 모든 줄에 호출부호가 있어야 한다
for (const [hz, l] of Object.entries(TRAFFIC))
  for (const [, en] of l.flat())
    if (/flight level two eight zero|cleared (to land|for takeoff)|GARAM/.test(en) || !/[A-Z]{4,6} \d{3}/.test(en))
      bad.push(`다른 비행기 무전 ${hz}: ${en}`);
const v = Object.values(C).filter((c) => c.v).length;
console.log(`장치 ${n}개(공개 자료 확인 ${v}, 미검증 ${n - v}), 절차 ${Object.keys(PROCS).length}가지 ${sn}단계`);
if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
console.log('패널 정의 이상 없음');
