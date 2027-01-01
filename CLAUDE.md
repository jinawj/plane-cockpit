# A320 조종석 둘러보기

비공식 학습용 3D 조종석 웹페이지. **작업을 시작하기 전에 `docs/START-HERE.md`를 읽고, `docs/ROADMAP.md`에서는 맡은 세션 칸만 읽는다.** `docs/HANDOFF.md`(구조 주의점, 한계)와 `docs/TODO-LATER.md`(전에 미뤄 둔 기능)는 필요할 때만 연다.

## 명령

- `npm run dev`: 개발 서버(http://localhost:5173, 휴대폰 접속 주소도 출력)
- `npm run check`: 패널 정의 검사(중복 id, 겹침, 구역 이탈, 절차가 가리키는 장치). 1초 안에 끝난다
- `npm test`: check + 여덟 절차 완주 + 잡고 당기는 조작 + 이어서 하기 + 음성 파일 + 빨리 감기. 창 여러 개로 동시에 돌려 2분쯤. `ONLY=11 node test/smoke.mjs`처럼 묶음 하나만 돌릴 수도 있다. 처음에는 `npx playwright install chromium`(깔린 크롬을 쓰려면 환경 변수 `CHROME`에 경로)
- `node scripts/airports.mjs`: `data/`의 지도 자료로 `public/js/airports.js` 다시 만들기
- `npm run unverified`: `docs/UNVERIFIED.md` 다시 만들기
- `npm run format`

## 지킬 것

- 사용자는 한국어로 대화하고, 화면 글도 한국어다. 장치 이름과 체크리스트 용어(ENG MASTER, IGN/START)는 영어 그대로 둔다.
- **확인하지 않은 내용을 사실처럼 쓰지 않는다.** 설명마다 `v` 값이 있다. `v: 1`은 공개 자료에서 핵심 기능을 확인했다는 뜻이고, 화면에는 확인한 항목에만 '공개 문서 확인'이 붙는다('미검증' 표시는 사용자 결정으로 지웠다. `v` 값과 출처 기록은 계속 지킨다). 자료를 실제로 열어 확인했을 때만 `v: 1`로 바꾸고 `docs/SOURCES.md`에 출처를 적는다.
- 사용자의 판단이 틀렸으면 그렇게 말한다. 무조건 동의하지 않는다.
- 에어버스 로고, 공식 매뉴얼(FCOM 등)의 문장이나 그림을 넣지 않는다. 비공식이라는 안내를 지우지 않는다.
- 계정 만들기, 도메인 구매, 결제, 배포 공개는 사용자가 한다. Claude가 할 일과 사용자가 할 일을 나눠서 알려 준다.
- 휴대폰이 우선이다. 390px 너비에서 먼저 확인한다.
- **커밋은 묻지 않고 한다**(사용자가 2027-01-02에 정함). 작업 하나가 끝나고 `npm test`가 모두 통과하면 `main`에 커밋하고 `git push`한다. 올리면 공개 사이트가 저절로 바뀐다(`.github/workflows/pages.yml`). 하나라도 실패하면 커밋하지 않고 알린다. 사용자 사진, 영상, 개인 정보는 올리지 않는다.
- 검사는 아래 '검사 범위'를 따른다. 장치를 추가하면 `npm run unverified`도 돌린다.

## 검사 범위 (토큰 아끼기)

토큰은 주로 화면 사진과 긴 출력에 든다. 바꾼 만큼만 검사한다.

| 바꾼 것 | 작업 중 | 화면 사진 |
| --- | --- | --- |
| 문서, 주석 | 없음 | 없음 |
| 설명 글(`panels.js`, `posinfo.js`) | `npm run check` | 없음(글이 길어져 카드가 넘칠 것 같을 때만 390px 1장) |
| 패널 배치, 장치 추가 | `npm run check` | 바뀐 곳 390px 1장 |
| 모양, 색, 조명(`scene`, `rear`, `world`, `own`, `displays`) | 없음 | 바뀐 곳만. 조명과 색을 바꿨을 때만 낮·밤 둘 다 |
| 동작(`sim`, `steps`, `flight`, `app`) | 관련 묶음만 `ONLY=n`(`test/smoke.mjs`) | 화면이 달라질 때만 |

- **`npm test` 전체는 커밋 직전에 한 번만.** 문서만 바꾼 커밋은 생략한다. 실패하면 고친 뒤 그 묶음만 `ONLY=n`으로 확인하고, 마지막에 전체를 한 번 더 돌린다.
- 통과 줄은 버리고 본다(Bash): `npm test 2>&1 | grep -v "^통과"; echo "exit ${PIPESTATUS[0]}"`
- 화면 사진은 필요한 부분만 잘라 작게 찍는다. PC 크기는 화면 배치나 UI를 바꿨을 때만 더 찍는다. 고치지 않은 화면은 다시 찍지 않는다.
- 같은 검사를 코드 변화 없이 두 번 돌리지 않는다. 새 검사를 `smoke.mjs`에 더하는 것은 절차나 조작이 깨질 수 있는 문제일 때만 한다.
- 위 표보다 넓게 검사해야 할 것 같으면 이유를 한 줄로 말하고 한다.

## 구조

빌드 없는 정적 사이트. `public/index.html`이 일반 스크립트를 아래 순서로 읽고, **전역 변수를 함께 쓴다.** 순서를 바꾸면 깨진다.

| 파일                  | 하는 일                                                                  | 주요 전역                                                                                     |
| --------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `vendor/three.min.js` | three.js r128 UMD                                                        | `THREE`                                                                                       |
| `js/panels.js`        | 패널·구역·장치 정의와 설명. 단위는 mm, 패널 왼쪽 위가 원점               | `P`, `C`, `M`                                                                                 |
| `js/posinfo.js`       | 노브·스위치·레버의 위치별 설명(전부 미검증)                              | `POSD`                                                                                        |
| `js/sim.js`           | 전기·공압·유압·APU·엔진·조종면 계산, 버튼 점등                           | `S`, `V`, `Q`, `operate`, `press`, `step`, `surfStep`, `lights`, `clk`, `later`, `tune`, `FQ` |
| `js/displays.js`      | PFD, ND, ECAM, MCDU 화면 그리기(512 좌표계 캔버스)                       | `DR`, `drawDU`                                                                                |
| `js/airports.js`      | 김포·제주 배치와 항로(자동 생성, 직접 고치지 않는다)                     | `APT`                                                                                         |
| `js/flight.js`        | 정해진 길을 따라가는 비행과 지상 이동                                    | `flSet`, `flGo`, `flStep`, `gate`, `ROUTE`                                                    |
| `js/steps.js`         | 여덟 절차, 무전, 완료 조건                                               | `PROCS`, `STEPS`, `setProc`, `order`, `targets`, `done`                                       |
| `voice/list.js`       | 미리 만든 음성 목록(`scripts/voices.mjs`가 만든다). `voice/real/`은 공개 금지 | `VOX`                                                                                         |
| `js/gloss.js`         | 약어 풀이 표(카드에서 처음 나온 약어에 밑줄, 찾기에도 나옴)              | `GLOSS`, `glossify`, `glossOpen`, `glossFind`                                                 |
| `js/effect.js`        | 장치를 만진 뒤 실제로 달라진 계산값을 많아야 세 개 알려 줌               | `PROBE`, `EFFECT`, `fxMark`, `fxList`                                                         |
| `js/sound.js`         | 소리 합성과 무전 읽기                                                    | `SND`, `snd`                                                                                  |
| `js/scene.js`         | 3D 조종석, 패널 캔버스, 레버·노브 모양                                   | `PW`, `movers`, `pickables`, `PLACE`                                                          |
| `js/rear.js`          | 좌석, 조종석 뒤쪽 벽·문·콘솔, 창틀, 비상 장비(사진에서 각도를 재어 맞춤) | `rear`, `seats`, `RM`, `EQV`                                                                  |
| `js/world.js`         | 창밖 풍경, 시간대, 빛과 그림자                                           | `renderWorld`, `setTime`, `TODS`, `LU`, `useAP`                                               |
| `js/own.js`           | 바깥에서 보는 우리 비행기(날개, 엔진, 바퀴, 조명)                        | `OW`, `ownStep`, `ownPose`                                                                    |
| `js/app.js`           | 시점 이동, 터치, 설명 카드, 실행 루프                                    | 블록 안에 있음. 시험용으로 `window.__t`만 공개                                                |

- 상태는 모두 `S`에 있다. 스위치 위치는 `S.v[id]`이고 `V(id)`로 읽는다. `resetSim()`이 `S`를 새 객체로 바꾸므로 `S`를 다른 변수에 담아 두지 않는다.
- 패널 하나가 캔버스 한 장이다. 버튼은 그 캔버스를 입힌 입체 조각을 패널마다 하나로 합쳐 그린다(그리기 호출을 줄이려는 구조). 버튼 모양을 바꾸려면 `drawCtl`을 고친다.
- 노브, 토글, 레버는 `buildMover`가 만든 별도 모양이고 `movers[id]()`가 위치를 맞춘다. 추력레버·트림·플랩 둘레의 볼록한 면은 높이 함수(`hump`, `humpT`, `humpF`)를 레버와 함께 쓴다. 추력레버는 1도가 2mm(`SLIDE.thr`)이고 `pedADeco`의 눈금도 같은 비율이라 함께 고친다.
- 패널 바탕(판, 선, 글자, 나사)은 `scene.js`의 `DECO[패널 id]`가 그린다. 페데스탈은 `pedKit`, `pedFDeco`, `pedADeco`, 외곽은 `PEDR`과 `rectsPlate`, 메인 패널은 `mainDeco`와 `mainPlate`다. 장치를 옮기면 바탕의 글자와 선도 함께 옮긴다.
- 조종석의 작은 광원은 `LS` 표에 있고 `lsSet(이름, 세기)`로 켠다. 세기는 `setLamps`가 밝기 노브와 전원을 보고 정한다. 밤에만 색이 바뀌는 광원은 `LSN` 표에 밤 색을 적는다(낮 화면은 그대로). `Mt`로 만든 재질은 `setLight`가 밝기를 덮어쓰므로, 스위치를 따라 빛나야 하면 `glow`에서 뺀다.
- **화질 단계**는 `scene.js`의 `QLT` 표 하나로 정한다(해상도 상한, 그림자 크기, 반사, 바깥 밀도). `setQuality(단계)`가 적용하고 `app.js`의 `quality()`가 설정(`mem.q`)이나 첫 몇 장의 시간으로 고른다. 재질 효과는 셰이더의 `SH.uFx`(0 낮음, 1 보통, 2 높음)로 켜고 끈다. 무거운 효과를 더할 때는 낮음에서 빠지게 한다. 노브 밑 그림자는 `contacts`.
- **몸으로 느끼는 움직임**은 `app.js`의 `shake()`가 그리기 직전에 `cam3`에만 더한다. `view`에는 넣지 않는다. 설정은 `mem.mv`.
- **화면 설정**(위쪽 ‘화면’ 목록: 이름표, 몰입 모드, 전체 화면, 처음으로)은 `app.js`의 `screenUI()`다. 설정은 `mem.tags`, `mem.imm`, `mem.line`. 몰입 모드는 `#app`에 `imm`, 건드린 뒤 4초 동안 `peek`, 할 일 한 줄을 남기면 `oneline` 클래스가 붙는다(`line`은 카드의 다른 모양이라 쓰지 않는다). 3D 화면 위에 새 버튼이나 안내를 더하면 `index.html`의 숨김 선택자에도 넣는다.
- 밤을 고르면 `domeTip()`이 DOME 스위치를 한 번만 알려 준다(`mem.dome`).
- 밤에는 패널 캔버스의 밝은 글자와 선이 주황으로 빛난다. 빛나면 안 되는 부분(종이, 금속)은 어둡게 칠한다.
- 창밖은 따로 그린 뒤 그 위에 조종석을 겹친다. 바깥 재질은 반드시 `wMat(옵션, 종류)`로 만든다. 종류(FLAT, PAVE, WATER, BLD, TERM, CITY, GLASS, HILL, TREE, HULL)에 따라 빛 계산이 달라진다. 그림자는 비행기 앞쪽만 담은 지도 한 장이고 `blocks().mesh()`로 만든 것만 드리운다.
- 절차를 시작할 때의 비행기 상태는 `app.js`의 `prep()`이 만든다. 진행과 설정은 localStorage `a320.v1`에 남는다.
- **소리:** 스위치 소리는 `sound.js`의 `ONE` 표, 장치마다 어떤 소리를 낼지는 `app.js`의 `SNDOF`와 `LEVS`. `snd(이름, x)`의 x는 좌우(-1~1, `sideOf`). 활주로 이음매는 `app.js`의 `roll()`이 거리를 세어 `SND.joint`를 부른다. 어느 이음매가 얼마나 튀는지는 `jolt()`가 정하고 덜컹임도 같은 값을 쓴다(모든 이음매에서 소리를 내면 택시 때 너무 잦다고 사용자가 지적했다). PTU 소리는 `ptuLong`(처음 긴 소리)과 `ptuBark`(되풀이)이고 값은 녹음에서 쟀다. 언제 도는지는 `Q.ptu`. 플랩 모터 소리(`flapRun`)의 빠르기 0.3은 `own.js`의 `c.flap`과 같아야 날개와 함께 멎는다. 비행 중 말은 `flight.js`의 `callout`(동료 조종사)과 `auto`(비행기 음성)로 나눈다. 문구를 바꾸면 `scripts/voices.mjs`를 다시 돌린다.
- 시간은 `performance.now()`와 `setTimeout` 대신 `clk()`와 `later()`를 쓴다. 그래야 일시정지가 통한다.
- 창밖 땅 무늬는 `world.js`의 `fieldTex(ss)`가 만든 3km 한 장을 되풀이하고, 시가지·마을·길·낮은 언덕은 `scenery()`가 짓는다. 시골 마을 집은 화질 '낮음'에서 감춘다(`userData.fill`). 착륙 길 아래 건물은 높이를 제한한다(`cap`).
- 포장 겉면의 무늬(이음매, 바퀴 자국, 얼룩)는 `world.js`의 `paved()`가 반투명 막 한 겹으로 덧그린다. 셰이더는 K_PAVE.
- 비행기 겉모양의 치수(날개 `WSEC`, 샤크렛 `SHK`, 플랩 덮개 `TRK`, 수직꼬리 `FNS`, 수평꼬리 `HSS`, 엔진 `NAC`·`DUCT`·`CORE`·`PYL`)는 `world.js`에 한 번만 적고 `own.js`와 서 있는 비행기(`hull().plane`)가 함께 쓴다. 단위는 m, 코끝에서 뒤로 잰 거리다.
- 탑승교(`S.fl.jk`)와 견인차(`S.fl.tk`)의 자리는 `flight.js`의 `gate()`가 정하고 `world.js`가 그린다.
- 화면은 바뀐 것이 있을 때만 다시 그린다. 새로 움직이는 것을 만들면 `need = true`를 넣어야 보인다.

## 자주 하는 작업

- **설명 고치기:** `panels.js`에서 이름으로 찾아 마지막 문자열을 고친다.
- **장치 추가:** `panels.js`의 해당 `mod(...)` 아래에 `pb`, `onb`, `mom`, `knob`, `dial`, `tog`, `key`, `ann`, `lev`, `du` 중 하나로 추가한다. 좌표는 구역 안 기준이다. 동작이 필요하면 `sim.js`, 모양이 특별하면 `buildMover`에 더한다. 위치가 있는 노브·토글·레버는 `posinfo.js`에도 위치별 설명을 넣는다.
- **절차 고치기:** `steps.js`의 `mk()`. `do`는 목표 위치, `press`는 누르는 버튼, `chk`는 눈으로 확인, `need`는 완료 조건, `f`는 맞출 무전 주파수(`tuneStep`), `live`는 진행 목록, `radio`는 무전(문구를 바꾸면 음성도 다시 만든다), `fly`는 비행이 흘러가는 단계다. 절차의 시작 상태와 다음 절차는 `PROCS`에 있다. `em: 1`이면 메뉴에서 ‘사고·비상’으로 들어가고 이어지는 비행에서 빠진다. 카드의 ‘담당’은 `WHO` 표가 단계 **제목**으로 찾으니 제목을 바꾸면 표도 바꾼다.
