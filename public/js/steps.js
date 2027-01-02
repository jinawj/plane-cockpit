/* 시동 절차. do: [조작장치, 목표값] / press: 누르는 버튼 / chk: 눈으로 확인만 하는 단계 */
'use strict';
let order = [1, 2],
  late = 1, // 1이면 1번만 켜고 활주하다가 활주로 가까이에서 2번을 켠다(기본)
  via = 0; // 1이면 순항에서 그대로 이어 온 착륙
const PH0 = ['전원 넣기', '조종석 준비', '시동 직전', '엔진 시동', '시동 후'];
const fill = (p) => {
  S.page = p;
  mcduKey('lsL0');
};
const bleedOff = (ph) => ({
  ph,
  t: 'APU BLEED',
  a: 'OFF',
  do: [['apubl', 0]],
  v: 1,
  d: '이제 엔진이 직접 공기를 만듭니다. APU 배기가스가 객실로 들어오는 것도 막습니다.',
});
const apuOff = (ph) => ({
  ph,
  t: 'APU MASTER SW',
  a: 'OFF',
  do: [['apum', 0]],
  v: 1,
  d: '엔진 발전기가 전기를 맡으므로 APU를 끕니다. 공기를 쓰고 있었다면 60초 식힌 뒤 멈춥니다.',
});
const engStep = (n, first, ph = 3) => ({
  ph,
  t: `ENG MASTER ${n}`,
  a: 'ON',
  do: [['mst' + n, 1]],
  watch: ['ewd', 'sd'],
  need: () => S.eng[n].run,
  radio: [[ME, `Starting engine ${n === 1 ? 'one' : 'two'}.`, `${n}번 엔진을 켭니다.`, '']],
  co: [[MATE, `Engine ${n === 1 ? 'one' : 'two'} stable.`, `${n}번 엔진이 안정됐습니다.`]],
  v: 1,
  d: first
    ? `${n}번 엔진 마스터를 올리면 나머지는 FADEC(엔진 컴퓨터)이 합니다. 조종사는 아래 순서대로 숫자가 움직이는지 지켜봅니다. 연료가 들어간 뒤 최대 15초 안에 EGT와 N1이 올라야 합니다.`
    : `첫 엔진이 안정되면 같은 방법으로 ${n}번을 켭니다. 이때 PTU 자체 시험이 이루어집니다.`,
  live: () => {
    const L = sim.log[n] || {};
    return [
      ['스타터 밸브가 열리고 N2 상승', L.sv],
      ['N2 16%: 점화(IGN A 표시)', L.ign],
      ['N2 22%: 연료 공급(FF 상승)', L.fuel],
      ['EGT와 N1 상승', L.egt],
      ['N2 50%: 스타터 차단', L.cut],
      ['N2 약 60%: 아이들 안정', L.idle],
    ];
  },
});
const mk = () => {
  const [a, b] = order;
  return [
    {
      ph: 0,
      t: 'ENG MASTER 1·2, MODE',
      a: 'OFF, NORM 확인',
      chk: ['mst1', 'mode', 'mst2'],
      v: 1,
      d: '전기를 넣는 순간 엔진이 반응하지 않도록 페데스탈부터 봅니다. 마스터 두 개는 OFF, 가운데 선택기는 NORM이어야 합니다.',
    },
    {
      ph: 0,
      t: 'THR, FLAPS, PARK BRK',
      a: 'IDLE, 0, ON 확인',
      chk: ['thr1', 'thr2', 'flap', 'park'],
      v: 1,
      d: '추력 레버는 IDLE, 플랩은 0, 주차 브레이크는 ON입니다. 유압이 들어올 때 비행기나 플랩이 갑자기 움직이지 않게 하려는 확인입니다.',
    },
    {
      ph: 0,
      t: 'RADAR, WIPER',
      a: 'OFF 확인',
      chk: ['wxsys', 'wipL', 'wipR'],
      v: 1,
      d: '기상 레이더와 와이퍼가 꺼져 있는지 봅니다. 전기가 들어오자마자 레이더가 전파를 쏘거나 마른 유리를 와이퍼가 긁지 않게 하려는 것입니다.',
    },
    {
      ph: 0,
      t: 'BAT 1 + 2',
      a: 'AUTO',
      do: [
        ['bat1', 1],
        ['bat2', 1],
      ],
      v: 1,
      d: '깜깜한 조종석의 첫 스위치입니다. 배터리만으로는 일부 장비만 살아나고 큰 화면은 아직 꺼져 있습니다.',
    },
    {
      ph: 0,
      t: 'EXT PWR',
      a: 'ON',
      do: [['ext', 1]],
      v: 1,
      d: '초록 AVAIL이 보이면 눌러 지상 전원을 받습니다. 모든 화면이 켜집니다. 실제로는 경고 컴퓨터가 깨어날 때까지 50초쯤 기다립니다.',
    },
    {
      ph: 0,
      t: 'APU FIRE TEST',
      a: '누르기',
      press: 'ftA',
      need: () => S.tested && S.tested.A,
      v: 1,
      d: 'APU를 켜기 전에 불이 났을 때 알아챌 수 있는지부터 시험합니다. FIRE가 빨갛게, SQUIB와 DISCH가 함께 켜져야 합니다.',
    },
    {
      ph: 0,
      t: 'ADIRS 1, 2, 3',
      a: 'NAV',
      do: [
        ['ir1', 1],
        ['ir2', 1],
        ['ir3', 1],
      ],
      v: 1,
      d: '위치와 방위를 찾는 정렬을 시작합니다. 시간이 걸리므로 일찍 켭니다. 정렬되는 동안 비행기를 움직이면 안 됩니다. ECAM에 IRS IN ALIGN이 뜹니다.',
    },
    {
      ph: 0,
      t: 'APU MASTER SW',
      a: 'ON',
      do: [['apum', 1]],
      v: 1,
      d: '꼬리의 작은 엔진인 APU를 켤 준비입니다. 공기 흡입구가 열리고 아래쪽 ECAM에 APU 화면이 뜹니다.',
    },
    {
      ph: 0,
      t: 'APU START',
      a: 'ON',
      press: 'apus',
      watch: ['sd'],
      need: () => S.apu.avail,
      v: 1,
      d: 'MASTER를 켜고 3초쯤 뒤에 누릅니다. 회전수가 올라 초록 AVAIL이 뜰 때까지 기다립니다. 실제로는 1분 정도 걸립니다.',
      live: () => [
        ['공기 흡입구가 열리고 회전 시작', S.apu.n > 1],
        ['55%: 스타터 분리', S.apu.n >= 55],
        ['95%: 공기와 전기를 줄 수 있음', S.apu.n >= 95],
        ['AVAIL 켜짐', S.apu.avail],
      ],
    },
    {
      ph: 1,
      t: 'CREW SUPPLY',
      a: 'ON',
      do: [['crewoxy', 1]],
      v: 1,
      d: '조종사 산소를 엽니다. 흰 OFF 등이 꺼지면 됩니다.',
    },
    {
      ph: 1,
      t: 'NAV & LOGO, STROBE',
      a: '1 또는 2, AUTO',
      do: [
        ['navl', 2],
        ['strobe', 1],
      ],
      v: 1,
      d: '위치등을 켜서 비행기에 전원이 들어와 있다고 알리고, 섬광등은 AUTO로 둡니다.',
    },
    {
      ph: 1,
      t: 'SIGNS',
      a: 'ON, AUTO, ARM',
      do: [
        ['seatb', 1],
        ['nosmk', 1],
        ['emexit', 1],
      ],
      v: 1,
      d: '좌석벨트 ON, 금연 AUTO, 비상구 조명 ARM입니다. 실제로는 급유가 끝난 뒤에 좌석벨트 표시를 켭니다.',
    },
    {
      ph: 1,
      t: 'FUEL PUMPS',
      a: '모두 ON',
      do: ['fl1', 'fl2', 'fc1', 'fmode', 'fc2', 'fr1', 'fr2'].filter((x) => x !== 'fmode').map((x) => [x, 1]),
      v: 1,
      d: '여섯 개를 모두 눌러 흰 OFF 등을 끕니다. 엔진까지 연료를 밀어 줄 준비입니다.',
    },
    {
      ph: 1,
      t: 'ENG FIRE TEST 1·2',
      a: '누르기',
      pressAll: ['ft1', 'ft2'],
      need: () => S.tested && S.tested[1] && S.tested[2],
      v: 1,
      d: '엔진마다 한 번씩, 실제로는 5초 이상 누릅니다. APU 때와 같은 등이 모두 켜져야 합니다.',
    },
    {
      ph: 1,
      t: 'MCDU INIT',
      a: '김포 → 제주 입력',
      tg: ['Lpg3', 'LlsL0', 'mcduL'],
      auto: () => fill('INIT'),
      need: () => fmsOK('INIT'),
      d: '비행관리컴퓨터에 오늘의 비행을 알려 줍니다. INIT 키를 누르고 화면 왼쪽 첫째 줄 키를 누르면 출발지, 도착지, 편명, 순항고도가 저절로 들어갑니다. 실제로는 글자를 하나씩 칩니다.',
      live: () => [
        ['INIT 페이지 열기', S.page === 'INIT' || fmsOK('INIT')],
        ['줄 선택 키를 눌러 채우기', fmsOK('INIT')],
      ],
    },
    {
      ph: 1,
      t: 'MCDU F-PLN',
      a: '경로 입력',
      tg: ['Lpg5', 'LlsL0', 'mcduL'],
      auto: () => fill('FPLN'),
      need: () => fmsOK('FPLN'),
      d: '김포 32R에서 떠서 출발 절차 BULTI 2T를 지나 항로 Y711을 따라 제주 07로 내리는 길입니다. 활주로 방향으로 곧장 가다가 왼쪽으로 돌아 남쪽으로 갑니다. BULTI 같은 다섯 글자와 TD040 같은 이름은 하늘에 정해 둔 지점입니다. 입력하면 ND에 초록 선이 그려집니다.',
      live: () => [
        ['F-PLN 페이지 열기', S.page === 'FPLN' || fmsOK('FPLN')],
        ['줄 선택 키를 눌러 채우기', fmsOK('FPLN')],
      ],
    },
    {
      ph: 1,
      t: 'MCDU PERF',
      a: '이륙 속도 입력',
      tg: ['Lpg2', 'LlsL0', 'mcduL'],
      auto: () => fill('PERF'),
      need: () => fmsOK('PERF'),
      d: 'V1, VR, V2 세 속도를 넣습니다. 이륙할 때 “브이 원, 로테이트”라고 부르는 바로 그 값입니다. 무게와 날씨로 매번 계산하며, 여기 값은 예시입니다.',
      live: () => [
        ['PERF 페이지 열기', S.page === 'PERF' || fmsOK('PERF')],
        ['줄 선택 키를 눌러 채우기', fmsOK('PERF')],
      ],
    },
    {
      ph: 1,
      t: 'BARO REF',
      a: '1013 확인',
      chk: ['baroL', 'baroR', 'isbaro'],
      radio: [
        [
          ATIS,
          'Gimpo International Airport, information Bravo. Wind three three zero degrees, eight knots. Visibility one zero kilometers or more. Q N H one zero one three. Departure runway three two right.',
          '김포국제공항 정보 B. 바람 330도에서 8노트, 시정 10킬로미터 이상, 기압 1013, 출발 활주로 32R.',
          '공항의 날씨와 쓰는 활주로를 녹음해 되풀이해 들려주는 방송입니다. 새로 바뀔 때마다 글자가 하나씩 넘어갑니다. 값은 예시입니다.',
        ],
      ],
      co: [
        [ME, 'Q N H one zero one three, set.', '기압 1013 맞췄습니다.'],
        [MATE, 'Cross checked.', '두 값을 견줘 확인했습니다.'],
      ],
      v: 1,
      d: '기장석, 부기장석, 예비 고도계의 기압값을 공항의 기압(QNH)에 맞춥니다. 값이 틀리면 높이가 틀리게 나오므로 두 사람이 따로 보고 서로 견줍니다. 1013은 예시입니다.',
    },
    {
      ph: 1,
      t: 'FD 1 + 2',
      a: 'ON',
      ...put({ fdL: 1, fdR: 1 }),
      v: 1,
      d: '비행 지시(Flight Director)를 켭니다. 이륙할 때 PFD에 나오는 초록 막대를 따라가면 기수를 얼마나 들고 어느 쪽으로 돌지 알 수 있습니다.',
    },
    clearance,
    {
      ph: 1,
      t: 'SQUAWK',
      a: '2417',
      tg: ['sq2', 'sq4', 'sq1', 'sq7', 'squawk'],
      auto: () => (S.sq = '2417'),
      need: () => S.sq === '2417',
      d: '허가받을 때 들은 번호를 응답기에 차례로 누릅니다. 틀리면 CLR을 누르고 다시 하세요. 번호는 한 자리씩 읽습니다.',
    },
    {
      ph: 1,
      t: 'FCU ALT',
      a: '5000',
      ...put({ falt: 4 }),
      co: CO.set('Altitude five thousand', '고도 5,000피트'),
      v: 1,
      d: '허가받은 고도 5,000 ft를 FCU에 맞춥니다. 자동조종은 이 고도에서 저절로 수평비행으로 바꿉니다. 한 사람이 돌리고 다른 사람이 숫자를 다시 봅니다.',
    },
    {
      ph: 1,
      t: 'T.O BRIEFING',
      a: '이륙 계획 말로 맞추기',
      out: 1,
      radio: [
        [
          ME,
          'Takeoff briefing. Runway three two right, BULTI two tango departure, initial climb five thousand feet.',
          '이륙 브리핑입니다. 활주로 32R, BULTI 2T 출발 절차, 처음에는 5,000피트까지 올라갑니다.',
          '엔진을 켜기 전에, 오늘 어떻게 이륙할지 두 사람이 같은 그림을 그립니다.',
        ],
        [
          ME,
          'Flaps one, flex five zero. V one, one three five. V R, one three eight. V two, one four two.',
          '플랩 1, FLX 50도. V1 135, VR 138, V2 142.',
          '부기장은 MCDU와 PFD의 숫자가 같은지 보면서 듣습니다.',
        ],
        [
          ME,
          'Any failure before V one, I will call stop. After V one, we continue the takeoff.',
          'V1 전에 고장이 나면 제가 스톱이라고 말하고 멈춥니다. V1을 넘으면 이륙을 계속합니다.',
          '',
        ],
        [MATE, 'Checked. No questions.', '확인했습니다. 질문 없습니다.', ''],
      ],
      d: '정해진 문장은 없고 회사마다 순서가 다릅니다. 숫자와 말은 예시입니다.',
    },
    CL(
      1,
      'COCKPIT PREPARATION',
      '조종석 준비가 끝났는지 둘이 확인합니다. 바퀴의 안전핀과 센서 덮개는 지상 점검 때 빼 둔 것을 확인하고 답합니다.',
      [
        ['Gear pins and covers', '바퀴 안전핀과 덮개', 'Removed.', '치웠습니다.'],
        ['Fuel quantity', '연료량', 'Checked.', '확인했습니다.', ['ewd']],
        ['Seat belts', '좌석벨트 표시', 'On.', '켰습니다.', ['seatb'], () => V('seatb')],
        ['ADIRS', '위치·자세 장치', 'Nav.', 'NAV입니다.', ['ir1', 'ir2', 'ir3'], () => ALL({ ir1: 1, ir2: 1, ir3: 1 })],
        ['Baro reference', '기압값', 'One zero one three, set.', '1013으로 맞췄습니다.', ['baroL', 'baroR'], baroOK],
      ],
    ),
    {
      ph: 2,
      t: 'APU BLEED',
      a: 'ON',
      do: [['apubl', 1]],
      v: 1,
      d: 'A320 엔진은 전기가 아니라 압축공기로 돌려 시동합니다. 그 공기를 APU가 만듭니다.',
    },
    {
      ph: 2,
      t: 'EXT PWR',
      a: 'OFF',
      do: [['ext', 0]],
      v: 1,
      d: '지상 전원을 떼고 APU 발전기로 넘깁니다. 화면이 꺼지지 않으면 잘 넘어간 것입니다.',
    },
    tuneStep(
      2,
      '130.875',
      '김포 계류장 관제',
      '비행 허가를 받았으니 이제 시동과 밀기를 맡는 계류장 관제로 무전기를 돌립니다.',
    ),
    {
      ph: 2,
      t: '탑승교',
      a: '떨어지는 중',
      out: 1,
      go: () => (S.fl.jbo = 1),
      radio: [
        [
          GC,
          'Cockpit, ground. All doors are closed. The bridge is moving away.',
          '조종실, 지상입니다. 문이 모두 닫혔고 탑승교가 물러나고 있습니다.',
          '비행기 밑의 지상 직원이 헤드셋을 꽂고 인터폰으로 말합니다.',
        ],
      ],
      need: () => S.fl.jk === 0,
      fly: 1,
      pa: 'board',
      d: '승객이 모두 타고 문을 닫으면 탑승교가 비행기에서 떨어져 물러납니다. 왼쪽 창밖을 보세요. 조종사는 탑승교가 완전히 비켜난 것을 확인한 뒤에야 움직일 준비를 합니다.',
    },
    {
      ph: 2,
      t: 'START-UP',
      a: '시동 허가 받기',
      out: 1,
      radio: [
        [
          ME,
          'Gimpo Apron, GARAM 320, stand seven, request start-up.',
          '김포 계류장 관제, 가람 320, 7번 주기장, 시동을 요청합니다.',
          '김포에서는 호출부호와 주기장 번호를 함께 말합니다. 그 전에 지상 직원에게 비행기 둘레가 안전한지 확인합니다.',
        ],
        [RMP, 'GARAM 320, start-up approved.', '가람 320, 시동을 승인합니다.', ''],
        [ME, 'Start-up approved, GARAM 320.', '시동 승인 받았습니다. 가람 320.', ''],
      ],
      vt: 1,
      d: '허락 없이 엔진을 켜지 않습니다. 실제로는 밀기까지 함께 요청하고 뒤로 밀리면서 시동하는 일이 많습니다. 여기서는 따라 하기 쉽게 자리에 선 채로 시동합니다.',
    },
    {
      ph: 2,
      t: 'BEACON',
      a: 'ON',
      do: [['beacon', 1]],
      pa: 'arm',
      co: [
        [
          ME,
          'Ground, cockpit. Ready to start engines. Is the area clear?',
          '지상, 조종실입니다. 엔진을 켜려고 합니다. 주변이 비었습니까?',
        ],
        [GC, 'Area is clear. Ready for engine start.', '주변이 비었습니다. 시동해도 좋습니다.'],
      ],
      v: 1,
      d: '빨간 회전등으로 “곧 엔진을 켠다”고 주변에 알립니다. 지상요원이 엔진 주변이 비었다고 확인해 주어야 합니다.',
    },
    {
      ph: 2,
      t: 'THR LEVERS, PARK BRK',
      a: 'IDLE, ON 확인',
      chk: ['thr1', 'thr2', 'park'],
      v: 1,
      d: '시동 직전 마지막 확인입니다. 추력 레버가 앞으로 나가 있으면 시동 뒤 추력이 갑자기 커질 수 있습니다.',
    },
    CL(2, 'BEFORE START', '엔진을 켜기 바로 전입니다. T.O 속도와 추력, 창문은 두 사람이 모두 확인하는 항목입니다.', [
      ['Parking brake', '주차 브레이크', 'On.', '걸려 있습니다.', ['park'], () => V('park')],
      [
        'Takeoff speeds and thrust',
        '이륙 속도와 추력',
        'V one, one three five. V R, one three eight. V two, one four two. Flex five zero.',
        'V1 135, VR 138, V2 142, FLX 50입니다.',
        ['mcduL'],
        () => fmsOK('PERF'),
      ],
      ['Windows', '창문', 'Closed.', '닫았습니다.'],
      ['Beacon', '빨간 회전등', 'On.', '켰습니다.', ['beacon'], () => V('beacon')],
    ]),
    {
      ph: 3,
      t: 'ENG MODE',
      a: 'IGN/START',
      do: [['mode', 2]],
      v: 1,
      d: '팩 밸브가 닫혀 공기가 스타터로 몰리고, 아래쪽 ECAM에 엔진 화면이 뜹니다. 위쪽 ECAM의 주황 XX가 숫자로 바뀝니다.',
    },
    engStep(a, 1),
    ...(late ? [] : [engStep(b, 0)]),
    {
      ph: 4,
      t: 'ENG MODE',
      a: 'NORM',
      do: [['mode', 1]],
      v: 1,
      d: late
        ? '1번 엔진이 안정됐으니 선택기를 되돌립니다. 2번은 활주로 가까이에서 켭니다. 그때 쓸 공기가 필요해 APU는 그대로 둡니다.'
        : '두 엔진이 안정됐으니 선택기를 되돌립니다. 닫혔던 팩이 다시 열립니다.',
    },
    late
      ? {
          ph: 4,
          t: 'YELLOW ELEC PUMP',
          a: 'ON',
          do: [['hye', 1]],
          v: 1,
          d: '2번 엔진이 멈춰 있어 노랑 유압이 비어 있습니다. 전기 펌프로 채워 두면 PTU가 거의 돌지 않습니다. 켜지 않고 주차 브레이크를 풀면 PTU가 계속 도는 소리가 납니다.',
        }
      : bleedOff(4),
    {
      ph: 4,
      t: 'GND SPOILERS',
      a: 'ARM',
      do: [['spd', 1]],
      v: 1,
      d: '스피드 브레이크 레버를 위로 당겨 대기시킵니다. 이륙을 중단하면 저절로 펴져 제동을 돕습니다.',
    },
    {
      ph: 4,
      t: 'RUD TRIM',
      a: 'RESET',
      press: 'rtrst',
      need: () => S.v.rt === 0,
      v: 1,
      d: '러더 트림을 0으로 맞춥니다. 표시창이 0.0이면 됩니다.',
    },
    {
      ph: 4,
      t: 'FLAPS',
      a: '1 (예시)',
      do: [['flap', 1]],
      v: 1,
      d: '성능 계산에서 나온 이륙 플랩으로 내립니다. 여기서는 1로 합니다. 눈이나 진창이 있으면 활주로 앞까지 접어 둡니다.',
    },
    {
      ph: 4,
      t: 'PITCH TRIM',
      a: 'UP 0.3 (CG 27.4%)',
      do: [['trimL', 33]],
      v: 1,
      d: '무게·균형표의 무게중심(예시 27.4%)에 맞춰 트림 휠을 UP 0.3까지 돌립니다. 이 값이 맞아야 이륙 때 기수가 예상한 대로 들립니다.',
      more: C.trimL.more,
    },
    {
      ph: 4,
      t: 'ENG ANTI ICE',
      a: '필요하면 ON',
      chk: ['ai1', 'ai2'],
      v: 1,
      d: '10 ℃ 아래에서 안개, 비, 눈처럼 눈에 보이는 습기가 있으면 켭니다. 날씨가 맑으면 그대로 둡니다.',
    },
    ...(late ? [] : [apuOff(4)]),
    {
      ph: 4,
      t: 'RUDDER CHECK',
      a: '좌우 끝까지',
      rud: 1,
      press: 'rudL',
      need: () => S.fc && S.fc.c,
      co: [[MATE, 'Full left, full right, neutral.', '왼쪽 끝, 오른쪽 끝, 가운데. 화면에서 확인했습니다.']],
      v: 1,
      d: '러더 페달을 왼쪽 끝, 오른쪽 끝까지 밟고 가운데로 돌려놓습니다. 아래쪽 ECAM의 러더 표시가 똑같이 따라와야 합니다. 이때 PEDAL DISC를 눌러 앞바퀴가 돌지 않게 하고, 사이드스틱도 네 방향으로 끝까지 움직여 봅니다.',
      live: () => [
        ['러더 왼쪽 끝', S.fc && S.fc.l],
        ['러더 오른쪽 끝', S.fc && S.fc.r],
        ['가운데로 복귀', S.fc && S.fc.c],
      ],
    },
    {
      ph: 4,
      t: 'ECAM STATUS',
      a: 'NORMAL 확인',
      press: 'ecsts',
      watch: ['sd'],
      need: () => S.sd === 'STS',
      v: 1,
      d: 'STS 키를 눌러 이상이 없는지 봅니다. 아래쪽 화면에 NORMAL이 나오면 이상이 없는 것입니다.',
    },
    CL(4, 'AFTER START', '시동 뒤에 바꾼 것들을 다시 봅니다. 여기까지 마치면 시동이 끝나고 뒤로 밀기로 이어집니다.', [
      ['Anti ice', '방빙', 'Off.', '껐습니다.', ['ai1', 'ai2'], () => ALL({ ai1: 0, ai2: 0 })],
      ['ECAM status', '비행기 상태', 'Checked.', '확인했습니다.', ['sd']],
      ['Pitch trim', '피치 트림', 'Set.', '맞췄습니다.', ['trimL', 'trimR']],
      ['Rudder trim', '러더 트림', 'Neutral.', '가운데입니다.', ['rtrst'], () => !V('rt')],
    ]),
  ];
};
/* ── 그 밖의 절차 ──
   tg: 강조할 장치(눌러도 평소처럼 움직인다), auto: '대신 해 주기'가 할 일, go: 단계가 시작될 때 할 일,
   radio: [말하는 쪽, 영어, 한국어 뜻, 설명], out: 창밖을 보는 단계, auto 진행: nx */
