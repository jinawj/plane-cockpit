// 무전과 호출 문구를 모아 [말하는 쪽, 화면 글] 목록으로 내놓는다. scripts/voices.mjs와 검사가 함께 쓴다
import { readFileSync } from 'node:fs';
import { PROCS, PAS, TRAFFIC, MATE_SAY } from './load.mjs';
export function voiceLines() {
  const out = new Map();
  const add = (who, en) => out.set(who + '|' + en, [who, en]);
  for (const q of Object.values(PROCS))
    for (const s of q.mk()) {
      for (const [who, en] of [...(s.radio || []), ...(s.co || [])]) add(who, en);
    }
  for (const [who, l] of Object.values(PAS)) for (const t of l) add(who, t);
  // 다른 비행기 무전
  for (const l of Object.values(TRAFFIC).flat(2)) add(l[0], l[1]);
  for (const t of Object.values(MATE_SAY)) add('CALL', t);
  const f = ['flight', 'route']
    .map((n) => readFileSync(new URL(`../public/js/${n}.js`, import.meta.url), 'utf8'))
    .join('\n');
  for (const m of f.matchAll(/callout\('([^']+)'/g)) add('CALL', m[1]);
  for (const m of f.matchAll(/mine\('([^']+)'/g)) add('나(조종사)', m[1]);
  for (const m of f.matchAll(/auto\('([^']+)'/g)) add('AIR', m[1]);
  // 고도 호출 목록: [[높이, '영어', '뜻'], …]
  for (const m of f.matchAll(/\[\d+, '([A-Z][^']*)', '[^']*[가-힣]/g)) add('AIR', m[1]);
  return [...out.values()];
}
if (process.argv[1]?.endsWith('voice-lines.mjs')) console.log(JSON.stringify(voiceLines(), null, 1));
