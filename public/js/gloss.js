/* 약어 풀이: [원래 말, 쉬운 뜻]. 원래 말은 자료로 확인한 것만 적는다(SOURCES.md). 확인 못 한 약어는 넣지 않는다 */
'use strict';
const GLOSS = {
  ACARS: ['Aircraft Communication Addressing and Reporting System', '비행기와 땅이 글자 메시지를 주고받는 장치'],
  ACP: ['Audio Control Panel', '어느 무전기를 듣고 말할지 고르는 판'],
  ADF: ['Automatic Direction Finder', '지상 전파소의 방향을 가리키는 수신기'],
  ADIRS: ['Air Data/Inertial Reference System', '속도·고도와 비행기의 위치·자세를 알려 주는 계통'],
  ADIRU: ['Air Data/Inertial Reference Unit', 'ADIRS를 이루는 계산 장치'],
  ADR: ['Air Data Reference', '바깥 공기를 재어 속도와 고도를 내는 부분'],
  AP: ['AutoPilot', '자동조종'],
  APPR: ['APPRoach', '접근. 활주로로 내려가는 단계'],
  APU: ['Auxiliary Power Unit', '꼬리에 있는 작은 보조 엔진. 전기와 압축 공기를 만든다'],
  'A/THR': ['AutoTHRust', '추력을 자동으로 맞추는 장치'],
  ATC: ['Air Traffic Control', '항공 교통 관제'],
  ATIS: ['Automatic Terminal Information Service', '공항의 날씨와 활주로를 되풀이해 알려 주는 방송'],
  CG: ['Center of Gravity', '무게중심'],
  CVR: ['Cockpit Voice Recorder', '조종실 소리를 남기는 기록장치'],
  DCDU: ['Datalink Control and Display Unit', '관제와 글자 메시지를 주고받는 화면'],
  DME: ['Distance Measuring Equipment', '지상 전파소까지의 거리를 재는 장치'],
  ECAM: ['Electronic Centralized Aircraft Monitoring', '계통의 상태와 경고를 보여 주는 가운데 두 화면'],
  EFIS: ['Electronic Flight Information System', '비행 정보를 화면에 보여 주는 계통'],
  EGT: ['Exhaust Gas Temperature', '엔진에서 나가는 가스의 온도'],
  ELAC: ['ELevator Aileron Computer', '승강타와 보조날개를 맡는 컴퓨터'],
  ELT: ['Emergency Locator Transmitter', '사고가 나면 위치를 알리는 발신기'],
  ET: ['Elapsed Time', '흐른 시간'],
  FAC: ['Flight Augmentation Computer', '러더를 돕는 컴퓨터'],
  FADEC: ['Full Authority Digital Engine Control', '엔진을 통째로 맡아 조절하는 컴퓨터'],
  FCU: ['Flight Control Unit', '앞유리 아래에서 자동비행 목표를 정하는 판'],
  FD: ['Flight Director', '어느 쪽으로 조종할지 화면에 선으로 알려 주는 안내'],
  FF: ['Fuel Flow', '연료가 흐르는 양'],
  FMGC: ['Flight Management and Guidance Computer', '비행 경로를 계산하고 길을 안내하는 컴퓨터'],
  FMS: ['Flight Management System', '비행 경로를 관리하는 계통'],
  FPA: ['Flight Path Angle', '비행 길의 오르내림 각도'],
  'F/CTL': ['Flight Controls', '조종면'],
  GPWS: ['Ground Proximity Warning System', '땅에 너무 가까워지면 알리는 경보'],
  IDG: ['Integrated Drive Generator', '엔진에 붙은 발전기와 그 구동 장치'],
  IGN: ['IGNition', '점화'],
  ILS: ['Instrument Landing System', '전파로 활주로까지 이끌어 주는 착륙 장치'],
  IRS: ['Inertial Reference System', '비행기의 움직임을 재어 위치와 자세를 아는 계통'],
  LOC: ['LOCalizer', 'ILS에서 좌우 방향을 알려 주는 전파'],
  MCDU: ['Multipurpose Control & Display Unit', '비행 계획을 입력하는 작은 화면과 자판'],
  MCT: ['Maximum Continuous Thrust', '오래 계속 쓸 수 있는 가장 큰 추력'],
  MLW: ['Maximum design Landing Weight', '착륙할 수 있는 가장 큰 무게'],
  MTOW: ['Maximum design Take-Off Weight', '이륙할 수 있는 가장 큰 무게'],
  N1: ['Low-pressure rotor speed', '엔진 앞쪽 큰 팬의 회전수(%)'],
  N2: ['High-pressure rotor speed', '엔진 안쪽 고압축의 회전수(%)'],
  ND: ['Navigation Display', '지도처럼 길을 보여 주는 화면'],
  NDB: ['Non-Directional Beacon', '사방으로 전파를 보내는 지상 표지소'],
  PAPI: ['Precision Approach Path Indicator', '활주로 옆에서 빨강·하양 불로 내려가는 각도를 알려 주는 등'],
  PF: ['Pilot Flying', '조종 담당. 지금 비행기를 모는 조종사'],
  PFD: ['Primary Flight Display', '자세, 속도, 고도를 보여 주는 화면'],
  PM: ['Pilot Monitoring', '감시 담당. 계기를 살피고 무전과 점검표를 맡는 조종사'],
  PTU: ['Power Transfer Unit', '한쪽 유압 계통의 힘으로 다른 계통의 압력을 만드는 장치'],
  PWS: ['Predictive WindShear', '앞쪽의 급변풍을 미리 알리는 기능'],
  QNH: ['Sea level atmospheric pressure', '해면 기압. 고도계를 맞추는 값'],
  RAT: ['Ram Air Turbine', '비상때 밖으로 나와 바람으로 도는 작은 터빈'],
  RMP: ['Radio Management Panel', '무전기 주파수를 맞추는 판'],
  RNAV: ['aRea NAVigation', '전파소에 얽매이지 않고 정한 점을 잇는 항법'],
  SEC: ['Spoiler Elevator Computer', '스포일러와 승강타를 맡는 컴퓨터'],
  TCAS: ['Traffic alert and Collision Avoidance System', '다른 비행기와 부딪치지 않게 알리는 장치'],
  THS: ['Trimmable Horizontal Stabilizer', '각도를 바꿀 수 있는 꼬리 수평날개'],
  TOGA: ['Take-Off/Go Around', '이륙과 다시 떠오를 때 쓰는 최대 추력'],
  V1: ['V1 speed', '이 속도까지는 이륙을 그만두고 활주로 안에 설 수 있다'],
  V2: ['Takeoff safety speed', '이륙 안전 속도'],
  VHF: ['Very High Frequency', '가까운 거리의 무전에 쓰는 초단파'],
  VOR: ['Very high-frequency OmniRange station', '방위를 알려 주는 지상 전파소'],
  VR: ['Rotate speed', '기수를 드는 속도'],
  ZFW: ['Zero Fuel Weight', '연료를 뺀 비행기 무게'],
};
const GLRE = new RegExp(
  `(?<![A-Za-z0-9/])(${Object.keys(GLOSS)
    .sort((a, b) => b.length - a.length)
    .join('|')})(?![A-Za-z0-9/])`,
);
const glossHTML = (k) => `<b>${k}</b> <span lang="en">${GLOSS[k][0]}</span><br>${GLOSS[k][1]}`;
/* 카드에서 약어가 처음 나오는 자리에만 밑줄 단추를 만든다 */
function glossify(root) {
  const seen = new Set(),
    walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    nodes = [];
  while (walk.nextNode())
    if (!walk.currentNode.parentElement.closest('button, .cap, .tag, .gld, svg, label')) nodes.push(walk.currentNode);
  for (let n of nodes)
    for (let from = 0, m; (m = GLRE.exec(n.data.slice(from)));) {
      const at = from + m.index;
      if (seen.has(m[1])) {
        from = at + m[1].length;
        continue;
      }
      seen.add(m[1]);
      const word = n.splitText(at),
        b = document.createElement('button');
      n = word.splitText(m[1].length);
      from = 0;
      b.className = 'gl';
      b.dataset.gl = m[1];
      b.setAttribute('aria-expanded', 'false');
      b.textContent = m[1];
      word.replaceWith(b);
    }
}
/* 눌러 둔 약어의 뜻을 그 글 바로 아래에 편다 */
function glossOpen(root, k) {
  root.querySelectorAll('.gld').forEach((e) => e.remove());
  root.querySelectorAll('.gl').forEach((b) => b.setAttribute('aria-expanded', b.dataset.gl === k));
  const b = k && root.querySelector(`.gl[data-gl="${k}"]`);
  if (!b) return;
  const d = document.createElement('div');
  d.className = 'gld';
  d.innerHTML = glossHTML(k);
  (b.closest('li') || b.closest('p, h2, h3, .line') || b).after(d);
}
/* 찾기: 약어, 원래 말, 뜻에 검색어가 모두 들어 있는 것 */
const glossFind = (q) =>
  q.length
    ? Object.keys(GLOSS).filter((k) => {
        const hay = `${k} ${GLOSS[k].join(' ')}`.toLowerCase();
        return q.every((w) => k.toLowerCase() === w || (w.length > 2 && hay.includes(w)));
      })
    : [];
