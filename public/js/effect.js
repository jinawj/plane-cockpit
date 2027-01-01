/* 원인과 결과: 장치를 만지기 전의 계산값을 적어 두었다가, 실제로 달라진 것만 알려 준다. 지금은 시동 절차의 장치만 */
'use strict';
const engText = (k, name, unit, min) => (n) => ({
  get: () => Math.round(S.eng[n][k]),
  text: (a, b) => Math.abs(b - a) >= min && `${n}번 엔진 ${name} ${a}${unit} → ${b}${unit}`,
  at: 'ewd',
});
const hydText = (k, name) => ({
  get: () => !!Q.hyd()[k],
  text: (a, b) => a !== b && `${name} 유압 압력이 ${b ? '들어옴' : '빠짐'}(HYD)`,
  at: 'sd',
  page: 'HYD',
});
const PROBE = {
  src: {
    get: () =>
      Q.gen(1) || Q.gen(2)
        ? '엔진 발전기'
        : V('ext')
          ? '외부 전원'
          : Q.apuGen()
            ? 'APU 발전기'
            : Q.batt()
              ? '배터리'
              : '없음',
    text: (a, b) => a !== b && `전기를 대는 곳: ${a} → ${b}`,
    at: 'sd',
    page: 'ELEC',
  },
  ac: { get: () => Q.ac(), text: (a, b) => !a && b && '교류 전기가 들어와 화면들이 켜짐', at: 'ewd' },
  fire: {
    get: () => !!(S.tested && S.tested.A),
    text: (a, b) => !a && b && 'APU FIRE 시험: FIRE, SQUIB, DISCH 표시가 켜짐',
    at: 'ftA',
  },
  irs: {
    get: () => [1, 2, 3].filter((n) => S.al[n] > 0).length,
    text: (a, b) => b > a && Q.ac() && `ADIRS ${b}개가 정렬 시작(위 ECAM에 IRS IN ALIGN)`,
    at: 'ewd',
  },
  page: {
    get: () => (Q.ac() ? DR.page() : ''),
    text: (a, b) => a && b && a !== b && !S.sd && `아래 ECAM이 ${b} 페이지로 바뀜`,
    at: 'sd',
  },
  apuN: {
    get: () => Math.round(S.apu.n),
    text: (a, b) => Math.abs(b - a) >= 2 && `APU 회전수(N) ${a}% → ${b}%`,
    at: 'sd',
    page: 'APU',
  },
  apuAvail: {
    get: () => !!S.apu.avail,
    text: (a, b) => !a && b && 'APU AVAIL: 전기와 공기를 줄 수 있음',
    at: 'sd',
    page: 'APU',
  },
  bleed: {
    get: () => Q.bleed(1) || Q.bleed(2),
    text: (a, b) => a !== b && `엔진 스타터 쪽 공기 압력이 ${b ? '들어옴' : '끊김'}(BLEED)`,
    at: 'sd',
    page: 'BLEED',
  },
  pack: {
    get: () => Q.pack(1) || Q.pack(2),
    text: (a, b) => a !== b && `에어컨 팩이 ${b ? '다시 돎' : '멈춤(공기를 시동에 몰아줌)'}`,
    at: 'sd',
    page: 'BLEED',
  },
};
/* 장치 → 살펴볼 값. 앞에 적은 것부터 세 개까지 보인다 */
const EFFECT = {
  bat1: ['src'],
  bat2: ['src'],
  ext: ['ac', 'src'],
  ftA: ['fire'],
  ir1: ['irs'],
  ir2: ['irs'],
  ir3: ['irs'],
  apum: ['page'],
  apus: ['apuN', 'apuAvail'],
  apubl: ['bleed', 'page'],
  mode: ['page', 'pack'],
};
for (const [n, k, name] of [
  [1, 'g', '초록'],
  [2, 'y', '노랑'],
]) {
  PROBE['n2' + n] = engText('n2', 'N2', '%', 2)(n);
  PROBE['egt' + n] = engText('egt', 'EGT', '°C', 10)(n);
  PROBE['hyd' + k] = hydText(k, name);
  EFFECT['mst' + n] = ['n2' + n, 'egt' + n, 'hyd' + k];
}
/* 만지기 직전에 부른다. 같은 단계에서 이어 만진 것은 처음 값을 그대로 두고 더한다 */
function fxMark(prev, id, step) {
  if (!EFFECT[id]) return prev;
  const keep = prev && prev.step === step && step !== null ? prev : { step, before: {} };
  for (const k of EFFECT[id]) if (!(k in keep.before)) keep.before[k] = PROBE[k].get();
  return keep;
}
const fxList = (fx) =>
  Object.entries(fx.before)
    .map(([k, a]) => ({ k, t: PROBE[k].text(a, PROBE[k].get()) }))
    .filter((x) => x.t)
    .slice(0, 3);
