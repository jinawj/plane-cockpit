// 브라우저용 전역 스크립트를 Node에서 읽어 P(패널), C(장치), M(구역), STEPS를 꺼낸다
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = ['panels', 'sim', 'displays', 'airports', 'flight', 'traffic', 'routemap', 'route', 'steps', 'chatter']
  .map((f) => readFileSync(new URL(`../public/js/${f}.js`, import.meta.url), 'utf8'))
  .join('\n');
export const { P, C, M, STEPS, targets, PROCS, PAS, TRAFFIC, MATE_SAY } = vm.runInNewContext(
  `${src}\n;resetSim();({ P, C, M, STEPS, targets, PROCS, PAS, TRAFFIC, MATE_SAY })`,
  {
    console,
    performance,
  },
);
