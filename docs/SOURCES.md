# 출처

에어버스 원문 매뉴얼은 하나도 직접 확인하지 못했습니다. 아래는 공개 자료이며, FlyByWire 안내서는 시뮬레이터용 A320**neo** 문서입니다. 이 모형은 A320ceo(CFM56) 시동을 기준으로 하므로 neo와 다른 수치는 그대로 옮기면 안 됩니다.

## FlyByWire A32NX 안내서

- [조종석 전체](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/)
- 오버헤드: [ELEC](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/elec/), [FUEL](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/fuel/), [HYD](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/hyd/), [APU](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/apu/), [AIR COND](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/ac/), [ADIRS](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/adirs/), [EXT LT](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/ext-lt/), [FIRE](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/fire/), [ANTI ICE](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/anti-ice/)
- [엔진 패널](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/pedestal/engine/), [ECAM 조종 패널](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/pedestal/ecam-control/), [FCU](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/glareshield/fcu/)
- 절차: [전원 넣기](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/starting-the-aircraft/), [엔진 시동과 지상 활주](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/engine-start-taxi/)

- 이륙, 착륙, 정리: [이륙·상승·순항](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/takeoff-climb-cruise/), [착륙](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/landing/), [착륙 뒤](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/after-landing/), [전원 끄기](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/powering-down/)

## 공항과 항로

항공정보간행물(AIP)은 **2026년 12월 23일판**을 2027-01-02에 열어 확인했습니다. 지금은 달라졌을 수 있습니다.