const ALL = (o) => Object.entries(o).every(([k, v]) => V(k) === v);
const setAll = (o) => Object.entries(o).forEach(([k, v]) => V(k) !== v && (C[k].tgl ? (S.v[k] = v) : operate(k, v)));
// 여러 장치를 정해진 자리에 놓는 단계
const put = (o) => ({ do: Object.entries(o) });
const ME = '나(조종사)',
  GND = '지상 관제',
  RMP = '계류장 관제',
  TWR = '관제탑',
  DEP = '출발 관제',
  APP = '접근 관제',
  DEL = '허가 전달',
  MATE = '부기장',
  CREW = '객실 승무원',
  GC = '지상 직원', // 인터폰으로 말하는 비행기 밑의 직원
  ATIS = '공항 정보 방송(ATIS)';
/* co: 그 단계의 일을 마쳤을 때 조종실과 지상 직원이 주고받는 짧은 말. 눌러서 듣지 않고 저절로 나오며 절차를 막지 않는다.
   표준 문구가 아니라 흔히 쓰는 말투로 지어낸 예시다 */
const CO = {
  set: (en, ko) => [
    [ME, en + ', set.', ko + ' 맞췄습니다.'],
    [MATE, 'Checked.', '확인했습니다.'],
  ],
  flap: (en, ko) => ({
    radio: [[ME, `Flaps ${en}.`, `플랩 ${ko}.`, '']],
    co: [[MATE, `Speed checked. Flaps ${en}.`, `속도 확인했습니다. 플랩 ${ko}.`]],
  }),
};

/* 관제 기관이 바뀔 때 무전기를 새 주파수로 돌리는 단계 */
const tuneStep = (ph, f, who, d, radio) => ({
  ph,
  t: 'RMP VHF1',
  a: `${f} 맞추기`,
  f,
  tg: ['rfqL', 'rtxL'],
  auto: () => ((S.rf.L.b = S.rf.L.a), (S.rf.L.a = f)),
  need: () => S.rf.L.a === f,
  live: () => [
    [`대기 칸(STBY)에 ${f} 맞추기`, S.rf.L.a === f || S.rf.L.b === f],
    ['↔ 키를 눌러 사용 칸(ACTIVE)으로 넘기기', S.rf.L.a === f],
  ],
  ...(radio && { radio }),
  d: `${d} 주파수는 저절로 바뀌지 않습니다. 노브의 바깥 링으로 정수 자리를, 안쪽으로 소수 자리를 맞춘 뒤 ↔ 키로 바꿔 끼웁니다. ${who} 주파수는 2026년 12월 항공정보간행물의 값입니다.`,
});

/* 부기장과 함께 하는 체크리스트. 부기장이 항목을 읽으면 장치를 보고 답한다.
   줄: [항목, 뜻, 답, 답의 뜻, 볼 장치, 맞는지 확인] */
const CL = (ph, n, d, cl) => ({
  ph,
  t: n + ' CHECKLIST',
  a: '읽고 답하기',
  out: 1,
  cl,
  radio: [
    [ME, cap1(n) + ' checklist.', '체크리스트를 읽어 주세요.', ''],
    ...cl.flatMap(([q, qk, a, ak]) => [
      [MATE, q + '.', qk, ''],
      [ME, a, ak, ''],
    ]),
    [MATE, cap1(n) + ' checklist complete.', '체크리스트를 마쳤습니다.', ''],
  ],
  v: 1,
  d,
});
const cap1 = (n) => n[0] + n.slice(1).toLowerCase();
// 지금 읽는 줄. 처음 부르기 전에는 첫 줄
const clRow = (s) => Math.min(s.cl.length - 1, Math.max(0, (s.rd || 0) - 1) >> 1);
const baroOK = () => ['baroL', 'baroR'].every((k) => V(k) === 5);

/* 기내방송. 단계의 pa가 가리키면 그 단계가 시작될 때 뒤에서 흘러나오고, 절차는 기다리지 않는다.
   지어낸 예시 문구다. 영어 방송은 셋째 칸에 한국어 뜻을 적는다. 문구를 바꾸면 scripts/voices.mjs를 다시 돌린다 */
const PAC = '기내방송(객실 승무원)',
  PAF = '기내방송(기장)';
