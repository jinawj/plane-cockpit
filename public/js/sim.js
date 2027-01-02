/* 간단한 계통 시뮬레이션. 수치와 시간은 이해를 돕는 예시이며 실제 엔진 자료가 아닙니다. */
'use strict';
let S = {};
/* ff: 빨리 감는 동안의 배율(0이면 보통), ffx: 빨리 감기 배율, skip: 그동안 호출 음성을 끈다 */
const sim = { ff: 0, ffx: 10, skip: 0, pause: 0, speed: 4, msg: null, log: {} };
/* 일시정지하면 함께 멈추는 시계와 예약. 절차와 무전의 시간은 모두 이것으로 잰다 */
let clkLost = 0,
  clkAt = 0;
const clk = () => (sim.pause ? clkAt : performance.now() - clkLost);
function setPause(on) {
  if (!!sim.pause === !!on) return;
  if (on) {
    clkAt = clk();
    sim.pause = 1;
  } else {
    sim.pause = 0;
    clkLost = performance.now() - clkAt;
  }
}
const laters = new Set();
const later = (fn, ms) => {
  const q = { fn, t: clk() + ms };
  laters.add(q);
  return q;
};
const unlater = (q) => laters.delete(q);
function runLaters() {
  if (sim.pause) return;
  const t = clk();
  for (const q of [...laters]) if (q.t <= t && laters.delete(q)) q.fn();
}
let snd = () => {}; // 소리는 sound.js가 바꿔 끼운다. 검사할 때는 아무 일도 하지 않는다
function resetSim() {
  S = {
    v: {},
    apu: { n: 0, egt: 15, on: 0, avail: 0, t: 0, cool: 0 },
    eng: [null, 1, 2].map((i) => i && { n1: 0, n2: 0, egt: 15, ff: 0, sv: 0, ign: 0, fuel: 0, run: 0 }),
    al: [0, 0, 0, 0],
    sd: null,
    page: 'MENU',
    scratch: '',
    fms: { INIT: 0, INITB: 0, FPLN: 0, PERF: 0, FUEL: 0 }, // 자동 입력이 찬 줄 수. 6이면 끝
    fmsGo: '',
    fpo: 0, // F-PLN에서 맨 위에 보이는 줄
    sq: '2000',
    ft: {},
    rf: { L: { a: '121.500', b: '118.100' }, R: { a: '121.900', b: '126.250' }, 3: { a: '121.500', b: '127.600' } }, // RMP: a 사용, b 대기
    clock: 0,
    faults: {},
    rud: 0,
    rudA: 0,
    rudS: 0,
    ail: 0,
    ele: 0,
    fct: 0,
    fc: {},
    gd: {}, // 열린 덮개
    fire: {}, // 실제 화재: 1, 2, A
    fpb: {}, // 튀어나온 FIRE 버튼
    agt: {}, // 쏜 소화병
    fx: {}, // 불이 꺼지기까지 남은 시간
    hard: 0, // 1이면 소화병을 두 개 다 써야 꺼진다
    al2: {}, // 떠 있는 경고·주의
    sup: {}, // EMER CANC로 숨긴 것
    mw: 0,
    mc: 0,
    cfgT: 0,
    toOK: 0,
    memo: 0,
    rclT: 0,
    gr: 1, // 바퀴: 0 접힘, 1 내려감
    splr: 0, // 그라운드 스포일러 0~1
    fma: '',
    idg: {}, // 구동축에서 떼어 낸 발전기
    rat: 0, // 펼친 바람개비 발전장치
    eg: 0, // 1이면 비상 발전기를 이어 둠
    egt: 0, // 비상 발전기 시험이 끝나기까지 남은 시간
    pax: 0, // 객실 산소마스크가 떨어짐
    wc: 0, // 앞 화장실에 사람이 있음
    cz: 75, // 객실고도(ft)와 그 변화율
    cvs: 0,
    tz: [23, 23, 23, 15], // 조종실, 앞 객실, 뒤 객실, 뒤 화물칸 온도
    sel: { spd: 0, hdg: 0, alt: 1, vs: 0, stdL: 0, stdR: 0 }, // FCU: 1이면 당겨서 직접 고른 값
    xfr: {},
    ck: null, // 시계의 스톱워치
    ckr: 0,
    et: 0,
    fu: [0, 0, 0], // 엔진이 쓴 연료(kg)
    stk: [0, 0],
    stkS: 'L', // 지금 끌고 있는 스틱. 양쪽은 이어져 있지 않아 이쪽만 움직인다
    cmd: [0, 0, 0], // 비행기 움직임에서 거꾸로 구한 조종면 명령: 좌우, 앞뒤, 러더
    hand: [0, 0, 0, 0], // 손으로 조종하는 구간에서 스틱 좌우·앞뒤, 페달, 조향 핸들이 놓인 자리
    fl: {
      on: 0,
      ias: 0,
      alt: 0,
      vs: 0,
      pitch: 0,
      roll: 0,
      hdg: 54,
      ap: 'ss',
      x: 543,
      z: -1026,
      yaw: -90,
      thr: null,
      gs: 0,
    },
  };
  for (const c of Object.values(C)) if (c.pos || c.cont || c.tgl || c.rad || c.sel) S.v[c.id] = c.v0;
  ['rvL', 'rvR', 'rv3', 'acp3tx', 'acpLtx', 'acpRtx'].forEach((k) => (S.v[k] = 0));
  S.v.eoL = S.v.eoR = -1;
  sim.log = {};
}
const V = (id) => S.v[id];
let cutList;
const cut = (k) => (cutList || (cutList = Object.values(C).filter((c) => c.cut))).some((c) => c.cut === k && V(c.id));
const air = () => S.fl.alt > 2;
/* 피치 트림(THS). 휠 값 0~70은 DN 3.0 ~ UP 4.0을 0.1°씩 나눈 것이다. 눈금 자리(mm)는 scene.js의 pedADeco와 같다 */
const THS_TO = 0.3; // 이륙 설정(예시): 무게중심 27.4%를 휠 옆 CG 눈금에 맞춘 값
const THSY = [[4, 44], [3, 58.5], [2, 76], [1, 98], [0, 118], [-1, 139.5], [-2, 161.5], [-3, 176.5]];
const thsY = (d) => {
  let i = 1;
  while (i < THSY.length - 1 && d < THSY[i][0]) i++;
  const [a, ya] = THSY[i - 1],
    [b, yb] = THSY[i];
  return ya + ((a - d) / (a - b)) * (yb - ya);
};
const thsAt = (v) => (v - 30) / 10; // 휠 값 -> 각도
const thsText = (d) => {
  const r = Math.round(d * 10) / 10;
  return r ? `${r > 0 ? 'UP' : 'DN'} ${Math.abs(r).toFixed(1)}` : '0.0';
};
const bothRun = () => S.eng[1].run && S.eng[2].run;
const Q = {
  gen: (n) => S.eng[n].n2 > 55 && V('gen' + n) && !S.fpb[n] && !S.idg[n],
  // n번 교류 버스: 제 발전기에서 받고, 안 되면 BUS TIE를 거쳐 다른 전원에서 받는다
  bus: (n) =>
    !!(
      (Q.gen(n) && (n === 2 || V('gen1line'))) ||
      (V('bustie') && (V('ext') || Q.apuGen() || (Q.gen(3 - n) && (n === 1 || V('gen1line')))))
    ),
  eg: () => S.egt > 0 || !!(S.rat && S.eg && air() && S.fl.ias > 100),
  /* 발전기 하나가 지는 부하(%). 어림값 */
  load: (k) => {
    const L =
      30 +
      (V('galy') && !(Q.gen(1) + Q.gen(2) === 1 && !V('ext')) ? 14 : 0) +
      (V('pheat') ? 5 : 0) +
      (V('hye') ? 9 : 0) +
      (Q.pack(1) || Q.pack(2) ? 6 : 0) +
      (V('vcab') ? 5 : 0);
    return Math.round(Q.gen(1) && Q.gen(2) && typeof k === 'number' ? L / 2 + k : L);
  },
  apuGen: () => S.apu.avail && V('apugen') && !S.fpb.A && !V('ext'),
  ac: () => Q.bus(1) || Q.bus(2),
  batt: () => !!(V('bat1') || V('bat2')),
  pwr: () => Q.ac() || Q.batt() || Q.eg(),
  apuBleed: () => !!(V('apubl') && S.apu.n > 95 && !S.fpb.A),
  bleed: (n) => {
    // n번 엔진 스타터에 공기가 오는가
    const x = V('xbl') === 2 || (V('xbl') === 1 && Q.apuBleed());
    const own = n === 1 && Q.apuBleed(),
      o = 3 - n;
    if (S.fpb[n]) return false;
    return !!(own || (x && (Q.apuBleed() || (S.eng[o].n2 > 55 && V('bl' + o) && !S.fpb[o]))));
  },
  pack: (n) => !!(V('pk' + n) && V('mode') === 1 && !V('ditch') && !S.fpb[n] && (Q.apuBleed() || S.eng[n].n2 > 55)),
  // 지상에서 주차 브레이크를 걸고 ENG MASTER 하나만 켜면(첫 엔진 시동) PTU가 막힌다
  ptuInh: () => !air() && !!V('park') && !V('mst1') !== !V('mst2'),
  // PTU가 도는가: 두 번째 시동 때의 자체 시험, 또는 엔진 하나만 돌아 초록과 노랑의 압력이 다를 때
  ptu: () => {
    if (!V('hptu') || !Q.pwr()) return false;
    if (S.ptuT > clk()) return true;
    const a = S.eng[1].n2 > 50,
      k = a ? 1 : 2;
    return (
      a !== S.eng[2].n2 > 50 &&
      !!V('mst' + k) &&
      !Q.ptuInh() &&
      !S.eng[1].sv &&
      !S.eng[2].sv &&
      !(k === 1 && V('hye') && Q.ac())
    );
  },
  hyd: () => ({
    g:
      (S.eng[1].n2 > 50 && V('hg') && !S.fpb[1]) ||
      (V('hptu') && S.eng[2].n2 > 50 && V('hy') && S.eng[1].n2 < 1 && V('mode') === 1 && !Q.ptuInh()),
    b:
      ((S.eng[1].n2 > 50 || S.eng[2].n2 > 50 || V('bpovrd')) && V('hb') && Q.ac()) ||
      (S.rat && air() && S.fl.ias > 100),
    y: (S.eng[2].n2 > 50 && V('hy') && !S.fpb[2]) || (V('hye') && Q.ac()),
  }),
  aligned: (n) => S.al[n] >= 1,
  fadec: (n) =>
    Q.pwr() && !S.fpb[n] && !cut('fadec' + n) && (V('mode') !== 1 || V('mst' + n) || V('fgnd' + n) || S.eng[n].n2 > 5),
  tanks: () => ({ l: 3200 - Math.round(S.fu[1] / 10) * 10, c: 0, r: 3200 - Math.round(S.fu[2] / 10) * 10 }),
};
function note(m) {
  sim.msg = m;
}
/* 눌러도 계기에 크게 드러나지 않는 장치가 무엇을 바꿨는지: [끈 쪽, 켠 쪽] */
const FXN = {
  gen1line: [
    '1번 발전기를 교류 버스 1에서 뗐습니다. ECAM ELEC 페이지에서 버스 1이 다른 발전기로 넘어간 것을 볼 수 있습니다.',
    '1번 발전기를 교류 버스 1에 다시 이었습니다.',
  ],
  bustie: [
    '두 교류 버스 사이를 끊었습니다. 이제 버스마다 제 엔진 발전기에서만 전기를 받습니다.',
    '두 교류 버스를 다시 이었습니다. 전원 하나로 양쪽을 살릴 수 있습니다.',
  ],
  acess: [
    '필수 교류 버스가 이제 교류 버스 2에서 전기를 받습니다.',
    '필수 교류 버스가 교류 버스 1에서 전기를 받습니다.',
  ],
  galy: [
    '주방과 좌석 전원을 껐습니다. ECAM ELEC 페이지의 발전기 부하가 줄어듭니다.',
    '주방과 좌석 전원을 되살렸습니다. 발전기 부하가 늘어납니다.',
  ],
  hotair: [
    '뜨거운 공기를 닫았습니다. 구역별로 온도를 따로 맞출 수 없어 모두 가장 낮게 고른 온도를 따라갑니다. ECAM COND 페이지를 보세요.',
    '뜨거운 공기를 열었습니다. 구역마다 고른 온도로 맞춥니다.',
  ],
  ramair: [
    '바깥 공기 통로를 닫았습니다.',
    '바깥 공기를 바로 들입니다. ECAM BLEED 페이지에 RAM AIR가 열린 것으로 나옵니다.',
  ],
  pheat: ['엔진이 돌 때만 자동으로 데웁니다.', '속도 감지관과 앞유리를 지금부터 계속 데웁니다.'],
  pmode: [
    '여압을 손으로 다룹니다. 옆의 MAN V/S 스위치로 객실고도를 올리고 내립니다. ECAM PRESS 페이지를 보세요.',
    '여압을 다시 컴퓨터가 맡습니다.',
  ],
  ditch: [
    '물에 잠기는 쪽 밸브들을 다시 열었습니다.',
    '물에 잠기는 쪽 밸브들을 모두 닫았습니다. 팩에서 오는 공기도 끊깁니다.',
  ],
  cghot: ['화물칸에 섞는 뜨거운 공기를 닫았습니다. 화물칸이 식습니다.', '화물칸에 뜨거운 공기를 섞습니다.'],
  cgiso: ['화물칸 환기를 막았습니다.', '화물칸 환기를 열었습니다.'],
  vcab: ['객실 공기 재순환 팬을 껐습니다.', '객실 공기 재순환 팬을 켰습니다.'],
  n1m1: ['', '이 모형은 N1으로 추력을 보는 CFM 엔진이라 바뀌는 것이 없습니다. EPR을 쓰는 엔진에서만 씁니다.'],
  pws: ['급변풍을 미리 찾는 기능을 껐습니다.', '레이더가 앞쪽의 급변풍을 스스로 찾습니다.'],
  atcsy: ['1번 트랜스폰더를 씁니다.', '2번 트랜스폰더를 씁니다. 번호와 표시는 그대로입니다.'],
  avlt: ['전자장비실의 불을 껐습니다.', '조종실 바닥 아래 전자장비실의 불을 켰습니다. 안이 들여다보이지는 않습니다.'],
  bpovrd: [
    '정비용 강제 작동을 풀었습니다.',
    '엔진이 꺼져 있어도 파랑 계통 전기 펌프가 돕니다. ECAM HYD 페이지에서 압력을 볼 수 있습니다.',
  ],
  svcint: ['정비사용 통화 잭을 평소 상태로 돌렸습니다.', '비행기 곳곳의 정비사용 통화 잭을 켰습니다.'],
  fgnd1: [
    '1번 엔진 컴퓨터의 전기를 껐습니다.',
    '엔진이 꺼진 채로 1번 엔진 컴퓨터를 켰습니다. 위쪽 ECAM에 1번 엔진 값이 살아납니다.',
  ],
  fgnd2: [
    '2번 엔진 컴퓨터의 전기를 껐습니다.',
    '엔진이 꺼진 채로 2번 엔진 컴퓨터를 켰습니다. 위쪽 ECAM에 2번 엔진 값이 살아납니다.',
  ],
  gterr: ['지형을 미리 알려 주는 기능을 껐습니다.', '지형을 미리 알려 주는 기능을 켰습니다.'],
  gsys: ['지상접근 경보 전체를 껐습니다.', '지상접근 경보를 켰습니다.'],
  ggs: ['활공각보다 낮을 때의 경보를 껐습니다.', '활공각보다 낮을 때의 경보를 켰습니다.'],
  gflap: ['플랩이 덜 내려왔을 때의 경보를 껐습니다.', '플랩이 덜 내려왔을 때의 경보를 켰습니다.'],
  gf3: [
    '플랩을 끝까지(FULL) 내리는 착륙으로 돌아왔습니다.',
    '플랩 3 착륙으로 정했습니다. 착륙 전 ECAM 목록의 플랩도 CONF 3으로 바뀝니다.',
  ],
  gndctl: [
    '기록장치가 꺼졌습니다. 엔진이 돌면 저절로 켜집니다.',
    '엔진이 꺼져 있어도 음성·비행 기록장치가 켜집니다. 이제 CVR TEST를 해 볼 수 있습니다.',
  ],
  paov: ['객실 방송을 껐습니다.', '객실 방송이 바로 나갑니다.'],
};
FXN.n1m2 = FXN.n1m1;
['G', 'B', 'Y'].forEach((t, i) => {
  const n = ['초록', '파랑', '노랑'][i];
  FXN['leak' + t] = [
    `${n} 계통에서 조종면으로 가는 유압을 막았습니다. ECAM F/CTL 페이지에서 그 계통 글자가 호박색으로 바뀝니다.`,
    `${n} 계통의 유압을 조종면으로 다시 보냅니다.`,
  ];
});
/* 왜 안 되는지 알려 주는 조작 처리. 거부되면 false */
function operate(id, val) {
  const c = C[id];
  if (/^thr/.test(id)) {
    if (val === 0 && air()) {
      note('공중에서는 역추력이 잠깁니다. 바퀴가 땅에 닿아야 풀립니다.');
      return false;
    }
    if (val > 1 && !S.eng[+id[3]].run) note('엔진이 꺼져 있어 레버만 움직입니다.');
    else if (val > 1 && !S.fl.on && !V('park'))
      note('추력은 올라가지만 비행기는 세워 두었습니다. 움직이는 것은 이륙 절차에서 해 보세요.');
  }
  if (id === 'gear' && val === 0 && !air()) {
    note('지상에서는 안전장치가 레버를 잠급니다. 바퀴 완충기가 눌려 있으면 올릴 수 없습니다.');
    return false;
  }
  if (id === 'flap' && cut('flap')) {
    note('SLT/FLP CTL 회로차단기가 뽑혀 있어 플랩이 움직이지 않습니다. 뒤쪽 오버헤드를 보세요.');
    return false;
  }
  if (c.gnd && !air()) {
    note(
      c.tgl
        ? '지상에서는 켜지지 않습니다. 이륙·착륙 절차에서 써 볼 수 있습니다.'
        : '비행 중 비상용이라 지상에서는 쓰지 않습니다.',
    );
    return false;
  }
  if (c.t === 'cb') {
    if (val)
      note(
        `${c.l.replace('\n', ' ') || c.n.match(/\((.+)\)/)[1]} 차단기를 뽑았습니다. ${c.fx || '이 모형에서는 눈에 띄는 변화가 없습니다.'}`,
      );
    S.v[id] = val;
    snd(val ? 'cbout' : 'cbin');
    return true;
  }
  if (/^(seatb|nosmk)$/.test(id) && V(id) !== val && Q.ac()) snd('dong');
  if (id === 'ext' && val === 1 && !Q.pwr())
    note('외부 전원을 연결했습니다. 보통은 배터리를 먼저 켜고 AVAIL 등을 확인합니다.');
  if (id === 'apubl' && val === 1 && S.apu.n < 95)
    note('스위치는 켰지만 APU가 95%를 넘지 않아 밸브는 아직 닫혀 있습니다.');
  if (id === 'apum' && val === 1 && !Q.pwr()) note('전원이 없어 APU 제어장치가 켜지지 않습니다. BAT 1·2부터 켜세요.');
  if (/^mst/.test(id) && val === 1) {
    const n = +id[3];
    if (V('mode') !== 2 && S.eng[n].n2 < 50) note('ENG MODE가 IGN/START가 아니라서 시동이 시작되지 않습니다.');
    else if (!Q.pwr()) note('전원이 없어 FADEC이 꺼져 있습니다.');
    else if (!Q.bleed(n)) note('스타터를 돌릴 공기가 없습니다. APU가 AVAIL인지, APU BLEED가 켜져 있는지 보세요.');
    else if (![1, 2].some((i) => V('fl' + i) || V('fr' + i)))
      note('연료 펌프가 모두 꺼져 있습니다. 실제로는 중력으로도 어느 정도 공급되지만, 정상 절차에서는 먼저 켭니다.');
    sim.log[n] = {};
  }
  if (/^ir\d$/.test(id)) {
    const n = +id[2];
    if (val === 0) S.al[n] = 0;
    else if (val === 1 && V(id) === 0) S.al[n] = 0.001;
  }
  if (id === 'ext' && val === 0 && !S.apu.avail && !Q.gen(1) && !Q.gen(2))
    note('APU나 엔진 발전기가 없는 상태에서 외부 전원을 뗐습니다. 화면이 꺼집니다.');
  if (FXN[id] && V(id) !== val && FXN[id][+!!val])
    note(Q.pwr() ? FXN[id][+!!val] : '전원이 없어 위치만 바뀝니다. BAT 1·2부터 켜세요.');
  if (id === 'manvs' && val !== 1 && V('pmode')) note('MODE SEL을 눌러 MAN으로 바꿔야 이 스위치가 듣습니다.');
  if (id === 'ldgelev' && !(V(id) > 0.4) && val > 0.4)
    note('착륙 공항 표고를 손으로 정합니다. ECAM PRESS 페이지에서 AUTO가 MAN으로 바뀝니다.');
  S.v[id] = val;
  return true;
}
/* 기록장치에 전기가 오는가 */
const recOn = () => Q.pwr() && !!(V('gndctl') || S.eng[1].run || S.eng[2].run || air());
function press(id) {
  // 순간동작 버튼
  const c = C[id];
  if (id === 'ratman' || id === 'hrat') {
    if (S.rat && (S.eg || id === 'hrat')) return note('RAT가 이미 나와 있습니다. 접는 일은 땅에서 정비사가 합니다.');
    S.rat = 1;
    if (id === 'ratman') S.eg = 1;
    snd('agent');
    note(
      air()
        ? id === 'hrat'
          ? 'RAT가 펼쳐져 맞바람으로 파랑 계통에 압력을 줍니다.'
          : 'RAT가 펼쳐져 비상 발전기를 돌립니다. ECAM ELEC 페이지에 EMER GEN이 나옵니다.'
        : 'RAT가 펼쳐졌지만 땅에서는 바람이 없어 돌지 않습니다. 실제로는 아래에 있는 사람이 크게 다칠 수 있어 지상에서 누르면 안 됩니다.',
    );
  } else if (id === 'emgtest') {
    if (!Q.ac()) return note('교류 전원이 있어야 시험할 수 있습니다.');
    S.egt = 6;
    S.sd = 'ELEC';
    note('비상 발전기를 잠깐 돌립니다. ECAM ELEC 페이지에서 EMER GEN이 켜지는지 봅니다.');
  } else if (/^idg/.test(id)) {
    const n = +id[3];
    if (S.idg[n]) return note('이미 떼어 냈습니다. 다시 붙이는 일은 땅에서 정비사만 할 수 있습니다.');
    S.idg[n] = 1;
    note(
      `${n}번 발전기를 엔진에서 떼어 냈습니다. 다시 붙일 수 없어서 덮개가 있습니다. 이 모형에서는 연습 상태를 다시 고르면 돌아옵니다.`,
    );
  } else if (id === 'maskman') {
    if (!Q.pwr()) return note('전원이 없어 마스크함을 열 수 없습니다.');
    S.pax = 1;
    snd('call');
    note(
      '객실 천장에서 산소마스크가 모두 떨어졌습니다. PASSENGER SYS ON이 켜집니다. 되돌리려면 머리 뒤 패널의 TMR RESET을 누릅니다.',
    );
  } else if (id === 'oxtmr') {
    note(
      S.pax ? '객실 산소 회로를 되돌렸습니다. SYS ON이 꺼집니다.' : '객실 산소를 쓴 적이 없어 되돌릴 것이 없습니다.',
    );
    S.pax = 0;
  } else if (id === 'cvrerase') {
    if (!recOn()) return note('기록장치가 꺼져 있습니다. 옆의 RCDR GND CTL을 먼저 켜세요.');
    if (air() || !V('park')) return note('지상에서 주차 브레이크를 걸어야 지워집니다.');
    note('음성기록을 지웠습니다. 실제로는 2초쯤 누르고 있어야 합니다.');
  } else if (id === 'apuextr') {
    note(S.axt ? '시험을 끝내고 원래대로 돌렸습니다.' : '진행 중인 시험이 없습니다.');
    S.axt = 0;
  } else if (id === 'apus') {
    if (!V('apum')) return note('먼저 APU MASTER SW를 켜야 합니다.');
    if (!Q.pwr()) return note('전원이 없습니다. BAT 1·2부터 켜세요.');
    if (S.apu.avail) return note('APU가 이미 AVAIL 상태입니다.');
    if (S.fpb.A) return note('APU FIRE 버튼이 나와 있어 켤 수 없습니다.');
    S.apu.on = 1;
    S.apu.t = 0;
  } else if (/^ft/.test(id)) {
    if (!Q.pwr()) return note('전원이 있어야 시험할 수 있습니다.');
    S.ft[id[2]] = 5;
  } else if (id === 'rtrst') {
    if (Q.pwr()) S.rtz = 1;
    else note('전원이 없어 러더 트림이 움직이지 않습니다.');
  } else if (/^fire/.test(id)) {
    const n = id[4];
    S.fpb[n] = S.fpb[n] ? 0 : 1;
    snd('fire');
    if (S.fpb[n]) {
      S.mw = 0;
      if (S.al2['fire' + n]) S.al2['fire' + n].ack = 1;
      note(
        n === 'A'
          ? 'APU의 연료와 공기, 발전기를 끊고 소화병을 준비했습니다.'
          : `엔진 ${n}의 연료·유압·공기·전기를 끊고 소화병을 준비했습니다.`,
      );
    } else note('FIRE 버튼을 다시 밀어 넣었습니다.');
  } else if (/^ag/.test(id)) {
    const k = id.slice(2),
      n = k[0];
    if (!Q.pwr()) return note('전원이 없어 소화병을 터뜨릴 수 없습니다.');
    if (!S.fpb[n]) return note('FIRE 버튼을 먼저 눌러야 SQUIB가 켜지고 소화병을 쏠 수 있습니다.');
    if (S.agt[k]) return note('이미 쓴 소화병입니다.');
    S.agt[k] = 1;
    snd('agent');
    if (S.fire[n] && (n === 'A' || !S.hard || (S.agt[n + 1] && S.agt[n + 2]))) S.fx[n] = 6;
    else if (S.fire[n]) note('불이 아직 꺼지지 않았습니다. 30초 뒤에도 그대로면 두 번째 소화병을 쏩니다.');
  } else if (id === 'csf' || id === 'csa')
    note('화물칸에서 연기가 감지되면 SMOKE가, 소화제를 쏘면 DISCH가 켜지는 자리입니다.');
  else if (id === 'cdf' || id === 'cda')
    note('화물칸 연기 경보가 있을 때만 쏘는 소화제입니다. 지금은 연기가 없습니다.');
  else if (id === 'cst') {
    if (!Q.pwr()) return note('전원이 있어야 시험할 수 있습니다.');
    S.cst = 4;
    note('앞뒤 화물칸 버튼의 SMOKE와 DISCH 표시등이 함께 켜지면 정상입니다.');
  } else if (id === 'spdmach') S.sel.mach = +!S.sel.mach;
  else if (id === 'hdgtrk') S.sel.trk = +!S.sel.trk;
  else if (/^gsw/.test(id)) note('지금은 GLIDE SLOPE 경보가 없습니다. 경보가 울릴 때 누르면 그 경보만 멈춥니다.');
  else if (/^dk/.test(id)) note('관제에서 온 문자가 화면에 있을 때 쓰는 키입니다.');
  else if (id === 'ckchr') ((S.ckr = +!S.ckr), (S.ck = S.ck || 0));
  else if (/^[LR](brt|dim)$/.test(id))
    S.mbr = Math.max(0.15, Math.min(1.25, (S.mbr || 1) + (id[1] === 'b' ? 0.18 : -0.18)));
  else if (id === 'aidsp') note('실제로는 정비용 자료 보고서가 프린터로 나옵니다. 이 모형에는 인쇄할 자료가 없습니다.');
  else if (id === 'dfdrev') note('비행기록장치에 지금 시각의 표시를 남겼습니다.');
  else if (id === 'doorvid') note('실제로는 문 밖 카메라 화면이 켜집니다. 이 모형에는 카메라 화면이 없습니다.');
  else if (id === 'slew') note('실제로는 누르는 동안 프린터 종이가 밀려 나옵니다.');
  else if (id === 'ckrst') S.ck = S.ckr ? 0 : null;
  else if (/^mw/.test(id)) {
    S.mw = 0;
    for (const k in S.al2) if (S.al2[k].lv === 'w') S.al2[k].ack = 1;
  } else if (/^mc/.test(id)) {
    S.mc = 0;
    for (const k in S.al2) if (S.al2[k].lv === 'c') S.al2[k].ack = 1;
  } else if (id === 'emcan') {
    S.mw = S.mc = 0;
    for (const k in S.al2) {
      if (S.al2[k].lv === 'w') S.al2[k].ack = 1;
      else S.sup[k] = 1;
    }
  } else if (/^ecclr/.test(id)) {
    const k = Object.keys(S.al2).find((k) => !S.al2[k].clr && !S.sup[k]);
    if (k) S.al2[k].clr = 1;
    else S.sd = null;
  } else if (id === 'ecrcl') {
    for (const k in S.al2) S.al2[k].clr = 0;
    if (!Object.keys(S.al2).length) S.rclT = 4;
  } else if (id === 'toconf') {
    const bad = cfgBad();
    S.memo = 1;
    if (bad.length) S.cfgT = 6;
    else {
      S.toOK = 1;
      note('TO CONFIG NORMAL. 이륙 준비가 맞게 되어 있습니다.');
    }
  } else if (/^takeover/.test(id)) {
    if (V('ap1') || V('ap2')) {
      S.v.ap1 = S.v.ap2 = 0;
      Q.pwr() && snd('cavalry');
      note('자동조종을 껐습니다. 이제 손으로 조종합니다.');
    } else note('자동조종이 이미 꺼져 있습니다.');
  } else if (id === 'atd') {
    if (V('athr')) {
      S.v.athr = 0;
      Q.pwr() && snd('sc');
    }
  } else if (/^xfr/.test(id)) S.xfr[id[3]] = S.xfr[id[3]] ? 0 : 1;
  else if (id === 'dlctl') S.dlk = S.dl || 0;
  else if (id === 'dlnext' || id === 'dlprev') S.dl = ((S.dl || 0) + (id === 'dlnext' ? 1 : 5)) % 6;
  else if (id === 'elttest') {
    snd('tone');
    note('시험 신호음이 짧게 들립니다.');
  } else if (id === 'apuext') {
    S.axt = 1;
    note('자동 소화 장치를 시험합니다. 이 모형에서는 소화병을 쏘지 않습니다. 옆의 RESET으로 끝냅니다.');
  } else if (id === 'horn') S.hornOff = 1;
  else if (/^(cmech|cfwd|caft)$/.test(id)) {
    snd('call');
    note(
      id === 'cmech'
        ? '바깥의 정비사를 부르는 경적이 울립니다.'
        : '객실에서 호출음이 울리고 승무원 자리에 등이 켜집니다.',
    );
  } else if (id === 'cemer') {
    snd('call');
    snd('call3');
    note('객실 전체에 비상 호출음이 세 번 울립니다.');
  } else if (id === 'cvrtest') {
    if (cut('cvr')) return note('COCKPIT VOICE RCDR 차단기가 뽑혀 있어 시험음이 나지 않습니다.');
    if (!recOn()) return note('엔진이 꺼져 있으면 기록장치도 꺼져 있습니다. 옆의 RCDR GND CTL을 먼저 켜세요.');
    snd('tone');
    note('음성기록장치 시험음입니다.');
  } else if (/^rain/.test(id)) {
    if (!Q.pwr() || (id === 'rainL' && cut('rain'))) return note('전기가 오지 않아 나오지 않습니다.');
    snd('spray');
    note('마른 유리에 뿌리면 얼룩이 남아 비가 올 때만 씁니다.');
  } else if (id === 'ident') note('관제 레이더 화면에서 내 비행기 표시가 잠깐 강조됩니다.');
  else if (c.sdk && cut('ecp'))
    note('ECAM CTL PNL 회로차단기가 뽑혀 있어 화면 선택 버튼이 듣지 않습니다. 머리 뒤 차단기 패널 E12를 보세요.');
  else if (c.sdk) S.sd = S.sd === c.sdk ? null : c.sdk;
  else if (id === 'ecall') {
    const k = ['ENG', 'BLEED', 'PRESS', 'ELEC', 'HYD', 'FUEL', 'APU', 'COND', 'DOOR', 'WHEEL', 'F/CTL', 'STS'];
    S.sd = k[(k.indexOf(S.sd) + 1) % k.length];
  } else if (c.page) {
    S.page = c.page;
    S.fpo = 0;
  } else if (/^[LR](ls|ar)/.test(id)) mcduKey(id.slice(1));
  else if (c.ch)
    S.scratch =
      c.ch === 'CLR'
        ? S.scratch.slice(0, -1)
        : (S.scratch + (c.ch === 'SP' ? ' ' : c.ch === 'OVFY' ? 'Δ' : c.ch)).slice(-22);
  else if (c.sq !== undefined) S.sq = c.sq === 'c' ? '' : (S.sq.length >= 4 ? '' : S.sq) + c.sq;
  else if (/^rtx/.test(id)) {
    const s = id[3],
      t = S.rf[s];
    if (!Q.pwr() || !V('ron' + s)) return;
    [t.a, t.b] = [t.b, t.a];
    note(`사용 주파수 ${t.a}${FQ[+t.a] ? ' · ' + FQ[+t.a] : ''}`);
  } else if (/^chr/.test(id)) S.chr = S.chr == null ? 0 : null;
}
/* MCDU: 글자를 하나씩 치는 대신, 줄 선택 키를 누르면 그 페이지가 저절로 채워진다 */
const fmsOK = (p) => S.fms[p] >= 6;
function mcduKey(k) {
  const p = S.page;
  if (k[0] === 'a') {
    const i = +k[2];
    if (p === 'FPLN') S.fpo = Math.max(0, Math.min(RT.length - 6, S.fpo + (i === 1 ? 1 : i === 3 ? -1 : 0)));
    else if (i % 2 === 0 && /^INIT/.test(p)) S.page = p === 'INIT' ? 'INITB' : 'INIT';
    else note('이 페이지는 한 쪽뿐입니다.');
    return;
  }
  if (S.fms[p] === undefined)
    return note('이 페이지에는 넣을 값이 없습니다. INIT, F-PLN, PERF 페이지에서 눌러 보세요.');
  if (fmsOK(p)) return note('이미 채웠습니다. 다른 페이지 키를 눌러 살펴보세요.');
  if (p !== 'INIT' && !fmsOK('INIT')) return note('INIT 페이지에 출발지와 도착지를 먼저 넣어야 합니다.');
  if (p === 'PERF' && !fmsOK('FPLN')) return note('활주로가 정해져야 합니다. F-PLN 페이지를 먼저 채우세요.');
  if (p === 'FUEL' && !fmsOK('INITB')) return note('무게와 연료가 있어야 계산합니다. INIT에서 →를 눌러 먼저 채우세요.');
  S.fmsGo = p;
  S.scratch = '';
  note(
    {
      INIT: '김포에서 제주까지, 편명과 순항고도를 넣습니다. 실제로는 아래 입력칸에 글자를 쳐서 줄마다 넣습니다.',
      INITB: '무게와 연료를 넣으면 이륙 무게와 남을 연료를 계산합니다. 값은 예시입니다.',
      FPLN: '출발 활주로, 항로 Y711의 지점, 도착 활주로를 차례로 넣습니다. ↑↓ 키로 넘겨 보세요.',
      PERF: '무게와 활주로로 계산한 이륙 속도를 넣습니다. 이 값이 PFD 속도 눈금에 표시됩니다. 값은 예시입니다.',
      FUEL: '도착할 때 남을 연료를 계산합니다. 값은 예시입니다.',
    }[p],
  );
}
/* FCU 노브를 누르거나 당기기. 누르면 관리 모드, 당기면 직접 고른 값 */
const FCUK = { fspd: 'spd', fhdg: 'hdg', falt: 'alt', fvs: 'vs', baroL: 'stdL', baroR: 'stdR' };
function pull(id, out) {
  const k = FCUK[id];
  S.sel[k] = out ? 1 : 0;
  snd('click');
  if (/^baro/.test(id)) note(out ? '표준기압(STD, 1013 hPa)으로 바꿨습니다.' : '관제사가 알려 준 QNH로 돌아왔습니다.');
  else
    note(
      out
        ? '당겼습니다. 창에 보이는 값을 비행기가 그대로 따릅니다(선택 모드).'
        : id === 'fvs'
          ? '눌렀습니다. 수평비행으로 바뀝니다.'
          : '눌렀습니다. 비행관리컴퓨터가 알아서 정합니다(관리 모드).',
    );
}
/* ── 경고·주의 ── */
const cfgBad = () =>
  [V('flap') > 0 && V('flap') < 4 ? '' : 'FLAPS NOT IN T.O CONFIG', V('spd') > 1 ? 'SPD BRK NOT RETRACTED' : ''].filter(
    Boolean,
  );
