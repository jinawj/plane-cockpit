# A320 조종석 둘러보기

브라우저에서 A320 조종석을 3D로 둘러보며 장치마다 설명을 읽고, 엔진 시동부터 김포 이륙, 순항, 제주 착륙, 전원 끄기, 화재 대처까지 아홉 절차를 따라 해 보는 학습용 웹페이지입니다. 에어버스와 관계없는 비공식 자료이며 실제 비행, 정비, 훈련에 쓰면 안 됩니다.

공개 주소: https://jinawj.github.io/plane-cockpit/

## 실행

Node 18 이상이 필요합니다. 미리 보기만 할 때는 `npm install`도 필요 없습니다.

```
npm run dev
```

화면에 나오는 `http://localhost:5173`을 엽니다. 같은 와이파이의 휴대폰에서는 함께 나오는 `http://192.168…` 주소로 볼 수 있습니다. Windows 방화벽이 물어보면 개인 네트워크를 허용해야 합니다.

## 검사

```
npm install
npx playwright install chromium
npm test
```

`npm test`는 패널 정의를 검사한 뒤, 1280×800 화면에서 아홉 절차를 끝까지 눌러 보고 잡고 당기는 조작을 확인합니다. 1분쯤 걸립니다.

## 배포

빌드 단계가 없습니다. `public` 폴더를 그대로 정적 호스팅에 올리면 됩니다.

## 문서

- `CLAUDE.md`: Claude Code가 지킬 규칙과 코드 구조
- `docs/HANDOFF.md`: 지금까지 한 일, 알려진 한계, 다음에 할 일
- `docs/SOURCES.md`: 설명의 출처
- `docs/UNVERIFIED.md`: 아직 자료로 확인하지 않은 설명 목록