const PAS = {
  board: [
    PAC,
    [
      '손님 여러분, 안녕하십니까.',
      '제주까지 가는 가람항공 삼백이십 편에 탑승하신 것을 환영합니다.',
      '가지고 계신 짐은 앞 좌석 아래나 머리 위 선반에 넣어 주시고, 좌석벨트를 매 주시기 바랍니다.',
      '제주국제공항까지 비행시간은 이륙한 뒤 약 한 시간으로 예상합니다.',
    ],
  ],
  safety: [
    PAC,
    [
      '손님 여러분의 안전을 위해 비상구와 구명조끼, 산소마스크 사용법을 안내해 드리겠습니다.',
      '비상구는 비행기의 앞과 가운데, 뒤에 있습니다. 가장 가까운 비상구를 확인해 주십시오.',
      '이륙을 위해 등받이와 테이블을 제자리로 해 주시고, 창문 덮개를 열어 주시기 바랍니다.',
    ],
  ],
  takeoff: [PAF, ['Cabin crew, prepare for takeoff.'], ['승무원 여러분, 이륙을 준비해 주십시오.']],
  // 문을 닫은 뒤와 도착해서 문을 열기 전에 승무원끼리 하는 말
  arm: [PAC, ['승무원은 탑승구 안전장치를 팽창 위치로 바꾸고, 서로 확인해 주십시오.']],
  disarm: [PAC, ['승무원은 탑승구 안전장치를 정상 위치로 바꾸고, 서로 확인해 주십시오.']],
  welcome: [
    PAF,
    [
      'Ladies and gentlemen, good day. This is your captain speaking.',
      'Welcome aboard GARAM 320 to Jeju. Our flight time today will be about one hour.',
      'We will be leaving the gate shortly. Please sit back, relax, and enjoy the flight.',
    ],
    [
      '손님 여러분, 안녕하십니까. 기장입니다.',
      '제주로 가는 가람 320편에 오신 것을 환영합니다. 오늘 비행시간은 한 시간쯤입니다.',
      '곧 출발하겠습니다. 편안한 여행 되시기 바랍니다.',
    ],
  ],
  climb: [PAC, ['손님 여러분, 비행기가 안전한 높이에 오를 때까지 좌석벨트를 계속 매 주시기 바랍니다.']],
  belts: [
    PAC,
    [
      '손님 여러분, 방금 좌석벨트 표시등이 꺼졌습니다.',
      '비행 중에는 갑자기 흔들릴 수 있으니, 자리에 앉아 계실 때는 좌석벨트를 계속 매 주시기 바랍니다.',
      '잠시 후 음료를 준비해 드리겠습니다.',
    ],
  ],
  cruise: [
    PAF,
    [
      'Ladies and gentlemen, this is your captain speaking.',
      'We have reached our cruising altitude of twenty eight thousand feet, and we expect to land in Jeju in about thirty minutes.',
      'Please keep your seat belt fastened while you are seated. Thank you for flying with us.',
    ],
    [
      '손님 여러분, 기장입니다.',
      '순항고도 28,000피트에 올랐습니다. 제주에는 30분쯤 뒤에 도착할 예정입니다.',
      '자리에 앉아 계실 때는 좌석벨트를 매 주시기 바랍니다. 저희 항공편을 이용해 주셔서 감사합니다.',
    ],
  ],
  tod: [
    PAF,
    [
      'Ladies and gentlemen, this is the captain again.',
      'We have just started our descent, and we expect to land in Jeju in about twenty minutes.',
      'The wind at the airport is light, from the northeast.',
      'The seat belt sign will come on shortly. Please return to your seat and fasten your seat belt. Thank you.',
    ],
    [
      '손님 여러분, 다시 기장입니다.',
      '방금 내려가기 시작했습니다. 제주에는 20분쯤 뒤에 착륙할 예정입니다.',
      '공항에는 북동쪽에서 약한 바람이 불고 있습니다.',
      '곧 좌석벨트 표시등이 켜집니다. 자리로 돌아가 좌석벨트를 매 주시기 바랍니다. 감사합니다.',
    ],
  ],
  landing: [PAF, ['Cabin crew, prepare for landing.'], ['승무원 여러분, 착륙을 준비해 주십시오.']],
  stay: [
    PAF,
    [
      'Attention. Crew at stations.',
      'Ladies and gentlemen, this is your captain. We have stopped on the taxiway to deal with a technical problem. Please stay in your seats and follow the instructions of the cabin crew.',
    ],
    [
      '알립니다. 승무원은 제자리에서 대기하십시오.',
      '손님 여러분, 기장입니다. 기술적인 문제를 처리하려고 유도로에 멈췄습니다. 자리에 앉아 승무원의 안내를 따라 주시기 바랍니다.',
    ],
  ],
  descent: [
    PAC,
    [
      '손님 여러분, 이 비행기는 잠시 후 제주국제공항에 착륙하겠습니다.',
      '좌석벨트를 매셨는지 확인해 주시고, 등받이와 테이블을 제자리로 해 주시기 바랍니다.',
      '꺼내 놓은 짐은 앞 좌석 아래나 선반에 다시 넣어 주십시오.',
    ],
  ],
  arrive: [
    PAC,
    [
      '손님 여러분, 제주국제공항에 도착했습니다.',
      '비행기가 완전히 멈추고 좌석벨트 표시등이 꺼질 때까지 자리에서 기다려 주시기 바랍니다.',
    ],
  ],
  bye: [
    PAC,
    [
      '선반을 여실 때는 짐이 떨어질 수 있으니 조심해 주십시오.',
      '두고 내리시는 물건이 없는지 다시 한번 확인해 주시기 바랍니다.',
      '오늘도 가람항공과 함께해 주셔서 감사합니다. 안녕히 가십시오.',
    ],
  ],
};
const clearance = {
  ph: 1,
  t: 'CLEARANCE',
  a: '비행 허가 받기',
  out: 1,
  radio: [
    [
      ME,
      'Gimpo Delivery, GARAM 320, request clearance to Jeju.',
      '김포 허가 전달, 가람 320, 제주까지 비행 허가를 요청합니다.',
      '먼저 부르는 곳, 내 이름, 하고 싶은 말 순서로 짧게 말합니다.',
    ],
    [
      DEL,
      'GARAM 320, cleared to Jeju via flight planned route, climb to five thousand feet, squawk two four one seven.',
      '가람 320, 비행계획에 낸 길로 제주까지 허가합니다. 5,000피트까지 상승, 응답기 번호 2417.',
      '보통 지상 활주를 시작하기 전에 전체 길을 먼저 허가받습니다. squawk은 레이더에 내 비행기를 표시할 네 자리 번호입니다.',
    ],
    [
      ME,
      'Cleared to Jeju via flight planned route, climb five thousand feet, squawk two four one seven, GARAM 320.',
      '비행계획의 길로 제주까지 허가, 5,000피트까지 상승, 응답기 2417, 가람 320.',
      '들은 내용을 되풀이하는 것을 복창이라고 합니다. 중요한 허가는 “Roger(알았다)”로 끝내지 않습니다. 잘못 들었으면 관제사가 바로 고쳐 줄 수 있습니다.',
    ],
    [
      DEL,
      'GARAM 320, readback correct, when ready contact Gimpo Apron, one three zero decimal eight seven five.',
      '가람 320, 복창이 맞습니다. 준비되면 김포 계류장 관제 130.875로 연락하세요.',
      'readback correct는 되풀이한 내용이 모두 맞다는 뜻입니다.',
    ],
    [ME, 'One three zero decimal eight seven five, GARAM 320.', '130.875, 가람 320.', ''],
  ],
  d: '모든 비행은 허가를 받는 것으로 시작합니다. 김포공항의 허가 전달 주파수는 121.975입니다(2026년 12월 항공정보간행물). 회사 이름 ‘가람’은 지어낸 것입니다.',
};

const mkTaxi = () => [
  {
    ph: 0,
    t: 'PUSHBACK',
    a: '뒤로 밀기 요청',
    out: 1,
    radio: [
      [
        ME,
        'Gimpo Apron, GARAM 320, stand seven, request pushback.',
        '김포 계류장 관제, 가람 320, 7번 주기장, 뒤로 밀기를 요청합니다.',
        '비행기는 스스로 뒤로 가지 않고, 견인차가 밀어 줍니다.',
      ],
      [
        RMP,
        'GARAM 320, pushback approved, face southeast.',
        '가람 320, 밀기를 승인합니다. 기수는 남동쪽으로.',
        '김포에서는 시동과 밀기, 지상 활주를 계류장 관제(130.875)에 먼저 말합니다. 32번 활주로를 쓸 때 이 계류장에서는 기수가 남동쪽을 보게 밉니다.',
      ],
      [
        ME,
        'Pushback approved, face southeast, GARAM 320.',
        '밀기 승인, 기수는 남동쪽으로. 가람 320.',
        '밀리는 방향이 틀리면 뒤따르는 비행기와 마주 볼 수 있어 되풀이합니다.',
      ],
    ],
    pa: 'welcome',
    d: '승인을 받으면 바로 밀기 시작해야 합니다. 김포에서는 1분 안에 움직이지 않으면 승인이 취소될 수 있습니다(항공정보간행물).',
  },
  {
    ph: 0,
    t: 'AUDIO PANEL',
    a: 'INT 송신',
    tg: ['acpLt5'],
    auto: () => (S.v.acpLtx = 5),
    need: () => V('acpLtx') === 5,
    d: '이제 관제사가 아니라 비행기 밑의 지상 직원과 말합니다. 지상 직원은 헤드셋을 비행기에 꽂아 쓰므로 주파수를 맞추지 않습니다. 대신 말이 나가는 곳을 VHF1에서 INT(인터폰)로 바꿉니다.',
  },
  {
    ph: 0,
    t: '견인차',
    a: '앞바퀴에 연결',
    out: 1,
    go: () => (S.fl.tow = 1),
    need: () => S.fl.tk === 1,
    fly: 1,
    radio: [
      [
        ME,
        'Ground, cockpit. Pushback approved, face southeast.',
        '지상, 조종실입니다. 밀기 승인을 받았습니다. 기수는 남동쪽입니다.',
        '관제사에게 들은 방향을 견인차를 모는 쪽에도 그대로 전합니다.',
      ],
      [GC, 'Roger, face southeast. Connecting the tow bar.', '알겠습니다. 기수 남동쪽. 견인봉을 연결합니다.', ''],
    ],
    co: [[GC, 'Tow bar connected. Release parking brake.', '견인봉을 연결했습니다. 주차 브레이크를 푸세요.']],
    d: '견인차가 기수 앞으로 와서 견인봉으로 앞바퀴와 이어집니다. 밀리는 동안 방향은 견인차가 잡으므로 조종사는 조향 핸들을 만지지 않습니다.',
  },
  {
    ph: 0,
    t: 'PARKING BRK',
    a: 'OFF',
    ...put({ park: 0 }),
    co: [
      [ME, 'Parking brake released. Ready for pushback.', '주차 브레이크를 풀었습니다. 밀어도 좋습니다.'],
      [GC, 'Starting pushback.', '밀기 시작합니다.'],
    ],
    d: '지상 직원이 “브레이크 푸세요”라고 하면 풉니다. 손잡이를 길게 눌러 뽑은 다음 돌리는 방식입니다.',
  },
  {
    ph: 0,
    t: 'PUSHBACK',
    a: '밀리는 중',
    out: 1,
    go: () => flGo('push'),
    need: () => S.fl.did === 'push',
    fly: 1,
    co: [[GC, 'Pushback complete. Set parking brake.', '다 밀었습니다. 주차 브레이크를 거세요.']],
    d: '견인차가 비행기를 유도로로 밀어냅니다. 창밖의 터미널이 멀어집니다.',
  },
  {
    ph: 0,
    t: 'PARKING BRK',
    a: 'ON',
    ...put({ park: 1 }),
    co: [[ME, 'Parking brake set. Disconnect the tow bar.', '주차 브레이크를 걸었습니다. 견인봉을 떼 주세요.']],
    d: '견인차를 떼는 동안 움직이지 않게 다시 겁니다.',
  },
  {
    ph: 0,
    t: '견인차',
    a: '떨어져 나가는 중',
    out: 1,
    go: () => (S.fl.tow = 0),
    need: () => S.fl.tk === 0,
    fly: 1,
    co: [
      [
        GC,
        'Tow bar and steering pin removed. Watch for the hand signal. Have a good flight.',
        '견인봉과 조향 고정 핀을 뺐습니다. 손 신호를 확인하세요. 좋은 비행 되세요.',
      ],
      [ME, 'Thank you. Goodbye.', '감사합니다. 수고하세요.'],
    ],
    d: '견인봉을 떼고 견인차가 옆으로 비켜납니다. 실제로는 지상 직원이 뽑은 조향 고정 핀을 들어 보이고 손을 흔들어 줍니다. 그 신호를 보고 나서 지상 활주를 요청합니다.',
  },
  {
    ph: 0,
    t: 'AUDIO PANEL',
    a: 'VHF1 송신',
    tg: ['acpLt0'],
    auto: () => (S.v.acpLtx = 0),
    need: () => V('acpLtx') === 0,
    d: '지상 직원이 헤드셋을 뽑고 떠났으니 말이 나가는 곳을 다시 관제 무전기(VHF1)로 돌립니다. 되돌리지 않으면 관제사를 불러도 들리지 않습니다.',
  },
  {
    ph: 1,
    t: 'TAXI',
    a: '지상 활주 허가',
    out: 1,
    radio: [
      [ME, 'Gimpo Apron, GARAM 320, request taxi.', '김포 계류장 관제, 가람 320, 지상 활주를 요청합니다.', ''],
      [
        RMP,
        'GARAM 320, taxi to holding point runway three two right via Romeo, hold short of runway three two right.',
        '가람 320, 유도로 R을 따라 활주로 32R 앞 대기 지점까지 가고, 활주로 앞에서 멈추세요.',
        'hold short는 활주로에 들어가지 말고 그 앞에서 멈추라는 뜻입니다.',
      ],
      [
        ME,
        'Taxi to holding point runway three two right via Romeo, holding short runway three two right, GARAM 320.',
        '유도로 R을 따라 활주로 32R 대기 지점까지 가고, 활주로 앞에서 멈추겠습니다. 가람 320.',
        '활주로 앞에서 멈추라는 말은 반드시 되풀이합니다. 허락 없이 활주로에 들어가는 일이 공항에서 가장 위험한 사고로 이어지기 때문입니다.',
      ],
    ],
    d: '유도로에는 A, R 같은 이름이 있습니다. 무전에서는 Alpha, Romeo로 읽습니다. 숫자 뒤의 R은 나란한 활주로 둘 가운데 오른쪽(right)이라는 뜻입니다.',
  },
  {
    ph: 1,
    t: 'NOSE, RWY TURN OFF',
    a: 'TAXI, ON',
    ...put({ nose: 1, rwyt: 1 }),
    v: 1,
    d: '움직이기 전에 앞을 비추는 등을 켭니다. 주변 사람들에게 곧 움직인다는 신호도 됩니다.',
  },
  {
    ph: 1,
    t: 'AUTO BRK',
    a: 'MAX',
    ...put({ abmax: 1 }),
    v: 1,
    d: '이륙을 중단하면 바퀴에 가장 세게 브레이크를 걸도록 맞춰 둡니다. 이륙할 때는 MAX를 씁니다.',
  },
  {
    ph: 1,
    t: 'PARKING BRK',
    a: 'OFF',
    ...put({ park: 0 }),
    radio: [
      [ME, 'Clear left.', '왼쪽 비었습니다.', '움직이기 전에 저마다 자기 쪽 창밖을 봅니다.'],
      [MATE, 'Clear right.', '오른쪽 비었습니다.', ''],
    ],
    d: '풀면 비행기가 유도로를 따라 천천히 움직입니다.',
  },
  {
    ph: 1,
    t: 'FLIGHT CONTROLS',
    a: '스틱 네 방향 끝까지',
    go: () => (flGo('taxi'), (S.fc.al = S.fc.ar = S.fc.ed = S.fc.eu = 0)),
    tg: ['stickL'],
    auto: () =>
      [3, 4, 2, 1].forEach((k, i) => later(() => (S.v.stickL = k), i * 900)) || later(() => (S.v.stickL = 0), 3700),
    need: () => S.fc.al && S.fc.ar && S.fc.ed && S.fc.eu,
    co: [[MATE, 'Flight controls checked.', '조종면이 모두 맞게 움직였습니다.']],
    live: () => [
      ['왼쪽 끝', S.fc.al],
      ['오른쪽 끝', S.fc.ar],
      ['당기기(기수 들기)', S.fc.eu],
      ['밀기(기수 내리기)', S.fc.ed],
    ],
    v: 1,
    d: '굴러가는 동안 사이드스틱을 잡고 네 방향으로 끝까지 밀어 봅니다. 아래쪽 ECAM의 F/CTL 화면에서 조종면이 같이 움직이는지 봅니다.',
  },
  ...(late ? mkLate() : []),
  {
    ph: 1,
    t: 'ND, 창밖',
    a: '대기 지점까지',
    out: 1,
    need: () => S.fl.did === 'taxi',
    fly: 1,
    ...(!late && { pa: 'safety' }), // 1번만 켜고 활주하면 앞에서 이미 나왔다
    v: 1,
    d: '지상에서는 추력을 조금만 쓰고 발과 조향 핸들로 방향을 잡습니다. 처음 굴러갈 때 브레이크를 살짝 밟아 잘 듣는지도 봅니다. 여기서는 정해진 길을 저절로 따라갑니다. 오래 걸리면 빨리 감기를 누르세요.',
  },
  {
    ph: 2,
    t: 'RADAR, PWS',
    a: 'SYS 1, AUTO',
    ...put({ wxsys: 0, pws: 1 }),
    v: 1,
    d: '앞쪽 비구름을 보는 기상 레이더와, 갑자기 바뀌는 바람을 미리 알려 주는 장치를 켭니다.',
  },
  {
    ph: 2,
    t: 'CABIN',
    a: 'READY 듣기',
    out: 1,
    radio: [
      [
        CREW,
        'Cabin is ready for takeoff.',
        '객실 이륙 준비가 끝났습니다.',
        '승객이 모두 앉고 짐이 정리되었다는 뜻입니다. 이 말을 들어야 이륙할 수 있습니다.',
      ],
    ],
    end: () => (S.cab = 1),
    d: '객실 승무원이 준비가 끝났다고 알려 줍니다.',
  },
  {
    ph: 2,
    t: 'T.O CONFIG',
    a: '누르기',
    press: 'toconf',
    watch: ['ewd'],
    need: () => S.toOK,
    v: 1,
    d: '이륙 추력을 넣었다고 가정하고 설정이 맞는지 비행기에게 물어보는 버튼입니다. 플랩을 빠뜨렸거나 스피드 브레이크가 펴져 있으면 경고가 울립니다. 이상이 없으면 위쪽 ECAM 목록이 모두 초록이 됩니다.',
  },
  CL(
    2,
    'TAXI',
    '이륙 전 마지막으로 한꺼번에 보는 목록입니다. 플랩은 두 사람이 모두 눈으로 보고 답합니다. ECAM 목록에 파란 글이 남아 있으면 아직 준비가 덜 된 것입니다.',
    [
      ['Flight controls', '조종면', 'Checked.', '확인했습니다.', ['stickL']],
      ['Flap setting', '플랩', 'Conf one.', '1단입니다.', ['flap'], () => V('flap') === 1],
      [
        'Radar and predictive windshear',
        '레이더와 돌풍 예측',
        'On and auto.',
        '켜짐, AUTO입니다.',
        ['wxsys', 'pws'],
        () => V('wxsys') !== 1 && V('pws'),
      ],
      ['Engine mode selector', '엔진 모드 선택기', 'Norm.', 'NORM입니다.', ['mode'], () => V('mode') === 1],
      ['ECAM memo', 'ECAM 목록', 'Takeoff, no blue.', '이륙 준비, 파란 글 없습니다.', ['ewd'], toMemo],
      ['Cabin', '객실', 'Ready.', '준비됐습니다.', ['ewd'], () => S.cab],
    ],
  ),
];
// ECAM 이착륙 준비 목록에 파란 글이 남아 있지 않은가
const signs = () => V('seatb') && V('nosmk');
const toMemo = () => S.toOK && S.cab && signs() && V('abmax') && V('spd') === 1 && V('flap') > 0 && V('flap') < 4;
const ldMemo = () => S.cab && signs() && S.gr > 0.98 && V('spd') === 1 && V('flap') === 4;