const gndRun = () => bothRun() && !S.ldg;
const AL = [];
['1', '2', 'A'].forEach((n) => {
  const nm = n === 'A' ? 'APU' : 'ENG ' + n;
  AL.push({
    id: 'fire' + n,
    lv: 'w',
    t: nm + ' FIRE',
    on: () => S.fire[n],
    act: () =>
      n === 'A'
        ? [
            ['APU FIRE P/B....PUSH', S.fpb.A],
            ['AGENT..........DISCH', S.agt.A],
            ['MASTER SW........OFF', !V('apum')],
          ]
        : [
            [`THR LEVER ${n}.....IDLE`, V('thr' + n) <= 1],
            [`ENG MASTER ${n}.....OFF`, !V('mst' + n)],
            [`ENG ${n} FIRE P/B..PUSH`, S.fpb[n]],
            ['AGENT 1........DISCH', S.agt[n + '1']],
            ...(S.hard ? [['AGENT 2........DISCH', S.agt[n + '2']]] : []),
          ],
  });
});
AL.push(
  {
    id: 'cfg',
    lv: 'w',
    t: 'CONFIG',
    on: () =>
      S.cfgT > 0 ||
      (!air() && !S.ldg && bothRun() && Math.max(V('thr1'), V('thr2')) >= 4 && (cfgBad().length || V('park'))),
    act: () =>
      cfgBad()
        .concat(V('park') && !S.cfgT ? ['PARK BRK ON'] : [])
        .map((t) => [t, 0, RD0]),
  },
  {
    id: 'lg',
    lv: 'w',
    t: 'L/G GEAR NOT DOWN',
    on: () => S.fl.on === 'ld' && air() && S.fl.alt < 750 && S.gr < 1,
    act: () => [['L/G LEVER.......DOWN', V('gear')]],
  },
);
const RD0 = '#ff3b30';
[1, 2].forEach((n) =>
  AL.push(
    {
      id: 'gen' + n,
      lv: 'c',
      t: `ELEC GEN ${n} OFF`,
      sd: 'ELEC',
      on: () => gndRun() && !V('gen' + n),
      act: () => [[`GEN ${n}...........ON`, V('gen' + n)]],
    },
    {
      id: 'pk' + n,
      lv: 'c',
      t: `AIR PACK ${n} OFF`,
      sd: 'BLEED',
      on: () => gndRun() && !V('pk' + n),
      act: () => [[`PACK ${n}..........ON`, V('pk' + n)]],
    },
    {
      id: 'ir' + n,
      lv: 'c',
      t: `NAV IR ${n} FAULT`,
      on: () => gndRun() && !V('ir' + n),
      act: () => [['ATT HDG SWTG..AS RQRD', 0]],
    },
  ),
);
AL.push(
  ...[1, 2].map((n) => ({
    id: 'idg' + n,
    lv: 'c',
    t: `ELEC IDG ${n} DISCONNECTED`,
    sd: 'ELEC',
    on: () => S.idg[n],
    act: () => [],
  })),
  ...[1, 2].map((n) => ({
    id: 'loop' + n,
    lv: 'c',
    t: `ENG ${n} FIRE LOOP ${n === 1 ? 'A' : 'B'} FAULT`,
    on: () => gndRun() && cut('loop' + n),
    act: () => [],
  })),
  ...[1, 2, 3].map((n) => ({
    id: 'adr' + n,
    lv: 'c',
    t: `NAV ADR ${n} FAULT`,
    on: () => gndRun() && !V('adr' + n),
    act: () => [['AIR DATA SWTG..AS RQRD', 0]],
  })),
  ...[1, 2].map((n) => ({
    id: 'bl' + n,
    lv: 'c',
    t: `AIR ENG ${n} BLEED OFF`,
    sd: 'BLEED',
    on: () => gndRun() && !V('bl' + n),
    act: () => [[`ENG ${n} BLEED.......ON`, 0]],
  })),
  {
    id: 'hg',
    lv: 'c',
    t: 'HYD G ENG 1 PUMP LO PR',
    sd: 'HYD',
    on: () => gndRun() && !V('hg'),
    act: () => [['G ENG 1 PUMP.......ON', V('hg')]],
  },
  {
    id: 'hy',
    lv: 'c',
    t: 'HYD Y ENG 2 PUMP LO PR',
    sd: 'HYD',
    on: () => gndRun() && !V('hy'),
    act: () => [['Y ENG 2 PUMP.......ON', V('hy')]],
  },
  {
    id: 'hb',
    lv: 'c',
    t: 'HYD B ELEC PUMP LO PR',
    sd: 'HYD',
    on: () => gndRun() && !V('hb'),
    act: () => [['B ELEC PUMP......AUTO', V('hb')]],
  },
  {
    id: 'fl',
    lv: 'c',
    t: 'FUEL L TK PUMP 1+2 LO PR',
    sd: 'FUEL',
    on: () => gndRun() && !V('fl1') && !V('fl2'),
    act: () => [['L TK PUMPS.........ON', 0]],
  },
  {
    id: 'fr',
    lv: 'c',
    t: 'FUEL R TK PUMP 1+2 LO PR',
    sd: 'FUEL',
    on: () => gndRun() && !V('fr1') && !V('fr2'),
    act: () => [['R TK PUMPS.........ON', 0]],
  },
  ...['elac1', 'elac2', 'sec1', 'sec2', 'sec3', 'fac1', 'fac2'].map((k) => ({
    id: k,
    lv: 'c',
    t: `${/fac/.test(k) ? 'AUTO FLT' : 'F/CTL'} ${k.slice(0, -1).toUpperCase()} ${k.slice(-1)} FAULT`,
    sd: 'F/CTL',
    on: () => gndRun() && (!V(k) || cut(k)),
    act: () => [[k.toUpperCase() + '........OFF THEN ON', 0]],
  })),
  {
    id: 'cb',
    lv: 'c',
    t: 'C/B TRIPPED OVHD PNL',
    on: () => bothRun() && Object.values(C).some((c) => c.mon && c.p === 'aft' && V(c.id)),
    act: () => [],
  },
  ...['J-M', 'N-R', 'S-V', 'W-Z'].map((r, i) => ({
    id: 'cbr' + i,
    lv: 'c',
    t: 'C/B TRIPPED REAR PNL ' + r,
    on: () =>
      bothRun() && P.rear.mods[i].rows.split('').some((q) => P.rear.cs.some((c) => c.mon && c.id[2] === q && V(c.id))),
    act: () => [],
  })),
);
const acts = (k) => AL.find((a) => a.id === k);
function alertStep(dt) {
  let ch = false;
  if (S.cfgT > 0) S.cfgT -= dt;
  if (S.rclT > 0) S.rclT -= dt;
  for (const n in S.fx)
    if ((S.fx[n] -= dt) <= 0) {
      delete S.fx[n];
      S.fire[n] = 0;
      note('불이 꺼졌습니다. 빨간 FIRE 등이 사라졌는지 확인하세요.');
      ch = true;
    }
  const on = Q.pwr();
  for (const a of AL) {
    const o = on && !!a.on(),
      e = S.al2[a.id];
    if (o && !e) {
      S.al2[a.id] = { lv: a.lv, ack: 0, clr: 0 };
      ch = true;
      if (S.sup[a.id]) continue;
      if (a.lv === 'w') S.mw = 1;
      else {
        S.mc = 1;
        snd('sc');
      }
    } else if (!o && e) {
      delete S.al2[a.id];
      ch = true;
    }
  }
  const L = Object.values(S.al2);
  if (!L.some((e) => e.lv === 'w' && !e.ack)) S.mw = 0;
  if (!L.some((e) => e.lv === 'c' && !e.ack)) S.mc = 0;
  return ch;
}
/* 계속 울려야 하는 경보: 연속음(crc), 비상탈출 경적(evac) */
const ringing = () =>
  Q.pwr() && (Object.keys(S.ft).length || Object.values(S.al2).some((e) => e.lv === 'w' && !e.ack))
    ? 'crc'
    : V('evac') && !S.hornOff && Q.pwr()
      ? 'evac'
      : '';