- [김포 RKSS](https://aim.koca.go.kr/eaipPub/Package/2026-12-23-AIRAC/html/eAIP/KR-AD-2.RKSS-en-GB.html): 활주로 길이와 방위, 주파수, ILS, 등화(32R에는 중심선등이 없음, 14R/32L에는 있음), 활주로 포장(32R 양 끝은 콘크리트), 출발 절차 목록(32L/R에서 Y711은 RNAV BULTI 2T)
- [김포 출발 절차 도표](<https://aim.koca.go.kr/eaipPub/Package/2026-11-12/pdf/AD/RKSS/(2-14)%20SID.pdf>)(2026-11-12 도표): BULTI 2T의 지점 TD040~TD200의 좌표와 차례
- [제주 RKPC](https://aim.koca.go.kr/eaipPub/Package/2026-12-23-AIRAC/html/eAIP/KR-AD-2.RKPC-en-GB.html): 활주로, 주파수, ILS, 07 활주로 등화(중심선등 15m 간격, 가장자리 등 60m 간격), 도착 유도로
- [ENR 3.3](https://aim.koca.go.kr/eaipPub/Package/2026-12-23-AIRAC/html/eAIP/KR-ENR-3.3-en-GB.html): 항공로 Y711의 지점 좌표(MONSI~ELPOS). 구간 거리는 2022-12-15판에서 읽은 값 그대로이고 이번에는 다시 읽지 않았습니다
- 착지 표지(조준점 400m, 접지구역 150m 간격): ICAO Annex 14를 옮긴 2차 자료([Annex 14 실무 지침 사본](https://www.iacm.gov.mz/uploads/regulations/regulation-1767602225252-237425438.pdf), [SKYbrary](https://skybrary.aero/articles/touchdown-zone-tdz))의 검색 요약으로 확인했습니다. 원문 표를 직접 읽지는 못했습니다
- 화면의 PAPI는 활주로 시작에서 360m입니다. 실제 위치(AIP의 MEHT로 계산하면 400m 안팎)보다 조금 앞인데, 이 화면의 착륙 길(시작점 통과 50ft)에 맞춘 값입니다
- 공항 주변 도로와 건물(`public/js/city.js`): [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 2027-01-02에 Overpass API(`https://overpass-api.de/api/interpreter`)로 받았고, 사용 조건은 같은 날 저작권 안내 쪽에서 확인했습니다(출처를 밝히고, 고친 자료도 같은 조건으로 나눈다). 줄인 결과만 저장소에 있습니다
  - 범위(남,서,북,동): 김포 37.47,126.70,37.63,126.90, 제주 33.44,126.38,33.53,126.62. 파일 이름: `gimpo-buildings.json`, `gimpo-roads.json`, `jeju-buildings.json`, `jeju-roads.json`(합쳐 약 58MB)
  - 건물: `[out:json];way[building](범위);out tags geom;`, 도로: `[out:json];way[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified)(_link)?$"](범위);out tags geom;`
  - 높이나 층수가 적힌 건물은 김포 48,430채 가운데 15,701채, 제주 11,833채 가운데 963채입니다. 나머지 높이는 종류와 넓이로 어림했습니다
- 활주로, 유도로, 터미널, 해안선의 좌표: [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자(ODbL)
- 지상 차량이 다니는 도로: 같은 OpenStreetMap의 계류장 안 도로(2027-01-02에 받음, `data/rkss-road.json`, `data/rkpc-road.json`). 도로 자리는 실제 자료이고, 어느 차가 어느 길을 도는지, 차의 수와 속도, 서 있는 비행기, 탑승교 자리와 길이는 **지어낸 것**입니다
- 지상 차량, 장비, 유리 탑승교의 모양: 특정 제품이 아니라 일반적인 생김새로 직접 만들었습니다. 도면과 대조하지 않았습니다. 김포·제주의 실제 탑승교가 유리로 되어 있는지는 확인하지 않았습니다
- 참고: [김포](https://en.wikipedia.org/wiki/Gimpo_International_Airport), [제주](https://en.wikipedia.org/wiki/Jeju_International_Airport), [경로 1](https://jetstreamvirtual.com/routes/jja-rkss-rkpc), [경로 2](https://flightplandatabase.com/plan/7118491)

## 순항 경로 (S12)

- 경로 지점과 고도 제한: [제주 도착 절차 DOTOL 2P](https://aim.koca.go.kr/eaipPub/Package/2026-12-23-AIRAC/html/eAIP/KR-AD-2.RKPC-en-GB.html)(2026-10-15 도표: PC726 9,000 ft 이하, BIROM 7,000 ft, MANBA 220노트, YUMIN 4,000 ft 이상 195노트, 10,000 ft 아래 250노트, 전이고도 14,000 ft, 전이면 FL140), ILS Z 활주로 07(2026-04-30 도표: LIMSO 2,900 ft, 강하각 3.0°)
- 인천 관제소 구역 주파수: AIP ENR 2.1(2026-12-23판). Gunsan Low 126.175, Gunsan High 132.15, Gwangju High 123.725, Jeju North 124.525. 호출 이름 'Incheon Control'은 AIP에서 찾지 못했고 [IVAO 한국 지부 위키](https://wiki.xe.ivao.aero/South_Korea)(모의 관제망) 검색 요약에서만 확인했습니다
- 순항고도 28,000 ft, 마하 .78, 상승·강하 비율, 허가 순서, 구역이 바뀌는 자리는 **예시이며 미검증**입니다
- 해안선, 강, 도시 자리: [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자(ODbL). 줄인 결과만 `public/map/`과 `public/js/routemap.js`에 있습니다
- 땅 높이: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)(Mapzen 제작, AWS 공개 자료). [원자료 표기](https://github.com/tilezen/joerd/blob/master/docs/attribution.md): SRTM(미국 지질조사국), ETOPO1(미국 해양대기청) 등

## 항공무전

원칙(먼저 부르기, 복창, 글자 읽기, 'takeoff'라는 말을 아끼는 까닭, 조난 호출)만 확인했고 **문구는 예시이며 미검증**입니다.

- [음성 기호](https://en.wikipedia.org/wiki/NATO_phonetic_alphabet), [테네리페 참사](https://en.wikipedia.org/wiki/Tenerife_airport_disaster), [Mayday](https://en.wikipedia.org/wiki/Mayday), [Pan-pan](https://en.wikipedia.org/wiki/Pan-pan), [항공교통관제](https://en.wikipedia.org/wiki/Air_traffic_control), [비행고도](https://en.wikipedia.org/wiki/Flight_level)

## 체크리스트와 기내방송

- 체크리스트 10개의 항목과 답: [FlyByWire A32NX 체크리스트](https://docs.flybywiresim.com/pilots-corner/a32nx/assets/sop/A32NX%20Documentation/FBW%20A32NX%20Checklist.pdf)(2024-04-01판, 원문 읽음). 모의비행용이고 에어버스 공식 자료가 아니다. 공식 매뉴얼과는 대조하지 못했다. 이 사이트에 없는 장치의 항목은 줄이거나 뺐다.
- 김포에서 시동과 밀기 허가를 130.875에 호출부호와 주기장 번호를 대며 요청하고, 32R·32L을 쓸 때 남동쪽으로 밀며, 비행 허가는 121.975에서 받는다: [김포 AIP 2022-12-15판](https://aim.koca.go.kr/eaipPub/Package/2022-12-15/html/eAIP/KR-AD-2.RKSS-en-GB.html). 계류장 규칙은 2026-12-23판에서 다시 확인하지 않았다.
- 기내방송의 문구와 시점은 지어낸 예시다. 공식 순서 자료는 찾지 못했다.
- 한국어 음성: [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2)(Apache 2.0). 글로 말투를 지시해 만든 합성 목소리(`scripts/cabin-ref.flac`, 2027-01-02에 사용자가 고름)를 기준으로 모든 문장을 만들었다. 실존 인물의 목소리를 따라 하지 않았다. AI 음성이라고 화면에 밝히고, 남을 사칭하는 데 쓰지 않는다. 모델 파일은 저장소와 사이트에 올리지 않는다.

## 개별 사실

| 내용                                                                                      | 출처                                                                                                                                                                          | 믿을 만한 정도                                                                                          |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| CFM 자동 시동: N2 16% 점화, 22% 연료, 50% 스타터 차단, 약 60% 아이들                      | [Brainscape 학습 카드](https://brainscape.com/flashcards/engines-cfm-732428/packs/1377277)                                                                                    | 낮음. 개인이 만든 카드                                                                                  |
| 1번 엔진 먼저 시동(2025년 초 변경)                                                        | FlyByWire 엔진 시동 안내, [PPRuNe 토론](https://www.pprune.org/tech-log/664362-a320-engine-start-procedure-change.html)                                                       | 중간. 두 곳이 일치하지만 에어버스 원문은 못 봄                                                          |
| 페달을 끝까지 밟으면 앞바퀴 약 6도                                                        | [PPRuNe, FCTM 인용이라고 함](https://www.pprune.org/tech-log/298488-a320-rudder-pedal-advice.html)                                                                            | 중간                                                                                                    |
| PEDAL DISC의 역할                                                                         | [MSFS 포럼](https://forums.flightsimulator.com/t/tiller-nose-wheel-a330-a320-a321-a400-broken/745543), [FSLabs 지원 문서](https://support.flightsimlabs.com/kb/faq.php?id=36) | 중간                                                                                                    |
| 천장 패널의 검은 원통(`gasp1`, `gasp2`): 목록에 "3rd and 4th occupant air outlets"가 있다 | [에어버스 조종실 교육 자료 STL 945.7136/97, 2.20쪽](https://www.slideshare.net/slideshow/a320-flight/253226898)                                                               | 이름은 중간(다른 사람이 올린 사본). 그림 속 자리가 이 원통인지는 확인하지 못해 화면에 '추정'이라고 쓴다 |

## 경고음과 음성

- 빨간 경고는 되풀이되는 차임, 노란 주의는 한 번 울리는 차임: [FlyByWire 경고등 안내](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/glareshield/warning/). 음높이(1000 Hz와 3000·5000 Hz 배음)와 간격(0.24초)은 사용자가 준 [유튜브 녹음](https://www.youtube.com/watch?v=mJB_WkTVPwA)에서 잰 값이다. 공식 수치로 확인한 것은 아니다.
- 안전띠 표시등: 켜면 낮은 한 음이 객실에 울리고, 문을 닫은 조종석에서는 거의 안 들린다: [FlyByWire 표시등 안내](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/signs/). [다른 글](https://airhostess.es/significado-dings-chimes-avion/)은 높은 한 음이라고 해서 음높이는 미검증이다. 지금 높이(486 Hz)는 사용자 영상에서 쟀다.
- 비행기가 고도를 읽어 준다(1000, 500, 100, 50, 그 아래 10 ft마다)와 Retard: [FlyByWire 자동착륙 안내](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-advanced-guides/flight-guidance/autoland/). 실제로 부르는 고도는 항공사가 고른다고 하며(검색 결과에서만 봤고 원문은 열지 않았다), 2500, 400, Hundred above와 Retard를 20 ft 근처에서 시작하는 것은 미검증이다.
- V1은 동료 조종사가 부르게 했다. A320에 자동 V1 호출이 없다는 말은 포럼 글에서만 봐서 미검증이다.
- 자동조종 해제음(830 Hz 떨림 세 번)은 녹음에서 쟀지만 그 소리가 해제음이라는 것은 추정이다.
- 스위치와 레버 소리의 높이와 길이는 사용자 영상에서 쟀다. 음원은 넣지 않았다.
- APU는 조종실에서 대체로 안 들리고, 환기와 에어컨이 꺼져 아주 조용할 때나 들린다: [AVSIM 포럼](https://www.avsim.com/forums/topic/112164-shouldnt-you-be-able-to-hear-the-apu/)(검색 결과 발췌만 봤고 원문은 열지 않았다). 지금 크기(환기 소리보다 약 3 dB 작게)는 어림이고 실제로 잰 값이 아니다.
- PTU는 첫 엔진 시동 때 막혀 있고(주차 브레이크를 걸고 ENG MASTER 하나만 켠 상태) 두 번째 시동 때 자체 시험을 한다: [PPRuNe](https://www.pprune.org/tech-log/652452-a320-ptu-inhibited.html)(검색 결과 요약만 봤고 원문은 열지 않았다). 시험이 8초 이어지는 것은 아래 녹음의 길이에 맞춘 어림이다.
- PTU 소리는 바퀴 가까이, 날개 부근 객실 바닥 아래에서 나고 압력 차가 500 psi일 때 돈다. 조종석에서는 안 들린다는 조종사 말도 있다: [The Points Guy](https://thepointsguy.com/news/why-airbus-planes-sometimes-bark/). 엔진 하나로 다닐 때와 시동·정지 때 들린다: [위키백과](https://en.wikipedia.org/wiki/Power_transfer_unit). 압력이 오르내려 켜졌다 꺼졌다 한다: [Ask the Pilot](https://askthepilot.com/?p=3047). 셋 다 원문을 읽었고, 스포일러 소리라는 자료는 없었다.
- 승객이 PTU를 듣는 때는 두 번째 엔진 시동 무렵이 가장 흔하다. 푸시백 직후일 때가 많고, 엔진 하나로 활주하면 활주 중에 2번을 켜면서 들린다. 엔진 하나로 활주하는 동안에는 노랑 전기 펌프로 PTU가 덜 돌게 한다. 시험은 보통 몇 초지만 2분까지 갈 수 있다: [Simple Flying](https://simpleflying.com/why-some-aircraft-aircraft-bark/). 엔진 하나로 활주하는 동안에도 흔히 들린다는 글: [ecamtrainer](https://ecamtrainer.com/guides/a320-ptu)(앞 글과 어긋난다). 둘 다 2027-01-02에 원문을 읽었다. 에어버스 공식 자료는 찾지 못했다.
- ‘1번만 켜고 활주’(`mkLate`)에서 2번을 켜기 전에 노랑 전기 펌프를 끄는 것은 [Airliners.net](https://www.airliners.net/forum/viewtopic.php?t=1359531) 글의 검색 결과 요약만 봤다(원문은 열리지 않았다). 활주로 700 m 앞에서 켜는 것과 단계 순서는 쉽게 줄인 어림이다.
- PTU 소리의 높이(축 배음 9배와 11배가 1060·860 Hz에서 310 Hz로 1초 동안 미끄러지고, 그 뒤 313 Hz가 으뜸), 1/6 옥타브 띠마다의 크기, 빠른 떨림의 깊이(약 0.45)와 간격(0.34~0.41초)은 사용자가 준 객실 녹음(유튜브 쇼츠 3oYbmX6c2Ak)에서 쟀다. 축과 이의 수는 음의 비율에서 짐작한 것이고 실제 부품의 수로 확인한 것이 아니다. 음원은 넣지 않았다. 조종석에서의 크기는 사용자가 원해 실제보다 키웠고, 오래 돌 때 쉬는 길이는 어림이다.
- 플랩·슬랫이 움직일 때의 모터 소리는 포럼 글의 검색 결과 요약만 봤다. 높이(196 Hz)와 크기, 한 칸에 3.3초 걸리는 것은 모두 어림이다.
- 무전과 호출 음성: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)(Apache 2.0)으로 만들었다. 실제 녹음이 아니다. 비행기 음성은 높이를 사용자 녹음(약 115 Hz)에 맞추고 스피커처럼 가공했다.
- 엔진 화재 때 되풀이 차임이 울리고 MASTER WARN이나 화재 버튼으로 끈다: [NASA 자료](https://hsi.arc.nasa.gov/flightcognition/download/appendix/A320/4_A320%20EngineFailureFire%20.pdf). 음높이와 간격은 없다. 화장실 연기 경고음(392 Hz)은 다른 소리다: [BEA 부록](https://bea.aero/fileadmin/documents/etudes/feucockpitEN/8.Appendix_Lavatory.pdf).

## 화면과 조명

- 화면 구성: [PFD](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/pfd/), [ECAM 계통 페이지](https://www.aviationhunt.com/airbus-a320-ecam-sd-pages/), [E/WD](https://www.aviationhunt.com/?p=5192). 수치는 예시다.
- 조명 노브: [INT LT](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/ovhd/int-lt/)
- 글자가 빛나는 원리(투명판 위에 흰 층, 빛 막는 층, 겉색을 쌓고 글자만 깎아 뒤에서 비춘다): [F-15 모의 패널 제작기](https://f15sim.com/?p=70), [MSFS 포럼](https://forums.flightsimulator.com/t/diy-backlit-panels/613861), [SAE AS7788](https://saemobilus.sae.org/content/AS7788A/). 에어버스 문서로는 확인하지 못했다.
- 밤의 주황 조명: [Pilots of America](https://www.pilotsofamerica.com/community/threads/question-about-the-cockpit-illumination-colour-of-the-airbus-320.142360/)
- 조종석 모양: [a320.xga.ie](https://a320.xga.ie/)의 파노라마에서 잰 어림값
- 스위치와 노브의 겉모습(반짝이는 금속 토글, 밝은 회색 새틴 노브, 반광 검은 버튼, 무광 패널, 광택 있는 검은 트림 휠과 레버 손잡이): [오버헤드 사진](https://commons.wikimedia.org/wiki/File:Overhead_panel_of_A320_aircraft_at_parking_stand.jpg), [추력레버 사진](https://commons.wikimedia.org/wiki/File:Thrust_levers_of_an_Airbus_A320.jpg), 위 파노라마. 눈으로 본 모양뿐이고 소재 이름(합금, 도금, 수지)은 확인하지 못했다.
- 재질에 따른 소리: 울림이 죽는 빠르기가 높이보다 재질을 더 잘 알려 준다([Klatzky, Pai, Krotkov 2000](https://www.cs.ubc.ca/labs/lci/papers/docs2000/pai-KlaPai00.pdf), 검색 결과의 발췌만 봤다). `sound.js`의 울림 값은 잰 것이 아니라 추정이다.

## 비행기 겉모양

- 길이, 폭, 바퀴·문·엔진·플랩 덮개의 자리: 에어버스가 공항용으로 공개한 [A320 Aircraft Characteristics](https://www.airbus.com/sites/default/files/2023-05/Airbus-techdata-AC-A320_0523.pdf)(2023년 5월 판)의 치수 그림. 숫자만 쓰고 그림은 옮기지 않았다.
- 날개와 꼬리의 앞뒤 자리는 그 그림에서 눈으로 잰 어림이다. 날개 두께와 비틀림, 파일런 모양, 색은 어림이다.
- 팬 날개 36장: [CFM56](https://en.wikipedia.org/wiki/CFM_International_CFM56)(CFM56-5 계열 전체의 숫자로 적혀 있고 -5B만 따로 확인하지는 못했다)

## 약어 풀이와 담당 표시

- 약어의 영어 원말(`js/gloss.js`): [FlyByWire Airbus Terms and Abbreviations](https://docs.flybywiresim.com/pilots-corner/airliner/abbreviations/). PM, PAPI, IDG는 [위키백과 항공 약어 목록](https://en.wikipedia.org/wiki/List_of_aviation,_avionics,_aerospace_and_aeronautical_abbreviations)을 요약해 읽었다(믿을 만한 정도 낮음). V1 풀이는 원말이 아니라 뜻이다.
- 담당(`steps.js`의 `WHO`)은 **학습 자료 수준**이며 에어버스 공식 자료가 아니다. 항공사마다 다를 수 있다.

| 내용                                                     | 출처                                                                                                                                                             | 믿을 만한 정도                      |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 지상의 전원, APU 화재 시험과 시동, ADIRS를 부기장(CM2)이 | [A320 절차 학습 자료](https://www.slideshare.net/KevinMndez19/a320pdf), [A320 Smart Checklist](https://drsafak.github.io/Safak/A320_Smart_Checklist/prelim.html) | 낮음                                |
| 끝내기의 ADIRS는 기장, 배터리와 표시등은 부기장          | 위 Smart Checklist만                                                                                                                                             | 낮음                                |
| 비행 중 PF/PM 구분                                       | [A320 Normal Procedures 학습 자료](https://www.slideshare.net/slideshow/a320-normalprocedures/183095436)                                                         | 낮음                                |
| 무전과 체크리스트 읽기는 PM                              | [SKYbrary PF/PM](https://skybrary.aero/articles/pilot-flying-pf-and-pilot-monitoring-pm)                                                                         | 검색 결과 발췌만 봄(원문 열기 실패) |
| 기어와 플랩은 PF가 말하고 PM이 조작                      | [Flight Safety Foundation 자료](https://humansystems.arc.nasa.gov/flightcognition/Publications/FSF_Monitoring_FINAL.pdf)                                         | 검색 결과 발췌만 봄                 |
| FLIGHT CONTROLS는 둘 다 확인                             | [FlyByWire 체크리스트](https://docs.flybywiresim.com/pilots-corner/a32nx/assets/sop/A32NX%20Documentation/FBW%20A32NX%20Checklist.pdf)                           | 원문 읽음                           |
| 로테이트, 플레어, AP 해제, 추력, 브레이크는 PF           | '조종 담당'이라는 말뜻에서 따른 것                                                                                                                               | 짐작                                |

## 피치 트림과 무게 예시 (2027-01-02)

- 이륙 전에 무게중심을 보고 휠 옆 CG 눈금으로 맞추고, 초록 띠가 이륙 범위다. 휠을 손으로 돌리면 전기 조작보다 우선하고 자동조종이 풀린다. 착륙해 자세가 2.5° 아래로 5초 넘게 있으면 0으로 돌아온다: [AviationHunt](https://www.aviationhunt.com/a320-thrust-lever-and-pitch-trim/), [Aviation library](https://aviationlib.com/docs/a320-pitch-trim-wheel/) (둘 다 2차 자료)
- 뜨면 자동 트림이 작동한다: [FlyByWire 트림 휠 안내](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-briefing/flight-deck/pedestal/thrust-pitch-trim/), 시동 뒤 FUEL PRED의 CG로 맞춘다: [FlyByWire MCDU 준비](https://docs.flybywiresim.com/pilots-corner/a32nx/a32nx-beginner-guide/preparing-mcdu/) (모의비행 자료)
- 승객 84 kg(손짐 포함), 국내선 부친 짐 11 kg: EASA 표준값. 검색 결과의 발췌만 봤다
- 빈 비행기 42.6 t, CG 27.4%, 연료 배분은 예시다. CG와 트림 각도의 공식 대응표는 읽지 못했다. UP 0.3은 이 모형의 휠 눈금(사진에서 옮긴 것)에서 읽은 값이다
- 비행 중 트림이 움직이는 폭(`flight.js`의 `autoTrim`)과 V 속도(135/138/142)는 계산한 값이 아니다. 만석 무게로 V 속도를 다시 계산하지 않았다

## 찾지 못한 것

- ENG MASTER와 엔진 화재 조치를 누가 하는지(화면에서 비워 두었다)

- 기내방송을 언제 어떤 순서로 하는지의 공식 자료(화면의 것은 예시)

- 화재 경고음의 공식 음높이와 간격, 조명 노브를 돌릴 때의 소리

- 좌석벨트·금연 표시등 객실 신호음의 정확한 음높이
- 자동조종 중에 스틱이 중립에 머무는 것과 페달의 움직임: 검색 결과에서 발췌만 봤고 원문은 열지 않았다
- 탑승교, 견인차, 표지판, 조명탑의 자리와 움직이는 시간(화면의 것은 어림)
- 노브·스위치 위치별 설명(`js/posinfo.js`)은 자료와 하나씩 대조하지 않았다
- 소화액이 퍼지는 시간, APU 화재 때 저절로 꺼지는 조건, 이륙 설정 경고의 전체 목록, 주차 브레이크 손잡이의 정확한 움직임
- 공항 관제탑의 정확한 자리와 높이(화면의 것은 어림)
- 회로차단기 패널의 실제 배치(사진에서 본 모양만 옮겼다)
- 러더 최대 각도(자료마다 달라 화면에는 %로만 표시)
- 패널의 실제 치수와 정확한 버튼 위치(지금 배치는 일반 지식으로 놓은 것)