/* 엔진 하나로 활주하다가 활주로 가까이에서 2번을 켜는 단계. 순서는 쉽게 줄였고 항공사마다 다르다 */
const mkLate = () => [
  {
    ph: 1,
    t: 'ND, 창밖',
    a: '활주로 가까이까지',
    out: 1,
    need: () => S.fl.did === 'taxi' || (S.fl.run === 'taxi' && ROUTE.taxi.p.length - S.fl.d < 700),
    fly: 1,
    nx: 1,
    pa: 'safety',
    d: '엔진 하나만으로 굴러갑니다. 연료를 아끼려고 이렇게 하는 항공사가 있습니다. 이륙 전에 2번 엔진을 켜고 데울 시간이 있어야 하므로 활주로에 닿기 전에 시동을 겁니다. 오래 걸리면 빨리 감기를 누르세요.',
  },
  {
    ph: 1,
    t: 'YELLOW ELEC PUMP',
    a: 'OFF',
    ...put({ hye: 0 }),
    d: '곧 2번 엔진이 노랑 유압을 맡으므로 전기 펌프를 끕니다. 노랑 압력이 떨어지면 초록 유압이 PTU로 노랑을 돕습니다. 승객이 활주로 앞에서 듣는 ‘위이잉, 웅 웅 웅’이 이 소리입니다.',
  },
  {
    ph: 1,
    t: 'ENG MODE',
    a: 'IGN/START',
    ...put({ mode: 2 }),
    v: 1,
    d: '주기장에서 1번을 켤 때와 같습니다. APU 공기로 2번 엔진을 돌릴 준비를 합니다.',
  },
  engStep(2, 0, 1),
  {
    ph: 1,
    t: 'ENG MODE',
    a: 'NORM',
    ...put({ mode: 1 }),
    v: 1,
    d: '두 엔진이 모두 안정됐습니다. 초록과 노랑 유압을 저마다의 엔진이 맡아 PTU가 멎습니다.',
  },
  bleedOff(1),
  apuOff(1),
];

const mkTO = () => [
  tuneStep(0, '118.100', '김포 관제탑', '활주로 앞까지 왔으니 이착륙을 맡는 관제탑으로 넘어갑니다.', [
    [
      RMP,
      'GARAM 320, contact Gimpo Tower, one one eight decimal one.',
      '가람 320, 김포 관제탑 118.1로 연락하세요.',
      '',
    ],
    [ME, 'One one eight decimal one, GARAM 320.', '118.1, 가람 320.', ''],
  ]),
  {
    ph: 0,
    t: 'LINE UP',
    a: '활주로에 들어가기',
    out: 1,
    radio: [
      [
        ME,
        'Gimpo Tower, GARAM 320, holding point runway three two right, ready for departure.',
        '김포 관제탑, 가람 320, 활주로 32R 대기 지점, 출발 준비가 됐습니다.',
        '“takeoff”라는 말을 일부러 쓰지 않았습니다. 1977년 테네리페 사고 뒤로 이 단어는 실제 이륙 허가를 주거나 취소할 때만 쓰고, 그 밖에는 departure라고 합니다.',
      ],
      [
        TWR,
        'GARAM 320, runway three two right, line up and wait.',
        '가람 320, 활주로 32R에 들어가서 기다리세요.',
        '들어가서 줄을 맞추기만 하라는 말입니다. 아직 이륙하면 안 됩니다.',
      ],
      [
        ME,
        'Runway three two right, line up and wait, GARAM 320.',
        '활주로 32R에 들어가서 기다리겠습니다. 가람 320.',
        'line up and wait는 이륙 허가가 아닙니다. 이륙은 cleared for takeoff라는 말을 들은 다음에만 합니다.',
      ],
    ],
    vt: 1,
    d: '관제탑은 활주로와 이착륙을 맡습니다. 여기서부터는 김포 관제탑(118.1)과 이야기합니다.',
  },
  {
    ph: 0,
    t: 'STROBE, LAND, NOSE',
    a: 'ON, ON, T.O',
    ...put({ strobe: 2, landl: 2, landr: 2, nose: 2 }),
    v: 1,
    d: '활주로에 들어갈 때 밝은 등을 모두 켭니다. 다른 비행기와 관제사가 쉽게 알아보게 하려는 것입니다.',
  },
  {
    ph: 0,
    t: 'TCAS',
    a: 'TA/RA',
    ...put({ tcasm: 2 }),
    v: 1,
    d: '공중에서 다른 비행기가 너무 가까워지면 알려 주고 피할 방향까지 말해 주는 장치를 켭니다.',
  },
  {
    ph: 0,
    t: 'PARKING BRK',
    a: 'OFF',
    ...put({ park: 0 }),
    d: '풀면 활주로로 들어가 중심선에 맞춰 섭니다.',
  },
  {
    ph: 0,
    t: 'RUNWAY 32R',
    a: '중심선에 정렬',
    out: 1,
    go: () => flGo('line'),
    need: () => S.fl.did === 'line',
    fly: 1,
    radio: [
      [
        ME,
        'Approach path clear. Runway three two right.',
        '들어오는 비행기 없습니다. 활주로 32R.',
        '활주로에 들어가기 전에 내려오는 비행기가 없는지 창밖을 보고, 표지판의 번호를 읽습니다.',
      ],
      [MATE, 'Runway three two right, checked.', '활주로 32R, 확인했습니다.', ''],
    ],
    pa: 'takeoff',
    end: () => (S.fl.ph = 'lined'),
    d: '숫자 32는 활주로가 방위 320도쯤을 향한다는 뜻입니다. 나란한 활주로가 두 개라 오른쪽에는 R, 왼쪽에는 L을 붙입니다. 반대쪽 끝에는 14L이 적혀 있습니다.',
  },
  CL(
    1,
    'LINE-UP',
    '활주로에 선 뒤 이륙 직전에 읽는 짧은 목록입니다. 활주로 번호는 두 사람이 모두 창밖의 숫자와 ND를 보고 답합니다. 다른 활주로나 유도로에서 이륙하는 사고를 막기 위해서입니다.',
    [
      ['Takeoff runway', '이륙 활주로', 'Three two right.', '32R입니다.'],
      ['T CAS', '충돌 방지 장치', 'T A, R A.', 'TA/RA입니다.', ['tcasm'], () => V('tcasm') === 2],
      ['Packs one and two', '에어컨 팩', 'On.', '켜져 있습니다.', ['pk1', 'pk2'], () => V('pk1') && V('pk2')],
    ],
  ),
  {
    ph: 1,
    t: 'TAKEOFF CLEARANCE',
    a: '이륙 허가',
    out: 1,
    go: () => (S.fl.ph = 'lined'),
    radio: [
      [
        TWR,
        'GARAM 320, wind three three zero degrees, eight knots, runway three two right, cleared for takeoff.',
        '가람 320, 바람은 330도에서 8노트, 활주로 32R, 이륙을 허가합니다.',
        '바람은 불어오는 방향으로 말합니다. 비행기는 맞바람을 받으며 뜨는 쪽이 유리합니다.',
      ],
      [
        ME,
        'Runway three two right, cleared for takeoff, GARAM 320.',
        '활주로 32R, 이륙 허가 받았습니다. 가람 320.',
        '활주로 번호와 허가를 되풀이하고 내 이름으로 끝냅니다. 테네리페 사고의 원인 가운데 하나가 “이제 이륙합니다” 같은 애매한 말이었습니다.',
      ],
    ],
    vt: 1,
    d: '이 말을 듣고 나서야 추력을 올릴 수 있습니다.',
  },
  {
    ph: 1,
    t: 'THR LEVERS',
    a: '50%쯤',
    ...put({ thr1: 2, thr2: 2 }),
    need: () => S.eng[1].n1 > 45 || S.fl.ias > 20,
    radio: [[ME, 'Takeoff.', '이륙합니다.', '조종실 안에서 이륙을 시작한다고 알리는 말입니다.']],
    co: [[MATE, 'Engines stable.', '두 엔진이 고르게 돕니다.']],
    watch: ['ewd'],
    v: 1,
    d: '먼저 반쯤만 올려 두 엔진이 고르게 도는지 봅니다. 한꺼번에 밀면 한쪽이 늦게 올라와 비행기가 옆으로 틀어질 수 있습니다.',
  },
  {
    ph: 1,
    t: 'THR LEVERS',
    a: 'FLX/MCT',
    ...put({ thr1: 4, thr2: 4 }),
    co: [[MATE, 'Thrust set.', '이륙 추력이 맞춰졌습니다.']],
    nx: 1,
    v: 1,
    d: '엔진이 안정되면 이륙 추력까지 밉니다. FLX는 활주로가 충분히 길 때 추력을 조금 아껴 쓰는 이륙입니다. 짧거나 급하면 TOGA까지 밉니다.',
  },
  {
    ph: 1,
    t: 'V1',
    a: '속도 지켜보기',
    out: 1,
    need: () => S.fl.said.vr,
    fly: 1,
    nx: 1,
    v: 1,
    d: '한 사람은 밖을 보고 다른 한 사람은 속도를 부릅니다. V1을 넘으면 문제가 생겨도 멈추지 않습니다. 남은 활주로에서 서지 못하기 때문입니다. 숫자 135와 138은 예시이고, 실제로는 무게와 날씨로 매번 계산합니다.',
    live: () => [
      ['100노트: 두 속도계가 같은지 확인', S.fl.said['100']],
      ['V1: 이제는 이륙한다', S.fl.said.v1],
      ['VR: 기수를 든다', S.fl.said.vr],
    ],
  },
  {
    ph: 1,
    t: 'ROTATE',
    a: '스틱 당기기',
    tg: ['stickL'],
    auto: () => ((S.v.stickL = 2), later(() => (S.v.stickL = 0), 2500)),
    need: () => S.fl.alt > 30,
    nx: 1,
    look: 1,
    v: 1,
    d: '사이드스틱을 부드럽게 뒤로 당겨 1초에 3도씩, 15도쯤까지 기수를 듭니다.',
  },
  hr({
    ph: 2,
    t: 'LDG GEAR',
    a: 'UP',
    ...put({ gear: 0 }),
    wait: () => S.fl.said.pc,
    go: () => 0,
    nx: 1,
    radio: [
      [
        ME,
        'Gear up.',
        '바퀴를 올려 주세요.',
        '부기장이 고도계와 승강계를 보고 “Positive climb(확실히 올라간다)”이라고 부른 다음에 하는 말입니다.',
      ],
    ],
    co: [[MATE, 'Gear up.', '바퀴를 올립니다.']],
    v: 1,
    d: '확실히 올라가는 것을 확인한 뒤 바퀴를 접습니다. 바퀴를 내린 채로는 공기 저항이 커서 잘 올라가지 못합니다.',
  }),
  {
    ph: 2,
    t: 'THR LEVERS',
    a: 'CL',
    ...put({ thr1: 3, thr2: 3 }),
    wait: () => S.fl.alt > 1500,
    nx: 1,
    v: 1,
    d: '1,500 ft쯤에서 PFD 왼쪽 위에 LVR CLB가 깜빡입니다. 추력 레버를 CL로 당기면 그때부터 자동추력이 속도를 맡습니다.',
  },
  {
    ph: 2,
    t: 'AP 1',
    a: 'ON',
    tg: ['ap1'],
    auto: () => (S.v.ap1 = 1),
    need: () => V('ap1') || V('ap2'),
    co: [
      [ME, 'Autopilot one, on.', '자동조종 1번을 켰습니다.'],
      [MATE, 'Checked.', '확인했습니다.'],
    ],
    nx: 1,
    v: 1,
    d: '자동조종을 켭니다. 이제 비행기가 계획된 길을 따라갑니다. 조종사는 손을 떼는 대신 비행기가 맞게 가는지 지켜봅니다.',
  },
  {
    ph: 2,
    t: 'FLAPS',
    a: '0',
    ...put({ flap: 0 }),
    wait: () => S.fl.ias > VS.S,
    ...CO.flap('zero', '0'),
    pa: 'climb',
    nx: 1,
    v: 1,
    d: '속도가 충분히 붙으면(S 속도) 플랩을 접습니다. 너무 일찍 접으면 날개의 힘이 모자라고, 너무 늦으면 플랩이 견딜 수 있는 속도를 넘습니다.',
  },
  tuneStep(
    2,
    '125.150',
    '서울 출발 관제',
    '관제탑이 불러 준 다음 관제사의 주파수입니다. 실제로는 조종을 맡지 않은 조종사가 이 일을 합니다.',
    [
      [
        TWR,
        'GARAM 320, contact Seoul Departure, one two five decimal one five.',
        '가람 320, 서울 출발 관제 125.15로 연락하세요.',
        '맡는 구역이 바뀌면 주파수를 넘겨줍니다. 다음 관제사에게 내 이름과 지금 고도를 알립니다.',
      ],
      [ME, 'One two five decimal one five, GARAM 320.', '125.15, 가람 320.', '주파수도 되풀이합니다.'],
    ],
  ),
  hr({
    ph: 2,
    t: 'NOSE, RWY TURN OFF, SPLRS',
    a: 'OFF, OFF, RET',
    radio: [
      [
        ME,
        'Seoul Departure, GARAM 320, passing three thousand feet, climbing five thousand feet.',
        '서울 출발 관제, 가람 320, 3,000피트를 지나 5,000피트로 상승 중입니다.',
        '',
      ],
      [
        DEP,
        'GARAM 320, Seoul Departure, radar contact.',
        '가람 320, 서울 출발 관제입니다. 레이더에 보입니다.',
        'radar contact는 레이더 화면에서 우리 비행기를 찾았다는 뜻입니다.',
      ],
    ],
    ...put({ nose: 0, rwyt: 0, spd: 0 }),
    v: 1,
    d: '이륙 뒤 정리입니다. 지상용 등을 끄고 스포일러 대기를 풉니다. 착륙등은 10,000 ft까지 켜 둡니다.',
  }),
  {
    ph: 2,
    t: 'LEVEL 5000',
    nx: 1,
    a: '수평비행까지',
    out: 1,
    wait: () => S.fl.alt > 4300,
    need: () => S.fl.alt > 4980,
    fly: 1,
    radio: [
      [
        DEP,
        'GARAM 320, climb to flight level two one zero.',
        '가람 320, 비행고도 210까지 상승하세요.',
        '한국에서는 14,000 ft를 넘으면 모두 같은 기준기압(1013)을 써서 높이를 재고, 21,000 ft를 비행고도 210이라고 부릅니다.',
      ],
      [ME, 'Climb flight level two one zero, GARAM 320.', '비행고도 210까지 상승, 가람 320.', ''],
    ],
    d: '여기까지가 이륙입니다. 비행기는 그대로 남쪽으로 날아갑니다. 이어지는 절차에서 28,000 ft까지 올라가 제주로 갑니다.',
  },
];