/* 조종면: 페달과 스틱은 늘 움직이지만 조종면은 유압이 있어야 따라온다 */
const hydOn = () => {
  const h = Q.hyd();
  return !!(h.g || h.b || h.y);
};
/* 정비용 LEAK 밸브를 닫으면 그 계통의 유압이 조종면까지 가지 않는다 */
const surfHyd = () => {
  const h = Q.hyd();
  return { g: h.g && V('leakG'), b: h.b && V('leakB'), y: h.y && V('leakY') };
};
const nws = () => (hydOn() && V('askid') && !V('pdiscL') && !V('pdiscR') ? 6 * (S.rudA || 0) : 0);
function setRud(x) {
  S.rud = Math.max(-1, Math.min(1, x));
  if (Math.abs(S.rud) > 0.8) S.fct = 20;
}
function surfStep(dt) {
  const go = (k, t, r) => {
    const o = S[k] || 0,
      d = t - o;
    if (Math.abs(d) < 1e-3) {
      S[k] = t;
      return o !== t;
    }
    S[k] = o + Math.sign(d) * Math.min(Math.abs(d), r * dt);
    return true;
  };
  const st = V('stickL') || V('stickR'),
    h = Object.values(surfHyd()).some(Boolean),
    sx = S.stk[0] || (st === 3 ? -1 : st === 4 ? 1 : 0),
    sy = S.stk[1] || (st === 1 ? -1 : st === 2 ? 1 : 0);
  if (st || sx || sy) S.fct = 20;
  if (S.fct > 0) S.fct -= dt;
  const hd = S.hand.join();
  let m = go('rudA', S.rud || S.hand[2], 2.4);
  if (hd !== S.hd0) m = true;
  S.hd0 = hd;
  // 러더 트림: 노브를 돌려 잡고 있는 동안 모터가 천천히 움직인다. RESET은 0까지 스스로 돌아간다
  const k = V('rtk') - 1,
    rt0 = S.v.rt || 0;
  if (k) S.rtz = 0;
  if (Q.pwr() && k) S.v.rt = Math.max(-20, Math.min(20, rt0 + k * dt));
  else if (Q.pwr() && S.rtz) {
    S.v.rt = Math.abs(rt0) <= 1.5 * dt ? 0 : rt0 - Math.sign(rt0) * 1.5 * dt;
    if (!S.v.rt) S.rtz = 0;
  }
  S.rtm = +((S.v.rt || 0) !== rt0);
  if (S.rtm) m = true;
  if (h) {
    m = go('rudS', Math.max(-1, Math.min(1, (S.rudA || 0) + S.cmd[2] + (S.v.rt || 0) / 20)), 2) || m;
    m = go('ail', sx || S.cmd[0], 3) || m;
    m = go('ele', sy || S.cmd[1], 3) || m;
    const f = S.fc || (S.fc = {});
    if (S.ail < -0.9) f.al = 1;
    if (S.ail > 0.9) f.ar = 1;
    if (S.ele < -0.9) f.ed = 1;
    if (S.ele > 0.9) f.eu = 1;
    if (S.rudS < -0.93) f.l = 1;
    if (S.rudS > 0.93) f.r = 1;
    if (f.l && f.r && Math.abs(S.rudS) < 0.05) f.c = 1;
  }
  return m;
}
/* 무전 주파수. 바깥 링(big)은 정수 자리, 안쪽은 0.025씩. 끝에 닿으면 처음으로 돈다 */
const FQ = {
  121.5: '비상 주파수',
  121.975: '김포 허가 전달',
  130.875: '김포 계류장 관제',
  121.9: '김포 지상 관제',
  118.1: '김포 관제탑',
  125.15: '서울 출발 관제',
  126.175: '인천 관제소(군산, 낮은 고도)',
  132.15: '인천 관제소(군산, 높은 고도)',
  123.725: '인천 관제소(광주, 높은 고도)',
  124.525: '인천 관제소(제주 북쪽)',
  121.2: '제주 접근 관제',
  118.55: '제주 관제탑',
  121.675: '제주 지상 관제',
};
const wrap = (v, n) => ((v % n) + n) % n;
function tune(s, big, n) {
  const t = S.rf[s],
    [m, k] = t.b.split('.').map(Number),
    M = big ? 118 + wrap(m - 118 + n, 19) : m,
    K = big ? k : wrap(k + n * 25, 1000);
  t.b = `${M}.${String(K).padStart(3, '0')}`;
  S.v['rfq' + s] += n;
}
/* 목표까지 가까운 쪽으로 몇 칸인가: [정수 자리, 소수 자리] */
function tuneWay(s, to) {
  const near = (d, n) => ((d = wrap(d, n)), d > n / 2 ? d - n : d),
    [m, k] = S.rf[s].b.split('.').map(Number),
    [M, K] = to.split('.').map(Number);
  return [near(M - m, 19), near((K - k) / 25, 40)];
}
/* 객실 여압과 온도. 값은 어림이다 */
const psi = (h) => 14.7 * Math.pow(1 - 6.8756e-6 * h, 5.2559);
const fltAlt = () => Math.max(0, S.fl.alt || 0) + 75;
const ldgElev = () => (V('ldgelev') > 0.4 ? Math.round(((V('ldgelev') - 0.4) / 9.6) * 160 - 20) * 100 : 75);
function cabin(dt) {
  const al = fltAlt(),
    pk = Q.pack(1) || Q.pack(2),
    o = S.cz,
    lim = al + 50;
  let t, r;
  if (V('ditch')) ((t = o), (r = 0));
  else if (!air() && V('pmode')) ((t = al), (r = 1500));
  else if (!pk || (V('ramair') && psi(o) - psi(al) < 1)) ((t = al), (r = 2000));
  else if (!V('pmode')) {
    const k = V('manvs') - 1;
    t = k < 0 ? -1000 : k > 0 ? al : o;
    r = 700;
  } else ((t = Math.min(al, ldgElev() + Math.max(0, al - ldgElev()) * 0.2)), (r = 500));
  S.cz = Math.min(lim, o + Math.sign(t - o) * Math.min(Math.abs(t - o), (r / 60) * dt));
  S.cvs = dt > 0 ? Math.round(((S.cz - o) / dt) * 6) * 10 : 0;
  const w = [V('tck'), V('tfw'), V('taf')].map((v) => 18 + v * 1.2),
    lo = Math.min(...w);
  S.tz = S.tz.map((v, i) => {
    const g = i === 3 ? (V('cghot') && V('cgiso') ? 5 + V('cgtemp') * 2 : 8) : !pk ? 27 : V('hotair') ? w[i] : lo;
    return v + Math.sign(g - v) * Math.min(Math.abs(g - v), 0.12 * dt);
  });
}
const THRN = [70, 19.4, 50, 85, 88, 95];
const thrN1 = (n) => {
  const p = V('thr' + n);
  return V('athr') && air() && p === 3 && S.fl.thr != null ? S.fl.thr : p === 1 && air() ? 28 : THRN[p];
};
function step(dt0) {
  const dt = dt0 * sim.speed,
    a = S.apu;
  let busy = false;
  S.clock += dt0;
  if (S.chr != null) S.chr += dt;
  if (S.ckr) S.ck += dt;
  S.et = V('cket') === 2 ? 0 : (S.et || 0) + (V('cket') ? 0 : dt);
  for (const k in S.ft) if ((S.ft[k] -= dt0) <= 0) (delete S.ft[k], (busy = true));
  if (S.cst > 0) {
    S.cst -= dt0;
    busy = true;
  }
  if (S.egt > 0) {
    S.egt -= dt0;
    busy = true;
  }
  // 날다가 교류 버스를 모두 잃으면 RAT가 스스로 나온다
  if (!S.rat && air() && S.fl.ias > 100 && !Q.ac()) S.rat = S.eg = 1;
  // 화장실: 안전벨트 표시등이 꺼져 있을 때 누군가 가끔 들어간다
  const wc = +(!V('seatb') && Q.pwr() && S.clock % 200 > 130);
  if (wc !== S.wc) ((S.wc = wc), (busy = true));
  cabin(dt0);
  if (V('evac')) busy = true;
  if (alertStep(dt0)) busy = true;
  if (S.fmsGo) {
    const k = S.fmsGo;
    S.fms[k] = Math.min(6, S.fms[k] + dt0 * 5);
    if (S.fms[k] >= 6) S.fmsGo = '';
    busy = true;
  }
  const gt = V('gear'),
    g0 = S.gr;
  if (S.gr !== gt && hydOn()) S.gr = gt ? Math.min(1, S.gr + dt0 / 9) : Math.max(0, S.gr - dt0 / 9);
  if (S.gr !== g0) busy = true;
  // ADIRS 정렬: 실제로는 수 분, 여기서는 압축
  for (const n of [1, 2, 3])
    if (V('ir' + n) === 1 && S.al[n] > 0 && S.al[n] < 1 && Q.pwr()) {
      S.al[n] = Math.min(1, S.al[n] + dt / 160);
      busy = true;
    }
  // APU
  if (!V('apum') || !Q.pwr() || S.fpb.A) {
    if (a.avail && Q.pwr() && V('apubl')) a.cool = 60;
    a.on = 0;
    a.avail = 0;
    if (a.cool > 0) a.cool -= dt;
    else if (a.n > 0) a.n = Math.max(0, a.n - dt * 5);
    if (a.n > 0) busy = true;
    a.egt += ((a.n > 5 ? 200 : 15) - a.egt) * Math.min(1, dt * 0.04);
  } else if (a.on) {
    a.t += dt;
    if (a.t > 3 && a.n < 100) {
      a.n = Math.min(100, a.n + dt * (a.n < 20 ? 1.6 : a.n < 55 ? 2.4 : 3.4));
      busy = true;
    }
    const tg = a.n < 8 ? 15 : a.n < 90 ? 620 : 380;
    a.egt += (tg - a.egt) * Math.min(1, dt * 0.09);
    if (a.n >= 99.5 && !a.avail) {
      a.avail = 1;
      a.on = 0;
    }
  } else if (a.avail) a.egt += (380 - a.egt) * Math.min(1, dt * 0.09);
  // 두 번째 ENG MASTER를 켜는 순간 PTU 자체 시험이 잠깐 돈다(8초는 사용자 녹음의 길이에 맞춘 어림)
  const two = V('mst1') && V('mst2') ? 1 : 0;
  if (two && S.two === 0 && !air() && S.eng[1].n2 > 50 !== S.eng[2].n2 > 50) S.ptuT = clk() + 8000;
  S.two = two;
  // 엔진
  for (const n of [1, 2]) {
    const e = S.eng[n],
      m = V('mst' + n),
      md = V('mode'),
      man = V('man' + n),
      L = sim.log[n] || (sim.log[n] = {});
    const was = e.n2,
      run0 = e.run;
    S.fu[n] += (e.ff / 3600) * dt0;
    if (!m || S.fpb[n] || cut('lpv' + n)) {
      e.fuel = e.ign = 0;
    }
    const crank =
      Q.pwr() && Q.bleed(n) && e.n2 < 50 && !cut('fadec' + n) && ((md === 2 && (m || man)) || (md === 0 && man));
    e.sv = crank ? 1 : 0;
    if (crank && m && md === 2) {
      if (man) {
        e.ign = 1;
        if (e.n2 > 15) e.fuel = 1;
      } else {
        if (e.n2 >= 16 && !cut('ign')) e.ign = 1;
        if (e.n2 >= 22 && e.ign) e.fuel = 1;
      }
    }
    if (e.fuel && e.n2 >= 50) e.ign = 0;
    // 아이들을 넘는 추력: 레버 자리(또는 자동추력)가 정한 N1을 따라간다
    const tn = e.run ? thrN1(n) : 0;
    if (e.run && m && !S.fpb[n] && e.fuel && (tn > 19.5 || e.n1 > 19.6)) {
      const d = tn - e.n1,
        o = e.n1;
      e.n1 += Math.sign(d) * Math.min(Math.abs(d), (e.n1 < 40 ? 6 : 14) * dt0);
      e.n2 = 60.2 + Math.max(0, e.n1 - 19.4) * 0.47;
      e.egt += (422 + Math.max(0, e.n1 - 30) * 5.6 - e.egt) * Math.min(1, dt0 * 0.5);
      e.ff = 305 + Math.pow(Math.max(0, e.n1 - 19.4) / 75, 2) * 4300;
      // 높이 오를수록 공기가 옅어 연료도 덜 쓴다(어림)
      if (air()) e.ff *= Math.pow(atm(fltAlt()).d, 0.75);
      if (Math.abs(o - e.n1) > 1e-3) busy = true;
      continue;
    }
    if (e.fuel) e.n2 += (e.n2 < 55 ? 1.05 + e.n2 * 0.012 : (60.2 - e.n2) * 0.25) * dt;
    else if (e.sv) e.n2 += Math.max(0, 27 - e.n2) * 0.075 * dt;
    else e.n2 = Math.max(0, e.n2 - Math.max(0.35, e.n2 * 0.05) * dt);
    if (e.fuel) e.n2 = Math.min(e.n2, 60.2);
    const x = Math.max(0, (e.n2 - 18) / 42.2);
    const n1t = e.fuel || e.n2 > 20 ? 19.4 * Math.pow(x, 1.25) : 0;
    e.n1 += (n1t - e.n1) * Math.min(1, dt * 0.8);
    const et = !e.fuel
      ? e.n2 > 5
        ? Math.min(e.egt, 150)
        : 15
      : e.n2 < 50
        ? 180 + (e.n2 - 20) * 13
        : 570 - (e.n2 - 50) * 14.5;
    e.egt += (et - e.egt) * Math.min(1, dt * (e.fuel ? 0.35 : 0.05));
    const ft = e.fuel ? 110 + x * 195 : 0;
    e.ff += (ft - e.ff) * Math.min(1, dt * 0.8);
    if (Math.abs(e.n2 - was) > 1e-4 || Math.abs(et - e.egt) > 1) busy = true;
    if (e.sv) L.sv = 1;
    if (e.ign) L.ign = 1;
    if (e.fuel) L.fuel = 1;
    if (e.fuel && e.egt > 200 && e.n1 > 2) L.egt = 1;
    if (e.fuel && e.n2 >= 50) L.cut = 1;
    e.run = e.fuel && e.n2 > 59;
    if (e.run && !run0) e.av = clk() + 10000; // 시동이 끝나면 E/WD에 AVAIL
    if (e.run) L.idle = 1;
    if (e.run) L.done = 1;
  }
  if (typeof flStep === 'function' && flStep(dt0)) busy = true;
  if (S.v.rt === undefined) S.v.rt = 0.3;
  return busy;
}
/* 버튼 위아래 글자의 점등: 0 꺼짐, 1 켜짐 */
function lights(c) {
  if (!Q.pwr()) return id1(c.id) ? [0, 0] : [0, 0];
  if (V('annlt') === 2) return [1, 1];
  const v = V(c.id),
    id = c.id;
  if (id === 'ext') return [!v, v];
  if (id === 'apus') return [S.apu.avail, S.apu.on];
  if (id === 'xfeed') return [v, v];
  if (/^fire/.test(id)) {
    const k = S.ft[id[4]] || S.fire[id[4]] ? 1 : 0;
    return [k, k];
  }
  if (/^cs[fa]$/.test(id)) return S.cst > 0 ? [1, 1] : [0, 0];
  if (id === 'evac') return [v && ((performance.now() / 400) | 0) % 2, v];
  if (/^ag/.test(id)) {
    const k = S.ft[id[2]] ? 1 : 0,
      n = id.slice(2);
    return [k || (S.fpb[n[0]] && !S.agt[n]) ? 1 : 0, k || S.agt[n] ? 1 : 0];
  }
  if (c.t === 'pb' && AL.some((a) => a.id === id && !/^cb/.test(a.id)) && cut(id)) return [1, !v];
  if (/^idg/.test(id)) return [S.idg[id[3]] ? 1 : 0, 0];
  if (/^gen\d$/.test(id)) return [v && !Q.gen(+id[3]) ? 1 : 0, !v];
  if (id === 'hg' || id === 'hy') return [0, !v];
  if (/^mw/.test(id)) {
    const k = (Object.keys(S.ft).length || S.mw) && ((performance.now() / 300) | 0) % 2;
    return [k, k];
  }
  if (/^mc[LR]/.test(id)) return [S.mc, S.mc];
  if (/^ab/.test(id)) return [v && S.abk ? 1 : 0, v];
  if (c.k === 'off') return [0, !v];
  if (c.k === 'on') return [0, v];
  return [0, 0];
}
const id1 = () => 0;
const FAINT = 'rgba(255,255,255,.10)';
function lcol(c, i) {
  const t = c.lg[i];
  if (c.red || t === 'SMOKE' || t === 'FIRE') return '#ff4a3d';
  if (c.amb || t === 'FAULT' || t === 'DISCH' || t === 'HOT') return '#ffab2e';
  if (t === 'AVAIL' || t === 'OPEN' || t === 'DECEL') return '#4fe06a';
  if (t === 'ON') return '#6ccbff';
  return '#ffffff';
}
