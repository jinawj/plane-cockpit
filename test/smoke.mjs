// 가로로 넓은 화면(1280×800)에서 아홉 절차를 끝까지 눌러 보고, 잡고 당기는 조작을 확인하는 검사. 서로 무관한 묶음을 창 여러 개로 동시에 돌린다
// 처음 한 번: npx playwright install chromium
// 이미 깔린 크롬을 쓰려면 CHROME 환경 변수에 실행 파일 경로를 넣는다
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';
import { voiceLines } from '../scripts/voice-lines.mjs';
const PORT = +process.env.PORT || 5199; // 다른 세션이 시험 중이면 PORT로 다른 번호를 준다
const server = await serve(PORT, '127.0.0.1');
const shots = fileURLToPath(new URL('./shots/', import.meta.url));
mkdirSync(shots, { recursive: true });
const gpu =
  process.platform === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', ...gpu, '--ignore-gpu-blocklist'],
});
let failed = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? '통과' : '실패'}  ${name}${cond ? '' : '  ' + extra}`);
  if (!cond) failed++;
};
const open = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => /THREE|WebGL|shader/i.test(m.text()) && page.errors.push(m.text().slice(0, 300)));
  // 패널에 그리는 글자를 모아 한글이 섞였는지 본다
  await page.addInitScript(() => {
    window.__ko = new Set();
    const C2 = CanvasRenderingContext2D.prototype,
      f = C2.fillText;
    C2.fillText = function (t, ...a) {
      if (/[가-힣]/.test(t)) window.__ko.add(t);
      return f.call(this, t, ...a);
    };
  });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__t', null, { timeout: 90000 });
  return page;
};
/* 절차 하나를 화면의 파란 버튼만 눌러 끝까지 간다 */
async function run(page, k, tod, pre = '') {
  await page.evaluate(`__t.startProc('${k}'); ${pre}; setTime('${tod}'); sim.speed = 10`);
  let last = -1,
    t0 = Date.now(),
    wide = '',
    shot = 0;
  for (;;) {
    const i = await page.evaluate(`(() => {
      const s = STEPS[__t.st.step], g = document.querySelector('.b.p[data-go]:not([disabled])');
      return { n: __t.st.step, N: STEPS.length, a: s && s.a, go: g && g.dataset.go, fly: !!S.fl.ph,
        w: document.documentElement.scrollWidth > innerWidth };
    })()`);
    if (i.w) wide = i.a;
    if (i.n !== last) {
      last = i.n;
      t0 = Date.now();
    }
    if (i.fly && !shot++) await page.screenshot({ path: `${shots}${k}.png` });
    if (i.n >= i.N) break;
    if (Date.now() - t0 > 30000) return ok(`절차 ${k}`, false, `${i.n + 1}/${i.N} ${i.a}에서 막힘`);
    if (i.go) await page.click(`.b.p[data-go="${i.go}"]`, { timeout: 900 }).catch(() => {});
    await page.waitForTimeout(i.go === 'do' ? 250 : 90);
  }
  ok(`절차 ${k}: ${last}단계 완주`, true);
  ok(`절차 ${k}: 옆으로 넘치지 않음`, !wide, wide);
  await page.screenshot({ path: `${shots}${k}-end.png` });
}
/* 시점이 다 옮겨 갈 때까지 기다린다. 큰 화면을 여러 창에서 그리면 느려져서 정해 둔 시간으로는 모자랄 수 있다 */
const settle = (page) =>
  page.waitForFunction(
    () => {
      const now = [...cam3.position.toArray(), ...cam3.quaternion.toArray()].map((n) => Number(n).toFixed(4)).join(),
        same = now === window.__cam;
      window.__cam = now;
      return same;
    },
    null,
    { polling: 300, timeout: 30000 },
  );
/* 장치를 마우스로 잡는다. hold는 길게 누르는 시간(ms) */
async function drag(page, id, dx, dy, hold = 0) {
  await page.evaluate(`__t.setTab('free'); __t.goCtl(['${id}'])`);
  await page.waitForTimeout(1000);
  await settle(page);
  const [x, y] = await page.evaluate(`(() => {
    const r = document.getElementById('view').getBoundingClientRect(), m = new X3.Box3();
    const o = pickables.find((q) => q.userData.id === '${id}');
    const v = o ? m.setFromObject(o).getCenter(new X3.Vector3()) : null;
    if (!v) return [r.x + r.width / 2, r.y + r.height / 2];
    v.project(cam3);
    return [r.x + ((v.x + 1) / 2) * r.width, r.y + ((1 - v.y) / 2) * r.height];
  })()`);
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (hold) await page.waitForTimeout(hold);
  await page.mouse.move(x + dx, y + dy, { steps: 14 });
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(120);
}
const jobs = [
  async (p) => {
    await p.evaluate("__t.startProc('start')");
    await p.click('.b.p[data-go="do"]');
    const moved = await p.waitForFunction('__t.st.step === 1', null, { timeout: 9000 }).then(
      () => true,
      () => false,
    );
    ok('할 일을 하면 ‘다음’을 누르지 않아도 넘어감', moved);
    await p.click('[data-go=prev]');
    await p.waitForTimeout(2500);
    ok('‘이전’으로 돌아온 단계는 저절로 넘어가지 않음', await p.evaluate('__t.st.step === 0'));
    await run(p, 'start', 'day');
    ok(
      '기본 시동은 1번 엔진만 아이들로 안정',
      await p.evaluate('late === 1 && S.eng[1].run && !S.eng[2].run && Math.abs(S.eng[1].n2 - 60.2) < 0.5'),
    );
    await p.evaluate('__t.gotoStep(STEPS.findIndex((s) => s.ph === 3))');
    ok(
      '시동 순서에서 ‘1번만 켜고 활주’가 골라져 있음',
      (await p.getAttribute('[data-ord="3"]', 'aria-pressed')) === 'true',
    );
  },
  async (p) => {
    await run(p, 'taxi', 'day'); // 기본: 1번만 켜고 활주
    ok('활주로 가까이에서 2번 엔진을 켬', await p.evaluate('late === 1 && !!S.eng[2].run'));
    await run(p, 'fire', 'night');
  },
  async (p) => (await run(p, 'to', 'dusk'), await run(p, 'afire', 'day')),
  async (p) => await run(p, 'ld', 'day'),
  async (p) => {
    await p.evaluate('__t.hot()');
    const v = (id) => p.evaluate(`V('${id}')`);
    await drag(p, 'mst1', 0, 90);
    ok('마스터 스위치는 들어 올리지 않으면 안 움직임', (await v('mst1')) === 1);
    await drag(p, 'mst1', 0, 90, 500);
    ok('마스터 스위치를 길게 눌러 들고 내리면 꺼짐', (await v('mst1')) === 0);
    await drag(p, 'flap', 0, 120);
    ok('플랩 레버는 들지 않으면 안 움직임', (await v('flap')) === 1);
    await drag(p, 'flap', 0, 120, 500);
    ok('플랩 레버를 들고 내리면 칸이 바뀜', (await v('flap')) > 1);
    await drag(p, 'park', 60, 0, 500);
    ok('주차 브레이크를 뽑아 돌리면 풀림', (await v('park')) === 0);
    await drag(p, 'thr1', 0, -90);
    ok('스로틀을 밀면 두 개가 같이 앞으로', (await v('thr1')) > 1 && (await v('thr2')) === (await v('thr1')));
    const h = await v('fhdg');
    await drag(p, 'fhdg', 70, 0);
    ok('FCU 노브를 끌면 돌아감', (await v('fhdg')) !== h);
    await drag(p, 'fhdg', 0, 0, 500);
    ok('FCU 노브를 길게 누르면 당겨짐', await p.evaluate('!!S.sel[FCUK.fhdg]'));
  },
  async (p) => {
    // 바로 누르기, 빈 곳 확대, 끌어서 옮기기, 좌석 시점
    const at = (id, dx = 0, dy = 0) =>
      p.evaluate(
        `(() => { const c = C['${id}'], q = P[c.p], v = PW[c.p].grp.localToWorld(new THREE.Vector3((c.x + ${dx} - q.w / 2) / 1000, (q.h / 2 - c.y - ${dy}) / 1000, 0)).project(cam3), r = document.getElementById('gl').getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; })()`,
      );
    await p.evaluate("resetSim(); __t.setTab('free'); __t.goRect('ovhd', C.bat1.x, C.bat1.y, 200, 160)");
    await p.waitForTimeout(1600); // 시점이 다 옮겨 간 뒤에 잡는다
    await settle(p);
    const d = await p.evaluate('__t.view.d');
    await p.mouse.click(...(await at('bat1')));
    ok(
      '버튼을 누르면 한 번에 눌리고 확대되지 않음',
      (await p.evaluate("V('bat1') === 1")) && d === (await p.evaluate('__t.view.d')),
    );
    const x0 = await p.evaluate('__t.view.x');
    const [x, y] = await at('bat1');
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - 60, y, { steps: 6 });
    await p.mouse.up();
    ok('확대한 채 끌면 패널을 따라 옮겨짐', (await p.evaluate('__t.view.x')) > x0 + 10);
    await p.evaluate("__t.goRect('pedF', P.pedF.w / 2, 10, 200, 160)");
    await p.waitForTimeout(1600);
    const g = await p.evaluate(
      "(() => { const r = document.getElementById('gl').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.3]; })()",
    );
    await p.mouse.move(...g);
    await p.evaluate('window.__p0 = __t.view.p');
    await p.mouse.down();
    await p.mouse.move(g[0], g[1] + 200, { steps: 12 });
    await p.mouse.up();
    ok('패널 끝을 넘어 끌면 옆 패널로 이어짐', await p.evaluate("__t.view.p !== 'pedF'"));
    await p.evaluate("__t.setTab('proc'); __t.mem.how = 'seatz'; __t.startProc('start', null, 1)");
    ok('좌석 시점에서는 앉은 자리에 머묾', await p.evaluate("__t.view.mode === 'look' && __t.view.out > 0"));
    await p.evaluate("__t.mem.how = 'zoom'; __t.gotoStep(0)");
    ok('패널 앞 시점에서는 패널로 감', await p.evaluate("__t.view.mode === 'panel'"));
    await p.keyboard.press('Escape');
    ok(
      'Esc를 누르면 앉아 있던 좌석으로 돌아감',
      await p.evaluate(
        "__t.view.mode === 'look' && __t.view.out === __t.mem.seat && [60, 66].includes(__t.view.fov) && __t.st.step === 0",
      ),
    );
    await p.evaluate('__t.gotoStep(STEPS.length)');
    await p.waitForTimeout(2600);
    ok('실제 비행은 다음 구간으로 저절로 이어짐', await p.evaluate('__t.st.full && proc === "taxi" && !__t.st.step'));
    await p.evaluate("__t.hot(); S.v.rt = 0; __t.setTab('free'); __t.goCtl(['rtk'])");
    await p.waitForTimeout(1100);
    const k = await at('rtk');
    await p.mouse.move(...k);
    await p.mouse.down();
    await p.mouse.move(k[0] - 62, k[1], { steps: 5 });
    await p.waitForTimeout(1500);
    const rt = await p.evaluate("[S.v.rt, S.rudS, V('rtk')]");
    await p.mouse.up();
    await p.waitForTimeout(1000);
    const r2 = await p.evaluate("[S.v.rt, V('rtk')]");
    await p.waitForTimeout(500);
    ok('러더 트림은 잡고 있는 동안 러더와 함께 움직임', rt[0] < -0.8 && rt[1] < -0.03 && rt[2] === 0, rt.join());
    ok('놓으면 노브가 가운데로 오고 트림이 멈춤', r2[1] === 1 && r2[0] === (await p.evaluate('S.v.rt')), r2.join());
    await p.mouse.click(...(await at('rtrst')));
    await p.waitForTimeout(3500);
    ok('RUD TRIM RESET은 0으로 되돌림', await p.evaluate('S.v.rt === 0'));
    const miss = await p.evaluate(async (L) => {
      const bad = [];
      const A = new OfflineAudioContext(1, 48000, 48000);
      for (const [w, t] of L) {
        const q = VOX[w + '|' + t];
        const b =
          q &&
          (await fetch('voice/' + q[0])
            .then((r) => r.arrayBuffer())
            .then((b) => A.decodeAudioData(b))
            .catch(() => 0));
        if (!b || Math.abs(b.duration - q[1]) > 0.3) bad.push(t);
      }
      return bad;
    }, voiceLines());
    ok('무전과 호출 문구마다 들을 수 있는 음성 파일이 있음', !miss.length, miss.join(' | '));
  },
  async (p) => {
    // 놓은 위치 설명, 빨리 감기, 패널 글자
    ok(
      '위치가 있는 노브·스위치·레버마다 위치별 설명이 있음',
      await p.evaluate(
        "Object.values(C).every((c) => !c.pos || !['knob', 'tog', 'lev'].includes(c.t) || (POSD[c.id] && POSD[c.id].length === c.pos.length))",
      ),
    );
    await p.evaluate("__t.startProc('start'); __t.gotoStep(STEPS.findIndex((s) => s.do && s.do[0][0] === 'mode'))");
    await p.waitForTimeout(1500);
    await settle(p);
    const r = await p.evaluate(
      "(() => { const r = document.getElementById('gl').getBoundingClientRect(), c = C.mode, q = P[c.p], v = PW[c.p].grp.localToWorld(new X3.Vector3((c.x - q.w / 2) / 1000, (q.h / 2 - c.y) / 1000, 0)).project(cam3); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; })()",
    );
    await p.mouse.move(...r);
    await p.mouse.down();
    await p.mouse.move(r[0] - 62, r[1], { steps: 5 });
    await p.mouse.up();
    await p.waitForTimeout(200);
    const say = await p.evaluate("(document.getElementById('now') || {}).innerText || ''");
    ok(
      '절차 중 다른 위치로 돌리면 그 위치와 필요한 위치를 설명함',
      /CRANK/.test(say) && /IGN\/START 위치가 필요/.test(say),
      say,
    );
    await p.evaluate("__t.startProc('to'); S.v.park = 0; __t.gotoStep(STEPS.findIndex((s) => s.fly))");
    await p.evaluate('window.__xs = [S.fl.x + S.fl.z]; __t.skip()');
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(150);
      await p.evaluate('__xs.push(S.fl.x + S.fl.z)');
    }
    const seen = await p.evaluate('new Set(__xs.map((x) => x.toFixed(1))).size');
    ok('빨리 감기는 건너뛰지 않고 빠르게 움직임', seen > 5, String(seen));
    await p.waitForFunction('!sim.ff', null, { timeout: 30000 }).catch(() => {});
    ok('할 일이 나오면 보통 속도로 돌아옴', await p.evaluate('!sim.ff && !sim.skip'));
  },
  async (p) => {
    await p.evaluate('__t.hot(); __t.rudCmd(-1)');
    await p.waitForTimeout(1500);
    ok('왼쪽 페달을 밟으면 러더가 왼쪽 끝으로', await p.evaluate('S.rudS < -0.95'));
    await p.evaluate("resetSim(); S.v.bat1 = 1; S.v.ext = 1; S.v.mode = 2; operate('mst1', 1)");
    ok('공기가 없으면 시동이 안 되고 이유가 나옴', await p.evaluate('/공기가 없습니다/.test(sim.msg) && !S.eng[1].sv'));
    await p.click('#t-find');
    await p.fill('#q', '러더');
    ok('찾기에서 러더가 나옴', (await p.locator('.res').count()) > 0);
    await p.evaluate("__t.startProc('taxi'); __t.gotoStep(3)");
    await p.reload();
    await p.waitForFunction('window.__t', null, { timeout: 60000 });
    await p.click('[data-go=resume]');
    ok('새로고침해도 이어서 할 수 있음', await p.evaluate('__t.st.step === 3 && !!S.eng[1].run'));
  },
  async (p) => {
    const ev = (x) => p.evaluate(x),
      wait = (ms) => p.waitForTimeout(ms);
    // 좌석과 테이블을 실제로 눌러 본다
    const tapObj = async (test) => {
      const q = await ev(`(() => {
        const r = document.getElementById('view').getBoundingClientRect(), ray = new X3.Raycaster();
        for (let y = -0.95; y < 0.95; y += 0.05) for (let x = -0.95; x < 0.95; x += 0.05) {
          ray.setFromCamera({ x, y }, cam3);
          const h = ray.intersectObjects(pickables)[0];
          const px = r.x + ((x + 1) / 2) * r.width, py = r.y + ((1 - y) / 2) * r.height;
          if (h && (${test})(h.object.userData) && document.elementFromPoint(px, py).tagName === 'CANVAS') return [px, py];
        }
      })()`);
      if (!q) return false;
      await p.mouse.click(...q);
      return true;
    };
    await ev("__t.setTab('free'); __t.hot(); __t.goOut()");
    await p.click('#back'); // 일어나서 좌석 뒤에서 본다
    await wait(1600);
    const s0 = await tapObj('(u) => u.seat');
    await wait(1300);
    ok('의자를 누르면 그 자리에 앉음', s0 && (await ev('__t.view.out === 1 || __t.view.out === 2')), String(s0));
    await p.click('#back');
    await wait(1200);
    ok('일어나기를 누르면 전체 보기', await ev('!__t.view.out'), await ev('String(__t.view.out)'));
    await ev("__t.goCtl(['tblL'])");
    await wait(1200);
    const t0 = await ev(
      "(() => { const r = document.getElementById('gl').getBoundingClientRect(), c = C.tblL, q = P[c.p], v = PW[c.p].grp.localToWorld(new X3.Vector3((c.x - q.w / 2) / 1000, (q.h / 2 - c.y) / 1000, 0)).project(cam3); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; })()",
    );
    await p.mouse.click(...t0);
    await wait(1600);
    ok('테이블을 누르면 펼쳐짐', await ev("V('tblL') === 1"), String(t0));
    await p.click('#fold');
    ok('설명을 접을 수 있음', await ev("document.getElementById('fold').getAttribute('aria-expanded') === 'false'"));
    await p.click('#fold');
    await p.click('#vt');
    await p.click('#vl [data-v=pedA]');
    ok(
      '시점 목록은 눌러야 펼쳐지고 고르면 접힘',
      await ev("document.getElementById('vl').hidden && __t.view.mode !== 'look'"),
    );
    // 절차를 만져도 절차 카드에 남는다
    await ev("__t.setTab('proc'); __t.startProc('start'); __t.gotoStep(STEPS.findIndex((s) => s.t === 'ENG MODE'))");
    await p.waitForFunction("document.getElementById('aims').innerText", null, { timeout: 5000 }).catch(() => {});
    ok('돌릴 곳과 칸 수를 표시함', /IGN\/START.*칸/.test(await ev("document.getElementById('aims').innerText")));
    // 일시정지
    await ev("__t.startProc('to'); S.v.park = 0; __t.gotoStep(STEPS.findIndex((s) => s.fly))");
    await wait(900);
    await ev('__t.pause(true); window.__c = [clk(), S.fl.x, S.fl.z] + ""');
    await wait(600);
    ok('일시정지하면 시간과 비행기가 멈춤', await ev('__c === [clk(), S.fl.x, S.fl.z] + ""'));
    await ev('__t.pause(false)');
    // 탑승교와 견인차
    await ev("__t.startProc('start')");
    await wait(300);
    await p.waitForFunction('S.fl.jk === 1', null, { timeout: 15000 }).catch(() => {});
    ok('출발 전에는 탑승교가 붙어 있음', await ev('S.fl.jk === 1'));
    await ev("sim.ff = 0; __t.gotoStep(STEPS.findIndex((s) => s.t === '탑승교'))");
    await wait(1200);
    const jk = await ev('S.fl.jk');
    ok('탑승교가 서서히 떨어짐', jk < 1 && jk > 0, String(jk));
    await ev("__t.startProc('taxi'); S.fl.tow = S.fl.tk = 0; __t.gotoStep(STEPS.findIndex((s) => s.t === '견인차'))");
    await wait(900);
    const tk = await ev('S.fl.tk');
    ok('견인차가 다가와 붙음', tk > 0 && tk < 1, String(tk));
    // 무전 주파수
    await ev(
      "__t.hot(); setProc('start'); __t.setTab('proc'); window.__n = STEPS.findIndex((s) => s.f === '130.875'); __t.gotoStep(__n)",
    );
    await wait(1200);
    ok('주파수를 맞추기 전에는 넘어가지 않음', await ev("S.rf.L.a === '121.975' && !done(STEPS[__n])"));
    for (let i = 0; i < 9; i++) await p.click('[data-tune="1,1"]');
    for (let i = 0; i < 15; i++) await p.click('[data-tune="0,1"]');
    ok('대기 칸만 바뀜', await ev("S.rf.L.b === '130.875' && !done(STEPS[__n])"), await ev('S.rf.L.b'));
    await p.click('[data-tune=x]');
    ok('전환하면 사용 주파수가 됨', await ev("S.rf.L.a === '130.875' && done(STEPS[__n])"));
    await drag(p, 'rfqL', 40, 0);
    ok('주파수 노브를 잡고 끌면 대기 주파수가 바뀜', await ev("S.rf.L.b !== '121.975'"), await ev('S.rf.L.b'));
    // 자동조종 중에는 스틱이 가만히 있다
    await ev("__t.startProc('ld'); __t.gotoStep(STEPS.findIndex((s) => s.t === 'LS, APPR')); __t.skip()");
    let mv = 0;
    for (let i = 0; i < 8; i++) {
      await wait(150);
      mv = Math.max(mv, await ev('V("ap1") ? Math.abs(S.hand[0]) + Math.abs(S.hand[1]) : 0'));
    }
    ok('자동조종 중에는 스틱이 움직이지 않음', mv < 0.01, String(mv));
    // 체크리스트: 장치가 답과 다르면 답할 수 없고, 맞추면 넘어간다
    await ev("__t.setTab('proc'); __t.startProc('ld'); __t.gotoStep(STEPS.findIndex((s) => s.cl))");
    const at = (n) => p.waitForFunction(`STEPS[__t.st.step].rd === ${n}`, null, { timeout: 9000 });
    await p.click('[data-go=radio]');
    await at(2);
    await ev('S.v.baroL = 7');
    await p.click('[data-go=radio]');
    const bad = await ev('STEPS[__t.st.step].rd');
    await ev('S.v.baroL = 5');
    await p.click('[data-go=radio]');
    await at(4);
    ok('체크리스트는 장치가 맞아야 답할 수 있고 다음 항목은 저절로 읽음', bad === 2, String(bad));
    // 감속이 늦어 활주가 길어져도 유도로로 바로 빠져나가고(정상 42도), 지상 이동 중에는 페달이 움직인다
    const [trn, pdl, did] = await ev(`(() => {
      __t.startProc('ld');
      const f = S.fl;
      Object.assign(S.v, { thr1: 1, thr2: 1, ap1: 0, ap2: 0, flap: 4, gear: 1, spd: 1, park: 0, lsL: 1, lsR: 1, fappr: 1, toeL: 0, toeR: 0, stickL: 0, abmed: 1 });
      Object.assign(f, { x: 0, z: 600, alt: 150, ph: 'app', gs1: 1, loc: 1, ias: 137, vs: -700, wait: '' });
      let t = 0, turn = 0, y = f.yaw, pd = 0;
      for (let n = 0; n < 16000 && !(f.did === 'vacate' && !f.run); n++) {
        if (f.ph === 'flare') S.v.stickL = 2;
        if (f.ph === 'roll2') {
          t += 0.05;
          S.v.stickL = S.v.abmed = 0;
          S.v.spd = t > 15 ? 1 : 0;
          if (t > 15) S.v.thr1 = S.v.thr2 = f.ias > 60 ? 0 : 1;
          if (t > 15 && f.ias < 38) S.v.toeL = S.v.toeR = 3;
        }
        if (f.run) S.v.toeL = S.v.toeR = 0;
        flStep(0.05);
        surfStep(0.05);
        if (f.run === 'vacate') {
          turn += Math.abs(((f.yaw - y + 540) % 360) - 180);
          pd = Math.max(pd, Math.abs(S.rudA || 0));
        }
        y = f.yaw;
      }
      return [turn, pd, f.did];
    })()`);
    ok('착륙 뒤 제자리에서 돌지 않고 빠져나감', did === 'vacate' && trn < 60, did + ' ' + trn);
    ok('지상 이동 중에 러더 페달이 움직임', pdl > 0.1, String(pdl));
    // 감속 중에 일찍 밟은 발끝 브레이크: 자동 브레이크는 풀리고, 페달은 저절로 놓여 유도로에서 서지 않는다
    await ev(`__t.startProc('ld'); Object.assign(S.v, { thr1: 1, thr2: 1, spd: 1, park: 0 });
      Object.assign(S.fl, { ph: 'roll2', x: 0, z: -1000, alt: 0, ias: 100, rv: 1 }); __t.setTab('free'); __t.select('toeL')`);
    await p.click('[data-set="3"]');
    const up = await p.waitForFunction("S.fl.mb && !V('toeL')", null, { timeout: 9000 }).then(
      () => true,
      () => false,
    );
    ok('발끝 브레이크는 밟았다가 저절로 놓임', up);
    // 고도 노브를 순항 고도에 둔 채여도 내려가서 접근을 시작한다
    const high = await ev(`(() => {
      const f = S.fl;
      rtPlace(f, RLEN - TDG - 5);
      Object.assign(f, { on: 'ld', ph: 'enr', dsc: 0, run: '', alt: CRZ, vs: 0, ias: 250, gs: 250 * KT, wait: '' });
      S.v.falt = CRZ / 1000 - 1;
      for (let n = 0; n < 60000 && f.ph === 'enr'; n++) flStep(0.05);
      return [f.ph, Math.round(f.alt)];
    })()`);
    ok('고도를 높게 둬도 예정 강하선을 따라 접근함', high[0] === 'app' && high[1] < 5000, String(high));
  },
  async (p) => {
    // 조종석 조명과 밝기 노브
    const ev = (x) => p.evaluate(x),
      wait = (ms) => p.waitForTimeout(ms);
    await ev("__t.hot(); __t.setTab('free'); setTime('night')");
    await wait(600);
    const lum = (k) => ev(`SH.uLc.value[LK.indexOf('${k}')].x`);
    for (const [id, k, name] of [
      ['fldped', 'pedF', '페데스탈 조명'],
      ['fldmain', 'fldC', '계기판 조명'],
      ['readL', 'rdL', '기장 독서등'],
    ]) {
      // 노브 위에서 마우스 휠을 굴려 끝에서 끝까지 돌린다
      await ev(`__t.goCtl(['${id}'])`);
      await wait(1600);
      await settle(p);
      const [x, y] = await ev(
        `(() => { const r = document.getElementById('gl').getBoundingClientRect(), c = C.${id}, q = P[c.p], v = PW[c.p].grp.localToWorld(new X3.Vector3((c.x - q.w / 2) / 1000, (q.h / 2 - c.y) / 1000, 0.01)).project(cam3); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; })()`,
      );
      await p.mouse.move(x, y);
      const roll = async (d) => {
        for (let i = 0; i < 11; i++) {
          await p.mouse.wheel(0, d);
          await wait(90);
        }
        await wait(300);
        return lum(k);
      };
      const a = await roll(100),
        b = await roll(-100);
      ok(`${name} 노브를 돌리면 밝아짐`, b > a + 0.05, a + ' → ' + b);
    }
    // CONSOLE/FLOOR 스위치는 카드의 위치 단추로 켠다
    await ev("__t.select('cfL')");
    await wait(400);
    const sw = async (t) => {
      await ev(
        `[...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === '${t}').forEach((b) => b.click())`,
      );
      await wait(600);
      return lum('cfL');
    };
    const c0 = await sw('OFF'),
      c1 = await sw('DIM'),
      c2 = await sw('BRT');
    ok('CONSOLE/FLOOR 스위치를 올리면 바닥이 밝아짐', c0 < c1 && c1 < c2, [c0, c1, c2].join(' → '));
    // 어느 패널을 어떤 각도로 멀리서 보아도 눈이 벽, 천장, 앞유리 밖으로 나가지 않는다
    const esc = await ev(`(async () => {
      const bad = [], f = () => new Promise((r) => requestAnimationFrame(r));
      __t.goPanel('main');
      await new Promise((r) => setTimeout(r, 1500));
      for (const p of Object.values(P))
        for (const az of [-70, 0, 70])
          for (const el of [-55, 0, 55]) {
            Object.assign(__t.view, { mode: 'panel', p: p.id, x: p.w / 2, y: p.h / 2, d: 2.2, az, el });
            need = true;
            await f();
            await f();
            if (!ckIn(cam3.position) && cam3.position.distanceTo(PW[p.id].grp.position) > 0.13) bad.push([p.id, az, el].join('/'));
          }
      return bad;
    })()`);
    ok('시점이 조종석 밖으로 나가지 않음', !esc.length, esc.slice(0, 8).join(' '));
    const m0 = await ev('duTex.mcdu.mat.color.r');
    await ev("__t.goCtl(['Ldim'])");
    await wait(1600);
    const dim = await ev(
      "(() => { const r = document.getElementById('gl').getBoundingClientRect(), c = C.Ldim, q = P[c.p], v = PW[c.p].grp.localToWorld(new X3.Vector3((c.x - q.w / 2) / 1000, (q.h / 2 - c.y) / 1000, 0.003)).project(cam3); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; })()",
    );
    for (let i = 0; i < 3; i++) {
      await p.mouse.click(...dim);
      await wait(250);
    }
    ok('MCDU의 DIM 키를 누르면 화면이 어두워짐', (await ev('duTex.mcdu.mat.color.r')) < m0 - 0.2);
    ok(
      '장치마다 자기 패널 판 안에 놓임',
      await ev(
        'P.pedA.cs.every((c) => PEDR.some(([x, y, w, h]) => c.x - c.w / 2 >= x - 1 && c.x + c.w / 2 <= x + w + 1 && c.y >= y && c.y <= y + h))',
      ),
    );
  },
  async (p) => {
    // 밤의 천장등 안내, 화질 단계, 몸으로 느끼는 움직임
    const ev = (x) => p.evaluate(x),
      wait = (ms) => p.waitForTimeout(ms),
      tod = async (t) => {
        await p.click('#envb');
        await p.click(`[data-tod=${t}]`);
        if (await p.locator('[data-tod=day]').isVisible()) await p.click('#envb');
      };
    await ev("__t.hot(); __t.setTab('free'); __t.sit(1)");
    ok('낮에는 천장등 안내가 없음', !(await p.locator('#dome').isVisible()));
    await tod('night');
    ok('밤을 고르면 천장등 안내가 나옴', await p.locator('#dome').isVisible());
    await p.click('#domego');
    await wait(1600);
    const q = await ev(
      "(() => { const r = document.getElementById('gl').getBoundingClientRect(), c = C.dome, q = P[c.p], v = PW[c.p].grp.localToWorld(new X3.Vector3((c.x - q.w / 2) / 1000, (q.h / 2 - c.y) / 1000, 0)).project(cam3); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; })()",
    );
    await p.screenshot({ path: `${shots}dome.png` });
    await p.mouse.click(...q);
    await wait(500);
    ok('안내가 데려간 자리에서 DOME이 켜짐', await ev("V('dome') > 0 && document.getElementById('toast').hidden"));
    await ev("operate('dome', 0)");
    await tod('day');
    await tod('night');
    ok('천장등 안내는 한 번만 나옴', !(await p.locator('#dome').isVisible()));
    await tod('day');
    await ev("__t.st.panel = null; __t.setTab('free')");
    for (const k of ['low', 'high']) {
      await p.click(`[data-ql=${k}]`);
      ok(
        `화질 ${k} 단계를 고르면 바뀌고 저장됨`,
        await ev(`QN === '${k}' && JSON.parse(localStorage['a320.v1']).q === '${k}'`),
      );
    }
    await p.click('[data-ql=auto]');
    ok('자동 화질은 단계 하나를 고름', await ev('!!QLT[QN] && __t.mem.q === "auto"'));
    // 정해 준 속도와 높이로 몇 장을 그리게 하고 흔들림의 크기를 잰다
    const go = (gs, alt, n = 40) =>
      ev(`(async () => {
        let m = 0;
        for (let i = 0; i < ${n}; i++) {
          S.fl.gs = ${gs}; S.fl.alt = ${alt};
          await new Promise((r) => requestAnimationFrame(r));
          if (__t.shk.on) m = Math.max(m, Math.abs(__t.shk.y) + Math.abs(__t.shk.p));
        }
        return m;
      })()`);
    await ev('__t.sit(1)');
    await wait(1400);
    const v0 = await ev('JSON.stringify(__t.view)');
    const still = await go(0, 0),
      roll = await go(60, 0);
    await go(60, 20);
    const hit = await go(60, 0, 15);
    ok(
      '활주할 때 떨리고 접지할 때 더 크게 흔들림',
      still < 1e-3 && roll > 2e-4 && hit > roll,
      [still, roll, hit].join(' → '),
    );
    ok('흔들려도 저장된 시점은 그대로', v0 === (await ev('JSON.stringify(__t.view)')));
    await ev('__t.pause(true)');
    const z = "[__t.shk.y, __t.shk.p, __t.shk.r, __t.shk.z] + ''",
      z0 = await ev(z);
    await go(60, 0, 10);
    ok('일시정지하면 흔들림도 멈춤', z0 === (await ev(z)));
    await ev('__t.pause(false)');
    await p.click('[data-go=mv]');
    ok('흔들림을 끌 수 있음', (await go(60, 0)) === 0);
    await p.click('[data-go=mv]');
    await p.click('#vt');
    await p.click('#vl [data-v=ext]');
    await wait(300);
    ok('바깥 시점에서는 흔들리지 않음', (await go(60, 0, 10)) === 0);
    await ev('__t.sit(1)');
  },
  async (p) => {
    await run(p, 'park', 'dusk');
    await run(p, 'off', 'night');
    // 밤의 시동은 불부터 켠다
    const ev = (x) => p.evaluate(x),
      head = 'STEPS.slice(0, 6).map((s) => s.t).join()',
      tod = (t) => ev(`document.querySelector('[data-tod=${t}]').click()`);
    await tod('day');
    await ev("__t.setTab('proc'); __t.startProc('start')");
    const day = await ev(head);
    await tod('night');
    ok('시동 중 밤으로 바꾸면 BAT부터', (await ev('STEPS[__t.st.step].t')) === 'BAT 1 + 2', await ev(head));
    await ev("__t.startProc('start')");
    for (const n of [1, 2]) {
      await p.click('.b.p[data-go="do"]');
      await p.waitForFunction(`__t.st.step === ${n}`, null, { timeout: 9000 });
    }
    ok('밤에는 BAT 다음에 DOME이 켜짐', await ev("Q.pwr() && V('dome') === 2 && STEPS[1].t === 'DOME'"));
    await p.screenshot({ path: `${shots}night-start.png` });
    await tod('day');
    ok('낮으로 되돌리면 원래 순서', day === (await ev(head)) && (await ev('__t.st.step')) === 0);
    await tod('night');
    ok('다시 밤이면 남은 확인부터', (await ev('__t.st.step')) === 2);
    await ev("__t.startProc('taxi', null, 1)");
    ok('다음 구간에서도 천장등이 켜져 있음', await ev("V('dome') === 2"));
    await ev("operate('dome', 0); __t.startProc('to', null, 1)");
    ok('꺼 두었으면 꺼진 채 이어짐', await ev("V('dome') === 0"));
    await tod('day');
  },
  async (p) => {
    // 둘 다 켜고 활주(기본이 아닌 쪽): 시동에서 고른 것이 지상 활주까지 이어진다
    await run(p, 'start', 'day', 'late = 0; STEPS = mk(); __t.gotoStep(0)');
    ok('두 엔진 시동을 고르면 둘 다 돎', await p.evaluate('!!S.eng[1].run && !!S.eng[2].run'));
    await run(p, 'taxi', 'day');
    ok('고른 방식이 지상 활주에도 이어짐', await p.evaluate('late === 0 && !!S.eng[2].run'));
  },
  async (p) => {
    // 이륙 끝에서 순항을 거쳐 착륙까지 끊기지 않고 이어진다. 시간만 40배로 흘린다
    await p.evaluate(`(() => {
      __t.startProc('to', null, 1);
      setTime('day');
      const f = S.fl;
      Object.assign(S.v, { thr1: 3, thr2: 3, ap1: 1, athr: 1, gear: 0, flap: 0, falt: 4, park: 0, strobe: 2, landl: 2, landr: 2, seatb: 1 });
      S.gr = 0;
      Object.assign(f, { ph: 'climb', alt: 4700, ias: 248, x: -5000, z: -13500, yaw: 0, wpi: 1, wait: '', run: '' });
      __t.gotoStep(STEPS.length - 1);
      window.__jump = 0;
      window.__top = 0;
      let was = null;
      window.__iv = setInterval(() => {
        if (sim.pause) return;
        for (let i = 0; i < 40; i++) {
          flStep(0.05);
          step(0.05);
          clkLost -= 49;
          const q = posLL(), g = S.fl;
          // 한 번에 움직인 거리(m)와 높이(ft)
          if (was) __jump = Math.max(__jump, Math.hypot((q[0] - was[0]) * 111000, (q[1] - was[1]) * 92000), Math.abs(g.alt - was[2]));
          was = [q[0], q[1], g.alt];
          __top = Math.max(__top, g.alt);
          if (i % 10 === 9) __t.procTick();
        }
      }, 50);
    })()`);
    const t0 = Date.now();
    let at;
    for (;;) {
      at = await p.evaluate(
        "(() => { const b = document.querySelector('.b.p[data-go]:not([disabled])'); return { k: proc, t: (STEPS[__t.st.step] || {}).t, ph: S.fl.ph, go: b && b.dataset.go, jump: __jump, top: __top }; })()",
      );
      if ((at.k === 'ld' && at.ph === 'app') || Date.now() - t0 > 110000) break;
      if (at.go && at.go !== 'skip' && at.go !== 'next')
        await p.click(`.b.p[data-go="${at.go}"]`, { timeout: 900 }).catch(() => {});
      await p.waitForTimeout(70);
    }
    const st = JSON.stringify(at);
    ok('이륙에서 순항을 거쳐 착륙 접근까지 저절로 이어짐', at.k === 'ld' && at.ph === 'app' && at.top > 27900, st);
    ok('그동안 비행기 자리가 건너뛰지 않음', at.jump < 60, st);
    ok('이어 온 착륙은 접근 준비를 되풀이하지 않음', await p.evaluate("STEPS[0].t === 'LS, APPR'"));
    await p.evaluate('clearInterval(__iv)');
  },
  async (p) => {
    // 할 일을 그대로 두면 부기장이 대신하고, 건너뛰기는 두 번에 나눠 접근 앞까지 간다
    await p.evaluate("__t.startProc('cr'); setTime('night')");
    await p.waitForTimeout(600);
    await p.evaluate("__t.setTab('free'); clkLost -= 1000; __t.procTick(); clkLost -= 32000; __t.procTick()");
    ok('다른 화면을 보고 있어도 부기장이 대신함', await p.evaluate('S.v.falt === 20 && S.fl.mate === 1'));
    await p.evaluate("__t.setTab('proc')");
    await p.waitForTimeout(500);
    await p.click('[data-go=jump]');
    await p.waitForTimeout(300);
    ok(
      '순항 건너뛰기: 내려갈 준비를 할 자리로 감',
      await p.evaluate(
        "STEPS[__t.st.step].t === 'AUTO BRK' && S.fl.alt === 28000 && S.v.falt === 27 && S.sel.stdL === 1",
      ),
    );
    await p.evaluate('S.v.falt = 13; S.fl.dsc = 1; S.fl.on = "ld"');
    await p.waitForTimeout(500);
    await p.click('[data-go=jump]');
    await p.waitForTimeout(300);
    ok(
      '강하 건너뛰기: 활주로 18해리 앞으로 감',
      await p.evaluate(
        "STEPS[__t.st.step].t === 'FLAPS' && S.fl.togo > 17 && S.fl.alt < 5000 && !S.sel.stdL && S.v.seatb === 1 && S.v.falt === 2",
      ),
    );
  },
  async (p) => {
    // 저절로 나오는 말: 조작을 마친 뒤의 짧은 말, 다른 비행기 무전. 한 번에 한 사람만 말한다
    const r = await p.evaluate(`(() => {
      __t.startProc('cr');
      Object.assign(SND, { on: true, voice: true });
      __t.mem.tfc = true;
      const log = [], run = (n) => { for (let i = 0; i < n; i++) (clkLost -= 250), __t.procTick(); };
      SND.say = (en, o) => (log.push([o.who, en, clk()]), 1);
      run(40);
      S.v.falt = 20;
      run(1600);
      const say = log.map((l) => l[1]), air = log.filter((l) => l[0] === OTH).length, n = log.length;
      __t.mem.tfc = false;
      run(800);
      return {
        co: say.includes('Flight level two one zero, set.'),
        air,
        one: log.every((l, i) => !i || l[2] - log[i - 1][2] >= 1000),
        off: !log.slice(n).some((l) => l[0] === OTH),
      };
    })()`);
    ok('조작을 마치면 조종사끼리 짧은 말을 주고받음', r.co, JSON.stringify(r));
    ok('순항 중 다른 비행기 무전이 들리고, 끄면 들리지 않음', r.air > 3 && r.off, JSON.stringify(r));
    ok('저절로 나오는 말이 서로 겹치지 않음', r.one, JSON.stringify(r));
  },
  async (p) => {
    // 순항 20배속은 할 일이 생기는 그때 멈추고, 잘못 놓은 것은 짚어 준 뒤 되돌리며, 큰일 나는 조작은 막는다
    const ev = (x) => p.evaluate(x),
      at = () =>
        ev('({ t: STEPS[__t.st.step].t, alt: S.fl.alt, ff: sim.ff, x: !!document.querySelector(\'[data-x="20"]\') })');
    await ev("__t.startProc('cr'); setTime('day')");
    await p.waitForTimeout(600);
    await p.click('[data-go=do]');
    for (const [t, alt] of [
      ['LAND, SEAT BELTS', 10000],
      ['BARO REF', 14000],
    ]) {
      await p.click('[data-x="20"]', { timeout: 15000 });
      await p.waitForFunction('!sim.ff', null, { timeout: 60000 });
      const a = await at();
      ok(`20배속은 ${t} 할 때가 된 바로 그때 멈춤`, a.t === t && a.alt > alt && a.alt < alt + 120, JSON.stringify(a));
      if (t !== 'BARO REF') await p.click('[data-go=do]');
    }
    // 할 일을 두면 부기장이 대신하고, 그 사실이 카드에 남는다
    await ev('__t.procTick(); clkLost -= 31000; __t.procTick()');
    await p.waitForTimeout(400);
    const m = await ev("({ std: S.sel.stdL, say: (document.querySelector('.mate') || {}).innerText || '' })");
    ok('부기장이 대신한 일이 카드에 표시됨', m.std === 1 && /대신 했습니다: BARO REF/.test(m.say), JSON.stringify(m));
    // 21,000을 넣어야 하는데 10,000으로 돌려 두면 짚어 주고, 그대로 두면 되돌린다
    await ev('S.v.falt = 9; __t.procTick(); clkLost -= 3500; __t.procTick()');
    await p.waitForTimeout(400);
    const w = await ev("(document.querySelector('.mate.warn') || {}).innerText || ''");
    ok('잘못 놓은 ALT를 짚어 줌', /10,000/.test(w) && /21,000/.test(w), w);
    await ev('clkLost -= 13000; __t.procTick()');
    ok('그대로 두면 허가받은 고도로 되돌림', (await ev('S.v.falt')) === 20, String(await ev('S.v.falt')));
    // 하늘에서 바퀴와 ENG MASTER는 움직이지 않는다
    await ev("__t.setTab('free'); __t.select('gear')");
    await p.click('[data-set="1"]');
    ok('순항 중에는 바퀴를 내리지 못함', (await ev("V('gear')")) === 0);
  },
];
try {
  // 창을 한꺼번에 다 열면 느려져서 조작 시험이 엉뚱하게 실패한다. 여섯 개씩 돌린다
  const todo = jobs.map((job, i) => [job, i]).filter(([, i]) => !process.env.ONLY || +process.env.ONLY === i + 1); // ONLY=11이면 그 묶음만
  const worker = async () => {
    for (let n; (n = todo.shift());) {
      const [job, i] = n,
        t0 = Date.now(),
        page = await open();
      try {
        await job(page);
      } catch (e) {
        ok(`묶음 ${i + 1}`, false, e.message);
      }
      const ko = await page.evaluate('[...__ko]').catch(() => []);
      ok(`묶음 ${i + 1}: 패널 글자에 한글 없음`, !ko.length, ko.join(' | '));
      ok(`묶음 ${i + 1}: 스크립트 오류 없음`, !page.errors.length, page.errors.slice(0, 3).join(' | '));
      console.log(`통과  묶음 ${i + 1} 마침: ${Math.round((Date.now() - t0) / 1000)}초`);
      await page.context().close();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
} catch (e) {
  failed++;
  console.error('검사 중단:', e.message);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