/* ── 상승, 순항, 강하 ── 비행기는 기다리지 않는다. 할 일을 한동안 그대로 두면 부기장이 대신한다(app.js의 mate).
   관제 허가 고도와 순서는 지어낸 예시이고, 지점과 고도 제한, 주파수는 항공정보간행물의 값이다 */
const ACC = '인천 관제소';
// 무전을 다 듣고 나서 넘어간다
const hr = (s) => {
  const n = s.need;
  s.bare = n || (() => true); // 무전을 뺀, 손으로 할 일만
  s.need = function () {
    return heard(this) && (!n || !!n());
  };
  return s;
};
const ALT = (ph, ft, o) =>
  hr({
    ph,
    t: 'ALT',
    a: `${ft.toLocaleString('en')} ft`,
    ...put({ falt: ft / 1000 - 1 }),
    co: CO.set(...ALTN[ft]),
    ...(o.wait && { gate: 1 }),
    ...o,
  });
// 고른 고도를 소리 내어 읽는 말
const ALTN = {
  21000: ['Flight level two one zero', '비행고도 210'],
  28000: ['Flight level two eight zero', '비행고도 280'],
  14000: ['Flight level one four zero', '비행고도 140'],
  9000: ['Nine thousand', '9,000피트'],
  7000: ['Seven thousand', '7,000피트'],
  3000: ['Three thousand', '3,000피트'],
};
/* 항로 비행에서 부기장이 대신하거나 짚어 줄 때 하는 말. 음성 파일도 여기서 모은다(voice-lines.mjs) */
const MATE_SAY = {
  tune: 'I have tuned the radio.',
  std: 'I have set standard.',
  qnh: 'I have set the Q N H.',
  prog: 'I have the progress page up.',
  fuel: 'I have checked the fuel.',
  abrk: 'Auto brake medium, I have set it.',
  signs: 'I have set the lights and seat belt signs.',
  flap: 'Flaps one, I have set it.',
  check: 'I have checked it.',
  radio: 'I will take the radio.',
  have: 'I have it.',
  chkStd: 'Check the baro. We should be on standard.',
  chkAp: 'Autopilot is off.',
  ap: 'Autopilot is back on.',
  chkAthr: 'Auto thrust is off.',
  athr: 'Auto thrust is back on.',
  chkThr: 'Check the thrust levers.',
  thr: 'Thrust levers back to climb.',
  chkSpd: 'Speed brake is out.',
  spd: 'I have retracted the speed brake.',
  no: 'Negative. We are flying.',
};
// 고도마다 한 문장씩. 전이고도부터는 비행고도로 말한다
[
  [3000, 'three thousand'],
  [5000, 'five thousand'],
  [7000, 'seven thousand'],
  [9000, 'nine thousand'],
  [14000, 'flight level one four zero'],
  [21000, 'flight level two one zero'],
  [28000, 'flight level two eight zero'],
].forEach(([ft, w]) => {
  MATE_SAY['alt' + ft] = `Setting ${w}.`;
  MATE_SAY['chk' + ft] = `Check altitude. We are cleared ${w}.`;
});
const apCL = (ph, d, o) => ({
  ...CL(ph, 'APPROACH', d, [
    ['Baro reference', '기압값', 'One zero one three, set.', '1013으로 맞췄습니다.', ['baroL', 'baroR'], baroOK],
    ['Seat belts', '좌석벨트 표시', 'On.', '켰습니다.', ['seatb'], () => V('seatb')],
    ['Minimum', '결정 높이', 'Two hundred, set.', '200피트로 맞췄습니다.', ['pfdL']],
    ['Auto brake', '자동 브레이크', 'Medium.', 'MED입니다.', ['abmed'], () => V('abmed')],
    ['Engine mode selector', '엔진 모드 선택기', 'Norm.', 'NORM입니다.', ['mode'], () => V('mode') === 1],
  ]),
  ...o,
});
const std = (k) => (S.sel.stdL = S.sel.stdR = k);
const mkCR = () =>
  [
    ALT(0, 21000, {
      d: '출발 관제가 비행고도 210까지 올라가라고 했습니다. FCU의 ALT 노브를 돌려 새 고도를 넣으면 자동조종이 다시 올라갑니다. 자동조종은 이 창의 고도를 절대 넘지 않습니다. 여기서는 ALT 노브를 톡 누르거나 ‘대신 해 주기’를 누르면 21,000으로 맞춰집니다. 30초쯤 그대로 두면 부기장이 대신 맞추고 말과 카드의 알림으로 알려 줍니다.',
    }),
    {
      ph: 0,
      t: 'LAND, SEAT BELTS',
      a: 'RETRACT, OFF',
      ...put({ landl: 0, landr: 0, seatb: 0 }),
      wait: () => S.fl.alt > 10000,
      radio: [[MATE, 'Passing one zero thousand feet.', '10,000피트를 지납니다.', '']],
      pa: 'belts',
      paAt: () => !V('seatb'),
      d: '10,000 ft를 지나면 착륙등을 접고, 흔들림이 없으면 좌석벨트 표시를 끕니다. 이 높이 아래에서는 다른 비행기와 새가 많아 등을 켜고 250노트를 넘지 않습니다. 이제 300노트까지 속도를 올립니다.',
    },
    {
      ph: 0,
      t: 'BARO REF',
      a: 'STD로 당기기',
      tg: ['baroL', 'baroR'],
      auto: () => std(1),
      need: () => S.sel.stdL && S.sel.stdR,
      radio: [[MATE, 'Transition altitude.', '전이고도입니다.', '']],
      co: [
        [ME, 'Standard, set.', '표준기압으로 맞췄습니다.'],
        [MATE, 'Cross checked.', '두 값을 견줘 확인했습니다.'],
      ],
      wait: () => S.fl.alt > 14000,
      d: '한국의 전이고도는 14,000 ft입니다. 여기부터는 모든 비행기가 같은 표준기압 1013으로 높이를 잽니다. 지역마다 다른 기압을 쓰면 서로의 높이를 잘못 알 수 있기 때문입니다. 두 사람의 기압 노브를 모두 당깁니다.',
    },
    {
      ...hr(
        tuneStep(0, '126.175', '인천 관제소', '공항 둘레를 벗어나 항로를 맡는 관제소(군산 구역)로 넘어갑니다.', [
          [
            DEP,
            'GARAM 320, contact Incheon Control, one two six decimal one seven five.',
            '가람 320, 인천 관제소 126.175로 연락하세요.',
            '항로 관제소는 넓은 하늘을 구역으로 나누어 맡습니다.',
          ],
          [ME, 'One two six decimal one seven five, GARAM 320.', '126.175, 가람 320.', ''],
        ]),
      ),
      wait: () => S.fl.alt > 16000,
    },
    {
      ph: 0,
      t: 'INCHEON CONTROL',
      a: '첫 교신',
      out: 1,
      radio: [
        [
          ME,
          'Incheon Control, GARAM 320, climbing flight level two one zero.',
          '인천 관제소, 가람 320, 비행고도 210으로 상승 중입니다.',
          '',
        ],
        [
          ACC,
          'GARAM 320, Incheon Control, radar contact, climb to flight level two eight zero.',
          '가람 320, 인천 관제소입니다. 레이더에 보입니다. 비행고도 280까지 상승하세요.',
          '비행고도 280은 표준기압으로 잰 28,000 ft입니다. 오늘의 순항고도입니다.',
        ],
        [ME, 'Climb flight level two eight zero, GARAM 320.', '비행고도 280까지 상승, 가람 320.', ''],
      ],
      d: '새 관제사에게는 내 이름과 지금 향하는 고도를 먼저 알립니다. 그래야 레이더에 보이는 점과 비행기를 맞춰 볼 수 있습니다.',
    },
    ALT(0, 28000, {
      d: '허가받은 고도를 넣습니다. 조종하지 않는 조종사도 PFD 위쪽에 새 숫자가 뜨는지 함께 봅니다. 고도를 잘못 넣는 실수를 막으려는 것입니다.',
    }),
    {
      ...hr(
        tuneStep(0, '132.150', '인천 관제소(높은 고도)', '같은 구역도 비행고도 255를 넘으면 맡는 관제사가 바뀝니다.', [
          [
            ACC,
            'GARAM 320, contact Incheon Control, one three two decimal one five.',
            '가람 320, 인천 관제소 132.15로 연락하세요.',
            '',
          ],
          [ME, 'One three two decimal one five, GARAM 320.', '132.15, 가람 320.', ''],
        ]),
      ),
      wait: () => S.fl.alt > 25000,
    },
    {
      ph: 0,
      t: 'LEVEL 28000',
      a: '순항고도까지',
      out: 1,
      fly: 1,
      need: () => S.fl.alt > 27900,
      radio: [
        [
          ME,
          'Incheon Control, GARAM 320, climbing flight level two eight zero.',
          '인천 관제소, 가람 320, 비행고도 280으로 상승 중입니다.',
          '',
        ],
        [ACC, 'GARAM 320, radar contact.', '가람 320, 레이더에 보입니다.', ''],
      ],
      d: '24,500 ft쯤부터는 노트 대신 소리 속도의 비율인 마하로 속도를 맞춥니다. PFD 왼쪽 아래에 .78처럼 나옵니다. 공기가 묽어져 계기 속도는 줄어도 땅 위를 지나는 속도(ND의 GS)는 오히려 빨라집니다.',
    },
    {
      ph: 1,
      t: 'ECAM CRUISE',
      a: '계통 확인',
      chk: ['ewd', 'sd'],
      pa: 'cruise',
      d: '순항에 들면 조종사는 주로 지켜봅니다. 아래쪽 ECAM에 연료 사용량, 객실 고도, 객실 온도가 한 화면으로 나옵니다. 바깥은 28,000 ft지만 객실은 5,600 ft쯤의 산 위와 비슷하게 눌러 둡니다.',
    },
    {
      ph: 1,
      t: 'MCDU PROG',
      a: '남은 길 확인',
      tg: ['Lpg1', 'mcduL'],
      auto: () => (S.page = 'PROG'),
      need: () => S.page === 'PROG',
      d: 'PROG 페이지에서 다음 지점과 도착까지 남은 시간을 봅니다. ND의 초록 선을 따라 한반도 서쪽을 곧장 남쪽으로 내려가는 중이고, 오른쪽은 서해, 왼쪽은 내륙입니다.',
    },
    {
      ph: 1,
      t: 'FUEL CHECK',
      a: 'ECAM FUEL 키',
      tg: ['ec5', 'sd'],
      auto: () => (S.sd = 'FUEL'),
      need: () => S.sd === 'FUEL',
      end: () => S.sd === 'FUEL' && later(() => S.sd === 'FUEL' && (S.sd = null), 9000),
      d: '긴 비행에서는 정해진 지점마다 남은 연료를 계획과 견줍니다. 두 날개의 양이 비슷한지, 쓴 양과 남은 양을 더하면 처음 양이 되는지 봅니다. 안 맞으면 새는 것일 수 있습니다.',
    },
    {
      ...hr(
        tuneStep(1, '123.725', '인천 관제소(광주 구역)', '남쪽으로 내려와 다음 구역으로 넘어갑니다.', [
          [
            ACC,
            'GARAM 320, contact Incheon Control, one two three decimal seven two five.',
            '가람 320, 인천 관제소 123.725로 연락하세요.',
            '',
          ],
          [ME, 'One two three decimal seven two five, GARAM 320.', '123.725, 가람 320.', ''],
        ]),
      ),
      wait: () => S.fl.dr > 118,
    },
    {
      ph: 1,
      t: 'INCHEON CONTROL',
      a: '새 관제사에게 알리기',
      out: 1,
      radio: [
        [
          ME,
          'Incheon Control, GARAM 320, maintaining flight level two eight zero.',
          '인천 관제소, 가람 320, 비행고도 280을 유지하고 있습니다.',
          '',
        ],
        [ACC, 'GARAM 320, radar contact.', '가람 320, 레이더에 보입니다.', ''],
      ],
      d: '주파수를 바꾸면 곧바로 새 관제사를 부릅니다. 조용히 넘어가면 관제사는 우리가 듣고 있는지 알 수 없습니다.',
    },
    {
      ph: 1,
      t: 'AUTO BRK',
      a: 'MED',
      ...put({ abmed: 1 }),
      wait: () => S.fl.dr > 132,
      d: '내려가기 전, 한가할 때 착륙 준비를 미리 끝냅니다. 자동 브레이크는 마른 활주로면 LO, 젖었거나 짧으면 MED를 씁니다.',
    },
    {
      ph: 1,
      t: 'MINIMUM',
      a: '200 ft 확인',
      chk: ['pfdL'],
      radio: [
        [
          ATIS,
          'Jeju International Airport, information Delta. Wind zero six zero degrees, six knots. Visibility one zero kilometers or more. Q N H one zero one three. Landing runway zero seven, I L S approach.',
          '제주국제공항 정보 D. 바람 60도에서 6노트, 시정 10킬로미터 이상, 기압 1013, 착륙 활주로 07, ILS 접근.',
          '내려가기 전에 도착할 공항의 방송을 듣고 바람과 기압을 적어 둡니다. 값은 예시입니다.',
        ],
      ],
      d: '활주로가 보이지 않으면 다시 올라가야 하는 높이입니다. 실제로는 도착 공항의 날씨를 듣고 MCDU의 PERF 페이지에 기압과 함께 넣습니다.',
    },
    {
      ph: 1,
      t: 'APPROACH BRIEFING',
      a: '접근 설명하기',
      out: 1,
      radio: [
        [
          ME,
          'Approach briefing. DOTOL two papa arrival, ILS runway zero seven. Minimum two hundred feet.',
          '접근을 설명하겠습니다. 도톨 2P 도착 절차, 활주로 07 ILS 접근, 결정 높이 200피트입니다.',
          '조종할 사람이 어떻게 내려갈지 말로 설명해, 두 사람이 같은 그림을 그립니다.',
        ],
        [
          ME,
          'If we go around, I call go around, flaps.',
          '다시 올라가야 하면 제가 ‘고 어라운드, 플랩’이라고 말하겠습니다.',
          '착륙을 포기하는 경우를 미리 약속해 두면 급할 때 망설이지 않습니다.',
        ],
        [MATE, 'Understood. No questions.', '알겠습니다. 질문 없습니다.', ''],
      ],
      d: '도톨(DOTOL)은 제주 북쪽 바다 위의 지점입니다. 여기서 추자도 동쪽을 지나 제주도 서쪽에서 활주로 07로 들어갑니다.',
    },
    {
      ph: 1,
      t: 'DESCENT CLEARANCE',
      a: '강하 허가 받기',
      out: 1,
      wait: () => S.fl.togo < TDG + 20,
      radio: [
        [ME, 'Incheon Control, GARAM 320, request descent.', '인천 관제소, 가람 320, 강하를 요청합니다.', ''],
        [
          ACC,
          'GARAM 320, descend to flight level one four zero.',
          '가람 320, 비행고도 140까지 내려가세요.',
          '내려갈 때도 한 번에 끝까지가 아니라, 다른 비행기를 피해 계단처럼 허가합니다.',
        ],
        [ME, 'Descend flight level one four zero, GARAM 320.', '비행고도 140까지 강하, 가람 320.', ''],
      ],
      d: 'ND 초록 선 위의 흰 화살표가 내려가기 시작할 곳(T/D)입니다. 비행관리컴퓨터가 활주로에서 거꾸로 계산합니다. 너무 늦게 내려가면 높고 빠른 채로 공항에 닿습니다.',
    },
    ALT(1, 14000, {
      d: '허가받은 고도를 먼저 넣어 둡니다. 여기서는 흰 화살표에 닿으면 저절로 내려가지만, 실제 비행기에서는 그때 조종사가 ALT 노브를 눌러야 내려갑니다.',
    }),
    {
      ph: 2,
      t: 'TOP OF DESCENT',
      a: '내려가기 시작',
      out: 1,
      fly: 1,
      need: () => S.fl.dsc && S.fl.alt < 27000,
      pa: 'tod',
      paAt: () => S.fl.dsc,
      live: () => [
        ['내려가기 시작하는 곳(T/D)에 닿기', S.fl.dsc],
        ['추력이 아이들로 줄고 기수가 숙여짐', S.fl.dsc && S.fl.thr < 40],
        ['27,000 ft 통과', S.fl.dsc && S.fl.alt < 27000],
      ],
      d: '엔진 힘을 거의 빼고 높이를 속도로 바꾸며 미끄러지듯 내려갑니다. 연료를 가장 적게 쓰는 방법입니다.',
    },
    {
      ...hr(
        tuneStep(2, '124.525', '인천 관제소(제주 북쪽 구역)', '남해로 나서면 제주 쪽 구역이 맡습니다.', [
          [
            ACC,
            'GARAM 320, contact Incheon Control, one two four decimal five two five.',
            '가람 320, 인천 관제소 124.525로 연락하세요.',
            '',
          ],
          [ME, 'One two four decimal five two five, GARAM 320.', '124.525, 가람 320.', ''],
        ]),
      ),
      wait: () => S.fl.togo < 92,
    },
    {
      ph: 2,
      t: 'INCHEON CONTROL',
      a: '새 관제사에게 알리기',
      out: 1,
      radio: [
        [
          ME,
          'Incheon Control, GARAM 320, descending flight level one four zero.',
          '인천 관제소, 가람 320, 비행고도 140으로 강하 중입니다.',
          '',
        ],
        [ACC, 'GARAM 320, radar contact.', '가람 320, 레이더에 보입니다.', ''],
      ],
      d: '내려가는 중에 관제사가 바뀌면 지금 향하는 고도를 함께 말합니다. 앞 관제사가 허가한 고도와 같은지 새 관제사가 견줘 봅니다.',
    },
    ALT(2, 9000, {
      wait: () => S.fl.togo < 82,
      radio: [
        [
          ACC,
          'GARAM 320, descend to nine thousand feet, Jeju QNH one zero one three.',
          '가람 320, 9,000피트까지 내려가세요. 제주 기압 1013.',
          '14,000 ft 아래에서는 비행고도 대신 피트로 말하고, 그 지역의 기압을 함께 알려 줍니다.',
        ],
        [
          ME,
          'Descend nine thousand feet, QNH one zero one three, GARAM 320.',
          '9,000피트까지 강하, 기압 1013, 가람 320.',
          '',
        ],
      ],
      d: '도착 절차에는 지점마다 고도 제한이 있습니다. PC726에서는 9,000 ft 이하, BIROM에서는 7,000 ft입니다(항공정보간행물).',
    }),
    {
      ph: 2,
      t: 'BARO REF',
      a: 'QNH로 누르기',
      tg: ['baroL', 'baroR'],
      auto: () => (std(0), (S.v.baroL = S.v.baroR = 5)),
      need: () => !S.sel.stdL && !S.sel.stdR,
      wait: () => S.fl.alt < 14000,
      radio: [[MATE, 'Transition level.', '전이면입니다.', '']],
      co: [
        [ME, 'Q N H one zero one three, set.', '기압 1013 맞췄습니다.'],
        [MATE, 'Cross checked.', '두 값을 견줘 확인했습니다.'],
      ],
      d: '올라갈 때와 반대입니다. 비행고도 140(전이면)을 지나 내려가면 표준기압을 풀고 제주공항의 기압으로 바꿉니다. 이제 고도계는 바다에서 잰 실제 높이를 가리킵니다. 1013은 예시라서 숫자가 그대로입니다.',
    },
    {
      ph: 2,
      t: 'LAND, SEAT BELTS',
      a: 'ON, ON',
      ...put({ landl: 2, landr: 2, seatb: 1 }),
      wait: () => S.fl.alt < 10600,
      radio: [[MATE, 'Approaching one zero thousand feet.', '곧 10,000피트입니다.', '']],
      pa: 'descent',
      paAt: () => V('seatb'),
      d: '10,000 ft 아래로 내려가기 전에 착륙등과 좌석벨트 표시를 켜고 250노트로 줄입니다. 딩 소리를 듣고 승무원이 객실 정리를 시작합니다.',
    },
    {
      ...hr(
        tuneStep(3, '121.200', '제주 접근 관제', '항로 관제소가 공항 둘레를 맡는 접근 관제로 넘겨줍니다.', [
          [
            ACC,
            'GARAM 320, contact Jeju Approach, one two one decimal two.',
            '가람 320, 제주 접근 관제 121.2로 연락하세요.',
            '',
          ],
          [ME, 'One two one decimal two, GARAM 320.', '121.2, 가람 320.', ''],
        ]),
      ),
      wait: () => S.fl.togo < 50,
    },
    ALT(3, 7000, {
      radio: [
        [
          ME,
          'Jeju Approach, GARAM 320, descending nine thousand feet.',
          '제주 접근 관제, 가람 320, 9,000피트로 강하 중입니다.',
          '',
        ],
        [
          APP,
          'GARAM 320, Jeju Approach, radar contact, descend to seven thousand feet, expect ILS runway zero seven.',
          '가람 320, 제주 접근 관제입니다. 레이더에 보입니다. 7,000피트까지 내려가세요. 활주로 07 ILS 접근을 예상하세요.',
          '',
        ],
        [ME, 'Descend seven thousand feet, GARAM 320.', '7,000피트까지 강하, 가람 320.', ''],
      ],
      d: '제주에는 도착하는 비행기가 많습니다. 접근 관제는 길이와 속도를 조금씩 바꿔 비행기를 한 줄로 세웁니다. 이 길에서는 MANBA 지점까지 220노트로 줄입니다.',
    }),
    apCL(3, '접근을 시작하기 전에 읽습니다. 기압값은 두 사람이 모두 답합니다.', {
      wait: () => S.fl.togo < 42,
      fix: () => (
        std(0),
        setAll({ baroL: 5, baroR: 5, seatb: 1, mode: 1 }),
        (S.v.abmed = 1),
        (S.v.ablo = S.v.abmax = 0)
      ),
    }),
    ALT(3, 3000, {
      wait: () => S.fl.togo < 33,
      radio: [
        [
          APP,
          'GARAM 320, proceed direct YUMIN, cross YUMIN at or above four thousand feet, descend to three thousand feet, cleared ILS approach runway zero seven.',
          '가람 320, 유민으로 곧장 가세요. 유민은 4,000피트 이상으로 지나고, 3,000피트까지 내려가세요. 활주로 07 ILS 접근을 허가합니다.',
          'ILS는 활주로에서 쏘는 전파 길입니다. 접근 허가와 착륙 허가는 다릅니다. 아직 착륙하라는 말은 아닙니다.',
        ],
        [
          ME,
          'Direct YUMIN at or above four thousand, descend three thousand, cleared ILS approach runway zero seven, GARAM 320.',
          '유민으로 직행, 4,000피트 이상, 3,000피트까지 강하, 활주로 07 ILS 접근 허가 받았습니다. 가람 320.',
          '',
        ],
      ],
      d: '제주도 서쪽 바다를 남쪽으로 내려가 섬의 서쪽 끝에서 왼쪽으로 돌아 활주로와 나란해집니다. 왼쪽 앞에 한라산이 보입니다.',
    }),
    {
      ph: 3,
      t: 'FLAPS',
      a: '1',
      ...put({ flap: 1 }),
      wait: () => S.fl.togo < 18,
      ...CO.flap('one', '1'),
      v: 1,
      d: '느린 속도에서도 떠 있을 수 있게 날개를 조금씩 넓힙니다. 플랩마다 넘으면 안 되는 속도가 있어 줄어든 다음에 내립니다.',
    },
  ].map((s) => ({ nx: 1, ...s }));

