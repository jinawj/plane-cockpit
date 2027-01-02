/* 같은 주파수에서 들리는 다른 비행기의 무전. 항공사 이름, 편명, 내용은 모두 지어낸 예시다(실제 교신을 옮긴 것이 아니다).
   우리가 맞춘 주파수(S.rf.L.a)의 묶음에서 아무거나 골라 app.js의 trafTick이 한 토막씩 튼다.
   줄: [1 비행기 | 0 관제사, 영어, 한국어 뜻]. $는 호출부호로 바뀐다. 문구를 바꾸면 scripts/voices.mjs를 다시 돌린다
   쓸 때 지킬 것: 우리 순항고도(280)와 겹치게 하지 않는다. 우리가 쓸 활주로에 이착륙 허가를 주지 않는다 */
'use strict';
const OTH = '다른 비행기';
const TRCO = { HANBIT: '한빛', NARAE: '나래', MIRU: '미루', SORA: '소라' };
const TRAFFIC = (() => {
  const T = (who, list) =>
    list.map(([cs, ...l]) => {
      const ko = cs.replace(/^\w+/, (m) => TRCO[m]);
      return l.map(([me, en, k]) => [me ? OTH : who, en.replaceAll('$', cs), k.replaceAll('$', ko)]);
    });
  return {
    130.875: T(RMP, [
      [
        'HANBIT 214',
        [1, 'Gimpo Apron, $, stand one two, request start-up.', '김포 계류장 관제, $, 12번 주기장, 시동을 요청합니다.'],
        [0, '$, start-up approved.', '$, 시동을 승인합니다.'],
        [1, 'Start-up approved, $.', '시동 승인 받았습니다. $.'],
      ],
      [
        'NARAE 508',
        [
          0,
          '$, hold position, company traffic pushing back behind you.',
          '$, 그 자리에서 기다리세요. 뒤에서 같은 회사 비행기가 밀려 나오고 있습니다.',
        ],
        [1, 'Holding position, $.', '기다리겠습니다. $.'],
      ],
      [
        'MIRU 731',
        [1, 'Gimpo Apron, $, request pushback.', '김포 계류장 관제, $, 뒤로 밀기를 요청합니다.'],
        [0, '$, stand by, one aircraft passing behind.', '$, 잠시 기다리세요. 뒤로 비행기 한 대가 지나갑니다.'],
        [1, 'Standing by, $.', '기다리겠습니다. $.'],
      ],
      [
        'SORA 126',
        [
          1,
          'Gimpo Apron, $, stand two three, we need five more minutes, one passenger missing.',
          '김포 계류장 관제, $, 23번 주기장, 승객 한 명이 아직 타지 않아 5분이 더 필요합니다.',
        ],
        [0, '$, roger, call when ready.', '$, 알겠습니다. 준비되면 부르세요.'],
      ],
    ]),
    118.1: T(TWR, [
      [
        'NARAE 417',
        [1, 'Gimpo Tower, $, ILS runway three two left.', '김포 관제탑, $, 활주로 32L로 ILS 접근 중입니다.'],
        [0, '$, continue approach, number two.', '$, 접근을 계속하세요. 두 번째 순서입니다.'],
        [1, 'Continue approach, number two, $.', '접근 계속, 두 번째, $.'],
      ],
      [
        'HANBIT 362',
        [1, 'Gimpo Tower, $, ready for departure.', '김포 관제탑, $, 출발 준비가 됐습니다.'],
        [
          0,
          '$, hold short of runway three two right, number two for departure.',
          '$, 활주로 32R 앞에서 기다리세요. 출발은 두 번째입니다.',
        ],
        [1, 'Holding short runway three two right, $.', '활주로 32R 앞에서 기다리겠습니다. $.'],
      ],
      [
        'SORA 645',
        [
          0,
          '$, contact Gimpo Apron, one three zero decimal eight seven five.',
          '$, 김포 계류장 관제 130.875로 연락하세요.',
        ],
        [1, 'One three zero decimal eight seven five, $, good day.', '130.875, $, 수고하세요.'],
      ],
    ]),
    125.15: T(DEP, [
      [
        'MIRU 283',
        [
          1,
          'Seoul Departure, $, passing two thousand, climbing five thousand feet.',
          '서울 출발 관제, $, 2,000피트를 지나 5,000피트로 상승 중입니다.',
        ],
        [0, '$, radar contact, maintain five thousand feet.', '$, 레이더에 보입니다. 5,000피트를 유지하세요.'],
        [1, 'Maintain five thousand, $.', '5,000피트 유지, $.'],
      ],
      [
        'HANBIT 905',
        [
          0,
          '$, turn left heading one eight zero, vectors for spacing.',
          '$, 왼쪽으로 돌아 기수방위 180도. 앞 비행기와 간격을 벌리는 것입니다.',
        ],
        [1, 'Left heading one eight zero, $.', '왼쪽으로 180도, $.'],
      ],
      [
        'NARAE 156',
        [
          1,
          'Seoul Departure, $, request left ten degrees to avoid weather.',
          '서울 출발 관제, $, 구름을 피해 왼쪽으로 10도 돌기를 요청합니다.',
        ],
        [0, '$, approved, report clear of weather.', '$, 승인합니다. 구름을 벗어나면 알려 주세요.'],
        [1, 'Left ten degrees, will report, $.', '왼쪽 10도, 벗어나면 알리겠습니다. $.'],
      ],
    ]),
    126.175: T(ACC, [
      [
        'SORA 318',
        [
          1,
          'Incheon Control, $, maintaining flight level two four zero.',
          '인천 관제소, $, 비행고도 240을 유지하고 있습니다.',
        ],
        [0, '$, Incheon Control, radar contact.', '$, 인천 관제소입니다. 레이더에 보입니다.'],
      ],
      [
        'HANBIT 472',
        [0, '$, descend to flight level one six zero.', '$, 비행고도 160까지 내려가세요.'],
        [1, 'Descend flight level one six zero, $.', '비행고도 160까지 강하, $.'],
      ],
      [
        'MIRU 590',
        [
          0,
          '$, reduce speed to two five zero knots, traffic ahead is slower.',
          '$, 250노트로 줄이세요. 앞 비행기가 더 느립니다.',
        ],
        [1, 'Speed two five zero, $.', '속도 250노트, $.'],
      ],
    ]),
    132.15: T(ACC, [
      [
        'NARAE 824',
        [
          1,
          'Incheon Control, $, light to moderate turbulence at flight level three two zero, request flight level three six zero.',
          '인천 관제소, $, 비행고도 320에서 조금 세게 흔들립니다. 비행고도 360을 요청합니다.',
        ],
        [0, '$, climb to flight level three six zero.', '$, 비행고도 360까지 상승하세요.'],
        [1, 'Climb flight level three six zero, thank you, $.', '비행고도 360까지 상승, 감사합니다. $.'],
      ],
      [
        'HANBIT 651',
        [1, 'Incheon Control, $, any ride reports ahead?', '인천 관제소, $, 앞쪽에 흔들린다는 보고가 있습니까?'],
        [
          0,
          '$, one aircraft reported light turbulence near MANGI, smooth after that.',
          '$, 한 대가 망이 근처에서 약하게 흔들렸고 그 뒤로는 조용했다고 합니다.',
        ],
        [1, 'Thank you, $.', '감사합니다. $.'],
      ],
      [
        'SORA 207',
        [
          0,
          "$, traffic, one o'clock, one zero miles, opposite direction, flight level three zero zero.",
          '$, 1시 방향 10마일에 마주 오는 비행기가 있습니다. 비행고도 300입니다.',
        ],
        [1, 'Looking for traffic, $.', '찾고 있습니다. $.'],
        [1, 'Traffic in sight, $.', '비행기가 보입니다. $.'],
      ],
      [
        'MIRU 439',
        [
          0,
          '$, contact Incheon Control, one two three decimal seven two five.',
          '$, 인천 관제소 123.725로 연락하세요.',
        ],
        [1, 'One two three decimal seven five two, $.', '123.752, $.'],
        [0, '$, negative, one two three decimal seven two five.', '$, 아닙니다. 123.725입니다.'],
        [1, 'One two three decimal seven two five, sorry, $.', '123.725, 죄송합니다. $.'],
      ],
      [
        'HANBIT 118',
        [1, 'Incheon Control, $, request direct DALSU.', '인천 관제소, $, 달수로 곧장 가기를 요청합니다.'],
        [0, '$, stand by.', '$, 기다리세요.'],
        [0, '$, proceed direct DALSU.', '$, 달수로 곧장 가세요.'],
        [1, 'Direct DALSU, $.', '달수로 직행, $.'],
      ],
      [
        'NARAE 376',
        [0, '$, Incheon Control, how do you read?', '$, 인천 관제소입니다. 잘 들립니까?'],
        [1, 'Incheon Control, $, reading you five, go ahead.', '인천 관제소, $, 아주 잘 들립니다. 말씀하세요.'],
        [0, '$, maintain flight level three four zero.', '$, 비행고도 340을 유지하세요.'],
        [1, 'Maintain flight level three four zero, $.', '비행고도 340 유지, $.'],
      ],
      [
        'SORA 562',
        [0, '$, turn right ten degrees for spacing.', '$, 간격을 벌리게 오른쪽으로 10도 도세요.'],
        [1, 'Right ten degrees, $.', '오른쪽 10도, $.'],
      ],
      [
        'MIRU 885',
        [1, 'Incheon Control, $, with you, flight level three two zero.', '인천 관제소, $, 비행고도 320으로 왔습니다.'],
        [0, '$, Incheon Control, radar contact.', '$, 인천 관제소입니다. 레이더에 보입니다.'],
      ],
    ]),
    123.725: T(ACC, [
      [
        'HANBIT 733',
        [1, 'Incheon Control, $, request descent.', '인천 관제소, $, 강하를 요청합니다.'],
        [
          0,
          '$, unable due to traffic, expect descent in two minutes.',
          '$, 다른 비행기 때문에 지금은 안 됩니다. 2분 뒤를 예상하세요.',
        ],
        [1, 'Roger, standing by, $.', '알겠습니다. 기다리겠습니다. $.'],
      ],
      [
        'SORA 491',
        [0, '$, say Mach number.', '$, 지금 마하 속도를 말해 주세요.'],
        [1, 'Mach decimal seven eight, $.', '마하 0.78, $.'],
        [0, '$, maintain Mach decimal seven six or less.', '$, 마하 0.76 아래로 유지하세요.'],
        [1, 'Mach decimal seven six or less, $.', '마하 0.76 이하, $.'],
      ],
      [
        'NARAE 260',
        [
          1,
          'Incheon Control, $, smooth ride at flight level three four zero.',
          '인천 관제소, $, 비행고도 340은 흔들림이 없습니다.',
        ],
        [0, '$, thank you for the report.', '$, 보고 감사합니다.'],
      ],
      [
        'MIRU 154',
        [
          1,
          'Incheon Control, $, request ten miles right of track due to weather.',
          '인천 관제소, $, 구름 때문에 항로 오른쪽으로 10마일 벗어나기를 요청합니다.',
        ],
        [0, '$, approved, report back on track.', '$, 승인합니다. 항로로 돌아오면 알려 주세요.'],
        [1, 'Approved ten miles right, will report, $.', '오른쪽 10마일 승인, 돌아오면 알리겠습니다. $.'],
      ],
      [
        'HANBIT 947',
        [
          0,
          '$, contact Incheon Control, one two four decimal five two five, good day.',
          '$, 인천 관제소 124.525로 연락하세요. 수고하세요.',
        ],
        [1, 'One two four decimal five two five, $, good day.', '124.525, $, 수고하세요.'],
      ],
      [
        'SORA 830',
        [
          0,
          '$, climb to flight level three zero zero, expedite passing two nine zero.',
          '$, 비행고도 300까지 상승하세요. 290까지는 서둘러 주세요.',
        ],
        [1, 'Climb flight level three zero zero, expediting, $.', '비행고도 300까지 상승, 서두르겠습니다. $.'],
      ],
      [
        'NARAE 612',
        [0, '$, Incheon Control.', '$, 인천 관제소입니다.'],
        [0, '$, Incheon Control, do you read?', '$, 인천 관제소입니다. 들립니까?'],
        [1, 'Incheon Control, $, sorry, go ahead.', '인천 관제소, $, 죄송합니다. 말씀하세요.'],
        [0, '$, proceed direct DOTOL.', '$, 도톨로 곧장 가세요.'],
        [1, 'Direct DOTOL, $.', '도톨로 직행, $.'],
      ],
    ]),
    124.525: T(ACC, [
      [
        'MIRU 372',
        [
          0,
          '$, reduce speed to two eight zero knots, number three for Jeju.',
          '$, 280노트로 줄이세요. 제주 도착 세 번째입니다.',
        ],
        [1, 'Speed two eight zero, number three, $.', '속도 280노트, 세 번째, $.'],
      ],
      [
        'HANBIT 586',
        [
          1,
          'Incheon Control, $, passing one two thousand, climbing flight level two four zero.',
          '인천 관제소, $, 12,000피트를 지나 비행고도 240으로 상승 중입니다.',
        ],
        [0, '$, radar contact.', '$, 레이더에 보입니다.'],
      ],
      [
        'SORA 149',
        [0, '$, contact Jeju Approach, one two one decimal two.', '$, 제주 접근 관제 121.2로 연락하세요.'],
        [1, 'One two one decimal two, $.', '121.2, $.'],
      ],
    ]),
    121.2: T(APP, [
      [
        'NARAE 703',
        [0, '$, reduce speed to one eight zero knots.', '$, 180노트로 줄이세요.'],
        [1, 'Speed one eight zero, $.', '속도 180노트, $.'],
      ],
      [
        'HANBIT 295',
        [
          0,
          '$, turn left heading zero nine zero, you are number two.',
          '$, 왼쪽으로 돌아 기수방위 90도. 두 번째 순서입니다.',
        ],
        [1, 'Left heading zero nine zero, number two, $.', '왼쪽으로 90도, 두 번째, $.'],
      ],
      [
        'MIRU 618',
        [1, 'Jeju Approach, $, airport in sight.', '제주 접근 관제, $, 공항이 보입니다.'],
        [
          0,
          '$, roger, contact Jeju Tower, one one eight decimal five five.',
          '$, 알겠습니다. 제주 관제탑 118.55로 연락하세요.',
        ],
        [1, 'One one eight decimal five five, $.', '118.55, $.'],
      ],
      [
        'SORA 754',
        [1, 'Jeju Approach, $, maintaining eight thousand feet.', '제주 접근 관제, $, 8,000피트를 유지하고 있습니다.'],
        [
          0,
          '$, expect one zero minutes delay, one aircraft ahead checking the runway wind.',
          '$, 10분쯤 늦어질 수 있습니다. 앞 비행기가 활주로 바람을 살피고 있습니다.',
        ],
        [1, 'Roger, one zero minutes, $.', '알겠습니다. 10분, $.'],
      ],
    ]),
    118.55: T(TWR, [
      [
        'HANBIT 824',
        [1, 'Jeju Tower, $, ready for departure.', '제주 관제탑, $, 출발 준비가 됐습니다.'],
        [
          0,
          '$, hold short of runway zero seven, landing traffic.',
          '$, 활주로 07 앞에서 기다리세요. 내리는 비행기가 있습니다.',
        ],
        [1, 'Holding short runway zero seven, $.', '활주로 07 앞에서 기다리겠습니다. $.'],
      ],
      [
        'NARAE 139',
        [1, 'Jeju Tower, $, ILS runway zero seven.', '제주 관제탑, $, 활주로 07로 ILS 접근 중입니다.'],
        [
          0,
          '$, continue approach, number two, traffic ahead on short final.',
          '$, 접근을 계속하세요. 두 번째입니다. 앞 비행기가 곧 내립니다.',
        ],
        [1, 'Continue approach, number two, $.', '접근 계속, 두 번째, $.'],
      ],
    ]),
    121.675: T(GND, [
      [
        'SORA 476',
        [
          0,
          '$, give way to the Airbus from your right, then continue taxi.',
          '$, 오른쪽에서 오는 에어버스를 먼저 보내고 계속 가세요.',
        ],
        [1, 'Giving way to the Airbus, $.', '에어버스를 먼저 보내겠습니다. $.'],
      ],
      [
        'MIRU 927',
        [1, 'Jeju Ground, $, request taxi.', '제주 지상 관제, $, 지상 활주를 요청합니다.'],
        [
          0,
          '$, stand by, one aircraft vacating the runway.',
          '$, 기다리세요. 비행기 한 대가 활주로에서 나오고 있습니다.',
        ],
        [1, 'Standing by, $.', '기다리겠습니다. $.'],
      ],
    ]),
  };
})();
/* 토막을 섞어 하나씩 꺼낸다. 다 쓰기 전에는 되풀이하지 않는다 */
const trafBag = {};
const trafPick = (hz) => {
  const all = TRAFFIC[+hz];
  if (!all) return null;
  if (!trafBag[hz]?.length) trafBag[hz] = all.map((_, i) => i).sort(() => Math.random() - 0.5);
  return all[trafBag[hz].pop()];
};
// 다음 토막까지의 쉼(ms). 공항 둘레는 바쁘고 항로는 한가하다
const trafGap = () => (S.fl.ph === 'enr' ? 35000 + Math.random() * 55000 : 20000 + Math.random() * 35000);
/* 지금 다른 비행기의 무전이 들려도 되는 때인가: 이륙 활주, 이륙 직후, 착륙 직전에는 조용히 한다 */
const trafOK = () => {
  const f = S.fl;
  if (!TRAFFIC[+S.rf.L.a] || !V('acpLr0') || PROCS[proc].em || f.call) return false;
  if (/^(roll|flare|roll2)$/.test(f.ph) || (f.ph === 'lined' && thrHi(2))) return false;
  return !((f.ph === 'climb' && f.alt < 3000) || (f.ph === 'app' && f.alt < 1200));
};
