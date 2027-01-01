// docs/UNVERIFIED.md 갱신: 아직 문서로 대조하지 않은 설명 목록
import { writeFileSync } from 'node:fs';
import { P } from './load.mjs';
let out =
  '# 미검증 항목\n\n`npm run unverified`로 만드는 파일입니다. 직접 고치지 마세요. 설명을 자료로 확인하면 `panels.js`에서 그 장치에 `v: 1`을 넣고 `docs/SOURCES.md`에 출처를 적은 뒤 다시 만듭니다.\n\n좌우 좌석에 똑같이 있는 장치는 한 줄로 합쳤고, MCDU 글자·숫자·줄 선택 키는 뺐습니다.\n';
let n = 0;
for (const p of Object.values(P)) {
  const seen = new Map();
  for (const c of p.cs) {
    if (c.v || c.ch || c.hid || /^[LR]ls/.test(c.id)) continue;
    const name = c.n.replace(/\((기장석|부기장석|보조석)\)/, '');
    if (!seen.has(name + c.d.slice(0, 12)))
      seen.set(name + c.d.slice(0, 12), `- [ ] **${name}** (\`${c.id}\`): ${c.d}`);
  }
  if (seen.size) out += `\n## ${p.name}\n\n${[...seen.values()].join('\n')}\n`;
  n += seen.size;
}
writeFileSync(new URL('../docs/UNVERIFIED.md', import.meta.url), out);
console.log(`미검증 ${n}줄을 docs/UNVERIFIED.md에 적었습니다`);