// via가 1이면 순항에서 이어 온 접근이라 강하하면서 끝낸 준비는 다시 하지 않는다
const mkLD = () =>
  via
    ? ldAll()
        .slice(4)
        .filter((s) => !(s.ph === 0 && s.a === '1'))
        .map((s) => (s.pa === 'descent' ? { ...s, pa: 0 } : s))
    : ldAll();
const ldAll = () => [
  {
    ph: 0,
    t: 'AUTO BRK',
    a: 'MED',
    ...put({ abmed: 1 }),
    stop: 1,
    v: 1,
    d: '제주 앞바다 위입니다. 접근을 시작하기 전에 준비부터 합니다. 실제로는 한참 위에서 내려오는 동안 끝내는 일이라 여기서는 비행기를 잠깐 멈춰 두었습니다. 자동 브레이크는 마른 활주로면 LO, 젖었거나 짧으면 MED를 씁니다.',
  },
  {
    ph: 0,
    t: 'BARO REF, MINIMUM',
    a: '1013, 200 ft 확인',
    chk: ['baroL', 'baroR', 'isbaro'],
    stop: 1,
    v: 1,
    d: '높은 곳에서는 모두 같은 표준기압으로 날다가, 내려오면서 비행고도 140(전이면)을 지나면 제주공항의 기압값으로 바꿉니다. 1013은 예시입니다. MINIMUM은 활주로가 보이지 않으면 다시 올라가야 하는 높이입니다.',
  },
  apCL(0, '접근을 시작하기 전에 읽습니다. 기압값은 두 사람이 모두 답합니다.'),
  {
    ph: 0,
    t: 'APPROACH',
    a: '접근 허가',
    out: 1,
    radio: [
      [
        APP,
        'GARAM 320, one two miles from touchdown, maintain three thousand feet until established, cleared ILS approach runway zero seven.',
        '가람 320, 착륙 지점까지 12마일. 전파 길에 올라탈 때까지 3,000피트를 지키고, 활주로 07로 ILS 접근을 허가합니다.',
        'ILS는 활주로에서 쏘는 전파 길입니다. 좌우와 높낮이를 모두 안내합니다.',
      ],
      [
        ME,
        'Maintain three thousand feet until established, cleared ILS approach runway zero seven, GARAM 320.',
        '전파 길에 올라탈 때까지 3,000피트 유지, 활주로 07 ILS 접근 허가 받았습니다. 가람 320.',
        '접근 허가와 착륙 허가는 다릅니다. 아직 착륙하라는 말은 듣지 못했습니다.',
      ],
    ],
    d: '비행기는 자동조종으로 활주로를 향해 3,000 ft에서 날고 있습니다. 오른쪽에 한라산이 보입니다. 지금 이야기하는 곳은 제주 접근 관제(121.2)입니다.',
  },
  {
    ph: 0,
    t: 'LS, APPR',
    a: 'ON, ON',
    tg: ['lsL', 'fappr'],
    auto: () => (S.v.lsL = S.v.fappr = 1),
    need: () => V('lsL') && V('fappr'),
    pa: 'descent',
    v: 1,
    d: 'LS를 누르면 PFD에 전파 길에서 얼마나 벗어났는지 보라색 표시로 나타납니다. APPR을 누르면 자동조종이 그 길을 타고 내려갑니다.',
  },
  {
    ph: 0,
    t: 'FLAPS',
    a: '1',
    ...put({ flap: 1 }),
    ...CO.flap('one', '1'),
    nx: 1,
    v: 1,
    d: '느린 속도에서도 떠 있을 수 있게 날개를 조금씩 넓힙니다. 플랩마다 넘으면 안 되는 속도가 있어 줄어든 다음에 내립니다.',
  },
  {
    ph: 0,
    t: 'FLAPS',
    a: '2',
    ...put({ flap: 2 }),
    ...CO.flap('two', '2'),
    pa: 'landing',
    wait: () => (S.fl.rt && !S.fl.cap ? S.fl.togo : S.fl.z / NM) < 9.9,
    nx: 1,
    v: 1,
    d: '활공로를 타기 전에 2까지 내립니다. 보라색 세로 표시가 가운데로 오면 내려가기 시작합니다.',
  },
  {
    ph: 1,
    t: 'LDG GEAR',
    a: 'DOWN',
    ...put({ gear: 1 }),
    wait: () => S.fl.alt < 2500,
    need: () => S.gr > 0.98,
    radio: [[ME, 'Gear down.', '바퀴를 내려 주세요.', '']],
    co: [[MATE, 'Gear down. Three green.', '바퀴가 내려갔습니다. 초록 불 세 개.']],
    v: 1,
    d: '2,500에서 1,500 ft 사이에 바퀴를 내립니다. 초록 삼각형 세 개가 모두 켜져야 내려가 잠긴 것입니다.',
  },
  {
    ph: 1,
    t: 'FLAPS',
    a: '3',
    ...put({ flap: 3 }),
    ...CO.flap('three', '3'),
    nx: 1,
    v: 1,
    d: '속도가 줄면서 기수 각도도 바뀝니다.',
  },
  {
    ph: 1,
    t: 'FLAPS',
    a: 'FULL',
    ...put({ flap: 4 }),
    ...CO.flap('full', 'FULL'),
    nx: 1,
    v: 1,
    d: '착륙 모양이 완성됩니다. 속도는 접근 속도(여기서는 137노트, 예시)까지 줄어듭니다.',
  },
  {
    ph: 1,
    t: 'SPLRS, NOSE, RWY TURN OFF',
    a: 'ARM, T.O, ON',
    ...put({ spd: 1, nose: 2, rwyt: 1 }),
    v: 1,
    d: '바퀴가 닿는 순간 날개의 판이 펴지도록 스포일러를 대기시키고, 바퀴와 함께 앞쪽 등도 켭니다.',
  },
  {
    ph: 1,
    t: 'CABIN',
    a: 'READY 듣기',
    out: 1,
    radio: [
      [
        CREW,
        'Cabin is ready for landing.',
        '객실 착륙 준비가 끝났습니다.',
        '승객과 승무원이 모두 앉아 벨트를 맸다는 뜻입니다.',
      ],
    ],
    end: () => (S.cab = 1),
    d: '안전띠 표시를 켜면 승무원이 객실을 정리하고, 끝나면 조종실에 알려 줍니다. ECAM 목록의 CABIN이 초록으로 바뀝니다.',
  },
  CL(
    1,
    'LANDING',
    '착륙 모양이 모두 갖춰진 뒤에 읽는 마지막 목록입니다. 두 줄뿐인 것은 이때 바깥과 속도를 보는 일이 더 중요하기 때문입니다.',
    [
      ['ECAM memo', 'ECAM 목록', 'Landing, no blue.', '착륙 준비, 파란 글 없습니다.', ['ewd'], ldMemo],
      ['Cabin', '객실', 'Ready.', '준비됐습니다.', ['ewd'], () => S.cab],
    ],
  ),
  tuneStep(1, '118.550', '제주 관제탑', '전파 길에 올라탔으니 접근 관제가 관제탑으로 넘겨줍니다.', [
    [
      APP,
      'GARAM 320, contact Jeju Tower, one one eight decimal five five.',
      '가람 320, 제주 관제탑 118.55로 연락하세요.',
      '착륙 허가는 접근 관제가 아니라 관제탑이 줍니다.',
    ],
    [ME, 'One one eight decimal five five, GARAM 320.', '118.55, 가람 320.', ''],
  ]),
  {
    ph: 1,
    t: 'LANDING CLEARANCE',
    a: '착륙 허가',
    out: 1,
    radio: [
      [
        ME,
        'Jeju Tower, GARAM 320, ILS runway zero seven.',
        '제주 관제탑, 가람 320, 활주로 07로 ILS 접근 중입니다.',
        '',
      ],
      [
        TWR,
        'GARAM 320, wind zero six zero degrees, six knots, runway zero seven, cleared to land.',
        '가람 320, 바람은 60도에서 6노트, 활주로 07, 착륙을 허가합니다.',
        '이 말을 듣지 못하면 내려앉지 않고 다시 올라갑니다.',
      ],
      [
        ME,
        'Runway zero seven, cleared to land, GARAM 320.',
        '활주로 07, 착륙 허가 받았습니다. 가람 320.',
        '어느 활주로인지와 착륙 허가를 함께 되풀이합니다.',
      ],
    ],
    co: [[MATE, 'Runway in sight.', '활주로가 보입니다.']],
    d: '1,000 ft까지 속도와 자세와 플랩이 모두 안정되어 있어야 합니다. 그렇지 않으면 착륙을 포기하고 다시 올라갑니다(복행).',
  },
  {
    ph: 2,
    t: 'AP',
    a: 'OFF',
    tg: ['takeoverL'],
    auto: () => press('takeoverL'),
    need: () => !V('ap1') && !V('ap2'),
    co: [
      [ME, 'Autopilot off.', '자동조종을 껐습니다.'],
      [MATE, 'Checked.', '확인했습니다.'],
    ],
    wait: () => S.fl.alt < 700,
    nx: 1,
    v: 1,
    d: '스틱의 빨간 버튼을 눌러 자동조종을 끕니다. 500 ft쯤부터 손으로 내립니다. 자동추력은 그대로 둡니다.',
  },
  {
    ph: 2,
    t: 'RUNWAY 07',
    a: '중심선 맞추기',
    out: 1,
    need: () => S.fl.alt < 40 || S.fl.ph !== 'app',
    fly: 1,
    nx: 1,
    v: 1,
    d: '활주로 07은 방위 70도쯤을 향합니다. 활주로 왼쪽의 등 네 개(PAPI)를 보세요. 빨강 둘, 하양 둘이면 높이가 맞습니다. 빨강이 많으면 낮고, 하양이 많으면 높은 것입니다.',
    live: () => [
      ['500 ft', S.fl.said['Five hundred']],
      ['200 ft: 활주로가 보이는지 결정', S.fl.said.Minimum],
      ['50 ft: 활주로 시작점', S.fl.said.Fifty],
    ],
  },
  {
    ph: 2,
    t: 'FLARE',
    a: '스틱 살짝 당기기',
    tg: ['stickL'],
    auto: () => ((S.v.stickL = 2), later(() => (S.v.stickL = 0), 1500)),
    need: () => S.fl.pulled || S.ldg,
    nx: 1,
    look: 1,
    v: 1,
    d: '30 ft쯤에서 기수를 조금 들어 내려가는 속도를 줄입니다. 너무 늦으면 쿵 닿습니다.',
  },
  {
    ph: 2,
    t: 'THR LEVERS',
    a: 'IDLE',
    ...put({ thr1: 1, thr2: 1 }),
    need: () => S.ldg,
    nx: 1,
    v: 1,
    d: '비행기가 “RETARD”라고 말합니다. 추력 레버를 끝까지 당겨 힘을 뺍니다.',
  },
  {
    ph: 3,
    t: 'THR LEVERS',
    a: 'REV',
    ...put({ thr1: 0, thr2: 0 }),
    nx: 1,
    v: 1,
    d: '바퀴가 닿으면 레버를 더 뒤로 당겨 엔진 바람을 앞으로 내보냅니다. 날개 위의 판도 펴져 비행기를 땅에 눌러 줍니다.',
  },
  {
    ph: 3,
    t: 'THR LEVERS',
    a: 'IDLE',
    ...put({ thr1: 1, thr2: 1 }),
    wait: () => S.fl.said['70'],
    nx: 1,
    v: 1,
    d: '70노트에서 줄이기 시작합니다. 느려진 뒤에도 쓰면 앞의 먼지를 엔진이 빨아들일 수 있습니다.',
  },
  {
    ph: 3,
    t: 'BRAKES',
    a: '양발로 밟기',
    tg: ['toeL'],
    auto: () => ((S.v.toeL = 3), later(() => (S.v.toeL = 0), 1800)),
    need: () => S.fl.mb,
    nx: 1,
    v: 1,
    d: '40노트쯤에서 페달 위쪽을 두 발로 밟으면 자동 브레이크가 풀리고 발로 조절하게 됩니다.',
  },
  {
    ph: 3,
    t: 'VACATE',
    a: '활주로 비우기',
    out: 1,
    need: () => S.fl.did === 'vacate',
    fly: 1,
    radio: [
      [
        TWR,
        'GARAM 320, vacate right, contact Jeju Ground one two one decimal six seven five.',
        '가람 320, 오른쪽으로 나가서 제주 지상 관제 121.675로 연락하세요.',
        '뒤에서 내리는 비행기가 있으므로 활주로를 빨리 비워 줍니다.',
      ],
      [ME, 'Vacate right, one two one decimal six seven five, GARAM 320.', '오른쪽으로 나가서 121.675, 가람 320.', ''],
    ],
    v: 1,
    d: '15노트쯤으로 줄여 유도로로 빠져나갑니다. 비행기 꼬리까지 다 나온 다음 멈춥니다.',
  },
];

const mkPark = () => [
  tuneStep(
    0,
    '121.675',
    '제주 지상 관제',
    '활주로를 비우면서 관제탑이 불러 준 주파수입니다. 유도로 안내는 지상 관제가 맡습니다.',
  ),
  {
    ph: 0,
    t: 'TAXI TO STAND',
    a: '주기장 안내',
    out: 1,
    radio: [
      [
        ME,
        'Jeju Ground, GARAM 320, runway zero seven vacated.',
        '제주 지상 관제, 가람 320, 활주로 07을 비웠습니다.',
        '',
      ],
      [
        GND,
        'GARAM 320, taxi to stand one four via Papa, Romeo.',
        '가람 320, 유도로 P와 R을 따라 14번 주기장으로 가세요.',
        '',
      ],
      [
        ME,
        'Taxi to stand one four via Papa, Romeo, GARAM 320.',
        '유도로 P와 R을 따라 14번 주기장으로 가겠습니다. 가람 320.',
        '14(one four)를 41(four one)로 잘못 들으면 다른 자리로 갑니다. 되풀이하는 까닭이 바로 이런 실수를 잡기 위해서입니다.',
      ],
    ],
    d: '활주로를 완전히 벗어난 다음에 정리를 시작합니다.',
  },
  {
    ph: 0,
    t: 'SPLRS, FLAPS',
    a: 'RET, 0',
    ...put({ spd: 0, flap: 0 }),
    pa: 'arrive',
    v: 1,
    d: '펴 두었던 스포일러와 플랩을 접습니다.',
  },
  {
    ph: 0,
    t: 'LAND, STROBE, NOSE',
    a: 'OFF, AUTO, TAXI',
    ...put({ landl: 1, landr: 1, strobe: 1, nose: 1 }),
    v: 1,
    d: '다른 조종사의 눈이 부시지 않게 밝은 등을 끕니다.',
  },
  {
    ph: 0,
    t: 'RADAR, PWS, TCAS',
    a: 'OFF, OFF, STBY',
    ...put({ wxsys: 1, pws: 0, tcasm: 0 }),
    v: 1,
    d: '지상에는 사람이 있으므로 전파를 쏘는 레이더를 끕니다.',
  },
  {
    ph: 0,
    t: 'APU MASTER, START',
    a: 'ON, 누르기',
    tg: ['apum', 'apus'],
    auto: () => (V('apum') || operate('apum', 1), S.apu.on || press('apus')),
    need: () => S.apu.avail,
    live: () => [
      ['MASTER SW 켜기', V('apum')],
      ['START 누르기', S.apu.on || S.apu.avail],
      ['AVAIL이 켜짐', S.apu.avail],
    ],
    v: 1,
    d: '엔진을 끄면 전기와 에어컨이 끊깁니다. 그 전에 APU를 켜 둡니다.',
  },
  CL(
    0,
    'AFTER LANDING',
    '한 줄짜리 목록입니다. 주기장에는 사람이 있으므로 전파를 쏘는 장치가 꺼졌는지 한 번 더 봅니다.',
    [
      [
        'Radar and predictive windshear',
        '레이더와 돌풍 예측',
        'Off.',
        '껐습니다.',
        ['wxsys', 'pws'],
        () => V('wxsys') === 1 && !V('pws'),
      ],
    ],
  ),
  {
    ph: 0,
    t: 'PARKING BRK',
    a: 'OFF',
    ...put({ park: 0 }),
    d: '풀고 주기장으로 들어갑니다.',
  },
  {
    ph: 0,
    t: '주기장',
    a: '천천히 들어가기',
    out: 1,
    go: () => flGo('stand'),
    need: () => S.fl.did === 'stand',
    fly: 1,
    d: '터미널 벽의 안내 표시나 지상 직원의 손짓을 보고 정해진 자리에 멈춥니다.',
  },
  {
    ph: 1,
    t: 'PARKING BRK',
    a: 'ON',
    ...put({ park: 1 }),
    v: 1,
    d: '멈추면 먼저 주차 브레이크를 겁니다.',
  },
  {
    ph: 1,
    t: 'NOSE, RWY TURN OFF',
    a: 'OFF',
    ...put({ nose: 0, rwyt: 0 }),
    v: 1,
    d: '앞에 있는 지상 직원을 위해 등을 끕니다.',
  },
  {
    ph: 1,
    t: 'APU BLEED',
    a: 'ON',
    ...put({ apubl: 1 }),
    v: 1,
    d: '엔진을 끄기 바로 전에 켭니다. 일찍 켜면 엔진 배기가스가 객실로 들어올 수 있습니다.',
  },
  {
    ph: 1,
    t: 'ENG MASTER 1·2',
    a: 'OFF',
    ...put({ mst1: 0, mst2: 0 }),
    need: () => S.eng[1].n1 < 5 && S.eng[2].n1 < 5,
    watch: ['ewd', 'sd'],
    live: () => [
      ['1번 엔진 N1 5% 아래', S.eng[1].n1 < 5],
      ['2번 엔진 N1 5% 아래', S.eng[2].n1 < 5],
    ],
    v: 1,
    pa: 'disarm',
    paAt: () => !V('mst1') && !V('mst2'),
    d: '연료를 끊어 엔진을 멈춥니다. 회전수가 5% 아래로 떨어질 때까지 기다립니다.',
  },
  {
    ph: 1,
    t: 'SEAT BELTS, BEACON',
    a: 'OFF, OFF',
    ...put({ seatb: 0, beacon: 0 }),
    co: [
      [GC, 'Cockpit, ground. Chocks are in place.', '조종실, 지상입니다. 바퀴에 고임목을 괬습니다.'],
      [ME, 'Chocks in place. Thank you.', '고임목 확인했습니다. 감사합니다.'],
    ],
    v: 1,
    d: '안전띠 표시가 꺼지면 승객이 일어납니다. 빨간 비컨이 꺼지면 지상 직원이 비행기에 다가올 수 있습니다.',
  },
  {
    ph: 1,
    t: 'FUEL PUMPS',
    a: '모두 OFF',
    ...put({ fl1: 0, fl2: 0, fc1: 0, fc2: 0, fr1: 0, fr2: 0 }),
    v: 1,
    d: '엔진이 멈췄으니 연료 펌프 여섯 개를 모두 끕니다. 흰 OFF가 켜집니다.',
  },
  CL(1, 'PARKING', '조종석을 떠나기 전에 비행기가 움직이지 않고, 엔진과 펌프가 꺼졌는지 봅니다.', [
    ['Park brake or chocks', '주차 브레이크나 고임목', 'Set.', '걸려 있습니다.', ['park'], () => V('park')],
    ['Engines', '엔진', 'Off.', '껐습니다.', ['mst1', 'mst2'], () => !V('mst1') && !V('mst2')],
    ['Wing lights', '날개 비추는 등', 'Off.', '꺼져 있습니다.', ['wingl'], () => !V('wingl')],
    [
      'Fuel pumps',
      '연료 펌프',
      'Off.',
      '껐습니다.',
      ['fl1', 'fl2', 'fc1', 'fc2', 'fr1', 'fr2'],
      () => ALL({ fl1: 0, fl2: 0, fc1: 0, fc2: 0, fr1: 0, fr2: 0 }),
    ],
    ['Yellow electric pump', '노란 계통 전기 펌프', 'Off.', '꺼져 있습니다.', ['hye'], () => !V('hye')],
  ]),
  {
    ph: 1,
    t: '탑승교',
    a: '문에 붙는 중',
    out: 1,
    need: () => S.fl.jk === 1,
    fly: 1,
    pa: 'bye',
    d: '엔진이 멈추고 비컨이 꺼진 것을 보고 탑승교가 왼쪽 앞문으로 다가옵니다. 다 붙으면 문을 열고 승객이 내립니다.',
  },
];

const mkSecure = () => [
  {
    ph: 0,
    t: 'ADIRS 1, 2, 3',
    a: 'OFF',
    ...put({ ir1: 0, ir2: 0, ir3: 0 }),
    v: 1,
    d: '위치 계산을 마칩니다. PFD와 ND가 사라집니다.',
  },
  { ph: 0, t: 'CREW SUPPLY', a: 'OFF', ...put({ crewoxy: 0 }), v: 1, d: '조종사용 산소를 잠급니다.' },
  {
    ph: 0,
    t: 'APU BLEED',
    a: 'OFF',
    ...put({ apubl: 0 }),
    v: 1,
    d: '공기를 먼저 끊어 APU를 식힙니다.',
  },
  {
    ph: 0,
    t: 'EMER EXIT LT, NO SMOKING',
    a: 'OFF',
    ...put({ emexit: 0, nosmk: 0 }),
    v: 1,
    d: '이 등을 켜 둔 채 전원을 끄면 비상등 배터리가 닳습니다.',
  },
  {
    ph: 1,
    t: 'APU MASTER SW',
    a: 'OFF',
    ...put({ apum: 0 }),
    need: () => S.apu.n < 7,
    watch: ['sd'],
    live: () => [['APU가 멈춤', S.apu.n < 7]],
    v: 1,
    d: 'APU를 끕니다. 화면이 꺼지고 배터리만 남습니다. 실제로는 배터리를 끄기 전에 2분쯤 기다립니다.',
  },
  { ph: 1, t: 'NAV & LOGO', a: 'OFF', ...put({ navl: 0 }), v: 1, d: '마지막까지 켜 두었던 날개 끝 등을 끕니다.' },
  {
    ph: 1,
    t: 'BAT 1 + 2',
    a: 'OFF',
    ...put({ bat1: 0, bat2: 0 }),
    v: 1,
    d: '조종석이 다시 깜깜해집니다. 처음 들어왔을 때와 같은 상태입니다.',
  },
  CL(1, 'SECURING THE AIRCRAFT', '비행기를 떠나기 전의 마지막 목록입니다. 깜깜하지만 스위치 위치로 확인합니다.', [
    ['Oxygen', '조종사 산소', 'Off.', '잠갔습니다.', ['crewoxy'], () => !V('crewoxy')],
    ['Emergency exit light', '비상구 조명', 'Off.', '껐습니다.', ['emexit'], () => !V('emexit')],
    ['Batteries', '배터리', 'Off.', '껐습니다.', ['bat1', 'bat2'], () => !V('bat1') && !V('bat2')],
  ]),
];

const mkFire = () => [
  {
    ph: 0,
    t: 'MASTER WARN',
    a: '눌러서 소리 끄기',
    go: () => ((S.fire[1] = 1), (S.hard = 1)),
    radio: [[MATE, 'Engine one fire!', '1번 엔진에 불이 났습니다!', '']],
    tg: ['mwL'],
    auto: () => press('mwL'),
    need: () => S.al2.fire1 && S.al2.fire1.ack,
    v: 1,
    d: '1번 엔진에 불이 났습니다. 연속음이 울리고 빨간 등이 깜빡입니다. 먼저 소리를 꺼서 서로 말을 들을 수 있게 합니다. 비행기를 모는 일이 언제나 먼저입니다.',
  },
  {
    ph: 0,
    t: 'ECAM',
    a: '할 일 읽기',
    radio: [[ME, 'ECAM actions.', 'ECAM 목록을 읽고 처리해 주세요.', '']],
    chk: ['ewd'],
    v: 1,
    d: '위쪽 ECAM에 빨간 ENG 1 FIRE와 파란 할 일 목록이 떴습니다. 한 사람이 읽고 한 사람이 합니다. 끝낸 줄은 사라집니다.',
  },
  {
    ph: 1,
    t: 'THR LEVER 1',
    a: 'IDLE',
    ...put({ thr1: 1 }),
    radio: [
      [MATE, 'Thrust lever one, confirm?', '1번 추력 레버, 맞습니까?', '손을 댄 채로 묻고, 답을 들은 뒤에 움직입니다.'],
      [ME, 'Confirmed.', '맞습니다.', ''],
    ],
    d: '불이 난 쪽 추력을 줄입니다. 두 사람이 같은 쪽인지 손가락으로 짚어 확인합니다. 멀쩡한 엔진을 끄는 실수를 막으려는 것입니다.',
  },
  {
    ph: 1,
    t: 'ENG MASTER 1',
    a: 'OFF',
    ...put({ mst1: 0 }),
    radio: [
      [
        MATE,
        'Engine master one, confirm?',
        '1번 엔진 마스터, 맞습니까?',
        '손을 댄 채로 묻고, 답을 들은 뒤에 움직입니다.',
      ],
      [ME, 'Confirmed.', '맞습니다.', ''],
    ],
    d: '1번 엔진으로 가는 연료를 끊습니다.',
  },
  {
    ph: 1,
    t: 'ENG 1 FIRE P/B',
    a: '덮개 열고 누르기',
    tg: ['fire1'],
    auto: () => S.fpb[1] || press('fire1'),
    need: () => S.fpb[1],
    radio: [
      [
        MATE,
        'Engine one fire push button, confirm?',
        '1번 엔진 화재 버튼, 맞습니까?',
        '손을 댄 채로 묻고, 답을 들은 뒤에 움직입니다.',
      ],
      [ME, 'Confirmed.', '맞습니다.', ''],
    ],
    v: 1,
    d: '누르면 버튼이 튀어나오면서 연료, 유압, 공기, 전기가 한꺼번에 끊깁니다. 옆의 SQUIB 등은 소화병을 쏠 준비가 됐다는 뜻입니다.',
  },
  {
    ph: 2,
    t: 'AGENT 1',
    a: 'DISCH',
    tg: ['ag11'],
    auto: () => S.agt[11] || press('ag11'),
    need: () => S.agt[11],
    co: [[MATE, 'Agent one, discharged.', '첫 번째 소화병을 쐈습니다.']],
    v: 1,
    d: '첫 번째 소화병을 쏩니다. 주황 DISCH가 켜지면 병이 비었다는 뜻입니다. 실제로는 엔진 바람이 줄도록 10초쯤 기다렸다가 쏜다고 알려져 있습니다.',
  },
  {
    ph: 2,
    t: 'AGENT 2',
    a: 'DISCH',
    tg: ['ag12'],
    auto: () => S.agt[12] || press('ag12'),
    need: () => S.agt[12] && !S.fire[1],
    co: [[MATE, 'Fire light is out.', '빨간 등이 꺼졌습니다.']],
    live: () => [
      ['두 번째 소화병 쏘기', S.agt[12]],
      ['빨간 FIRE 등이 꺼짐', !S.fire[1]],
    ],
    d: '30초가 지나도 빨간 등이 꺼지지 않으면 두 번째를 쏩니다. 한쪽 엔진에 쓸 수 있는 병은 두 개뿐입니다.',
  },
  {
    ph: 2,
    t: 'MAYDAY',
    pa: 'stay',
    a: '무전으로 알리기',
    out: 1,
    radio: [
      [
        ME,
        'Mayday, mayday, mayday, Gimpo Ground, GARAM 320, engine fire, number one engine, now extinguished, on taxiway Romeo, request fire service, one five six persons on board.',
        '메이데이, 메이데이, 메이데이. 김포 지상 관제, 가람 320, 1번 엔진에 불이 났고 지금은 꺼졌습니다. 유도로 R에 있습니다. 소방대를 요청합니다. 탑승 인원은 156명입니다.',
        '목숨이 위험한 비상일 때 세 번 외칩니다. 누구를 부르는지, 내 이름, 무슨 일인지, 바라는 것, 위치, 탑승 인원을 이어서 말합니다. 급하지만 당장 위험하지는 않으면 PAN-PAN을 세 번 말합니다.',
      ],
      [
        GND,
        'GARAM 320, roger mayday, fire service on the way.',
        '가람 320, 메이데이 알겠습니다. 소방대가 가고 있습니다.',
        '',
      ],
    ],
    vt: 1,
    d: '급한 일이 끝난 다음에 말합니다. 조종하기, 방향 잡기, 그다음이 말하기 순서입니다.',
  },
];

const mkApuFire = () => [
  {
    ph: 0,
    t: 'MASTER WARN',
    a: '눌러서 소리 끄기',
    go: () => (S.fire.A = 1),
    radio: [[MATE, 'APU fire!', 'APU에 불이 났습니다!', '']],
    tg: ['mwL'],
    auto: () => press('mwL'),
    need: () => S.al2.fireA && S.al2.fireA.ack,
    v: 1,
    d: '꼬리의 APU에 불이 났습니다. 먼저 소리를 끄고 ECAM을 읽습니다.',
  },
  {
    ph: 0,
    t: 'APU FIRE P/B',
    a: '덮개 열고 누르기',
    tg: ['fireA'],
    auto: () => S.fpb.A || press('fireA'),
    need: () => S.fpb.A,
    v: 1,
    d: 'APU의 연료와 공기가 끊기고 발전기가 떨어집니다. APU가 멈추면서 교류 전기가 끊겨 화면이 꺼질 수 있습니다. 그래서 지상 전원을 먼저 쓰기도 합니다.',
  },
  {
    ph: 0,
    t: 'AGENT',
    a: 'DISCH',
    tg: ['agA'],
    auto: () => S.agt.A || press('agA'),
    need: () => S.agt.A && !S.fire.A,
    co: [[MATE, 'Fire light is out.', '빨간 등이 꺼졌습니다.']],
    live: () => [
      ['소화병 쏘기', S.agt.A],
      ['빨간 FIRE 등이 꺼짐', !S.fire.A],
    ],
    v: 1,
    d: 'APU의 소화병은 하나입니다. 쏘고 나서 빨간 등이 꺼지는지 봅니다.',
  },
  {
    ph: 0,
    t: 'APU MASTER SW',
    a: 'OFF',
    ...put({ apum: 0 }),
    d: '스위치도 꺼 둡니다. 지상에 사람이 없을 때 불이 나면 저절로 끄는 장치도 있습니다.',
  },
];

/* pre: 시작할 때 비행기 상태(app.js의 prep이 읽는다) */
const PROCS = {
  start: {
    n: '엔진 시동',
    s: '깜깜한 조종석에서 엔진 시동까지',
    ph: PH0,
    mk,
    pre: 'cold',
    h: '시동이 끝났습니다',
    get e() {
      return late
        ? '1번 엔진만 돌고 있습니다. 2번은 활주하다가 활주로 가까이에서 켭니다. 이제 지상 활주로 이어 가 보세요.'
        : '두 엔진이 아이들로 돌고, 전기와 유압과 공기를 엔진이 직접 만들고 있습니다. 이제 지상 활주로 이어 가 보세요.';
    },
    nx: 'taxi',
  },
  taxi: {
    n: '지상 활주',
    s: '뒤로 밀고 활주로 앞까지',
    ph: ['뒤로 밀기', '굴러가기', '이륙 준비'],
    mk: mkTaxi,
    pre: 'ready',
    h: '활주로 앞에 도착했습니다',
    e: '이륙 준비가 끝났습니다. 관제탑에 준비됐다고 말할 차례입니다.',
    nx: 'to',
  },
  to: {
    n: '이륙',
    s: '활주로에서 5,000 ft까지',
    ph: ['활주로 들어가기', '이륙', '상승'],
    mk: mkTO,
    pre: 'hold',
    h: '이륙했습니다',
    e: '',
    nx: 'cr',
  },
  cr: {
    n: '상승·순항·강하',
    s: '5,000 ft에서 28,000 ft로, 제주 앞까지',
    ph: ['상승', '순항', '강하', '접근 준비'],
    mk: mkCR,
    pre: 'clb',
    h: '제주 앞까지 왔습니다',
    e: '',
    nx: 'ld',
  },
  ld: {
    n: '착륙',
    s: '12해리 앞에서 활주로를 벗어날 때까지',
    ph: ['접근 시작', '착륙 준비', '마지막 접근', '감속'],
    mk: mkLD,
    pre: 'app',
    h: '착륙했습니다',
    e: '',
    nx: 'park',
  },
  park: {
    n: '착륙 뒤와 주기',
    s: '주기장에 세우고 엔진 끄기',
    ph: ['활주로를 벗어난 뒤', '주기'],
    mk: mkPark,
    pre: 'vac',
    h: '승객이 내립니다',
    e: '엔진이 멈추고 APU가 전기와 공기를 대고 있습니다.',
    nx: 'off',
  },
  off: {
    n: '전원 끄기',
    s: '하루의 마지막 비행 뒤',
    ph: ['계통 끄기', '전원 내리기'],
    mk: mkSecure,
    pre: 'apu',
    h: '모두 껐습니다',
    e: '조종석이 처음처럼 깜깜해졌습니다.',
    nx: 'start',
  },
  fire: {
    em: 1,
    n: '엔진 화재',
    s: '경보가 울리면 무엇부터 할까',
    ph: ['알아차리기', '엔진 끄기', '불 끄기'],
    mk: mkFire,
    pre: 'mid',
    h: '불을 껐습니다',
    e: '실제로는 비행 중인지 지상인지, 불이 꺼졌는지에 따라 할 일이 달라집니다. 순서는 배우기 쉽게 줄였습니다.',
    nx: 'afire',
  },
  afire: {
    em: 1,
    n: 'APU 화재',
    s: '꼬리 쪽 작은 엔진에 불이 났을 때',
    ph: ['APU 화재'],
    mk: mkApuFire,
    pre: 'apux',
    h: '불을 껐습니다',
    e: '소화병을 쓴 비행기는 정비를 받아야 다시 날 수 있습니다.',
    nx: 'start',
  },
};
/* 누가 하는 일인가. 자료에서 확인한 단계만 붙이고 나머지는 비운다(SOURCES.md). 항공사마다 다를 수 있다
   C 기장, F 부기장, PF 조종 담당, PM 감시 담당, B 둘 다. 무전과 주파수 맞추기는 모두 PM, 체크리스트는 둘 다 */
const WHO = {
  start: {
    'BAT 1 + 2': 'F',
    'EXT PWR': 'F',
    'APU FIRE TEST': 'F',
    'ADIRS 1, 2, 3': 'F',
    'APU MASTER SW': 'F',
    'APU START': 'F',
  },
  taxi: { 'FLIGHT CONTROLS': 'B' },
  to: { ROTATE: 'PF', 'LDG GEAR': 'PM', FLAPS: 'PM' },
  ld: { FLAPS: 'PM', 'LDG GEAR': 'PM', AP: 'PF', FLARE: 'PF', 'THR LEVERS': 'PF', BRAKES: 'PF' },
  off: { 'ADIRS 1, 2, 3': 'C', 'EMER EXIT LT, NO SMOKING': 'F', 'BAT 1 + 2': 'F' },
  fire: { ECAM: 'PM', MAYDAY: 'PM' },
};
const WHON = { C: '기장', F: '부기장', PF: 'PF(조종 담당)', PM: 'PM(감시 담당)', B: '기장·부기장 함께' };
// 관제사와 하는 말인가(조종실 안에서 하는 말과 인터폰은 아니다)
const atc = (who) => ![ME, MATE, CREW, GC, ATIS].includes(who);
const onAir = (s) => !!s.radio && s.radio.some((r) => atc(r[0]));
const whoOf = (s) => (s.cl ? 'B' : WHO[proc]?.[s.t] || (s.f || (s.out && onAir(s)) ? 'PM' : ''));
let proc = 'start',
  PH = PH0,
  STEPS = mk();
function setProc(k) {
  proc = k;
  PH = PROCS[k].ph;
  STEPS = PROCS[k].mk();
}
const targets = (s) =>
  s.cl
    ? s.cl[clRow(s)][4] || []
    : s.tg || s.chk || (s.do ? s.do.map((d) => d[0]) : s.pressAll || (s.press ? [s.press] : []));
const heard = (s) => !s.radio || s.rd >= s.radio.length;
// gate: 때가 되기 전에는 미리 맞춰 두어도 끝난 것으로 치지 않는다(허가받기 전의 고도)
const done = (s) =>
  (s.wait && !s.wait() && (s.gate || !(s.do && s.do.every((d) => V(d[0]) === d[1])))) || (s.radio && !heard(s) && s.out)
    ? false
    : s.chk
      ? !!s.seen
      : (s.do ? s.do.every((d) => V(d[0]) === d[1]) : true) && (s.need ? !!s.need() : true);
/* DCDU 화면에 띄울 마지막 관제 지시 */
let lastATC = '';
const radioNow = () => lastATC;
