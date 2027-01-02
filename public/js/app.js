/* 시점, 조작, 설명 카드 */
'use strict';
{
  const $ = (i) => document.getElementById(i),
    esc = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const st = { tab: 'proc', menu: 1, step: 0, sel: null, panel: null, q: '', shown: null };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    rad = Math.PI / 180;
  /* ── 이 기기에 남기는 것: 끝낸 절차, 하던 자리, 소리와 시간대 ── */
  const KEY = 'a320.v1';
  const mem = {
    done: {},
    run: null,
    on: true,
    vol: 0.6,
    voice: true,
    tod: 'day',
    seat: 1,
    how: 'seatz',
    fold: false,
    q: 'auto',
    mv: !calm,
    tfc: true, // 다른 비행기 무전
    tags: true,
    imm: false,
    line: true,
  };
  try {
    Object.assign(mem, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch (e) {
    /* 저장된 것이 깨졌으면 처음부터 */
  }
  // 예전의 '크게 당겨 보기'가 기억돼 있으면 한 번만 새 기본값으로 바꾼다
  if (mem.hv !== 2) Object.assign(mem, { how: 'seatz', hv: 2 });
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(mem));
    } catch (e) {
      /* 저장 공간을 못 쓰는 브라우저 */
    }
  };
  const keepRun = () => {
    mem.run =
      st.step > 0 && st.step < STEPS.length
        ? {
            S,
            proc,
            full: st.full,
            step: st.step,
            t: STEPS[st.step].t,
            order,
            late,
            via,
            log: sim.log,
            tested: S.tested,
          }
        : null;
    keep();
  };
  /* ── 시점 ── */
  const view = { mode: 'look', roll: 0, yaw: 0, pitch: -14, fov: 74, p: null, x: 0, y: 0, d: 0.5, el: 0, az: 0 };
  let fly = null;
  const wh = [1, 1];
  const SEATS = { 1: [-0.47, 1.34, 0.3], 2: [0.47, 1.34, 0.3] }, // 기장석(1)과 부기장석(2)에 앉은 눈
    EYE = [0, 1.46, 1.0], // 좌석 뒤에 서서 둘 다 내려다보는 눈
    look = new X3.Object3D();
  // 조종실 밖에 있는 시점인가
  const away = () => view.mode === 'ext' || view.mode === 'cab';
  let camK = 'ck'; // 마지막으로 그린 좌표계. 바뀌면 날아가지 않고 바로 바꾼다
  function pose(v) {
    if (v.mode === 'ext') return extPose(v);
    if (v.mode === 'look') {
      const q = new X3.Quaternion().setFromEuler(new X3.Euler(v.pitch * rad, v.yaw * rad, v.roll * rad, 'YXZ'));
      return { pos: v3(...(v.lean || SEATS[v.out] || EYE)), q, fov: v.fov };
    }
    const w = PW[v.p],
      p = P[v.p],
      t = w.grp.localToWorld(v3((v.x - p.w / 2) / 1000, (p.h / 2 - v.y) / 1000, 0)),
      dirAt = (k) => {
        const e = v.el * rad * k,
          a = v.az * rad * k;
        return w.N.clone()
          .multiplyScalar(Math.cos(e) * Math.cos(a))
          .addScaledVector(w.U, -Math.sin(e))
          .addScaledVector(w.X, Math.sin(a) * Math.cos(e));
      },
      want = Math.min(v.d, Math.max(0.3, v.d * 0.6));
    // 벽이나 천장을 뚫고 나가지 않게: 물러설 자리가 모자란 각도까지는 돌지 않는다
    let k = 1;
    if (ckRoom(t, dirAt(1), v.d) < want) {
      k = 0;
      for (let i = 0.5; i > 0.004; i /= 2) if (ckRoom(t, dirAt(k + i), v.d) >= want) k += i;
    }
    // 가까워진 만큼 화각을 넓혀 보이는 범위를 지킨다
    const dir = dirAt(k),
      d = ckRoom(t, dir, v.d),
      pos = t.clone().addScaledVector(dir, d);
    const m = new X3.Matrix4().lookAt(pos, t, w.U);
    return {
      pos,
      q: new X3.Quaternion().setFromRotationMatrix(m),
      fov: Math.min(84, (2 * Math.atan((Math.tan(23 * rad) * v.d) / d)) / rad),
    };
  }
  function startFly(ms) {
    unshake();
    const to = pose(view);
    // 많이 돌수록 오래 걸린다
    ms = ms || clampv(480 + cam3.quaternion.angleTo(to.q) * 420 + cam3.position.distanceTo(to.pos) * 320, 520, 1250);
    fly =
      calm || camK !== 'ck' || away()
        ? null
        : { a: { pos: cam3.position.clone(), q: cam3.quaternion.clone(), fov: cam3.fov }, t: 0, ms };
    need = true;
    tagsVis();
    viewBtns();
  }
  /* 움직이는 도중에 손을 대면 그 자리에서 이어받는다(끝 자리로 튀지 않게) */
  function catchFly() {
    if (!fly) return;
    unshake();
    fly = null;
    const a = new X3.Euler().setFromQuaternion(cam3.quaternion, 'YXZ');
    Object.assign(view, {
      mode: 'look',
      lean: cam3.position.toArray(),
      pitch: a.x / rad,
      yaw: a.y / rad,
      roll: a.z / rad,
      fov: cam3.fov,
      out: view.out,
    });
    tagsVis();
    viewBtns();
  }
  const clampv = (x, a, b) => Math.max(a, Math.min(b, x));
  const PK = (pid) => PLACE[pid].k || 1; // 실제보다 줄여 그린 패널의 배율
  function goRect(pid, x, y, w, h, m = 1.25) {
    view.lean = null;
    const p = P[pid],
      T2 = Math.tan(23 * rad),
      as = wh[0] / wh[1];
    Object.assign(view, {
      mode: 'panel',
      p: pid,
      x,
      y,
      el: p.el,
      // 옆 콘솔은 창틀이 위를 덮고 있어 좌석 쪽으로 기울여 내려다본다
      az: { conL: 34, conR: -34 }[pid] || 0,
      d: clampv((Math.max(h / 2 / T2, w / 2 / (T2 * as)) * m * PK(pid)) / 1000, 0.14, 2.2),
    });
    startFly();
  }
  const goPanel = (pid) => goRect(pid, P[pid].w / 2, P[pid].h / 2, P[pid].w, P[pid].h, pid === 'main' ? 1.0 : 1.1);
  // wide: 절차에서 저절로 갈 때는 둘레까지 넉넉하게 보여 준다
  function goCtl(ids, wide) {
    const ev = EQV[ids[0]];
    if (ev) {
      Object.assign(view, { mode: 'look', lean: ev.slice(0, 3), yaw: ev[3], pitch: ev[4], fov: ev[5], roll: 0 });
      return startFly();
    }
    if (ids[0] === 'ewd' && wh[0] / wh[1] < 1.05) ids = ['ewd'];
    const p = C[ids[0]].p,
      L = ids.map((i) => C[i]).filter((c) => c.p === p),
      x0 = Math.min(...L.map((c) => c.x - c.w / 2)),
      x1 = Math.max(...L.map((c) => c.x + c.w / 2)),
      y0 = Math.min(...L.map((c) => c.y - c.h / 2)),
      y1 = Math.max(...L.map((c) => c.y + c.h / 2));
    goRect(
      p,
      (x0 + x1) / 2,
      (y0 + y1) / 2 - 3,
      Math.max(wide ? 290 : 150, x1 - x0 + 46),
      Math.max(wide ? 230 : 120, y1 - y0 + 46),
      1.08,
    );
  }
  // 좌석에 앉아서 보기. 고른 좌석은 기억해 두고 비행 중 창밖을 볼 때도 쓴다
  const SEATV = () => (wh[0] / wh[1] < 1.1 ? { yaw: 0, pitch: -13, fov: 66 } : { yaw: 0, pitch: -12, fov: 60 });
  // 좌석에서 보는 것보다 당겨져 있는가: 패널 앞, 숙인 자세, 손으로 확대한 화면
  const zoomed = () => view.mode === 'panel' || (view.mode === 'look' && (!!view.lean || view.fov < SEATV().fov - 8));
  function goOut(n = mem.seat) {
    if (n !== mem.seat) {
      mem.seat = n;
      keep();
    }
    Object.assign(view, { mode: 'look', out: n, lean: null, roll: 0, ...SEATV() });
    startFly();
  }
  /* 장치들이 지금 화면 안에 알아볼 만한 크기로 들어와 있는가 */
  const pt = v3(0, 0, 0);
  function seen(ids, lim = 0.86) {
    return ids.every((i) => {
      const c = C[i],
        p = P[c.p];
      if (away() || (view.mode === 'panel' && view.p !== c.p)) return false;
      PW[c.p].grp.localToWorld(pt.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0)).project(cam3);
      return pt.z < 1 && Math.abs(pt.x) < lim && Math.abs(pt.y) < lim && Math.max(c.w, c.h) / pxmm(c.p) > 7;
    });
  }
  /* 좌석에서 정면을 본 채로도 누를 수 있는가. 잠깐 그 시점에 카메라를 놓고 재 본다.
     계기 화면은 읽어야 하므로 보여도 다가간다 */
  function fromSeat(ids) {
    if (ids.some((i) => C[i].t === 'du')) return false;
    const was = { ...view },
      at = cam3.position.clone(),
      q = cam3.quaternion.clone(),
      fov = cam3.fov,
      set = (v) => {
        cam3.position.copy(v.pos);
        cam3.quaternion.copy(v.q);
        cam3.fov = v.fov;
        cam3.updateProjectionMatrix();
        cam3.updateMatrixWorld();
      };
    Object.assign(view, { mode: 'look', out: mem.seat, lean: null, roll: 0, ...SEATV() });
    set(pose(view));
    // 위아래 가장자리는 자막과 버튼이 덮으므로 보이는 것으로 치지 않는다(seen은 잰 자리를 pt에 남긴다)
    const yes = ids.every(
      (i) => seen([i]) && pt.y > -0.7 && pt.y < 0.6 && Math.max(C[i].w, C[i].h) / pxmm(C[i].p) >= 12,
    );
    Object.assign(view, was);
    set({ pos: at, q, fov });
    return yes;
  }
  /* 절차에서 장치 보여 주기: 좌석에서 고개를 돌리고 몸을 조금 숙이거나(seatz), 고개만 돌리거나(seat),
     패널 앞으로 간다(zoom). 사용자가 시점을 직접 잡았거나(view.mine) 이미 보이면 화면을 끌고 가지 않는다 */
  function goAt(ids, force) {
    if (!force && away()) return; // 밖을 구경하는 중에는 끌고 들어오지 않는다
    if (!force && (mem.how === 'free' || view.mine === st.step || (view.mine !== undefined && !fly && seen(ids))))
      return;
    if (mem.how === 'zoom') return goCtl(ids, 1);
    // 좌석에서 그대로 되는 것은 다가가지 않고 좌석 시점으로 돌아온다. ‘보기’를 누른 것(force)은 다가간다
    if (!force && fromSeat(ids)) return goOut();
    const L = ids.map((i) => C[i]).filter((c) => c.p === C[ids[0]].p),
      p = P[L[0].p],
      mid = (k) => (Math.min(...L.map((c) => c[k])) + Math.max(...L.map((c) => c[k]))) / 2,
      t = PW[p.id].grp.localToWorld(v3((mid('x') - p.w / 2) / 1000, (p.h / 2 - mid('y')) / 1000, 0)),
      N = PW[p.id].N,
      e = v3(...SEATS[mem.seat])
        .lerp(t.clone().addScaledVector(N, 0.55), mem.how === 'seat' ? 0 : 0.36)
        .toArray(),
      far = t.distanceTo(v3(...e)),
      // 대상과 둘레가 화면에 들어오는 만큼만 당긴다
      ex = (k, z) => Math.max(...L.map((c) => c[k] + c[z] / 2)) - Math.min(...L.map((c) => c[k] - c[z] / 2)) + 130,
      need1 = (Math.max(ex('y', 'h'), (ex('x', 'w') * wh[1]) / wh[0]) * PK(p.id)) / 1000;
    const yaw = Math.atan2(e[0] - t.x, e[2] - t.z),
      pitch = Math.atan2(t.y - e[1], Math.hypot(t.x - e[0], t.z - e[2])),
      // 옆에 있는 패널의 글자가 기울어 보이지 않게 고개를 함께 기울인다
      up = PW[p.id].U.clone().applyQuaternion(
        new X3.Quaternion().setFromEuler(new X3.Euler(pitch, yaw, 0, 'YXZ')).conjugate(),
      );
    Object.assign(view, {
      mode: 'look',
      roll: clampv(Math.atan2(-up.x, up.y) / rad, -10, 10),
      out: mem.seat,
      lean: e,
      yaw: yaw / rad,
      pitch: pitch / rad,
      fov: mem.how === 'seat' ? SEATV().fov - 6 : clampv((2 * Math.atan(need1 / 2 / far)) / rad, 42, 58),
    });
    startFly();
  }
  const HOWN = {
    seatz: ['살짝 숙이기', '할 일이 화면 밖에 있을 때만 고개를 돌리고 몸을 조금 숙입니다'],
    seat: ['고개만', '할 일이 화면 밖에 있을 때만 고개를 돌립니다. 다가가지 않습니다'],
    free: ['직접 보기', '화면을 저절로 움직이지 않습니다. 할 일이 있는 쪽은 노란 이름표로 알려 줍니다'],
    zoom: ['패널 앞', '할 일이 있는 패널 앞까지 다가갑니다'],
  };
  function goLook() {
    Object.assign(view, {
      mode: 'look',
      out: 0,
      lean: null,
      roll: 0,
      yaw: 0,
      pitch: wh[0] < wh[1] ? -14 : -15,
      fov: wh[0] / wh[1] < 1.1 ? 74 : 60,
    });
    startFly();
  }
  // 지금 따라 하는 단계. 목록을 보는 중이거나 끝났으면 없다
  const cur = () => (st.tab === 'proc' && !st.menu && STEPS[st.step]) || null;
  /* ── 강조 테두리 ── */
  const rings = [],
    ringG = new X3.PlaneGeometry(1, 1),
    ringC = { t: '#ffd24a', s: '#ffffff', d: '#46e37f' },
    ringT = { value: 0 }, // 흐르는 빛의 시각(초). 움직임 줄이기에서는 멈춘다
    ringB = {}; // 강조가 처음 나타난 시각. 다시 그려도 조여드는 움직임이 되풀이되지 않는다
  /* 장치 둘레를 따라 도는 빛. 네모를 채우지 않아 글자를 가리지 않는다.
     한 장의 판에 둥근 테두리까지의 거리를 계산해 선, 번짐, 도는 꼬리를 그린다 */
  const ringM = (kind) =>
    new X3.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      extensions: { derivatives: true },
      uniforms: {
        uT: ringT,
        uC: { value: new X3.Color(ringC[kind]) },
        uH: { value: new X3.Vector3() }, // 반너비, 반높이, 모서리 반지름(mm)
        uP: { value: new X3.Vector4() }, // 판 반너비, 반높이, 번짐 폭, 시작 시각
        uK: { value: kind === 't' ? 1 : 0 },
      },
      vertexShader:
        'uniform vec4 uP; varying vec2 q; void main(){ q=position.xy*2.*uP.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uT, uK; uniform vec3 uC, uH; uniform vec4 uP; varying vec2 q;
        void main(){
          float e=uK*exp(-max(0.,uT-uP.w)*6.);
          vec2 k=abs(q)-uH.xy-e*uP.z*.7+uH.z;
          float d=length(max(k,0.))+min(max(k.x,k.y),0.)-uH.z, px=max(fwidth(q.x),fwidth(q.y));
          float w=max(.55,px*.9), ln=1.-smoothstep(w,w+px*1.2,abs(d));
          float a=atan(q.y/uH.y,q.x/uH.x)/6.2832, tl=pow(fract(a*2.+uT*.55),4.);
          float br=.5+.5*sin(uT*2.6), f=clamp(1.-d/uP.z,0.,1.);
          float gw=(d>0.?f*f:exp(d/1.6))*mix(.22,.3+.16*br+.4*tl,uK);
          vec3 c=mix(uC,vec3(1.),ln*tl*uK*.75);
          gl_FragColor=vec4(c,max(ln*mix(.95,.62+.38*tl,uK),gw)*(1.-e*.6));
        }`,
    });
  // 둥근 장치인가(노브와 둥근 스위치)
  const isRnd = (c) => c.t === 'knob' && Math.abs(c.w - c.h) < 2;
  function ring(id, kind, all = []) {
    if (!calm) ringT.value = performance.now() / 1000;
    const c = C[id],
      p = P[c.p];
    // 나란한 장치끼리는 테두리가 겹치지 않게 사이를 나눠 쓴다
    let gap = c.g ? 4 : 2.4;
    for (const i of all) {
      const o = C[i];
      if (i === id || o.p !== c.p) continue;
      const dx = Math.abs(o.x - c.x) - (o.w + c.w) / 2,
        dy = Math.abs(o.y - c.y) - (o.h + c.h) / 2;
      gap = Math.min(gap, Math.max(0.2, Math.max(dx, dy) / 2 - 0.6));
    }
    const a = c.w / 2 + gap,
      b = c.h / 2 + gap,
      gl0 = Math.max(6, Math.min(14, pxmm(c.p) * 9)),
      m = new X3.Mesh(ringG, ringM(kind)),
      u = m.material.uniforms;
    u.uH.value.set(a, b, isRnd(c) ? Math.min(a, b) : Math.min(3.5, a * 0.45, b * 0.45));
    u.uP.value.set(a + gl0 + 3, b + gl0 + 3, gl0, calm ? -9 : (ringB[id] = ringB[id] ?? ringT.value));
    m.scale.set((a + gl0 + 3) / 500, (b + gl0 + 3) / 500, 1);
    m.position.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0.008);
    m.renderOrder = 7;
    m.userData.pulse = kind === 't';
    PW[c.p].grp.add(m);
    rings.push(m);
  }
  /* ── 목표 위치 ──
     옮겨야 하는 레버·스위치·노브에 비쳐 보이는 목표 모양과 화살표, '어느 쪽으로 몇 칸' 이름표를 붙인다 */
  const aims = [];
  let aimSig = '';
  const AIMC = '#ffd400',
    aimM = new X3.MeshBasicMaterial({ color: AIMC, depthTest: false, transparent: true, side: X3.DoubleSide });
  const inRow = (c) => (c.pos || c.wheel) && /^(knob|tog|lev)$/.test(c.t) && !/^stick|^toe|^tiller|^gravity/.test(c.id);
  // 목표 위치의 이름. 트림 휠은 각도로 말한다
  const posName = (c, i) => (c.wheel ? thsText(thsAt(i)) : c.pos[i]);
  function wayOf(c, to) {
    const id = c.id,
      n = Math.abs(to - V(id)),
      sl = slideOf(id);
    if (id === 'park') return to ? '뽑아서 세로로 돌리기' : '뽑아서 가로로 돌리기';
    if (c.wheel) return to > V(id) ? '까지 아래(내 쪽)로 돌리기' : '까지 위로 돌리기';
    const u = sl ? sl[to] > sl[V(id)] : to > V(id),
      w = c.t === 'knob' ? (u ? '시계 방향' : '반시계 방향') : u ? '위로' : '아래로';
    return `${NEEDPULL.test(id) ? '꾹 눌러 ' : ''}${w}${c.pos.length > 2 ? ` ${n}칸` : ''}`;
  }
  function arrow(c, to) {
    const g = new X3.Group(),
      sl = slideOf(c.id),
      add = (geo, x = 0, y = 0, rz = 0) => {
        const m = new X3.Mesh(geo, aimM);
        m.position.set(x, y, 0);
        m.rotation.z = rz;
        m.renderOrder = 9;
        m.userData.own = 1;
        g.add(m);
      },
      tri = (q) => new X3.CircleGeometry(q, 3);
    if (c.wheel) {
      // 돌려서 맞출 눈금 자리를 표시한다
      const p = P[c.p],
        y = thsY(thsAt(to)),
        x = (c.id === 'trimL' ? 29.6 : -29.6) / 1000;
      add(new X3.PlaneGeometry(0.017, 0.0016), x, (c.y - y) / 1000 + 0.0028);
      add(new X3.PlaneGeometry(0.017, 0.0016), x, (c.y - y) / 1000 - 0.0028);
      g.position.z = humpT((p.h / 2 - y) / 1000) + 0.003;
    } else if (c.t === 'knob' || c.id === 'park') {
      const z = (i) => {
          if (c.id === 'park') return i ? 0 : Math.PI / 2;
          const k = S.v[c.id];
          S.v[c.id] = i;
          const a = (-angOf(c) * Math.PI) / 180;
          S.v[c.id] = k;
          return a;
        },
        a = z(V(c.id)) + Math.PI / 2,
        b = z(to) + Math.PI / 2,
        r = (c.r || 27) / 1000 + 0.0045,
        w = 0.0014,
        h = 0.0034,
        dir = Math.sign(b - a),
        e = b - dir * (h / r);
      if (dir * (e - a) > 0) add(new X3.RingGeometry(r - w / 2, r + w / 2, 28, 1, Math.min(a, e), Math.abs(e - a)));
      add(tri(h), Math.cos(e) * r, Math.sin(e) * r, e + (dir * Math.PI) / 2);
      g.position.z = 0.014;
    } else {
      const x = Math.min(0.026, c.w / 2000 + 0.004) + (c.t === 'tog' ? 0.002 : 0),
        y0 = sl ? sl[V(c.id)] : to > V(c.id) ? -0.009 : 0.009,
        y1 = sl ? sl[to] : -y0,
        d = Math.sign(y1 - y0),
        h = Math.min(0.006, Math.abs(y1 - y0) * 0.4),
        len = Math.abs(y1 - y0) - h;
      if (len > 0) add(new X3.PlaneGeometry(0.0018, len), x, y0 + (d * len) / 2);
      add(tri(h), x, y1 - d * h * 0.8, (d * Math.PI) / 2);
      g.position.z = sl ? 0.03 : 0.012;
    }
    GHO[c.id].o.add(g);
    return g;
  }
  function paintAims() {
    const s = cur(),
      L = [];
    if (s && s.do && !(s.wait && !s.wait()))
      for (const [id, to] of s.do) {
        const c = C[id];
        if (inRow(c) && GHO[id] && (V(id) !== to || (hold && hold.id === id))) L.push([c, to]);
      }
    const h = hold && inRow(hold.c) && hold.c,
      fw = s && s.f && S.rf.L.a !== s.f && (S.rf.L.b === s.f ? 1 : tuneWay('L', s.f)),
      k = JSON.stringify([fw, L.map(([c, to]) => [c.id, V(c.id), to]), h && [h.id, V(h.id)], sim.pause]);
    if (k === aimSig) return;
    aimSig = k;
    for (const a of aims.splice(0))
      for (const g of a.g) {
        g.parent.remove(g);
        g.traverse((m) => m.userData.own && m.geometry.dispose());
      }
    if (fw) {
      const way = (n, w) => (n ? `${w} ${n > 0 ? '시계' : '반시계'} 방향 ${Math.abs(n)}칸` : ''),
        t =
          fw === 1
            ? '<b>↔</b> 누르기'
            : `<b>${s.f}</b> ${[way(fw[0], '가장자리'), way(fw[1], '가운데')].filter(Boolean).join(', ')}`;
      aims.push({ t, c: [C[fw === 1 ? 'rtxL' : 'rfqL']], g: [] });
    }
    for (const [c, to] of L) {
      const off = V(c.id) !== to,
        t = off ? `<b>${esc(posName(c, to))}</b> ${wayOf(c, to)}` : `<b>${esc(posName(c, to))}</b> 맞습니다. 놓으세요`,
        same = aims.find((a) => a.t === t && a.c[0].p === c.p),
        g = off ? (c.t === 'lev' && !c.cont ? [ghost(c.id, to), arrow(c, to)] : [arrow(c, to)]) : [];
      if (same) {
        same.g.push(...g);
        same.c.push(c);
      } else aims.push({ t, c: [c], g, ok: !off });
    }
    if (h && !L.some(([c]) => c.id === h.id))
      aims.push({ t: `지금 <b>${esc(posName(h, V(h.id)))}</b>`, c: [h], g: [], now: 1 });
    $('aims').innerHTML = aims
      .map((a) => `<button tabindex="-1" class="${a.ok ? 'ok' : a.now ? 'now' : ''}">${a.t}</button>`)
      .join('');
    need = true;
  }
  $('aims').onclick = () => cur() && goAt(targets(cur()), 1);
  /* 누르는 장치가 화면 밖에 있을 때 어느 쪽인지 알려 주는 이름표 */
  function placeAims() {
    const box = $('aims'),
      s = cur();
    box.hidden = away();
    if (box.hidden) return ($('see').hidden = true);
    aims.forEach((a, i) => {
      const b = box.children[i];
      if (!b) return;
      let x = 0,
        y = -9;
      for (const c of a.c) {
        const p = P[c.p];
        pt.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y + c.h / 2) / 1000, c.t === 'lev' ? 0.03 : 0.012);
        PW[c.p].grp.localToWorld(pt).project(cam3);
        if (pt.z > 1) pt.multiplyScalar(-9);
        x += pt.x / a.c.length;
        y = Math.max(y, pt.y);
      }
      a.off = Math.abs(x) > 1 || Math.abs(y) > 1;
      put(b, x, y);
    });
    const T0 = s && !fly && !done(s) && !aims.some((a) => !a.now) && view.mode === 'look' ? targets(s) : [],
      c = T0.length && C[T0[0]];
    let out = false;
    if (c) {
      const p = P[c.p];
      PW[c.p].grp.localToWorld(pt.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0)).project(cam3);
      if (pt.z > 1) pt.multiplyScalar(-9);
      out = Math.abs(pt.x) > 1 || Math.abs(pt.y) > 1;
    }
    $('see').hidden = !out;
    if (out) {
      $('see').textContent = `${c.n} 보기`;
      put($('see'), pt.x, pt.y);
    }
  }
  const put = (b, x, y) => {
    const w = b.offsetWidth / 2 + 8;
    b.style.left = clampv(((x + 1) / 2) * wh[0], w, wh[0] - w) + 'px';
    b.style.top = clampv(((1 - y) / 2) * wh[1] - 6, 100, wh[1] - 74) + 'px';
  };
  $('see').onclick = () => cur() && goAt(targets(cur()), 1);
  function paintRings() {
    paintAims();
    rings.splice(0).forEach((r) => (r.parent.remove(r), r.material.dispose()));
    const s0 = cur();
    if (s0) {
      const s = s0,
        all = targets(s);
      for (const id in ringB) if (!all.includes(id)) delete ringB[id];
      if (s)
        for (const id of all) {
          const d = s.do && s.do.find((q) => q[0] === id);
          ring(id, (d ? V(id) === d[1] : done(s) || (s.pressAll && S.tested && S.tested[id[2]])) ? 'd' : 't', all);
        }
    }
    if (domeOn && !V('dome') && !(s0 && targets(s0).includes('dome'))) ring('dome', 't');
    else if (st.sel && !(s0 && targets(s0).includes(st.sel))) ring(st.sel, 's');
    if (st.hl && !(s0 && targets(s0).includes(st.hl))) ring(st.hl, 's');
    need = true;
  }
  /* ── 상태 변경과 다시 그리기 ── */
  let pwr0,
    sig = {},
    duT = 0;
  function repaint(force) {
    // 바뀐 패널만 다시 그림
    for (const p of Object.values(P)) {
      let s = '';
      for (const c of p.cs) {
        if (c.t === 'pb') s += lights(c).map(Number);
        if (V(c.id) !== undefined) s += V(c.id) + ',';
        if (c.dig) s += digit(c)[0];
        if (c.clock) s += utc().slice(0, 5) + (S.chr == null ? '' : S.chr | 0);
        if (c.t === 'ann') s += !!Object.keys(S.ft).length;
      }
      s +=
        Q.pwr() +
        '' +
        Q.ac() +
        V('annlt') +
        V('ron' + 'L') +
        ['eoL', 'eoR', 'rvL', 'rvR', 'acp3tx', 'acpLtx', 'acpRtx'].map(V) +
        DR.page() +
        V('park') +
        JSON.stringify([
          S.al2,
          S.fpb,
          S.agt,
          S.fire,
          S.sel,
          S.dl,
          S.mw,
          S.mc,
          S.gr > 0 && S.gr < 1,
          S.gr >= 1,
          S.abk,
          S.sq,
          S.pax,
          S.wc,
          S.rat,
          S.idg,
          Q.eg(),
        ]);
      if (force || sig[p.id] !== s) {
        sig[p.id] = s;
        drawPanel(p);
      }
    }
    for (const k in movers) movers[k]();
    domeDone();
    duLight();
    movedK = 1;
    const lk = [
      Q.pwr(),
      Q.ac(),
      cut('dome'),
      ...[
        'dome',
        'ovinteg',
        'integ',
        'fldmain',
        'fldped',
        'cfL',
        'cfR',
        'annlt',
        ...Object.values(DUB),
        'readL',
        'readR',
      ].map(V),
    ].join();
    if (pwr0 !== lk && W.ready) {
      pwr0 = lk;
      setLight(TODS[TOD].d);
    }
  }
  let duN = 0;
  function paintDU(all) {
    duN++;
    for (const k in duTex) {
      // 부기장석 화면은 한 번씩 걸러 그려 부담을 줄인다
      if (/R$/.test(k) && duN % 2 && !all) continue;
      drawDU(k, duTex[k].cv);
      duTex[k].tex.needsUpdate = true;
    }
    need = true;
  }
  /* ── 밤의 천장등 안내 ──
     밤을 처음 골랐을 때 한 번, DOME 스위치가 어디 있는지 알려 준다. 스위치를 켜거나 닫으면 다시 나오지 않는다 */
  let domeOn = 0; // 1이면 스위치에 강조 테두리를 두른다
  function domeTip() {
    const on = mem.tod === 'night' && !mem.dome && !V('dome');
    $('dome').hidden = !on;
    if (mem.tod !== 'night' && domeOn) {
      domeOn = 0;
      paintRings();
    }
    if (!on) return;
    $('domet').textContent = Q.pwr()
      ? '밤에는 조종실이 어둡습니다. 머리 위 패널의 DOME 스위치로 천장등을 켤 수 있어요.'
      : '밤에는 조종실이 어둡습니다. 천장등은 머리 위 패널의 DOME 스위치입니다. 지금은 전원이 꺼져 있어 BAT 1·2를 켠 뒤에 불이 들어옵니다.';
  }
  function domeEnd() {
    const r = domeOn;
    domeOn = 0;
    mem.dome = 1;
    keep();
    $('dome').hidden = true;
    if (r) {
      $('toast').hidden = true;
      paintRings();
    }
  }
  function domeDone() {
    if (V('dome') && (domeOn || !$('dome').hidden)) domeEnd();
  }
  $('domex').onclick = domeEnd;
  $('domego').onclick = () => {
    domeEnd();
    domeOn = 1;
    st.panel = 'ovhd';
    view.mine = st.step;
    goCtl(['dome'], 1);
    paintRings();
    toast('노란 테두리가 DOME 스위치입니다. 눌러 보세요. DIM은 어둡게, BRT는 밝게 켜집니다.');
  };
  let toastT;
  function toast(m) {
    const t = $('toast');
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.hidden = true), 5200);
  }
  function flush() {
    if (sim.msg) {
      toast(sim.msg);
      sim.msg = null;
    }
  }
  const LEVS = { mst1: 'mast', mst2: 'mast', flap: 'flap', spd: 'spd', park: 'park' };
  // 장치가 조종석의 왼쪽(-1)과 오른쪽(1) 사이 어디에 있는가. 옆 콘솔쯤이 끝이다
  const sideOf = (c) => {
    const p = P[c.p];
    if (!p || !PW[c.p]) return 0;
    return clampv(PW[c.p].grp.localToWorld(v3((c.x - p.w / 2) / 1000, 0, 0)).x / 0.8, -1, 1);
  };
  const SNDOF = (c) =>
    LEVS[c.id]
      ? LEVS[c.id]
      : /^tbl/.test(c.id)
        ? 'lever'
        : c.t === 'tog'
          ? c.p === 'ovhd' && c.w === 17
            ? 'tog'
            : 'togs'
          : c.t === 'knob'
            ? c.cont
              ? 'pot' // 밝기·온도·음량처럼 칸 없이 도는 노브
              : c.p === 'ovhd' || c.id === 'mode'
                ? 'knobL'
                : 'knob'
            : c.t === 'lev'
              ? 'lever'
              : c.t === 'cb'
                ? ''
                : c.t === 'key'
                  ? 'key'
                  : 'press';
  // 추력 레버: 두 개를 함께 밀어도 걸쇠 소리는 한 번, 걸쇠가 없는 중간 자리에서는 나지 않는다
  let detT = 0;
  function detent(n) {
    SND.rub(0.08);
    if (n === 2 || performance.now() - detT < 130) return;
    detT = performance.now();
    snd('det');
  }
  const openG = (id) => {
    S.gd[id] = 1;
    snd('guard', sideOf(C[id]));
  };
  function setV(id, val) {
    const c = C[id],
      no = banned(id, val);
    touchT = clk();
    if (no) return refuse(no);
    st.last = [id, val, st.step];
    st.fx = fxMark(st.fx, id, st.tab === 'proc' ? st.step : null);
    if (c.g && !S.gd[id]) openG(id);
    if (/^thr/.test(id)) V(id) !== val && detent(val);
    else if (V(id) !== val) snd(SNDOF(c), sideOf(c));
    if (c.t === 'pb') pressAnim(id);
    if (c.tgl && !c.gnd) S.v[id] = val;
    else if (operate(id, val) === false && c.t === 'lev') need = true;
    if (c.spring) {
      // 손발을 떼면 돌아온다. 마지막으로 만진 때부터 센다
      unlater(springT[id]);
      if (val)
        springT[id] = later(() => {
          S.v[id] = 0;
          after();
        }, 1500);
    }
    if (id === 'rtk' && val !== 1) {
      if (!Q.pwr()) toast('전원이 없어 러더 트림이 움직이지 않습니다.');
      // 손을 떼면 스프링이 가운데로 돌린다. 톡 누르면 잠깐만 돌아간다
      const back = () => {
        if (hold && hold.id === 'rtk') return later(back, 80);
        S.v.rtk = 1;
        after();
      };
      unlater(rtT);
      rtT = later(back, 700);
    }
    if (/^trim/.test(id)) {
      S.v.trimL = S.v.trimR = val;
      if (air()) toast('비행 중에는 자동 트림이 다시 맞춥니다. 실제 비행기는 휠을 손으로 돌리면 자동조종이 풀립니다.');
    }
    if (c.rad2 && val)
      ['ablo', 'abmed', 'abmax'].forEach((k) => {
        if (k !== id) S.v[k] = 0;
      });
    flush();
    after();
  }
  let rtT = 0;
  const springT = {};
  function pushB(id) {
    const c = C[id],
      no = banned(id, 1);
    touchT = clk();
    if (no) return refuse(no);
    st.last = [id, null, st.step];
    st.fx = fxMark(st.fx, id, st.tab === 'proc' ? st.step : null);
    if (c.g && !S.gd[id]) openG(id);
    snd(c.t === 'key' ? 'key' : 'press', sideOf(c));
    pressAnim(id);
    if (c.tgl) {
      if (c.gnd) operate(id, 1);
      else S.v[id] = +!V(id);
    } else if (c.rad) S.v[c.rad] = V(c.rad) === c.si && /^eo/.test(c.rad) ? -1 : c.si;
    else if (c.sel) S.v[c.sel] = c.si;
    else {
      press(id);
      if (/^ft/.test(id) && Q.pwr()) (S.tested = S.tested || {})[id[2]] = 1;
    }
    flush();
    after();
  }
  function after() {
    for (const k in S.gd) if (C[k].t === 'pb') sinkBtn(k);
    repaint();
    paintDU(1);
    paintRings();
    render();
    extBar();
  }
  let sweepT = [];
  function rudCmd(x, keep) {
    if (!keep) {
      sweepT.forEach(unlater);
      sweepT = [];
    }
    setRud(x);
    if (x && !hydOn()) toast('유압이 없어 페달만 움직입니다. 러더는 엔진이 돌아 유압이 생겨야 따라 움직입니다.');
    need = true;
    rudUI();
  }
  let sweepEnd = 0;
  function sweep() {
    if (!hydOn()) return rudCmd(-1);
    if (clk() < sweepEnd) return; // 도는 중에 또 누르면 처음부터 다시 하지 않는다
    sweepEnd = clk() + 5200;
    sweepT.forEach(unlater);
    sweepT = [];
    [-1, 1, 0].forEach((x, i) => sweepT.push(later(() => rudCmd(x, 1), i * 1900)));
  }
  const kick = (side) => rudCmd(side && S.rud !== side ? side : 0); // 같은 쪽을 다시 누르면 가운데로
  const pct = (x, l, r, z) => (Math.abs(x) < 0.04 ? z : `${x < 0 ? l : r} ${Math.round(Math.abs(x) * 100)}%`);
  function rudUI() {
    const f = $('rfig');
    if (!f) return;
    const r = S.rudS || 0,
      n = nws();
    f.querySelector('#rf').setAttribute('transform', `rotate(${-r * 30} 48 104)`);
    f.querySelector('#nw').setAttribute('transform', `rotate(${n * 5} 48 26)`);
    $('rtx').innerHTML =
      `페달: ${pct(S.rudA || 0, '왼쪽', '오른쪽', '가운데')}<br>러더: ${hydOn() ? pct(r, '왼쪽', '오른쪽', '가운데') : '유압 없음'}<br>앞바퀴: ${V('pdiscL') || V('pdiscR') ? '페달과 연결 끊김' : Math.abs(n) < 0.3 ? '똑바로' : `${n < 0 ? '왼쪽' : '오른쪽'} 약 ${Math.round(Math.abs(n))}°`}`;
    const sl = $('rs1');
    if (sl && document.activeElement !== sl) sl.value = Math.round(S.rud * 100);
  }
  const RUDFIG = `<div class="fig" id="rfig"><svg viewBox="0 0 96 128" role="img" aria-label="위에서 본 비행기. 러더와 앞바퀴가 움직입니다"><path d="M48 4c6 4 8 12 8 22v20l36 20v8l-36-8v24l14 9v6l-22-3-22 3v-6l14-9V66L4 74v-8l36-20V26c0-10 2-18 8-22z" fill="var(--soft)" stroke="var(--mut)" stroke-width="1.5"/><path d="M48 86v18" stroke="var(--ink)" stroke-width="3"/><path id="rf" d="M48 104v20" stroke="var(--act)" stroke-width="5" stroke-linecap="round"/><path id="nw" d="M48 19v14" stroke="var(--act)" stroke-width="5" stroke-linecap="round"/></svg><div><p id="rtx"></p><input id="rs1" type="range" min="-100" max="100" step="1" aria-label="페달 밟기, 왼쪽에서 오른쪽"></div></div>`;
  const RUDBTN = `<button class="chip" data-rud="-1">왼쪽 끝</button><button class="chip" data-rud="0">가운데</button><button class="chip" data-rud="1">오른쪽 끝</button>`;
  const isPush = (c) => c.t === 'key' || (c.t === 'pb' && !c.pos);
  const NEEDMSG = {
    mst: '잠금이 있는 스위치입니다. 길게 눌러 들어 올린 채로 위나 아래로 옮기세요.',
    fla: '레버를 길게 눌러 들어 올린 다음 위아래로 끌어 옮기세요. 칸마다 걸립니다.',
    par: '손잡이를 길게 눌러 뽑은 다음 옆으로 끌어 돌리세요.',
    gea: '레버를 길게 눌러 당긴 다음 위나 아래로 끌어 옮기세요.',
    gra: '비상용 손잡이입니다. 길게 누르면 뽑히고, 옆으로 끌면 돌아갑니다.',
  };
  // 칸 이름이 없는 다이얼의 마지막 칸
  const topOf = (c) => (c.cont ? c.max || 10 : c.pos.length - 1);
  /* FCU 노브 카드: 창에 나오는 값, 한 칸 버튼 이름, 바로 맞출 값([창의 값, 노브 칸]) */
  const ft = (v) => [v.toLocaleString('en'), v / 1000 - 1];
  const FCUD = {
    fspd: { show: (v) => `${100 + v * 20} kt`, step: '20', to: [180, 200, 240, 280].map((v) => [v, (v - 100) / 20]) },
    fhdg: { show: (v) => `${String(v * 30).padStart(3, '0')}°`, step: '30°' },
    falt: { show: (v) => `${ft((v + 1) * 1000)[0]} ft`, step: '1,000', to: [3000, 5000, 10000, 21000, 28000].map(ft) },
    fvs: { show: (v) => `${v > 5 ? '+' : ''}${(v - 5) * 500} ft/min`, step: '500' },
  };
  function act(id, side) {
    const c = C[id];
    if (c.rud) return kick(side);
    if (c.fix) return;
    if (NEEDPULL.test(id)) return toast(NEEDMSG[id.slice(0, 3)]);
    if (c.g && !S.gd[id]) {
      openG(id);
      toast('덮개를 열었습니다. 한 번 더 누르면 작동합니다.');
      return after();
    }
    if (FCUK[id]) {
      pull(id, !S.sel[FCUK[id]]);
      flush();
      return after();
    }
    if (isPush(c)) return pushB(id);
    if (/^stick/.test(id)) return toast('스틱을 잡고 원하는 쪽으로 끌어 보세요. 놓으면 가운데로 돌아옵니다.');
    if (/^rfq/.test(id)) return toast('노브 가장자리를 잡고 끌면 정수 자리, 가운데를 잡고 끌면 소수 자리가 바뀝니다.');
    // 다이얼은 누른 쪽으로 한 칸. 끝에서 처음으로 건너뛰지 않는다
    if (c.cont || (c.t === 'knob' && c.pos)) {
      const v = clampv(V(id) + (side < 0 ? -1 : 1), 0, topOf(c));
      return v === V(id) ? toast('끝까지 돌아가 있습니다. 반대쪽을 누르거나 끌어서 돌리세요.') : setV(id, v);
    }
    // 페달은 한 번 누르면 양발이다. 한쪽만 밟는 것은 카드의 버튼으로 한다
    if (/^toe/.test(id)) return setV(id, 3);
    if (c.pos) setV(id, (V(id) + 1) % c.pos.length);
  }
  const thrPair = (id, s) => /^thr/.test(id) && (!s || !s.do || s.do.filter((d) => /^thr/.test(d[0])).length === 2);
  /* 강조된 장치를 눌렀을 때. easy: '대신 해 주기'로 눌렀으면 뽑기와 덮개를 건너뛴다 */
  function stepDo(id, side, easy) {
    const s = cur();
    if (s.rud) return side ? kick(side) : sweep();
    // 체크리스트: 맞게 놓인 장치를 누르면 답하고, 틀리면 그 장치를 움직인다
    if (s.cl) return clBad(s) ? act(id, side) : s.radio[s.rd][0] === ME ? radioNext(s) : undefined;
    if (s.chk) {
      s.seen = 1;
      return after();
    }
    if (!easy && (NEEDPULL.test(id) || (C[id].g && !S.gd[id]) || /^stick/.test(id))) return act(id, side);
    const d = s.do && s.do.find((q) => q[0] === id);
    if (d) {
      if (thrPair(id, s)) s.do.forEach((q) => V(q[0]) !== q[1] && setV(q[0], q[1]));
      else if (V(id) !== d[1]) setV(id, d[1]);
    } else isPush(C[id]) ? pushB(id) : act(id, side);
    if (s.watch && acted2(s)) later(() => cur() === s && goAt(s.watch), 650);
  }
  const acted2 = (s) =>
    s.do
      ? s.do.every((d) => V(d[0]) === d[1])
      : s.press === 'apus'
        ? !!(S.apu.on || S.apu.avail)
        : s.chk
          ? false
          : !s.need || !!s.need();
  /* ── 잡고 움직이는 법 ── */
  const HOW = (c) => {
    const t = NEEDPULL.test(c.id)
      ? NEEDMSG[c.id.slice(0, 3)]
      : FCUK[c.id]
        ? '3D에서: 위나 오른쪽으로 끌면 시계 방향으로 돌아갑니다. 마우스 휠로도 한 칸씩 돌립니다. 길게 누르면 당겨지고, 톡 누르면 눌립니다.'
        : /^stick/.test(c.id)
          ? '3D에서: 잡고 끄는 동안 기울어집니다.'
          : c.t === 'knob'
            ? '3D에서: 위나 오른쪽으로 끌면 시계 방향으로 돌아갑니다. 마우스는 다이얼 위에서 휠을 굴려도 한 칸씩 돕니다.'
            : c.t === 'lev' && slideOf(c.id)
              ? '3D에서: 잡고 위아래로 끌어 옮깁니다.'
              : c.t === 'tog'
                ? '3D에서: 위아래로 끌거나 톡 누릅니다.'
                : '';
    return t ? `<p class="cap how">${t}</p>` : '';
  };
  const TAG = (v) => (v ? '<span class="tag">공개 문서 확인</span>' : '');
  /* ── 무전과 자막 ── */
  let subT;
  function sub(who, en, ko, ms = 9000) {
    $('sub').innerHTML =
      `<b>${esc(who)}</b><span lang="${ko ? 'en' : 'ko'}">${esc(en)}</span>${ko ? `<small>${esc(ko)}</small>` : ''}`;
    $('sub').hidden = false;
    unlater(subT);
    subT = later(() => ($('sub').hidden = true), ms);
  }
  const VOICE = {
    [ME]: [0, 1],
    [MATE]: [1, 0.9],
    [CREW]: [2, 1.2],
    [TWR]: [1, 0.85],
    [DEL]: [2, 1.05],
    [RMP]: [3, 0.9],
    [ACC]: [1, 1],
  };
  // 체크리스트에서 지금 답할 항목의 장치가 답과 다르게 놓여 있는가
  const clBad = (s) => {
    const r = s.cl[clRow(s)];
    return s.rd > 1 && s.rd < s.radio.length && s.radio[s.rd][0] === ME && r[5] && !r[5]();
  };
  function radioNext(s) {
    if (!s || !s.radio || heard(s)) return;
    if (s.cl && clBad(s)) {
      const r = s.cl[clRow(s)];
      showStep();
      return toast(`${r[0]}: 아직 답할 수 없습니다. 표시한 장치를 확인하고 맞춰 주세요.`);
    }
    const [who, en, ko] = s.radio[s.rd],
      air = onAir(s),
      row = s.cl && clRow(s);
    if (who === ME && paMe()) {
      // 눌러서 말을 시작하면 내 방송은 거기서 끊는다
      pa = null;
      SND.paHush();
    }
    s.rd++;
    if (atc(who)) {
      lastATC = en;
      S.fl.atc = en;
    }
    if (air) snd('sq');
    const vo = VOICE[who] || [3, 1];
    const sec = SND.say(en, { who, v: vo[0], pitch: vo[1], now: 1 });
    sub(who, en, ko, 6000 + en.length * 60);
    spkT = clk() + (sec ? sec * 1000 + 300 : en.length * 55);
    trafEnd();
    s.rt0 = clk() + (sec ? (air ? 900 : 350) + sec * 1000 : (air ? 2600 : 1200) + en.length * 55);
    radioT = s.rt0;
    if (s.cl && row !== clRow(s)) showStep();
    render();
  }
  /* ── 저절로 나오는 말 ── 한 번에 한 사람만 말한다. spkT는 지금 하는 말이 끝나는 때.
     순서: 비행기 호출(f.call) → 조종실의 짧은 말(cues) → 그 단계의 무전 → 다른 비행기 무전 */
  let spkT = 0;
  function voice(who, en, ko, air) {
    if (air) snd('sq');
    const sec = SND.say(en, { who, v: (VOICE[who] || [3])[0], now: 1 });
    spkT = clk() + (sec ? sec * 1000 + (air ? 500 : 250) : en.length * 55);
    sub(who, en, ko, Math.max(3500, spkT - clk() + 1500));
  }
  // 기장 방송은 내 목소리다. 방송하는 동안 내가 다른 말을 하지 않는다. 관제사에게 답할 때는 하던 문장까지만 하고 끊는다
  const paMe = (cut) => {
    if (!pa || pa.who !== PAF) return false;
    if (cut) pa.l = pa.l.slice(0, Math.max(1, pa.i + 1));
    return true;
  };
  function cueTick(s) {
    if (s && s.co && !s.coed && done(s) && heard(s)) {
      s.coed = 1;
      // 부기장이 대신 맞춘 일에 ‘내가 맞췄다’고 말하지 않는다
      if (!s.helped || s.co[0][0] !== ME) cues.push(...s.co);
    }
    if (sim.ff) cues.length = 0;
    if (cues.length > 4) cues.splice(0, cues.length - 4); // 밀린 말은 버린다
    if (cues.length && clk() > spkT && !(cues[0][0] === ME && paMe())) voice(...cues.shift());
  }
  /* 다른 비행기 무전(chatter.js). 아무도 말하지 않을 때만 나오고, 우리 무전이 시작되면 거기서 끊긴다 */
  const traf = { l: null, i: 0, hz: '', t: 0 };
  const trafEnd = () => {
    traf.l = null;
    traf.t = clk() + trafGap();
  };
  function trafTick(s) {
    const hz = S.rf.L.a;
    if (hz !== traf.hz) Object.assign(traf, { l: null, hz, t: clk() + 9000 + Math.random() * 12000 });
    if (!mem.tfc || !SND.on || !SND.voice || sim.ff || !Q.pwr() || !trafOK()) {
      if (traf.l) trafEnd();
      return;
    }
    if (clk() < Math.max(traf.t, spkT + (traf.l ? 300 : 2000)) || cues.length) return;
    if (!traf.l) {
      // 우리가 말을 주고받는 중이거나 방송이 나오면 새로 시작하지 않는다
      if (pa || (paQ[0] && paDue(paQ[0])) || (s && s.radio && s.rd > 0 && !heard(s))) return;
      traf.l = trafPick(hz);
      traf.i = 0;
      for (const r of traf.l) SND.pre(r[0], r[1]);
    }
    const r = traf.l[traf.i++];
    voice(r[0], r[1], r[2], 1);
    if (traf.i >= traf.l.length) trafEnd();
  }
  // 비행 중 저절로 흘러가는 무전인가, 눌러서 주고받는 무전인가. 체크리스트에서 부기장이 읽는 줄은 저절로 나온다
  const autoRadio = (s) => s.radio && (!s.out || s.fly || (s.cl && s.rd > 0 && s.radio[s.rd]?.[0] === MATE));
  /* ── 기내방송 ── 절차를 기다리게 하지 않고 뒤에서 흘러나온다. 그 단계가 할 때가 되고(wait, paAt) 무전이 끝나면 시작하며,
     단계가 넘어가도 이어진다. 방송이 겹치면 차례를 기다리고, 기장 방송이 밀려 있으면 승무원은 하던 문장까지만 말한다.
     말은 빨리 감을 수 없으므로 clk()가 아니라 실제 시간으로 센다 */
  let pa = null; // {s: 단계, who, l: 문장들, i, left: 지금 문장의 남은 초}
  const paQ = [];
  const paAdd = (s) => {
    const [who, l, ko] = PAS[s.pa];
    paQ.push({ s, who, l, ko, i: -1, left: 1.4 });
    if (paQ.length > 2) paQ.shift();
    for (const x of l) SND.pre(who, x);
  };
  const paDue = ({ s }) => STEPS[st.step] !== s || (heard(s) && (!s.wait || s.wait()) && (!s.paAt || s.paAt()));
  const paStop = () => {
    pa = null;
    paQ.length = cues.length = 0;
    traf.l = null;
    spkT = 0;
    SND.paHush();
  };
  let paT = 0;
  function paTick() {
    const t = performance.now(),
      dt = Math.min(0.6, (t - paT) / 1000);
    paT = t;
    const q = paQ[0] && paDue(paQ[0]);
    if (!pa) {
      if (!q) return;
      pa = paQ.shift();
      return snd('dong');
    }
    if (q && pa.i >= 0 && pa.who === PAC && paQ[0].who === PAF) pa.l = pa.l.slice(0, pa.i + 1);
    if ((pa.left -= dt) <= 0) {
      if (++pa.i >= pa.l.length) return (pa = null);
      const x = pa.l[pa.i];
      pa.left = (SND.pa(pa.who, x) || x.length * 0.13) + 0.55;
    }
    // 무전과 호출 자막이 먼저다
    if (pa.i >= 0 && $('sub').hidden && st.tab === 'proc') sub(pa.who, pa.l[pa.i], pa.ko?.[pa.i] || '', pa.left * 1000);
  }
  // 절차 카드를 보고 있는가. 아니면 시점과 열어 둔 설명을 건드리지 않는다
  const calm2 = () => !!cur() && !st.sel;
  /* 0.25초마다: 자막, 저절로 나오는 무전, 다음 단계로 넘기기 */
  /* ── 항로 비행 ── 비행기는 기다리지 않는다. 할 일을 한동안 그대로 두면 부기장이 대신하고,
     길이나 높이를 벗어나게 하는 조작은 짚어 준 뒤 되돌린다. 하늘에서 하면 큰일 나는 조작은 아예 막는다 */
  const cruise = () => proc === 'cr' && S.fl.ph === 'enr';
  const ready = (s) => !s.wait || !!s.wait();
  // 내 손이 필요한 것이 남았는가. 저절로 나오는 무전을 듣는 것은 할 일이 아니다
  const mine = (s) =>
    !!(s.radio && s.out && !heard(s)) ||
    (s.chk ? !s.seen : s.do ? !s.do.every((d) => V(d[0]) === d[1]) : !!s.need && !(s.bare || s.need).call(s));
  const needsMe = (s) => !!s && !s.fly && ready(s) && !done(s) && mine(s);
  // 듣는 중인 무전이 있는가. 말은 빨리 감을 수 없다
  let radioT = 0;
  const talking = (s) => clk() < radioT || (!!s && !!autoRadio(s) && !heard(s) && ready(s));
  let touchT = -1e9, // 마지막으로 장치를 만진 때. 만지는 동안에는 부기장이 끼어들지 않는다
    note = null, // 카드 위에 남기는 부기장 조종사의 알림 {ko, warn, live, at}
    bad = null; // 지금 잘못 놓인 것 {k, at: 처음 본 때, said: 짚어 준 때}
  function mateSay(k, ko, o) {
    const en = MATE_SAY[k];
    note = { ko, at: clk(), ...o };
    sub('부기장', en, ko, 9000);
    const sec = SND.say(en, { who: 'CALL', now: 1, rate: 1, pitch: 0.8 });
    spkT = clk() + (sec ? sec * 1000 + 300 : en.length * 55);
    trafEnd();
  }
  // 부기장이 손대는 것: 소리와 움직임은 사람이 만진 것과 같게, 카드의 ‘방금 만진 것’은 건드리지 않는다
  function mateSet(id, v) {
    const c = C[id];
    if (V(id) === v) return;
    if (c.g && !S.gd[id]) openG(id);
    if (/^thr/.test(id)) detent(v);
    else snd(SNDOF(c), sideOf(c));
    if (c.t === 'pb') pressAnim(id);
    if (c.tgl && !c.gnd) S.v[id] = v;
    else operate(id, v);
    if (c.rad2 && v)
      ['ablo', 'abmed', 'abmax'].forEach((k) => {
        if (k !== id) S.v[k] = 0;
      });
  }
  const altFt = (v) => ((v + 1) * 1000).toLocaleString('en');
  const SAYT = {
    'MCDU PROG': 'prog',
    'FUEL CHECK': 'fuel',
    'AUTO BRK': 'abrk',
    'LAND, SEAT BELTS': 'signs',
    FLAPS: 'flap',
  };
  const sayKey = (s) =>
    s.t === 'ALT'
      ? 'alt' + (s.do[0][1] + 1) * 1000
      : s.f
        ? 'tune'
        : s.t === 'BARO REF'
          ? /STD/.test(s.a)
            ? 'std'
            : 'qnh'
          : SAYT[s.t] || (s.chk ? 'check' : s.radio && s.out ? 'radio' : 'have');
  const MATE_T = 30000;
  // 부기장이 손대기까지 남은 시간. 다음 할 일까지 밀려 있으면 서두른다
  const mateLeft = (s) => Math.max(s.mt + (STEPS[st.step + 1]?.wait?.() ? 9000 : MATE_T), touchT + 8000) - clk();
  function mate(s) {
    if (!mine(s)) return (s.mt = 0);
    s.mt = s.mt || clk();
    if (mateLeft(s) > 0) return;
    if (s.radio && s.out && !heard(s)) {
      // 한 마디씩 대신 주고받는다
      if (clk() < (s.rt0 || 0) + 1500) return;
      if (s.cl && clBad(s)) s.fix?.();
      if (!s.helped) helped(s);
      return radioNext(s);
    }
    if (s.chk) s.seen = 1;
    else if (s.do) s.do.forEach(([id, v]) => mateSet(id, v));
    else s.auto?.();
    helped(s);
    flush();
    after();
  }
  function helped(s, say = 1) {
    if (!s.helped) S.fl.mate = (S.fl.mate || 0) + 1;
    s.helped = 1;
    if (say) mateSay(sayKey(s), `제가 대신 했습니다: ${s.t} ${s.a}`);
  }
  // 지나온 단계에서 놓기로 한 값. 아직 그런 단계가 없으면 처음 값
  const cleared = (id, v) => {
    for (const s of STEPS.slice(0, st.step)) for (const [k, x] of s.do || []) if (k === id) v = x;
    return v;
  };
  // 지금 단계에서 이 장치에 놓으라는 값(때가 되었을 때만)
  const asked = (id) => {
    const s = STEPS[st.step];
    return s && ready(s) ? s.do?.find((q) => q[0] === id)?.[1] : undefined;
  };
  // 관제사의 말을 듣고 복창하는 동안에는, 바로 이어서 넣을 고도를 미리 돌려도 된다
  const soon = (id) => {
    const s = STEPS[st.step],
      n = STEPS[st.step + 1];
    return s?.radio && s.rd > 0 && n && !n.wait ? n.do?.find((q) => q[0] === id)?.[1] : undefined;
  };
  const stepAt = (t, a) => STEPS.findIndex((s) => s.t === t && s.a.includes(a));
  // 지금 길이나 높이를 벗어나게 놓인 것. {k: 종류, say, ko: 짚는 말, fix: 되돌리기, did, done: 되돌린 말}
  function wrongNow() {
    if (!cruise() || st.step >= STEPS.length) return null;
    const v = V('falt'),
      was = cleared('falt', 4),
      now = asked('falt');
    // 처음 고도 단계 전에는 절차를 시작할 때 창에 있던 값도 둔다
    if (v !== was && v !== now && v !== soon('falt') && !(was === 4 && v === S.fl.sel0)) {
      const to = now ?? was,
        h = (to + 1) * 1000;
      return {
        k: 'falt',
        say: 'chk' + h,
        ko: `ALT 창이 ${altFt(v)} ft입니다. 허가받은 고도는 ${altFt(to)} ft입니다.`,
        fix: () => mateSet('falt', to),
        did: 'alt' + h,
        done: `ALT를 ${altFt(to)} ft로 맞췄습니다.`,
      };
    }
    if (!V('ap1') && !V('ap2'))
      return {
        k: 'ap',
        say: 'chkAp',
        ko: '자동조종이 꺼져 있습니다. 항로에서는 AP1을 켜고 갑니다.',
        fix: () => mateSet('ap1', 1),
        did: 'ap',
        done: 'AP1을 다시 켰습니다.',
      };
    if (!V('athr'))
      return {
        k: 'athr',
        say: 'chkAthr',
        ko: '자동추력(A/THR)이 꺼져 있습니다.',
        fix: () => mateSet('athr', 1),
        did: 'athr',
        done: 'A/THR을 다시 켰습니다.',
      };
    if (V('thr1') !== 3 || V('thr2') !== 3)
      return {
        k: 'thr',
        say: 'chkThr',
        ko: '추력 레버가 CL 칸에 있지 않습니다. 항로에서는 두 레버 모두 CL에 둡니다.',
        fix: () => (mateSet('thr1', 3), mateSet('thr2', 3)),
        did: 'thr',
        done: '추력 레버를 CL로 되돌렸습니다.',
      };
    if (!S.fl.dsc && V('spd') > 1)
      return {
        k: 'spd',
        say: 'chkSpd',
        ko: '스피드 브레이크가 나와 있습니다. 올라가거나 순항할 때는 넣어 둡니다.',
        fix: () => mateSet('spd', 0),
        did: 'spd',
        done: '스피드 브레이크를 RET로 넣었습니다.',
      };
    if (st.step > stepAt('BARO REF', 'STD') && st.step < stepAt('BARO REF', 'QNH') && !(S.sel.stdL && S.sel.stdR))
      return {
        k: 'std',
        say: 'chkStd',
        ko: '전이고도 위에서는 두 기압 노브 모두 STD여야 합니다.',
        fix: () => (std(1), snd('click')),
        did: 'std',
        done: '기압을 STD로 되돌렸습니다.',
      };
    return null;
  }
  /* 잘못 놓인 것을 3초 뒤에 짚어 주고, 그래도 두면 12초 뒤에 되돌린다 */
  function guard() {
    const w = wrongNow();
    if (!w) return (bad = null);
    if (!bad || bad.k !== w.k) bad = { k: w.k, at: clk(), said: 0 };
    const idle = (ms) => clk() >= Math.max(touchT, bad.at) + ms;
    if (!bad.said) {
      if (!idle(3000) || clk() < radioT) return; // 관제사의 말을 끊지 않는다
      bad.said = clk();
      mateSay(w.say, `${w.ko} 그대로 두면 제가 되돌립니다.`, { warn: 1, live: 1 });
    } else if (clk() >= bad.said + 12000 && idle(6000)) {
      const s = STEPS[st.step],
        was = done(s);
      w.fix();
      bad = null;
      // 되돌리면서 지금 단계까지 끝났으면 대신 한 일로 친다
      if (!was && done(s)) helped(s, 0);
      mateSay(w.did, w.done);
      flush();
      after();
    }
  }
  // 하늘에서 하면 큰일 나는 조작은 막고 이유를 말한다
  function banned(id, v) {
    if (!cruise()) return '';
    if (/^mst[12]$/.test(id) && !v) return '비행 중에 ENG MASTER를 OFF로 하면 그 엔진이 꺼집니다.';
    if (/^fire[12A]$/.test(id)) return 'FIRE 버튼은 불이 났을 때만 누릅니다. 누르면 연료, 전기, 유압이 끊깁니다.';
    if (id === 'gear' && v) return '이 속도에서 바퀴를 내리면 바퀴 덮개가 부서질 수 있습니다.';
    if (id === 'flap' && v > Math.max(cleared('flap', 0), asked('flap') ?? 0))
      return '이 속도와 높이에서는 플랩을 펴지 않습니다.';
    return '';
  }
  let noT = 0;
  function refuse(why) {
    if (clk() > noT) {
      noT = clk() + 3000;
      mateSay('no', `${why} 그래서 움직이지 않게 막았습니다.`, { warn: 1 });
    }
    need = true;
    after();
  }
  // 카드 위의 알림. 잘못 놓인 것을 짚는 말은 바로잡을 때까지 남는다
  const noteHTML = () =>
    proc === 'cr' && note && (note.live ? bad : clk() < note.at + 25000)
      ? `<div class="mate${note.warn ? ' warn' : ''}" role="status"><b>부기장</b><p>${esc(note.ko)}</p></div>`
      : '';
  // 대신하기까지 남은 시간은 카드를 다시 짓지 않고 글자만 바꾼다
  function mateCount() {
    const e = $('mateT');
    if (!e) return;
    const s = STEPS[st.step],
      t =
        !bad && cruise() && s && s.mt && !s.helped && needsMe(s)
          ? `그대로 두면 ${Math.max(1, Math.ceil(mateLeft(s) / 1000))}초 뒤 부기장이 대신합니다.`
          : '';
    e.textContent = t;
    e.hidden = !t;
  }
  let callWas = null,
    waitWas = '';
  function procTick() {
    const f = S.fl,
      bg = proc === 'cr' && f.ph === 'enr', // 순항 절차는 다른 화면을 보고 있어도 흘러간다
      s = bg ? STEPS[st.step] : cur();
    if (f.call && f.call !== callWas) {
      sub(f.call.by, f.call.en, f.call.ko, 4200);
      spkT = Math.max(spkT, clk() + 500 + f.call.en.length * 60);
    }
    callWas = f.call;
    cueTick(s);
    paTick();
    f.stop = s && f.ph === 'app' && (s.stop || (s.radio && s.out && !heard(s))) ? 1 : 0;
    const w = f.stop
      ? `${s.cl ? '체크리스트를' : s.stop ? '준비를' : onAir(s) ? '무전을' : '이야기를'} 마칠 때까지 비행기를 멈춰 두었습니다`
      : f.wait || '';
    if (w !== waitWas) {
      $('hold').hidden = !w;
      $('hold').textContent = w && !f.stop ? '잠깐 멈춤: ' + w : w;
      waitWas = w;
    }
    if (s || (proc !== 'off' && !st.menu)) trafTick(s);
    if (!s) return;
    const go = ready(s);
    if (
      autoRadio(s) &&
      go &&
      s.rd < s.radio.length &&
      clk() > Math.max(s.rt0 || 0, spkT) &&
      !cues.length &&
      !(s.radio[s.rd][0] === ME && paMe(onAir(s)))
    )
      radioNext(s);
    if (s.wait && go && !s.came) {
      s.came = 1;
      if (!done(s) && (!bg || calm2())) showStep();
    }
    if (bg) {
      guard();
      if (go && !done(s) && !s.fly) mate(s);
    }
    /* 할 일을 마치면 ‘다음’을 누르지 않아도 넘어간다. 들어올 때부터 끝나 있던 단계(‘이전’으로 돌아온 단계, 읽기만 하는 단계)는
       armed가 없어 그대로 남는다. 항로·이착륙의 nx 단계는 끝나 있으면 늘 넘어간다 */
    if (!done(s)) s.armed = 1;
    if ((s.nx || s.armed) && done(s) && (bg || !st.sel)) {
      // 부기장이 대신한 것과 화면에서 결과를 보는 단계(watch)는 바뀐 것을 보고 넘어가게 조금 더 둔다
      s.nxT = s.nxT || clk() + (s.helped ? 3500 : s.watch && !s.nx ? 3000 : 900);
      // 장치를 잡고 있거나 방금 만졌거나 말이 끝나지 않았으면 기다린다
      if (clk() > s.nxT && (s.nx || (!hold && clk() > Math.max(radioT, touchT + 900))))
        gotoStep(st.step + 1, false, calm2() ? 1 : 2);
    } else s.nxT = 0;
  }
  /* 일시정지: 비행기, 계통, 절차, 무전과 소리가 그 자리에서 멈춘다. 둘러보기와 설명 읽기는 된다 */
  function pause(on = !sim.pause) {
    if (!!sim.pause === on) return;
    if (on && sim.ff) skip(false);
    setPause(on);
    SND.pause(on);
    const b = $('pause');
    b.setAttribute('aria-pressed', on);
    b.textContent = on ? '계속' : '멈춤';
    b.setAttribute('aria-label', on ? '계속하기' : '일시정지');
    $('paus').hidden = !on;
    need = true;
    render();
  }
  $('pause').onclick = () => pause();
  const halted = () => {
    if (sim.pause) toast('일시정지 중입니다. ‘계속’을 누르면 이어집니다.');
    return !!sim.pause;
  };
  /* 빨리 감기: 건너뛰지 않고 시간을 빠르게 흘린다. 할 일이 나오거나 구간이 끝나면 저절로 보통 속도로 돌아온다.
     항로에서는 할 일이 없는 단계를 넘겨 가며 감고, 10배와 20배 가운데 고른다. 무전이 나오는 동안은 보통 속도다 */
  let ffS = null,
    ffx = 10;
  function skip(on = !sim.ff, x = sim.ffx) {
    // 잘못 놓은 것이 있으면 바로 멈추므로, 왜 안 감기는지 먼저 말한다
    const w = on && wrongNow();
    if (w) return toast(`먼저 바로잡으세요. ${w.ko}`);
    ffS = on ? cur() : null;
    ffx = x;
    sim.ff = ffS ? ffx : 0;
    sim.skip = +!!ffS;
    need = true;
    if (!on) flush();
    after();
  }
  const ffEnd = () => {
    const s = cur();
    if (!s || S.fl.wait || S.fl.stop) return true;
    if (cruise()) return needsMe(s) || !!wrongNow();
    return s !== ffS || (ready(s) && (s.fly ? !s.need || !!s.need() : true));
  };
  // 빨리 감는 동안: 잘게 계산하면서 멈춰야 할 바로 그 순간을 살핀다
  function ffRun(t) {
    let b = false;
    sim.ff = cruise() && talking(cur()) ? 1 : ffx;
    for (let a = t * sim.ff; a > 0 && sim.ff; a -= 0.05) {
      b = step(Math.min(0.05, a)) || b;
      if (cruise()) {
        const s = cur();
        if (s && s.nx && !s.helped && done(s)) gotoStep(st.step + 1, false, calm2() ? 1 : 2);
      }
      if (ffEnd()) {
        const s = cur(),
          task = cruise() && needsMe(s);
        skip(false);
        if (task) {
          toast(`할 일이 생겨 보통 속도로 돌아왔습니다: ${s.t} ${s.a}`);
          if (calm2()) showStep();
        }
      } else if (sim.ff > 1 && cruise() && talking(cur())) break;
    }
    return b;
  }
  /* 순항 건너뛰기: 내려가기 전이면 강하 준비를 할 자리로, 내려가는 중이면 활주로 18해리 앞으로 간다.
     [이어 갈 단계, 김포에서 온 거리] */
  function jumpTo() {
    const f = S.fl;
    if (proc !== 'cr' || f.ph !== 'enr') return null;
    const at = (t, a) => STEPS.findIndex((s) => s.t === t && (!a || s.a === a)),
      [n, d] = f.dsc ? [at('FLAPS'), RLEN - 18.5] : [at('AUTO BRK'), RLEN - TDG - 24];
    return st.step < n && f.dr < d - 3 ? [n, d] : null;
  }
  function jump() {
    const to = jumpTo(),
      f = S.fl;
    if (!to) return;
    if (sim.ff) skip(false);
    const [n, d] = to,
      min = plnAt(d, 1) - plnAt(Math.max(0, f.dr), 1),
      down = f.dsc;
    // 지나친 단계의 일은 모두 해 둔 것으로 한다
    for (const s of STEPS.slice(st.step, n)) {
      if (s.do) s.do.forEach(([id, v]) => (S.v[id] = v));
      else if (s.auto) s.auto();
      if (s.chk) s.seen = 1;
      if (s.radio) s.rd = s.radio.length;
      s.fix?.();
      s.gone = s.came = s.paGo = s.coed = 1;
    }
    S.sd = null;
    note = bad = null;
    paStop();
    rtPlace(f, d);
    const alt = down ? desAt(f.togo) : CRZ,
      ias = down ? 210 : iasOf(MCRZ, CRZ);
    Object.assign(f, {
      alt,
      ias,
      vs: 0,
      roll: 0,
      pitch: down ? 3 : 2.5,
      thr: down ? 32 : 81,
      gs: tasOf(ias, alt) * KT,
    });
    [1, 2].forEach((e) => (S.fu[e] += min * (down ? 3.5 : 17)));
    S.cz = alt * 0.2;
    for (const k in S.v) movers[k]?.();
    bridge();
    repaint(true);
    gotoStep(n);
    toast(`${Math.round(min)}분을 건너뛰었습니다. 그동안 할 일은 모두 해 둔 상태입니다.`);
  }
  /* ── 절차 시작할 때의 비행기 상태 ── */
  const RUN = {
    bat1: 1,
    bat2: 1,
    ir1: 1,
    ir2: 1,
    ir3: 1,
    crewoxy: 1,
    navl: 2,
    strobe: 1,
    seatb: 1,
    nosmk: 1,
    emexit: 1,
    fl1: 1,
    fl2: 1,
    fr1: 1,
    fr2: 1,
    fc1: 1,
    fc2: 1,
    beacon: 1,
    mst1: 1,
    mst2: 1,
    rt: 0,
    fdL: 1,
    fdR: 1,
    falt: 4, // 허가 고도 5,000 ft
  };
  function running() {
    Object.assign(S.v, RUN);
    [1, 2].forEach((n) => {
      Object.assign(S.eng[n], { n2: 60.2, n1: 19.4, egt: 422, ff: 305, fuel: 1, run: 1 });
      sim.log[n] = { sv: 1, ign: 1, fuel: 1, egt: 1, cut: 1, idle: 1 };
    });
    S.al = [0, 1, 1, 1];
    for (const k in S.fms) S.fms[k] = 6;
  }
  function prep(pre) {
    resetSim();
    lastATC = '';
    const v = S.v;
    if (pre === 'cold') return;
    running();
    const ready = { spd: 1, flap: 1, trimL: 33, trimR: 33 },
      air0 = {
        trimL: 33,
        trimR: 33,
        thr1: 3,
        thr2: 3,
        ap1: 1,
        athr: 1,
        park: 0,
        gear: 0,
        strobe: 2,
        landl: 2,
        landr: 2,
        tcasm: 2,
        wxsys: 0,
        pws: 1,
        falt: 2, // 접근 고도 3,000 ft
      };
    if (pre === 'ready') {
      Object.assign(v, ready);
      S.sq = '2417';
      if (late) {
        // 1번 엔진만 돌고, APU와 노랑 전기 펌프가 켜져 있다
        Object.assign(v, { mst2: 0, hye: 1, apum: 1, apubl: 1 });
        Object.assign(S.eng[2], { n1: 0, n2: 0, egt: 90, ff: 0, fuel: 0, run: 0 });
        sim.log[2] = {};
        S.apu = { n: 100, egt: 380, on: 0, avail: 1, t: 0, cool: 0 };
      }
      flSet('taxi', '', { ap: 'ss', ...onPath('push') });
    } else if (pre === 'hold') {
      Object.assign(v, ready, { abmax: 1, nose: 1, rwyt: 1, wxsys: 0, pws: 1 });
      S.sq = '2417';
      S.cab = S.toOK = S.memo = 1;
      flSet('to', '', { ap: 'ss', ...onPath('taxi', 1) });
    } else if (pre === 'clb') {
      Object.assign(v, air0, { falt: 4 });
      S.gr = 0;
      S.sq = '2417';
      S.cz = 1000;
      [1, 2].forEach((n) => ((S.eng[n].n1 = 70), (S.fu[n] = 260)));
      flSet('to', 'enr', { alt: 5000, ias: 250, gs: 250 * KT, pitch: 3, thr: 62, dsc: 0 });
      rtPlace(S.fl, 11);
    } else if (pre === 'app') {
      Object.assign(v, air0);
      S.gr = 0;
      S.sq = '2417';
      [1, 2].forEach((n) => (S.eng[n].n1 = 45));
      flSet('ld', 'app', { ap: 'pc', x: 0, z: 12 * NM, yaw: 0, alt: 3000, ias: 210, gs: 210 * KT, pitch: 4, thr: 45 });
    } else if (pre === 'vac') {
      Object.assign(v, {
        flap: 4,
        spd: 1,
        strobe: 2,
        landl: 2,
        landr: 2,
        nose: 2,
        rwyt: 1,
        tcasm: 2,
        wxsys: 0,
        pws: 1,
      });
      S.ldg = 1;
      flSet('ld', '', { ap: 'pc', ...onPath('vacate', 1) });
    } else if (pre === 'apu' || pre === 'apux') {
      Object.assign(v, { mst1: 0, mst2: 0, beacon: 0, apum: 1, apubl: pre === 'apu' ? 1 : 0, seatb: 0 });
      [1, 2].forEach((n) => Object.assign(S.eng[n], { n1: 0, n2: 0, egt: 90, ff: 0, fuel: 0, run: 0 }));
      S.apu = { n: 100, egt: 380, on: 0, avail: 1, t: 0, cool: 0 };
      if (pre === 'apu') ['fl1', 'fl2', 'fc1', 'fc2', 'fr1', 'fr2'].forEach((k) => (v[k] = 0));
      S.ldg = pre === 'apu' ? 1 : 0;
      pre === 'apu'
        ? flSet('', '', { ap: 'pc', ...onPath('stand', 1) })
        : flSet('', '', { ap: 'ss', ...onPath('push') });
    } else if (pre === 'mid') {
      Object.assign(v, ready);
      S.sq = '2417';
      flSet('taxi', '', { ap: 'ss', ...onPath('push', 1) });
    }
  }
  /* full: 실제 비행 따라가기. 한 구간이 끝나면 다음 구간으로 이어진다 */
  const FULL = Object.keys(PROCS).filter((k) => !PROCS[k].em);
  // 앞 절차가 끝난 자리에서 그대로 날아 이어 갈 수 있는가
  const flowing = (k) =>
    st.step >= STEPS.length &&
    ((k === 'cr' && proc === 'to' && /^(climb|cruise)$/.test(S.fl.ph)) ||
      (k === 'ld' && proc === 'cr' && !!S.fl.rt && /^(enr|app)$/.test(S.fl.ph)));
  // 밤의 시동: 아직 첫머리(BAT, DOME, 확인 셋)라면 불을 켜는 단계를 건너뛰지 않는다
  const lightFirst = (n) => {
    const i = isNight() && n < 5 ? STEPS.findIndex((s) => s.do && !done(s)) : -1;
    return i < 0 ? n : Math.min(n, i);
  };
  /* 시동 중에 시간대를 바꾸면 첫머리의 순서를 다시 정한다. 이미 한 일은 그대로 둔다 */
  function reorder() {
    if (proc !== 'start') return;
    const was = STEPS,
      s = was[st.step],
      key = (q) => [q.ph, q.t, q.a].join();
    STEPS = mk();
    if (STEPS.length === was.length) return void (STEPS = was);
    STEPS.forEach((q) => {
      const o = was.find((w) => key(w) === key(q));
      if (o) ['seen', 'gone', 'rd', 'came', 'paGo', 'coed'].forEach((k) => (q[k] = o[k]));
    });
    if (!s) return void (st.step = STEPS.length);
    const head = STEPS.findIndex((q) => q.t === 'EXT PWR'),
      todo = STEPS.findIndex((q) => !done(q));
    const n =
      st.step <= was.findIndex((q) => q.t === 'EXT PWR')
        ? Math.min(head, todo)
        : STEPS.findIndex((q) => key(q) === key(s));
    st.step = Math.max(0, n);
    // 메뉴에서는 저장된 ‘이어서 하기’를 건드리지 않는다
    if (!st.menu) gotoStep(st.step, true, st.tab === 'proc' ? 0 : 2);
  }
  function startProc(k, from, full) {
    let at = 0;
    if (from) {
      // 저장한 뒤 절차의 순서가 바뀌었을 수 있다. 제목으로 자리를 찾고, 없으면 그 절차의 처음부터 한다
      order = from.order || order;
      late = from.late || 0;
      via = from.via || 0;
      const L = PROCS[from.proc].mk();
      // 제목이 같은 단계가 둘이면 저장한 자리에 가까운 쪽
      at = L.reduce(
        (b, q, i) => (q.t === from.t && (b < 0 || Math.abs(i - from.step) < Math.abs(b - from.step)) ? i : b),
        -1,
      );
      if (at < 0) return startProc(from.proc, null, from.full);
    }
    paStop();
    st.full = from ? !!from.full : !!full;
    if (from) {
      const d = S;
      S = { ...d, ...from.S, v: { ...d.v, ...from.S.v } };
      sim.log = from.log || {};
      setProc(from.proc);
      lastATC = S.fl.atc || '';
      if (proc === 'start') at = lightFirst(at);
    } else {
      // 지상 활주만 시동 때 고른 방식을 이어받고, 나머지는 기본(1번 먼저, 1번만 켜고 활주)으로 돌아간다
      if (k !== 'taxi') [order, late] = [[1, 2], 1];
      const f = S.fl,
        on = flowing(k),
        dm = full && k !== FULL[0] ? V('dome') : 2;
      via = +(on && k === 'ld');
      setProc(k);
      if (on) {
        // 날고 있는 비행기를 그대로 잇는다
        if (k === 'cr') rtJoin(f);
        else Object.assign(f, { on: 'ld', waits: 0, td: 0 });
        S.cab = S.toOK = 0;
      } else {
        prep(PROCS[k].pre);
        // 밤에는 천장등을 켠 채 시작한다. 이어지는 비행이면 앞 구간에서 둔 자리 그대로다
        if (isNight() && PROCS[k].pre !== 'cold') S.v.dome = dm;
      }
      if (on) {
        note = bad = null;
        if (k === 'cr') S.fl.sel0 = V('falt');
        pause(false);
        if (!full) st.menu = 0;
        st.last = null;
        return gotoStep(0, false, st.tab === 'proc' && !st.menu && !st.sel ? 1 : 2);
      }
    }
    sim.speed = 4;
    note = bad = null;
    radioT = 0;
    touchT = -1e9;
    if (k === 'cr' && !from) S.fl.sel0 = V('falt');
    pause(false);
    st.menu = 0;
    view.mine = undefined;
    if (away()) view.mode = 'look';
    laters.clear();
    S.v.toeL = S.v.toeR = 0; // 밟은 채 저장된 페달이 남아 비행기가 서 있지 않게
    useAP(S.fl.ap);
    bridge();
    st.sel = st.last = null;
    $('sub').hidden = true;
    repaint(true);
    paintDU(1);
    gotoStep(at, !!from);
  }
  function finish() {
    const f = S.fl,
      o = (mem.done[proc] = mem.done[proc] || {});
    o.n = (o.n || 0) + 1;
    if (proc === 'to' || proc === 'ld') {
      o.now = f.waits < 1 ? 3 : f.waits < 3 ? 2 : 1;
      if (proc === 'ld' && f.td > 400) o.now = Math.max(1, o.now - 1);
      o.best = Math.max(o.best || 0, o.now);
    }
    const nx = st.full && FULL[FULL.indexOf(proc) + 1];
    mem.run = null;
    keep();
    snd('ok');
    // 착륙 뒤에는 결과를 보여 주고, 나머지는 바로 이어 간다
    if (nx && proc !== 'ld') {
      const was = STEPS;
      toast(`${PROCS[proc].h}${proc === 'to' ? ` ${'★'.repeat(o.now)}` : ''}. 이어서 ${PROCS[nx].n}`);
      later(() => STEPS === was && st.full && startProc(nx, null, 1), 1600);
    }
  }
  function result() {
    const q = PROCS[proc],
      f = S.fl,
      o = mem.done[proc] || {};
    let h = `<div class="bar"><i style="width:100%"></i></div><h2>${q.h}</h2>`;
    if (proc === 'to' || proc === 'ld') {
      h += `<p class="stars" aria-label="별 ${o.now}개">${'★'.repeat(o.now || 1)}<i>${'★'.repeat(3 - (o.now || 1))}</i></p>`;
      h += `<p>${f.waits ? `비행기가 ${f.waits}번 멈춰서 기다렸습니다. 다음에는 안내가 뜨자마자 해 보세요.` : '한 번도 늦지 않고 모든 일을 제때 했습니다.'}</p>`;
      if (proc === 'ld' && f.td)
        h += `<p>바퀴가 닿을 때 1분에 ${f.td} ft 속도로 내려왔습니다. ${f.td < 260 ? '부드러운 착륙입니다.' : f.td < 400 ? '무난한 착륙입니다.' : '쿵 하고 닿았습니다. 30 ft에서 스틱을 조금 당겨 보세요.'}</p>`;
      h += '<p class="cap">비행 길은 미리 정해져 있습니다. 별은 할 일을 제때 했는지만 봅니다.</p>';
    }
    if (proc === 'cr')
      h += `<p>${f.mate ? `할 일 ${f.mate}가지를 부기장이 대신했습니다.` : '할 일을 모두 직접 했습니다.'} 비행기는 그대로 날고 있으니 이어서 착륙해 보세요.</p>`;
    if (proc === 'to') h += '<p>비행기는 그대로 남쪽으로 날고 있습니다.</p>';
    if (st.full && proc === 'off')
      h += '<p>김포에서 시동을 걸고 제주에서 전원을 끌 때까지 한 편을 모두 따라 했습니다.</p>';
    return h + (q.e ? `<p>${q.e}</p>` : '');
  }
  const menuHTML = () => {
    const r = mem.run,
      list = (em) =>
        Object.entries(PROCS)
          .filter(([, q]) => !!q.em === !!em)
          .map(([k, q]) => {
            const o = mem.done[k];
            return `<button class="res" data-proc="${k}">${q.n}${o ? `<em>${o.best ? '★'.repeat(o.best) : '끝냄'}</em>` : ''}<small>${q.s}</small></button>`;
          })
          .join('');
    return `<h2>무엇을 해 볼까요?</h2><p>김포에서 제주까지, 조종사가 하는 일을 순서대로 따라 합니다. 아무 데서나 시작해도 됩니다.</p><p>조종 게임이 아니라 절차를 배우는 학습용 시뮬레이터입니다. 조작이 빠르거나 조금 달라도 비행기는 정해진 경로로 갑니다. 꼭 필요한 조작이 빠지면 그 자리에서 기다리거나 부기장이 대신합니다.</p>${
      r && PROCS[r.proc]
        ? `<button class="res go" data-go="resume">이어서 하기<small>${r.full ? '실제 비행 따라가기 · ' : ''}${PROCS[r.proc].n} · ${r.step + 1}단계부터</small></button>`
        : ''
    }<button class="res" data-full="start"><b>실제 비행 따라가기</b><small>깜깜한 조종석에서 시동을 걸고, 이륙해서 제주에 내려 전원을 끌 때까지 한 번에 이어서</small></button><h3>구간별 연습</h3>${list(0)}<h3>사고·비상</h3>${list(1)}`;
  };
  const radioHTML = (s) => {
    let h = s.radio
      .slice(0, s.rd)
      .map(
        ([who, en, ko, why]) =>
          `<li class="${who === ME ? 'me' : ''}"><b>${esc(who)}</b><span lang="en">${esc(en)}</span><span>${esc(ko)}</span>${why ? `<small>${esc(why)}</small>` : ''}</li>`,
      )
      .join('');
    if (h) h = `<ul class="rad">${h}</ul>`;
    return h;
  };
  /* 체크리스트: 왼쪽은 부기장이 읽는 항목, 오른쪽은 내가 할 답 */
  const clHTML = (s) => {
    const at = heard(s) ? s.cl.length : clRow(s);
    return `<ol class="cl">${s.cl
      .map(
        ([q, qk, a, ak], i) =>
          `<li class="${i < at ? 'y' : i === at && s.rd ? 'now' : ''}"><b lang="en">${esc(q)}</b><span lang="en">${esc(a)}</span><small>${esc(qk)}</small><small>${esc(ak)}</small></li>`,
      )
      .join('')}</ol>`;
  };
  const paHTML = (s) =>
    s.pa
      ? `<h3>이때 나오는 기내방송</h3><ul class="rad"><li><b>${esc(PAS[s.pa][0])}</b>${PAS[s.pa][1]
          .map((x, i) => {
            const k = PAS[s.pa][2]?.[i];
            return k ? `<span lang="en">${esc(x)}</span><small>${esc(k)}</small>` : `<span>${esc(x)}</span>`;
          })
          .join('')}<small>지어낸 예시 문구이고, 목소리는 AI로 만들었습니다.</small></li></ul>`
      : '';
  const rlName = (s) => {
    const me = s.radio[s.rd][0] === ME;
    if (s.cl) return me ? (s.rd ? '답하기' : '체크리스트 부르기') : '항목 듣기';
    return onAir(s) ? (me ? '무전 보내기' : '무전 듣기') : me ? '말하기' : '듣기';
  };
  const PAD =
    '<div class="pad" id="pad" role="img" aria-label="사이드스틱. 끌어서 기울입니다"><i></i><span>끌어서 스틱 움직이기</span></div>';
  /* ── 카드 ── */
  const where = (c) => `${P[c.p].name}${c.m.ko ? ' › ' + c.m.ko : ''}`;
  const tuneBtns = () =>
    `<div class="row" role="group" aria-label="주파수 맞추기"><button class="chip" data-tune="1,-1">정수 −</button><button class="chip" data-tune="1,1">정수 +</button><button class="chip" data-tune="0,-1">소수 −</button><button class="chip" data-tune="0,1">소수 +</button><button class="chip" data-tune="x">↔ 전환</button></div>`;
  /* 주파수 노브를 n칸 돌린다 */
  function turnRF(s, big, n) {
    if (!Q.pwr() || !V('ron' + s)) return toast('무선 조종 패널에 전원이 들어와야 합니다.');
    tune(s, big, n);
    touchT = clk();
    snd('click');
    movers['rfq' + s]();
    flush();
    after();
  }
  function ctlHTML(c) {
    if (c.rud)
      return `<p class="cap">${esc(where(c))}</p><h2>${esc(c.n)}</h2><span class="tag">공개 문서 확인</span>${RUDFIG}<div class="row">${RUDBTN}<button class="chip" data-fctl="1">ECAM에서 보기</button></div><p>${esc(c.d)}</p>${hydOn() ? '' : '<p>지금은 유압이 없습니다. 자유 탐색 첫 화면의 ‘엔진 켜진 상태로’를 누르면 러더까지 움직입니다.</p>'}`;
    let b = '';
    if (FCUK[c.id])
      b += `<button class="chip" data-pull="1" aria-pressed="${!!S.sel[FCUK[c.id]]}">당기기</button><button class="chip" data-pull="0" aria-pressed="${!S.sel[FCUK[c.id]]}">누르기</button>`;
    if (/^rfq/.test(c.id)) {
      const t = S.rf[c.id[3]],
        nm = (q) => (FQ[+q] ? ` · ${FQ[+q]}` : '');
      b = tuneBtns();
      return `<p class="cap">${esc(where(c))}</p><h2>${esc(c.n)}</h2>${TAG(c.v)}<p>사용 <b>${t.a}</b>${nm(t.a)}<br>대기 <b>${t.b}</b>${nm(t.b)}</p>${b}<p>${esc(c.d)}</p><p class="cap how">3D에서: 노브 가장자리를 잡고 끌면 정수 자리, 가운데를 잡고 끌면 소수 자리가 바뀝니다.</p>`;
    }
    if (c.fix) b = '';
    else if (FCUD[c.id]) {
      const f = FCUD[c.id],
        v = V(c.id),
        nud = (d, t) => `<button class="chip" data-nud="${d}">${t}</button>`;
      b =
        `<p>창의 값 <b>${f.show(v)}</b></p>` +
        (f.to
          ? `<div class="row" role="group" aria-label="바로 맞추기">${f.to.map(([t, i]) => `<button class="chip" data-set="${i}" aria-pressed="${v === i}">${t}</button>`).join('')}</div>`
          : '') +
        `<div class="row" role="group" aria-label="조작">${nud(-1, `− ${f.step}`)}${nud(1, `+ ${f.step}`)}${b}</div>`;
    } else if (c.wheel)
      b = `<button class="chip" data-nud="-1">− DN 쪽</button><span class="chip" style="display:grid;place-items:center">${thsText(thsAt(V(c.id)))}</span><button class="chip" data-nud="1">+ UP 쪽</button>`;
    else if (c.cont)
      b += `<button class="chip" data-nud="-1">− 줄이기</button><span class="chip" style="display:grid;place-items:center">${V(c.id)} / ${topOf(c)}</span><button class="chip" data-nud="1">+ 늘리기</button>`;
    else if (c.pos)
      b = c.pos
        .map((p, i) => `<button class="chip" data-set="${i}" aria-pressed="${V(c.id) === i}">${esc(p)}</button>`)
        .join('');
    else if (isPush(c)) b = `<button class="chip" data-push="1">누르기</button>`;
    if (c.g) b += `<button class="chip" data-gd="1">${S.gd[c.id] ? '덮개 닫기' : '덮개 열기'}</button>`;
    return `<p class="cap">${esc(where(c))}</p><h2>${esc(c.n)}</h2>${TAG(c.v)}<p>${esc(c.d)}</p>${moreHTML(c)}${c.fix ? '' : HOW(c)}${FCUD[c.id] ? b : b ? `<div class="row" role="group" aria-label="조작">${b}</div>` : ''}${c.pos && !c.cont ? posHTML(c, V(c.id)) : ''}`;
  }
  /* 지금 놓은 위치가 무슨 기능인지 */
  const posHTML = (c, i) => (POSD[c.id] ? `<p><b>${esc(c.pos[i])}</b> ${esc(POSD[c.id][i])}</p>` : '');
  /* 절차 중에 방금 만진 장치: 놓은 위치의 뜻과 절차가 바라는 위치 */
  function lastHTML(s) {
    if (!st.last) return '';
    const [id, val, at, look] = st.last,
      c = C[id],
      back = c.spring || id === 'rtk', // 놓으면 돌아오는 것은 돌렸던 쪽을 설명한다
      i = val === null || !back ? V(id) : val,
      on = c.pos && !c.cont && c.pos[i] !== undefined,
      d = s.do && s.do.find((q) => q[0] === id);
    let t = '';
    if (at !== st.step) t = '';
    else if (d && on)
      t =
        V(id) === d[1]
          ? '<p class="fit">이 단계에서 필요한 위치가 맞습니다.</p>'
          : `<p class="fit no">이 단계에서는 <b>${esc(posName(c, d[1]))}</b> 위치가 필요합니다.${POSD[id] ? ' ' + esc(POSD[id][d[1]]) : ''}</p>`;
    else if (!targets(s).includes(id)) t = '<p class="fit">이 단계에서 쓰는 장치는 아닙니다.</p>';
    return `<div class="now" id="now"><p class="cap">${at !== st.step ? '앞 단계에서 만진 장치' : look ? '살펴보는 장치' : '방금 만진 장치'}</p><h3>${esc(c.n)}${on ? ': ' + esc(c.pos[i]) : ''}</h3>${on && POSD[id] ? posHTML(c, i).replace(/<b>.*?<\/b> /, '') : `<p>${esc(c.d)}</p>${TAG(c.v)}`}${t}</div>`;
  }
  /* 원인과 결과: 만진 뒤 실제로 달라진 값. 누르면 그 화면을 보여 준다 */
  function fxHTML() {
    const L = st.fx ? fxList(st.fx) : [];
    return L.length
      ? `<div class="fx"><p class="cap">바뀐 것 · 누르면 화면을 봅니다</p>${L.map((x) => `<button data-fx="${x.k}">${x.t}</button>`).join('')}</div>`
      : '';
  }
  let hlT, sdT0;
  function showFx(k) {
    const p = PROBE[k];
    // ECAM 키를 누른 것처럼 그 쪽을 잠깐 띄우고, 시간이 지나면 자동 선택으로 돌려놓는다
    if (p.page && Q.ac() && DR.page() !== p.page) {
      const was = S.sd;
      S.sd = p.page;
      unlater(sdT0);
      sdT0 = later(() => S.sd === p.page && ((S.sd = was), after()), 12000);
    }
    st.hl = p.at;
    unlater(hlT);
    hlT = later(() => ((st.hl = null), paintRings()), 8000);
    goAt([p.at], 1);
    after();
  }
  // 접어 두는 긴 설명. 화면을 다시 그려도 펼친 상태를 지킨다
  const moreHTML = (o) =>
    o.more
      ? `<details class="more"${st.more ? ' open' : ''}><summary>${o.more[0]}</summary>${o.more[1]}</details>`
      : '';
  $('body').addEventListener('toggle', (e) => e.target.matches('details.more') && (st.more = e.target.open), true);
  function render() {
    const B = $('body'),
      Ft = $('foot');
    let h = '',
      f = '';
    if (st.sel && st.tab !== 'find') {
      h = ctlHTML(C[st.sel]) + fxHTML();
      f = `<button class="b" data-go="sel">위치 보기</button><button class="b p" data-go="back">닫기</button>`;
    } else if (st.tab === 'proc' && st.menu) h = menuHTML();
    else if (st.tab === 'proc') {
      const n = STEPS.length;
      if (st.step >= n) {
        h = result();
        const nx = PROCS[proc].nx,
          on = st.full && proc !== 'off';
        f = `<button class="b" data-go="menu">절차 목록</button>${st.full && !on ? '' : `<button class="b p" ${on ? 'data-full' : 'data-proc'}="${nx}">${on ? '이어서' : '다음'}: ${PROCS[nx].n}</button>`}`;
      } else {
        const s = STEPS[st.step],
          ok = done(s),
          T0 = targets(s),
          early = s.wait && !s.wait(),
          wait = !ok && acted2(s) && s.live;
        h = `${noteHTML()}<div class="bar"><i style="width:${((st.step + (ok ? 1 : 0)) / n) * 100}%"></i></div><div class="top"><p class="cap">${st.full ? `실제 비행 ${FULL.indexOf(proc) + 1}/${FULL.length} · ` : ''}${PROCS[proc].n} · ${PH[s.ph]} · ${st.step + 1}/${n}${whoOf(s) ? ` · <b class="who">담당 ${WHON[whoOf(s)]}</b>` : ''}</p><span><button class="lk" data-go="pv" aria-label="절차에서 장치를 보는 방식 바꾸기">시점: ${HOWN[mem.how][0]}</button><button class="lk" data-go="menu">절차 목록</button></span></div><div class="line"><span>${esc(s.t)}</span><i></i><span>${esc(s.a)}</span></div>`;
        if (cruise()) h += '<p class="cap" id="mateT" hidden></p>';
        const lv = s.live
            ? `<ul class="live">${s
                .live()
                .map((l) => `<li class="${l[1] ? 'y' : ''}">${l[0]}</li>`)
                .join('')}</ul>`
            : '',
          tx =
            `<p>${esc(s.d)}</p>` +
            moreHTML(s) +
            (s.radio && s.out
              ? `<p class="cap how">${s.cl ? '항목은 공개된 모의비행용 체크리스트를 따랐습니다. 회사마다 말이 조금씩 다릅니다.' : `${onAir(s) ? '무전' : '대화'} 문구는 예시입니다.`}${s.vt ? ' 설명한 원칙은 공개 자료에서 확인했습니다.' : ''}</p>`
              : TAG(s.v));
        if (s.radio) h += s.cl ? clHTML(s) : radioHTML(s);
        if (T0.includes('stickL')) h += PAD;
        h += lastHTML(s);
        const fx = fxHTML();
        h += s.rud ? RUDFIG + `<div class="row">${RUDBTN}</div>` + lv + tx : acted2(s) ? lv + fx + tx : fx + tx + lv;
        if (s.f && !ok) h += `<p>사용 <b>${S.rf.L.a}</b>, 대기 <b>${S.rf.L.b}</b></p>` + tuneBtns();
        if (T0.length)
          h += `<div class="row">${T0.map((id) => {
            const d = s.do && s.do.find((q) => q[0] === id),
              k = d ? V(id) === d[1] : s.cl ? !clBad(s) : ok || (s.pressAll && S.tested && S.tested[id[2]]);
            return `<button class="chip ${k ? 'ok' : ''}" data-tgt="${id}">${esc(C[id].n)}</button>`;
          }).join('')}</div>`;
        h += paHTML(s);
        if (proc === 'start' && s.ph === 3)
          h += `<div class="row" role="group" aria-label="시동 순서"><button class="chip" data-ord="1" aria-pressed="${order[0] === 1 && !late}">1번 먼저(2025년 개정)</button><button class="chip" data-ord="2" aria-pressed="${order[0] === 2}">2번 먼저(예전 절차)</button><button class="chip" data-ord="3" aria-pressed="${!!late}">1번만 켜고 활주(2번은 활주로 가까이에서)</button></div>`;
        if (proc === 'taxi' && !st.step && !st.full)
          h += `<div class="row" role="group" aria-label="활주할 때 켜 둘 엔진"><button class="chip" data-late="0" aria-pressed="${!late}">엔진 둘 다 켜고 활주</button><button class="chip" data-late="1" aria-pressed="${!!late}">1번만 켜고 활주(활주로 가까이에서 PTU 소리)</button></div>`;
        if (s.live && !s.f && !S.fl.ph && !s.rud && !/^MCDU|FLIGHT CONTROLS/.test(s.t))
          h += `<div class="row" role="group" aria-label="시간 배속">${[1, 4, 10].map((k) => `<button class="chip" data-spd="${k}" aria-pressed="${sim.speed === k}">시간 ${k}배</button>`).join('')}<button class="chip" data-watch="1">ECAM 보기</button></div>`;
        // 항로에서는 때가 되기 전의 무전 버튼을 내지 않고 빨리 감게 한다
        const rl = s.radio && s.out && !s.fly && s.rd < s.radio.length && !(cruise() && early);
        const ffb = (x, p) => `<button class="b${p ? ' p' : ''}" data-go="skip" data-x="${x}">${x}배속</button>`;
        if (sim.pause) f = '<button class="b p" data-go="unpause">계속하기</button>';
        else
          f =
            (jumpTo()
              ? `<button class="b" data-go="jump">${S.fl.dsc ? '강하 건너뛰기' : '순항 건너뛰기'}</button>`
              : `<button class="b" data-go="prev" ${st.step && !S.fl.ph && !S.fl.run ? '' : 'disabled'}>이전</button>`) +
            (ok
              ? `<button class="b p" data-go="next">다음</button>`
              : rl
                ? `<button class="b p" data-go="radio">${rlName(s)}</button>`
                : sim.ff
                  ? `<button class="b" data-go="skip">${sim.ff > 1 ? `${sim.ff}배속 · 보통 속도로` : `무전 중 · ${ffx}배속 끄기`}</button>`
                  : cruise() && !needsMe(s) && !S.fl.wait
                    ? ffb(10) + ffb(20, 1)
                    : (s.fly || early) && S.fl.on && !S.fl.wait
                      ? `<button class="b p" data-go="skip">빨리 감기</button>`
                      : wait || (s.fly && !S.fl.wait)
                        ? `<button class="b p" disabled>기다리는 중</button>`
                        : `<button class="b p" data-go="do">${s.chk ? '확인했어요' : '대신 해 주기'}</button>`);
      }
    } else if (st.tab === 'free') {
      if (st.panel) {
        const p = P[st.panel];
        h = `<p class="cap">패널</p><h2>${p.name}</h2><p>${TOUR[p.id]}</p><h3>구역으로 이동</h3><div class="row">${p.mods
          .filter((m) => m.ko && !m.blank)
          .map(
            (m) =>
              `<button class="chip" data-mod="${M.indexOf(m)}">${m.t ? `<b>${esc(m.t)}</b> ` : ''}${esc(m.ko)}</button>`,
          )
          .join('')}</div>`;
      } else
        h = `<h2>조종석을 둘러보세요</h2><p>화면을 끌면 고개를 돌립니다. 빈 곳을 누르면 그쪽으로 가까이 가고, 버튼이나 스위치를 누르면 바로 움직이면서 설명이 나옵니다. 패널을 골라 가려면 화면 아래 ‘시점’을 누르세요.</p><h3>연습 상태</h3><div class="row"><button class="chip" data-go="reset">전원 꺼진 상태로</button><button class="chip" data-go="hot">엔진 켜진 상태로</button></div><h3>소리</h3><div class="row"><button class="chip" data-go="snd" aria-pressed="${SND.on}">소리 ${SND.on ? '켜짐' : '꺼짐'}</button><button class="chip" data-go="voice" aria-pressed="${SND.voice}">무전 읽어 주기 ${SND.voice ? '켜짐' : '꺼짐'}</button><button class="chip" data-go="tfc" aria-pressed="${mem.tfc}">다른 비행기 무전 ${mem.tfc ? '켜짐' : '꺼짐'}</button></div><label class="cap" for="vol">소리 크기</label><input id="vol" class="rng" type="range" min="0" max="100" value="${Math.round(SND.vol * 100)}"><h3>화질</h3><div class="row">${[['auto', mem.q === 'auto' ? `자동(지금 ${QLT[QN].n})` : '자동'], ...Object.entries(QLT).map(([k, q]) => [k, q.n])].map(([k, n]) => `<button class="chip" data-ql="${k}" aria-pressed="${mem.q === k}">${n}</button>`).join('')}</div><p class="cap">느리거나 기기가 뜨거우면 낮음을 고르세요.</p><h3>움직임</h3><div class="row"><button class="chip" data-go="mv" aria-pressed="${!!mem.mv}">활주·접지 흔들림 ${mem.mv ? '켜짐' : '꺼짐'}</button></div>`;
    } else {
      if (!$('q')) {
        B.innerHTML = `<label class="cap" for="q">이름, 약어, 기능으로 찾기</label><input id="q" type="search" autocomplete="off" placeholder="예: APU, 연료, 방빙, MASTER"><div id="rs"></div>`;
        $('q').value = st.q;
        $('q').oninput = (e) => {
          st.q = e.target.value;
          results();
        };
      }
      results();
      Ft.hidden = true;
      Ft.innerHTML = '';
      st.shown = 'find';
      return;
    }
    const key = st.tab + st.menu + proc + st.step + st.sel + st.panel;
    if (st.shown !== key) st.gl = null;
    const keepY = st.shown === key ? B.scrollTop : 0;
    if (B.dataset.h !== h) {
      const fo = document.activeElement,
        fi = fo && B.contains(fo) ? [...B.querySelectorAll('button')].indexOf(fo) : -1;
      B.innerHTML = h;
      B.dataset.h = h;
      glossify(B);
      glossOpen(B, st.gl);
      if (fi >= 0) B.querySelectorAll('button')[fi]?.focus({ preventScroll: true });
    }
    mateCount();
    B.scrollTop = keepY;
    st.shown = key;
    if (Ft.dataset.h !== f) {
      const had = Ft.contains(document.activeElement);
      Ft.innerHTML = f;
      Ft.dataset.h = f;
      if (had) Ft.querySelector('.p:not(:disabled)')?.focus();
    }
    Ft.hidden = !f;
    mini();
    rudUI();
    tagsVis();
  }
  const TODN = { day: '낮', dusk: '해질녘', night: '밤' };
  const TOUR = {
    aft: '머리 뒤쪽 회로차단기 패널입니다. 집의 두꺼비집과 같은 일을 하고, 비행 중에는 거의 만지지 않습니다. 눌러서 뽑고 다시 눌러 넣습니다. 몇 개는 뽑으면 실제로 계통이 꺼집니다.',
    rear: '부기장석 뒤 벽입니다. 머리 위에 다 들어가지 못한 차단기가 모여 있고, 둘레에 소화기와 비상용 도끼, 연기 방호 두건이 있습니다. 비행 중에는 거의 만지지 않습니다.',
    rudL: '기장 발밑의 페달 두 장입니다. 러더로 기수를 좌우로 돌리고, 발끝으로 누르면 브레이크가 됩니다. 페달을 한 번 누르면 설명이 나오고, 한 번 더 누르면 그쪽을 밟습니다.',
    rudR: '부기장 발밑의 페달입니다. 기장석 페달과 기계로 이어져 있어 함께 움직입니다.',
    ovhd: '머리 위 패널입니다. 전기, 연료, 유압, 공기 같은 계통을 다룹니다. 불이 모두 꺼져 있으면 정상이라는 것이 에어버스 조종석의 기본 생각입니다. 흰 OFF 등이 보이면 꺼 둔 것이고, 주황 FAULT는 고장입니다.',
    glare:
      '앞유리 바로 아래에 있어 밖을 보면서 조작합니다. 가운데 FCU로 자동비행 목표를 정하고, 양옆 EFIS 패널로 화면 모양을 고릅니다.',
    glareL: '기장석 쪽 날개입니다. MASTER WARN·CAUT 경고 버튼과 스톱워치 버튼이 눈높이 바로 아래에 있습니다.',
    glareR: '부기장석 쪽 날개입니다. 기장석과 좌우가 바뀐 같은 구성입니다.',
    main: '비행과 엔진 정보를 보여 주는 화면이 모인 곳입니다. 가운데 두 개가 ECAM으로, 시동할 때 계속 지켜봅니다.',
    pedF: '비행관리컴퓨터에 입력하는 MCDU 두 대와 ECAM 조종 패널이 있습니다. ECAM 키를 눌러 아래쪽 화면을 바꿔 보세요.',
    pedA: '추력 레버, 엔진 마스터 스위치, 플랩, 스피드 브레이크, 주차 브레이크가 모여 있습니다. 엔진 시동은 여기서 합니다.',
    conL: '기장 왼쪽 콘솔입니다. 사이드스틱과 앞바퀴 조향 핸들이 있습니다.',
    conR: '부기장 오른쪽 콘솔입니다. 기장석과 좌우가 바뀐 같은 구성입니다.',
  };
  function results() {
    const q = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean),
      hay = (c) =>
        (c.n + ' ' + (c.l || '') + ' ' + (c.tx || '') + ' ' + c.d + ' ' + where(c) + ' ' + c.m.t).toLowerCase(),
      sc = (c) => (q.every((w) => c.n.toLowerCase().includes(w)) ? 0 : 1);
    const L = Object.values(C)
      .filter((c) => !c.ch && !c.hid && q.every((w) => hay(c).includes(w)))
      .sort((a, b) => sc(a) - sc(b));
    $('rs').innerHTML =
      glossFind(q)
        .slice(0, 4)
        .map((k) => `<p class="gld">${glossHTML(k)}</p>`)
        .join('') +
      `<p class="cap">${L.length}개${L.length > 60 ? ' 가운데 60개' : ''}</p>` +
      L.slice(0, 60)
        .map((c) => `<button class="res" data-find="${c.id}">${esc(c.n)}<small>${esc(where(c))}</small></button>`)
        .join('');
  }
  function setTab(t) {
    if (t !== 'proc') $('sub').hidden = true;
    st.tab = t;
    st.sel = null;
    $('body').dataset.h = '';
    ['proc', 'free', 'find'].forEach((k) => $('t-' + k).setAttribute('aria-selected', k === t));
    if (t === 'proc') showStep();
    render();
    paintRings();
  }
  function fold(v) {
    $('app').classList.toggle('low', v);
    $('fold').setAttribute('aria-expanded', !v);
    $('fold').textContent = v ? '펼치기' : '접기';
    $('fold').setAttribute('aria-label', v ? '설명 펼치기' : '설명 접기');
    if (mem.fold !== v) {
      mem.fold = v;
      keep();
    }
    mini();
  }
  /* 설명을 접어 두었을 때 3D 화면 위에 뜨는 한 줄: 할 일과 파란 버튼만 */
  function mini() {
    const m = $('mini');
    let h = '';
    // 몰입 모드에서는 카드가 없으므로 이 한 줄이 절차의 유일한 안내다
    if (mem.imm ? mem.line : mem.fold) {
      const s = cur(),
        c = st.sel && C[st.sel],
        b = $('foot').querySelector('.p');
      if (c && !mem.imm) h = `<span><b>${esc(c.n)}</b>${c.pos && !c.cont ? ' ' + esc(c.pos[V(c.id)]) : ''}</span>`;
      else if (s) h = `<span><b>${esc(s.t)}</b> ${esc(s.a)}</span>${b ? b.outerHTML : ''}`;
      if (h && !mem.imm) h += '<button class="b" id="unfold">설명</button>';
    }
    m.hidden = !h;
    if (m.dataset.h !== h) {
      m.innerHTML = h;
      m.dataset.h = h;
    }
  }
  function showStep() {
    const s = cur();
    if (away()) return;
    if (!s) return st.menu ? goLook() : S.fl.on ? goOut() : goCtl(['ewd', 'sd']);
    // 손으로 당겨 본 화면은 그 단계까지만 둔다. 다음 단계에서는 좌석을 기준으로 다시 잡는다
    if (view.mine !== st.step) view.mine = view.mine === undefined || zoomed() ? undefined : -1;
    if ((s.cl ? !targets(s).length : s.out || s.look) || (s.wait && !s.wait())) {
      // 이미 앉아서 밖을 보고 있으면 사용자가 잡은 시점을 그대로 둔다
      if (mem.how === 'free' || (view.mine !== undefined && view.mode === 'look' && view.out && !view.lean)) return;
      return goOut();
    }
    acted2(s) && s.watch && !s.press ? goAt(s.watch) : goAt(targets(s));
  }
  /* 그 단계에서 쓰고 있을 주파수. 건너뛰어 왔어도 앞 단계까지 맞춘 것으로 본다 */
  const RF0 = {
    start: ['121.975', '121.500'],
    taxi: ['130.875', '121.975'],
    to: ['130.875', '121.975'],
    cr: ['125.150', '118.100'],
    ld: ['121.200', '125.150'],
    park: ['118.550', '121.200'],
    off: ['121.675', '118.550'],
    fire: ['121.675', '118.550'],
    afire: ['121.675', '118.550'],
  };
  function setRF(n) {
    let [a, b] = RF0[proc] || ['121.500', '118.100'];
    if (via) b = '124.525';
    for (const s of STEPS.slice(0, n)) if (s.f) [a, b] = [s.f, a];
    if (S.rf.L.a !== a) S.rf.L = { a, b };
  }
  function gotoStep(n, resumed, carry) {
    const was = cur();
    n = clampv(n, 0, STEPS.length);
    if (was && n > st.step && was.end) was.end();
    // 빨리 넘어가도 남은 말은 이어서 한다
    if (was && n === st.step + 1 && !resumed) {
      if (was.radio && !was.out && was.rd > 0 && !heard(was))
        cues.push(...was.radio.slice(was.rd).map((r) => r.slice(0, 3)));
      if (was.co && !was.coed && !was.helped && done(was)) cues.push(...was.co);
      was.coed = 1;
    } else if (n !== st.step) cues.length = 0;
    st.step = n;
    if (carry !== 2) st.sel = null;
    if (!resumed) setRF(n);
    if (!carry) st.last = st.fx = null; // 저절로 넘어간 단계에서는 방금 만진 장치 설명을 남겨 둔다
    const s = STEPS[n];
    if (s) {
      if (s.radio && s.rd === undefined) s.rd = 0;
      s.nxT = 0;
      for (const q of [s, STEPS[n + 1]]) {
        for (const r of (q && q.radio) || []) SND.pre(r[0], r[1]);
      }
      if (s.go && !s.gone && !resumed) s.go();
      s.gone = 1;
      s.armed = !done(s);
      if (s.pa && !s.paGo) {
        s.paGo = 1;
        paAdd(s);
      }
    } else if (was) finish();
    if (s) keepRun();
    if (carry !== 2) showStep();
    after();
  }
  function reset() {
    prep('cold');
    mem.run = null;
    st.fx = null;
    paStop();
    STEPS.forEach((s) => ['seen', 'gone', 'rd', 'came', 'paGo', 'coed'].forEach((k) => delete s[k]));
    repaint(true);
    paintDU(1);
  }
  function hot() {
    late = 0; // 두 엔진이 모두 도는 상태를 만들고 기본값으로 돌려 놓는다
    prep('ready');
    late = 1;
    S.fl.on = 0;
    repaint(true);
    after();
    toast('두 엔진이 아이들로 돌고 있는 상태입니다.');
  }
  function select(id, flyTo) {
    st.sel = id;
    if (flyTo) goCtl([id]);
    render();
    paintRings();
  }
  const WORK = ['do', 'radio', 'next', 'prev', 'skip', 'jump'];
  const onCard = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const D = b.dataset,
      s = cur();
    if (b.id.startsWith('t-')) {
      fold(false);
      return setTab(b.id.slice(2));
    }
    if (b.id === 'fold' || b.id === 'unfold') return fold(!mem.fold);
    if (D.gl) return glossOpen($('body'), (st.gl = st.gl === D.gl ? null : D.gl));
    if (D.fx) return showFx(D.fx);
    if (D.go === 'unpause') return pause(false);
    if (
      (WORK.includes(D.go) ||
        D.push ||
        D.nud ||
        D.tune ||
        D.gd ||
        D.set !== undefined ||
        D.pull !== undefined ||
        D.rud !== undefined) &&
      halted()
    )
      return;
    if (D.proc) startProc(D.proc);
    else if (D.full) startProc(D.full, null, 1);
    else if (D.pull !== undefined) {
      pull(st.sel, +D.pull);
      touchT = clk();
      flush();
      after();
    } else if (D.gd) {
      S.gd[st.sel] = S.gd[st.sel] ? 0 : 1;
      snd('guard');
      after();
    } else if (D.go === 'menu') {
      st.menu = 1;
      st.sel = null;
      render();
      paintRings();
    } else if (D.go === 'resume') startProc(0, mem.run);
    else if (D.go === 'pv') {
      mem.how = { seatz: 'seat', seat: 'free', free: 'zoom', zoom: 'seatz' }[mem.how] || 'seatz';
      view.mine = undefined;
      keep();
      showStep();
      render();
      toast(HOWN[mem.how][1]);
    } else if (D.go === 'radio') {
      touchT = clk();
      cues.length = 0;
      radioNext(s);
    } else if (D.go === 'jump') jump();
    else if (D.go === 'skip') skip(!sim.ff, +D.x || undefined);
    else if (D.go === 'snd') sound(!SND.on);
    else if (D.go === 'voice') {
      SND.voice = mem.voice = !SND.voice;
      keep();
      render();
    } else if (D.go === 'tfc') {
      mem.tfc = !mem.tfc;
      keep();
      render();
    } else if (D.go === 'mv') {
      mem.mv = !mem.mv;
      keep();
      need = true;
      render();
    } else if (D.ql) {
      mem.q = D.ql;
      keep();
      quality();
      render();
    } else if (D.rud !== undefined) rudCmd(+D.rud);
    else if (D.fctl) {
      S.sd = 'F/CTL';
      after();
      goAt(['sd'], 1);
    } else if (D.set !== undefined) setV(st.sel, +D.set);
    else if (D.tune) {
      const q = /^(rfq|rtx)R/.test(st.sel || '') ? 'R' : 'L';
      if (D.tune === 'x') pushB('rtx' + q);
      else turnRF(q, +D.tune[0], +D.tune.slice(2));
    } else if (D.nud) setV(st.sel, clampv(V(st.sel) + +D.nud, 0, topOf(C[st.sel])));
    else if (D.push) pushB(st.sel);
    else if (D.tgt) {
      view.mine = st.step;
      st.last = [D.tgt, null, st.step, 1];
      goCtl([D.tgt]);
      render();
    } else if (D.mod) {
      const m = M[+D.mod];
      goRect(m.p, m.x + m.w / 2, m.y + m.h / 2, m.w, m.h, 1.12);
    } else if (D.find) {
      setTab('free');
      st.panel = C[D.find].p;
      select(D.find, 1);
    } else if (D.spd) {
      sim.speed = +D.spd;
      render();
    } else if (D.watch) goAt(['ewd', 'sd'], 1);
    else if (D.late) {
      late = +D.late;
      startProc('taxi');
    } else if (D.ord) {
      if ([1, 2].some((n) => S.eng[n].n2 > 1 || V('mst' + n)))
        return toast(
          '이미 시동을 시작했습니다. 순서를 바꾸려면 마스터를 끄고 엔진이 멈출 때까지 기다리거나 처음부터 하세요.',
        );
      order = D.ord === '2' ? [2, 1] : [1, 2];
      late = D.ord === '3' ? 1 : 0;
      const was = STEPS;
      STEPS = mk();
      STEPS.forEach((q, i) => ['seen', 'gone', 'rd', 'came', 'paGo', 'coed'].forEach((k) => (q[k] = was[i]?.[k])));
      showStep();
      render();
      paintRings();
    } else if (D.go === 'back') {
      st.sel = null;
      if (st.tab === 'proc') showStep();
      render();
      paintRings();
    } else if (D.go === 'sel') goCtl([st.sel]);
    else if (D.go === 'next') gotoStep(st.step + 1);
    else if (D.go === 'prev') gotoStep(st.step - 1);
    else if (D.go === 'free') setTab('free');
    else if (D.go === 'do') {
      if (s.chk) stepDo();
      else if (s.auto) {
        if (clk() < (s.busy || 0)) return;
        if (targets(s).includes('stickL')) s.busy = clk() + 4200;
        targets(s).forEach((id) => C[id].g && !S.gd[id] && openG(id));
        s.auto();
        flush();
        after();
      } else for (const id of targets(s)) stepDo(id, 0, 1);
    } else if (D.go === 'reset') {
      reset();
      after();
      toast('전원이 모두 꺼진 상태로 되돌렸습니다.');
    } else if (D.go === 'hot') hot();
  };
  $('card').addEventListener('click', onCard);
  $('mini').addEventListener('click', onCard);
  function sound(on) {
    SND.set(on);
    mem.on = on;
    keep();
    $('snd').textContent = on ? '소리 켜짐' : '소리 꺼짐';
    $('snd').setAttribute('aria-pressed', on);
    render();
  }
  $('snd').onclick = () => sound(!SND.on);
  for (const k of ['pointerup', 'keydown']) document.addEventListener(k, () => SND.start(), true);
  /* 카드 안의 스틱 판 */
  let padOn = null;
  const stickTo = (x, y, sd = 'L') => {
    const c = (q) => Math.max(-1, Math.min(1, q));
    S.stk = [c(x), c(y)];
    S.stkS = sd;
    movers.stickL();
    movers.stickR();
    const i = document.querySelector('#pad i');
    if (i) i.style.transform = `translate(${S.stk[0] * 40}px, ${S.stk[1] * 40}px)`;
    need = true;
  };
  $('body').addEventListener('pointerdown', (e) => {
    const p = e.target.closest('#pad');
    if (!p) return;
    padOn = [e.clientX, e.clientY];
    p.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  $('body').addEventListener('pointermove', (e) => {
    if (padOn) stickTo((e.clientX - padOn[0]) / 45, (e.clientY - padOn[1]) / 45);
  });
  for (const k of ['pointerup', 'pointercancel'])
    $('body').addEventListener(k, () => {
      if (!padOn) return;
      padOn = null;
      stickTo(0, 0);
    });
  $('body').addEventListener('input', (e) => {
    if (e.target.id === 'vol') {
      SND.set(SND.on, e.target.value / 100);
      mem.vol = SND.vol;
      keep();
    }
    if (e.target.id === 'rs1') {
      const x = e.target.value / 100;
      sweepT.forEach(unlater);
      setRud(Math.abs(x) < 0.04 ? 0 : x);
      need = true;
    }
  });
  $('info').onclick = () => {
    $('dlg').showModal();
    $('dlgh').focus({ preventScroll: true });
    $('dlg').scrollTop = 0;
  };
  $('dlgx').onclick = () => $('dlg').close();
  /* ── 화면 설정: 이름표, 몰입 모드, 전체 화면, 처음으로 ── */
  const scrMenu = (on) => {
    $('scr').hidden = !on;
    $('scrb').setAttribute('aria-expanded', on);
  };
  $('scrb').onclick = () => scrMenu($('scr').hidden);
  let peekT;
  // 몰입 모드에서 버튼을 4초 동안 보여 준다. 목록을 열어 둔 동안에는 감추지 않는다
  function peek() {
    clearTimeout(peekT);
    if (!mem.imm) return;
    $('app').classList.add('peek');
    peekT = setTimeout(() => {
      if (['scr', 'vl', 'envl'].some((i) => !$(i).hidden)) return peek();
      $('app').classList.remove('peek');
    }, 4000);
  }
  function screenUI() {
    const a = $('app');
    a.classList.toggle('imm', mem.imm);
    a.classList.toggle('oneline', mem.line);
    if (!mem.imm) a.classList.remove('peek');
    $('immx').hidden = !mem.imm;
    for (const [id, on, n] of [
      ['tagb', mem.tags, '이름표'],
      ['immb', mem.imm, '몰입 모드'],
      ['lineb', mem.line, '몰입 중 할 일 한 줄'],
    ]) {
      $(id).textContent = `${n} ${on ? '켜짐' : '꺼짐'}`;
      $(id).setAttribute('aria-pressed', on);
    }
    // 아이폰 사파리처럼 전체 화면을 못 쓰는 곳에서는 단추를 감춘다
    $('fullb').hidden = !document.fullscreenEnabled;
    $('fullb').textContent = document.fullscreenElement ? '전체 화면 끝내기' : '전체 화면';
    tagsVis();
    mini();
    need = true;
  }
  function immerse(on) {
    mem.imm = on;
    keep();
    scrMenu(false);
    screenUI();
    peek();
    if (on) toast('화면을 건드리면 버튼이 잠깐 나옵니다.');
  }
  $('immb').onclick = () => immerse(!mem.imm);
  $('immx').onclick = () => immerse(false);
  for (const [id, k] of [
    ['tagb', 'tags'],
    ['lineb', 'line'],
  ])
    $(id).onclick = () => {
      mem[k] = !mem[k];
      keep();
      screenUI();
      // 켰는데도 안 보이는 때에는 까닭을 알려 준다
      if (k === 'tags' && mem.tags && $('tags').hidden)
        toast(cur() ? '이름표는 절차를 따라 하는 동안에는 숨습니다.' : '이름표는 ‘전체’나 좌석 시점에서 보입니다.');
    };
  $('fullb').onclick = () => {
    scrMenu(false);
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    p.catch(() => toast('이 브라우저에서는 전체 화면을 켤 수 없습니다.'));
  };
  document.addEventListener('fullscreenchange', screenUI);
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!$('scr').hidden && !$('scr').contains(e.target) && e.target.id !== 'scrb') scrMenu(false);
      if ($('view').contains(e.target)) peek();
    },
    true,
  );
  document.addEventListener('keydown', (e) => e.key === 'Tab' && peek());
  $('info').addEventListener('click', () => scrMenu(false));
  $('home').onclick = () => {
    scrMenu(false);
    $('ask').showModal();
  };
  $('askno').onclick = () => $('ask').close();
  /* 처음 연 때와 같은 출발 전 상태로. 끝낸 기록과 설정은 남긴다 */
  function restart() {
    $('ask').close();
    pause(false);
    if (sim.ff) skip(false);
    laters.clear();
    SND.hush?.();
    mem.run = null;
    keep();
    setProc(FULL[0]);
    reset();
    lastATC = '';
    Object.assign(st, { tab: 'proc', menu: 1, step: 0, full: false, sel: null, panel: null, shown: null, last: null });
    view.mine = undefined;
    if (away()) view.mode = 'look';
    useAP(S.fl.ap);
    bridge();
    for (const id of ['sub', 'toast', 'hold']) $(id).hidden = true;
    setTab('proc');
    goLook();
    after();
  }
  $('askyes').onclick = restart;
  /* ── 시점 버튼과 이름표 ── */
  const VW = [
    ['look', '전체'],
    ['seat1', '기장석'],
    ['seat2', '부기장석'],
    ['ext', '비행기 바깥'],
  ].concat(Object.values(P).map((p) => [p.id, p.name]));
  $('views').innerHTML =
    '<button id="back" data-v="back" hidden></button><button id="vt" aria-expanded="false" aria-controls="vl"></button><div id="vl" hidden>' +
    VW.map((a) => `<button data-v="${a[0]}">${a[1]}</button>`).join('') +
    '</div>';
  // 시점 목록은 접어 두고, 고르거나 바깥을 누르면 다시 접는다
  const vMenu = (on) => {
    $('vl').hidden = !on;
    $('vt').setAttribute('aria-expanded', on);
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!$('vl').hidden && !$('views').contains(e.target)) vMenu(false);
    },
    true,
  );
  $('views').onclick = (e) => {
    if (e.target.id === 'vt') return vMenu($('vl').hidden);
    let v = e.target.dataset.v;
    if (!v) return;
    vMenu(false);
    if (v === 'back') v = view.mode === 'look' && !view.lean ? 'look' : 'seat' + mem.seat;
    view.mine = st.step;
    if (v === 'ext') {
      st.panel = null;
      goExt();
    } else if (v === 'look' || v.startsWith('seat')) {
      st.panel = null;
      v === 'look' ? goLook() : goOut(+v[4]);
    } else {
      st.panel = v;
      goPanel(v);
    }
    if (st.tab === 'free') {
      st.sel = null;
      paintRings();
      render();
    }
  };
  function viewBtns() {
    const k = view.mode === 'look' ? (view.out ? 'seat' + view.out : 'look') : away() ? view.mode : view.p,
      up = view.mode === 'look' && !view.lean;
    $('back').hidden = k === 'look' && up;
    $('back').textContent = up ? '일어나기' : '좌석으로';
    $('vt').textContent = '시점: ' + (VW.find((a) => a[0] === k) || VW[0])[1];
    document.querySelectorAll('#vl button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === k));
    extBar();
  }
  /* ── 바깥 시간: 절차나 시점과 상관없이 언제든 바꾼다. 고른 뒤에도 열어 두어 이어서 비교할 수 있다 ── */
  $('envl').innerHTML = Object.entries(TODN)
    .map(([k, n]) => `<button data-tod="${k}">${n}</button>`)
    .join('');
  function envUI() {
    $('envb').textContent = '시간: ' + TODN[mem.tod];
    for (const b of $('envl').children) b.setAttribute('aria-pressed', b.dataset.tod === mem.tod);
  }
  $('envb').onclick = () => {
    const on = $('envl').hidden;
    $('envl').hidden = !on;
    $('envb').setAttribute('aria-expanded', on);
  };
  $('envl').onclick = (e) => {
    const t = e.target.dataset.tod;
    if (!t) return;
    mem.tod = t;
    keep();
    setTime(t);
    reorder();
    envUI();
    domeTip();
  };
  if (!TODN[mem.tod]) mem.tod = 'day';
  envUI();
  const SEATP = { seat1: [-0.46, 0.98, 0.66], seat2: [0.46, 0.98, 0.66] };
  $('tags').innerHTML = Object.keys(SEATP)
    .map((k) => `<button data-v="${k}" tabindex="-1">${k === 'seat1' ? '기장석' : '부기장석'}에 앉기</button>`)
    .join('');
  $('tags').innerHTML += Object.values(P)
    .map((p) => `<button data-v="${p.id}" tabindex="-1">${p.id.startsWith('rud') ? '페달' : p.name}</button>`)
    .join('');
  $('tags').onclick = (e) => {
    const v = e.target.dataset.v;
    if (SEATP[v]) sit(+v[4]);
    else if (v) {
      st.panel = v;
      goPanel(v);
      if (st.tab === 'free') render();
    }
  };
  function tagsVis() {
    const off = !mem.tags || view.mode !== 'look' || !!cur();
    if ($('tags').hidden === off) return;
    $('tags').hidden = off;
    need = true; // 다시 나타날 때 자리를 새로 잡는다
  }
  const tv = v3(0, 0, 0);
  function placeTags() {
    if (view.mode !== 'look') return;
    const at = [];
    for (const b of $('tags').children) {
      const w = PW[b.dataset.v];
      w ? tv.copy(w.grp.position) : tv.set(...SEATP[b.dataset.v]);
      tv.project(cam3);
      const vis = (w || !view.out) && tv.z < 1 && Math.abs(tv.x) < 1.15 && Math.abs(tv.y) < 1.5;
      tv.x = clampv(tv.x, -0.8, 0.8);
      tv.y = clampv(tv.y, -0.6, 0.72);
      b.hidden = !vis;
      if (vis) at.push({ b, x: ((tv.x + 1) / 2) * wh[0], y: ((1 - tv.y) / 2) * wh[1] });
    }
    // 폭은 한꺼번에 읽고 나서 자리를 쓴다. 겹치면 위, 아래 순서로 비켜난다
    for (const t of at) t.w = t.b.offsetWidth;
    at.forEach((t, i) => {
      const half = t.w / 2 + 4,
        x = clampv(t.x, half, Math.max(half, wh[0] - half)),
        free = (y) => at.slice(0, i).every((o) => Math.abs(o.x - x) >= (o.w + t.w) / 2 + 3 || Math.abs(o.y - y) >= 37);
      const dy = [0, -37, 37, -74, 74].find((d) => free(t.y + d)) || 0;
      t.x = x;
      t.y += dy;
      t.b.style.left = t.x + 'px';
      t.b.style.top = t.y + 'px';
    });
  }
  /* ── 바깥에서 보기 ──
     비행기 둘레를 돌며 본다. 각도는 기수 방향을 따라 돌고, 아래 단추로 움직이는 부분을 바로 조작한다 */
  const EXT = {
    all: ['전체', [16.5, -0.6, 0], 40, 142, 14],
    eng: ['엔진', [12.3, -1.9, -5.75], 8.5, -28, 6],
    wing: ['날개', [17, -0.4, -9.5], 15, -148, 30],
    gear: ['바퀴', [13.5, -2.6, 0], 15, -32, 4],
    tail: ['꼬리', [33.5, 2, 0], 17, -140, 14],
  };
  const exV = v3(0, 0, 0),
    exD = v3(0, 0, 0),
    exM = new X3.Matrix4();
  function extPose(v) {
    acPose();
    ownPose();
    const [a, b, c] = EXT[v.tg][1],
      z = S.fl.yaw * rad,
      e = v.el * rad,
      t = exV.set(c, 1.6 + b, a - CKZ).applyMatrix4(ownP),
      y = v.az * rad,
      // az 0은 기수 앞, 90은 오른쪽
      lx = Math.sin(y) * Math.cos(e),
      lz = -Math.cos(y) * Math.cos(e);
    exD.set(lx * Math.cos(z) + lz * Math.sin(z), Math.sin(e), -lx * Math.sin(z) + lz * Math.cos(z));
    const pos = t.clone().addScaledVector(exD, v.d);
    pos.y = Math.max(0.5, pos.y);
    return {
      pos,
      q: new X3.Quaternion().setFromRotationMatrix(exM.lookAt(pos, t, v3(0, 1, 0))),
      fov: 42,
    };
  }
  function goExt(k = 'all') {
    const [, , d, az, el] = EXT[k],
      as = wh[0] / wh[1];
    fly = null;
    Object.assign(view, { mode: 'ext', out: 0, lean: null, roll: 0, tg: k, d: d * clampv(1.25 / as, 1, 1.9), az, el });
    need = true;
    tagsVis();
    viewBtns();
  }
  const onOff = (id, hi, lo = 0) => [() => V(id) === hi, () => setV(id, V(id) === hi ? lo : hi)],
    two = (a, b, hi, lo) => [
      () => V(a) === hi,
      () => {
        const t = V(a) === hi ? lo : hi;
        setV(a, t);
        setV(b, t);
      },
    ],
    XB = {
      flapm: ['플랩 −', null, () => setV('flap', clampv(V('flap') - 1, 0, 4))],
      flapp: [() => `플랩 ${C.flap.pos[V('flap')]} +`, null, () => setV('flap', clampv(V('flap') + 1, 0, 4))],
      gear: ['바퀴 내림', () => V('gear') === 1, () => setV('gear', +!V('gear'))],
      spd: ['스피드 브레이크', ...onOff('spd', 3)],
      rev: [
        '역추력',
        () => V('thr1') === 0,
        () => {
          const t = V('thr1') === 0 ? 1 : 0;
          setV('thr1', t);
          setV('thr2', t);
          if (!t && !S.eng[1].run && V('thr1') === 0)
            toast('엔진이 꺼져 있어 역추력 문은 열리지 않습니다. 레버만 움직였습니다.');
        },
      ],
      beacon: ['비컨', ...onOff('beacon', 1)],
      strobe: ['스트로브', ...onOff('strobe', 2)],
      land: ['착륙등', ...two('landl', 'landr', 2, 1)],
      nose: ['앞바퀴등', ...onOff('nose', 2)],
      navl: ['항법등·로고등', ...onOff('navl', 2)],
      wingl: ['날개등', ...onOff('wingl', 1)],
      apu: [
        'APU',
        () => !!(S.apu.on || S.apu.avail),
        () => {
          if (V('apum')) return setV('apum', 0);
          setV('apum', 1);
          V('apum') && Q.pwr() && pushB('apus');
        },
      ],
    };
  function extBar() {
    const b = $('xb'),
      on = view.mode === 'ext';
    b.hidden = !on;
    if (!on) return;
    const h = `<div role="group" aria-label="볼 곳">${Object.entries(EXT)
      .map(([k, a]) => `<button data-xt="${k}" aria-pressed="${view.tg === k}">${a[0]}</button>`)
      .join('')}</div><div role="group" aria-label="움직여 보기">${Object.entries(XB)
      .map(
        ([k, a]) =>
          `<button data-xb="${k}" ${a[1] ? `aria-pressed="${a[1]()}"` : ''}>${typeof a[0] === 'string' ? a[0] : a[0]()}</button>`,
      )
      .join('')}</div>`;
    if (b.dataset.h === h) return;
    const sc = [...b.children].map((d) => d.scrollLeft),
      fo = b.contains(document.activeElement) ? [...b.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    b.innerHTML = h;
    b.dataset.h = h;
    [...b.children].forEach((d, i) => (d.scrollLeft = sc[i] || 0));
    if (fo >= 0) b.querySelectorAll('button')[fo].focus({ preventScroll: true });
  }
  $('xb').onclick = (e) => {
    const D = e.target.dataset;
    if (D.xt) return goExt(D.xt);
    if (!D.xb || halted()) return;
    XB[D.xb][2]();
    extBar();
    need = true;
  };
  /* ── 손가락과 마우스 ── */
  const cv = $('gl'),
    pts = new Map();
  let mv = 0,
    pin = null;
  const ray = new X3.Raycaster();
  /* 화면을 dx, dy 픽셀만큼 끈다. 앉아서 볼 때는 고개를 돌리고, 패널 앞에서는 패널을 따라 옮겨 다닌다.
     패널 끝을 넘어가면 바로 옆에 붙은 패널로 이어서 간다 */
  let glide = { x: 0, y: 0, t: 0, on: 0 };
  function pan(dx, dy) {
    if (view.mode === 'ext') {
      view.az -= (dx * 150) / Math.min(wh[0], 700);
      view.el = clampv(view.el + (dy * 110) / wh[1], -25, 86);
      return;
    }
    if (view.mode === 'look') {
      // 고개가 기울어 있으면 끄는 방향도 그만큼 돌려 준다. 많이 끌수록 고개가 바로 선다
      const k = view.fov / wh[1],
        c = Math.cos(view.roll * rad),
        q = Math.sin(view.roll * rad);
      view.yaw = clampv(view.yaw + ((dx * c + dy * q) * k) / Math.max(0.35, Math.cos(view.pitch * rad)), -120, 120);
      view.pitch = clampv(view.pitch + (dy * c - dx * q) * k, -72, 70);
      view.roll *= Math.exp(-Math.hypot(dx, dy) * k * 0.03);
      return;
    }
    const k = pxmm(view.p),
      p = P[view.p],
      OV = 30;
    view.x -= dx * k;
    view.y -= (dy * k) / Math.cos(view.el * rad);
    if (view.x < -OV || view.y < -OV || view.x > p.w + OV || view.y > p.h + OV) {
      const t = PW[p.id].grp.localToWorld(v3((view.x - p.w / 2) / 1000, (p.h / 2 - view.y) / 1000, 0));
      let b = null;
      for (const q of Object.values(P)) {
        if (q === p) continue;
        const l = PW[q.id].grp.worldToLocal(t.clone()),
          x = l.x * 1000 + q.w / 2,
          y = q.h / 2 - l.y * 1000,
          cx = clampv(x, 0, q.w),
          cy = clampv(y, 0, q.h),
          d = Math.hypot(x - cx, y - cy, l.z * 1000);
        if (d < 260 && (!b || d < b.d)) b = { q, x: cx, y: cy, d };
      }
      if (b) {
        const d = view.d;
        Object.assign(view, { p: b.q.id, x: b.x, y: b.y, el: b.q.el, az: 0, d });
        st.panel = b.q.id;
        startFly(420);
      }
    }
    const n = P[view.p];
    view.x = clampv(view.x, -OV - 1, n.w + OV + 1);
    view.y = clampv(view.y, -OV - 1, n.h + OV + 1);
  }
  let rtWas = 0;
  function glideStep(dt) {
    if (!glide.on) return;
    const k = Math.exp(-dt * 5.5);
    pan(glide.x * dt * 1000, glide.y * dt * 1000);
    glide.x *= k;
    glide.y *= k;
    if (Math.hypot(glide.x, glide.y) < 0.015) glide.on = 0;
    need = true;
  }
  cv.addEventListener('pointerdown', (e) => {
    glide = { x: 0, y: 0, t: performance.now(), on: 0 };
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) mv = 0;
    pin = null;
    catchFly();
    cv.classList.add('drag');
    drop();
    if (pts.size === 1 && e.button === 0 && !e.shiftKey) grab(e);
  });
  /* ── 잡고 옮기기 ──
     누른 곳에 손잡이가 있으면 잡는다. 잠금이 있는 것은 길게 눌러 들어 올려야 움직인다 */
  let hold = null;
  // 화면 1px이 몇 mm인가
  const pxmm = (pid) => pxm(pid) / PK(pid);
  const pxm = (pid) =>
    away()
      ? 2
      : view.mode === 'panel'
        ? ((2 * view.d * Math.tan(23 * rad)) / wh[1]) * 1000
        : ((2 * cam3.position.distanceTo(PW[pid].grp.position) * Math.tan((cam3.fov / 2) * rad)) / wh[1]) * 1000;
  function grab(e) {
    const h = hit(e),
      c = h && !h.near && h.id && C[h.id];
    if (!c || c.rud || c.fix || /^toe/.test(c.id) || !(/^(knob|tog|lev)$/.test(c.t) || /^tbl/.test(c.id))) return;
    if (sim.pause) return;
    const k = pxmm(c.p),
      s = cur();
    if (
      Math.max(c.w, c.h) / k < (e.pointerType === 'mouse' ? 12 : 20) &&
      !(s && targets(s).includes(c.id)) &&
      !/^stick|^thr/.test(c.id)
    )
      return;
    hold = { id: c.id, c, x: e.clientX, y: e.clientY, v: V(c.id), n: 0, k, pid: e.pointerId };
    paintAims();
    if (NEEDPULL.test(c.id) || FCUK[c.id])
      hold.T = setTimeout(() => {
        if (!hold || mv > 7) return;
        hold.up = 1;
        LIFT[c.id] = 1;
        snd('lift', sideOf(c));
        navigator.vibrate && navigator.vibrate(18);
        if (FCUK[c.id]) {
          pull(c.id, 1);
          flush();
          after();
        } else if (c.id === 'gravity') toast('뽑혔습니다. 비상시에 시계 방향으로 세 바퀴 돌려 바퀴를 떨어뜨립니다.');
        movers[c.id]();
        need = true;
      }, 330);
  }
  const both = (id) =>
    /^thr/.test(id) && V('thr1') === V('thr2') && (!cur() || !targets(cur()).includes(id) || thrPair(id, cur()));
  /* 끈 거리를 칸 수로 바꾼다. 처음 움직인 쪽(위아래 또는 좌우)만 보고 나머지 방향은 버린다.
     한 칸을 넘어간 뒤에는 그만큼 되돌아와야 풀려서, 경계에서 왔다 갔다 하지 않는다 */
  function notch(dx, dy, px, upOnly) {
    if (!hold.ax) {
      hold.ax = upOnly || Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
      hold.n = 0;
      hold.o = 0;
    }
    const q = (hold.ax === 'x' ? dx : -dy) / px - hold.o;
    while (q > hold.n + 0.7) hold.n++;
    while (q < hold.n - 0.7) hold.n--;
    return hold.n;
  }
  // 끝에 닿은 뒤 더 끈 만큼은 버린다. 반대로 끌면 바로 따라온다
  function stopAt(n, lo, hi) {
    const m = clampv(n, lo, hi);
    hold.o += n - m;
    hold.n = m;
    return m;
  }
  function pullAt(e) {
    const { id, c, k } = hold,
      dx = e.clientX - hold.x,
      dy = e.clientY - hold.y;
    hold.mv = 1;
    if (/^stick/.test(id)) return stickTo(dx / 70, dy / 70, id[5]);
    if (NEEDPULL.test(id) && !hold.up) {
      if (!hold.told) toast(NEEDMSG[id.slice(0, 3)]);
      hold.told = 1;
      return;
    }
    if (id === 'gravity') return;
    if (/^rfq/.test(id)) {
      // 가장자리를 잡았으면 정수 자리, 가운데면 소수 자리
      if (hold.big === undefined) {
        const r = cv.getBoundingClientRect(),
          p = P[c.p];
        pt.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0.01);
        PW[c.p].grp.localToWorld(pt).project(cam3);
        const d = Math.hypot(r.x + ((pt.x + 1) / 2) * r.width - hold.x, r.y + ((1 - pt.y) / 2) * r.height - hold.y);
        hold.big = d * k > c.r * 0.6 ? 1 : 0;
      }
      const was = hold.n,
        n = notch(dx, dy, 24) - was;
      if (n) turnRF(id[3], hold.big, n);
      return;
    }
    if (/^tbl/.test(id)) {
      if (Math.abs(dy) > 22 && V(id) !== +(dy > 0)) setV(id, +(dy > 0));
      return;
    }
    const sl = slideOf(id);
    if (id === 'park') {
      if (Math.abs(dx) + Math.abs(dy) > 34 && !hold.did) {
        hold.did = 1;
        setV(id, +!V(id));
      }
    } else if (sl) {
      const y = Math.max(Math.min(...sl), Math.min(Math.max(...sl), sl[hold.v] - (dy * k) / 1000)),
        n = sl.reduce((b, q, i) => (Math.abs(q - y) < Math.abs(sl[b] - y) ? i : b), 0);
      const L = (hold.ids = hold.ids || (both(id) ? ['thr1', 'thr2'] : [id]));
      SND.rub(Math.abs(e.clientY - (hold.ly || hold.y)) * 0.012);
      hold.ly = e.clientY;
      for (const j of L) {
        LIFT[/^thr/.test(id) ? j : j + 'y'] = y;
        if (V(j) !== n && hold.bad !== n) {
          setV(j, n);
          if (V(j) !== n) hold.bad = n; // 잠겨서 안 움직임
        }
        movers[j]();
      }
    } else {
      const mx = topOf(c),
        n =
          hold.v +
          stopAt(
            // 트림 휠은 실제처럼 아래(내 쪽)로 끌면 UP
            notch(dx, c.wheel ? -dy : dy, c.t === 'tog' ? 30 : FCUK[c.id] ? 12 : c.cont ? 26 : 44, c.t === 'tog'),
            -hold.v,
            mx - hold.v,
          );
      if (n !== V(id)) setV(id, n);
    }
    need = true;
  }
  function drop() {
    if (!hold) return;
    const h = hold;
    hold = null;
    paintAims();
    clearTimeout(h.T);
    delete LIFT[h.id];
    for (const j of h.ids || [h.id]) {
      delete LIFT[j];
      delete LIFT[j + 'y'];
      movers[j]();
    }
    if (/^stick/.test(h.id)) stickTo(0, 0, h.id[5]);
    need = true;
    const s = cur();
    if (h.mv && s && s.watch && targets(s).includes(h.id) && acted2(s)) later(() => cur() === s && goAt(s.watch), 650);
    return h.mv || h.up;
  }
  cv.addEventListener('pointermove', (e) => {
    const o = pts.get(e.pointerId);
    if (!o) return;
    const dx = e.clientX - o[0],
      dy = e.clientY - o[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    mv += Math.hypot(dx, dy);
    if (pts.size === 2 && hold) drop();
    if (hold && pts.size === 1) {
      if (mv > 7 || hold.up) pullAt(e);
      return;
    }
    if (mv > 5) view.mine = st.step;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pin) zoom(pin / d, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      pin = d;
      if (view.mode === 'panel') {
        view.az = clampv(view.az - dx * 0.12, -45, 45);
        view.el = clampv(view.el + dy * 0.12, -40, 55);
      }
    } else if (mv > 5) {
      if (view.mode !== 'panel') pan(dx, dy);
      else if (e.buttons === 2 || e.shiftKey) {
        view.az = clampv(view.az - dx * 0.25, -45, 45);
        view.el = clampv(view.el + dy * 0.25, -40, 55);
      } else {
        pan(dx, dy);
      }
      const t = performance.now(),
        q = Math.max(8, t - (glide.t || 0));
      // 놓았을 때 미끄러질 빠르기(px/ms)
      glide = { x: glide.x * 0.6 + (dx / q) * 0.4, y: glide.y * 0.6 + (dy / q) * 0.4, t, on: 0 };
    }
    need = true;
  });
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return;
    const held = drop();
    if (held) mv = 99;
    if (!held && !pts.size && mv > 7 && !calm && performance.now() - glide.t < 60) glide.on = 1;
    pin = null;
    if (!pts.size) cv.classList.remove('drag');
    if (e.type === 'pointerup' && mv <= 7 && !pts.size) tap(e);
    if (!pts.size) mv = 0;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  // at: 가리키는 자리. 패널 앞에서는 그 자리가 제자리에 있도록 당긴다
  function zoom(k, at) {
    if (view.mode === 'ext') view.d = clampv(view.d * k, 3.5, 420);
    else if (view.mode === 'look') view.fov = clampv(view.fov * k, 12, 92);
    else {
      const d = clampv(view.d * k, 0.12, 2.2),
        r = cv.getBoundingClientRect(),
        m = pxmm(view.p) * (1 - d / view.d);
      if (at) {
        view.x = clampv(view.x + (at[0] - r.left - r.width / 2) * m, 0, P[view.p].w);
        view.y = clampv(view.y + (at[1] - r.top - r.height / 2) * m, 0, P[view.p].h);
      }
      view.d = d;
    }
    need = true;
  }
  /* 다이얼 위에서 휠을 굴리면 한 칸씩 돌아간다. 확대하던 중이면 계속 확대한다 */
  let whT = 0,
    whQ = 0,
    whN = 0,
    whId = null;
  function wheelDial(e) {
    const t = performance.now(),
      cont = t - whT < 350;
    whT = t;
    if (!cont) {
      const h = !e.ctrlKey && !sim.pause && view.mode !== 'ext' && view.mode !== 'cab' && hit(e),
        c = h && !h.near && h.id && C[h.id];
      whId =
        c && c.t === 'knob' && !c.fix && !NEEDPULL.test(c.id) && Math.max(c.w, c.h) / pxmm(c.p) >= 12 ? c.id : null;
      whQ = 0;
    }
    if (!whId) return false;
    whQ -= e.deltaMode ? e.deltaY * 33 : e.deltaY;
    // 마우스 휠 한 칸은 보통 100. 살살 미는 트랙패드는 모아서 한 칸
    if (Math.abs(whQ) < 60 || t - whN < 70) return true;
    const c = C[whId],
      n = Math.sign(whQ) * (c.wheel ? -1 : 1);
    whQ = 0;
    whN = t;
    view.mine = st.step;
    if (/^rfq/.test(whId)) turnRF(whId[3], e.shiftKey ? 1 : 0, n);
    else {
      const v = clampv(V(whId) + n, 0, topOf(c));
      if (v !== V(whId)) setV(whId, v);
    }
    return true;
  }
  // 마우스를 올리면 잡을 수 있는지 커서로 알린다
  let hovT = 0;
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || performance.now() - hovT < 70) return;
    hovT = performance.now();
    if (view.mode === 'ext' || view.mode === 'cab') return (cv.style.cursor = '');
    const h = hit(e),
      c = h && !h.near && h.id && C[h.id];
    cv.style.cursor = !c || c.fix ? '' : c.t === 'knob' || c.t === 'tog' || c.t === 'lev' ? 'ns-resize' : 'pointer';
  });
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (wheelDial(e)) return;
      catchFly();
      view.mine = st.step;
      glide.on = 0;
      zoom(Math.exp(e.deltaY * 0.0012), [e.clientX, e.clientY]);
    },
    { passive: false },
  );
  // Esc: 어디를 보고 있든 앉아 있던 좌석으로 돌아간다. 창이 떠 있으면 그 창만 닫힌다
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('dlg').open || $('ask').open || hold || e.isComposing) return;
    if (!$('scr').hidden) return scrMenu(false);
    if (mem.imm) return immerse(false);
    if (!$('vl').hidden) {
      vMenu(false);
      $('vt').focus();
      return;
    }
    st.panel = null;
    goOut();
    if (st.sel) {
      st.sel = null;
      paintRings();
    }
    if (st.tab !== 'find') render();
  });
  document.addEventListener('keydown', (e) => {
    if (/^p$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA/.test(e.target.tagName))
      pause();
  });
  cv.addEventListener('keydown', (e) => {
    const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (a) {
      e.preventDefault();
      if (view.mode === 'look') {
        view.yaw = clampv(view.yaw - a[0] * 6, -120, 120);
        view.pitch = clampv(view.pitch - a[1] * 6, -72, 70);
      } else if (away()) pan(-a[0] * 30, -a[1] * 30);
      else {
        const p = P[view.p];
        view.x = clampv(view.x + a[0] * 20, 0, p.w);
        view.y = clampv(view.y + a[1] * 20, 0, p.h);
      }
      need = true;
    }
    if (e.key === '+' || e.key === '=') zoom(0.88);
    if (e.key === '-') zoom(1.13);
  });
  function hit(e) {
    if (away()) return null;
    const r = cv.getBoundingClientRect();
    ray.setFromCamera(
      { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 },
      cam3,
    );
    // 앉아 있거나 패널 앞에 있을 때 의자는 걸리지 않는다
    const h = ray
      .intersectObjects(pickables, false)
      .find(({ object: { userData: u } }) => !u.seat || (view.mode === 'look' && !view.lean && view.out !== u.seat));
    if (!h) return null;
    if (h.object.userData.seat) return { seat: h.object.userData.seat };
    if (h.object.userData.ctl)
      return {
        side: h.object.userData.side,
        id: h.object.userData.ctl,
        p: C[h.object.userData.ctl].p,
        x: C[h.object.userData.ctl].x,
        y: C[h.object.userData.ctl].y,
      };
    const p = P[h.object.userData.panel],
      q = PW[p.id].grp.worldToLocal(h.point.clone()),
      x = q.x * 1000 + p.w / 2,
      y = p.h / 2 - q.y * 1000;
    let best = null,
      bd = view.mode === 'panel' ? clampv(view.d * 9, 2.5, 9) : 3; // 손가락 오차 허용
    for (const c of p.cs) {
      const d = Math.hypot(Math.max(0, Math.abs(x - c.x) - c.w / 2), Math.max(0, Math.abs(y - c.y) - c.h / 2));
      if (d < bd) {
        bd = d;
        best = c.id;
        if (!d) break;
      }
    }
    // 멀리서 볼 때는 지금 할 장치만 손가락 너비만큼 넉넉하게 잡아 준다
    const s = cur();
    if (bd && s && view.mode === 'look') {
      let r = pxmm(p.id) * 20;
      for (const c of targets(s).map((i) => C[i])) {
        const d =
          c.p === p.id
            ? Math.hypot(Math.max(0, Math.abs(x - c.x) - c.w / 2), Math.max(0, Math.abs(y - c.y) - c.h / 2))
            : 1e9;
        if (d < r) {
          r = d;
          best = c.id;
          bd = 0;
        }
      }
    }
    return { p: p.id, x, y, id: best, near: view.mode === 'look' && bd > 0 };
  }
  // 누른 자리가 다이얼 가운데에서 왼쪽이면 -1, 오른쪽이면 1
  function offSide(e, c) {
    const r = cv.getBoundingClientRect(),
      p = P[c.p];
    pt.set((c.x - p.w / 2) / 1000, (p.h / 2 - c.y) / 1000, 0.01);
    PW[c.p].grp.localToWorld(pt).project(cam3);
    return e.clientX < r.x + ((pt.x + 1) / 2) * r.width ? -1 : 1;
  }
  function tap(e) {
    const h = hit(e);
    if (!h) return zoomed() ? sit(mem.seat) : undefined; // 당겨 본 채 패널 밖을 누르면 좌석으로
    if (h.seat) return sit(h.seat);
    const s = cur(),
      id = h.near ? null : h.id;
    if (id && sim.pause) {
      // 멈춰 있을 때는 움직이지 않고 설명만 보여 준다
      if (s) st.last = [id, null, st.step, 1];
      else select(id);
      halted();
      return render();
    }
    if (id && s && targets(s).includes(id)) {
      st.sel = null;
      if (!done(s)) return stepDo(id, h.side);
      st.last = [id, null, st.step, 1];
      paintRings();
      return render();
    }
    if (id) {
      // 장치를 누르면 바로 움직이고, 설명도 함께 보여 준다
      if (st.tab === 'find') setTab('free');
      st.panel = h.p;
      act(id, C[id].t === 'knob' ? offSide(e, C[id]) : h.side);
      if (!s) select(id);
      return;
    }
    // 빈 곳을 누르면 그쪽으로 확대하고, 확대한 패널의 빈 곳을 다시 누르면 좌석으로 돌아간다
    const p = P[h.p];
    if (view.mode === 'look' || h.p !== view.p || view.d > 0.5) {
      st.panel = h.p;
      view.mine = st.step;
      goRect(h.p, h.x, h.y, Math.min(p.w, 330), Math.min(p.h, 250));
    } else {
      // 작은 장치를 누르려다 빗나간 것은 돌아가지 않는다
      const gap = (c) =>
        Math.hypot(Math.max(0, Math.abs(h.x - c.x) - c.w / 2), Math.max(0, Math.abs(h.y - c.y) - c.h / 2));
      if (p.cs.every((c) => gap(c) > pxmm(p.id) * 16)) sit(mem.seat);
    }
    if (st.sel) {
      st.sel = null;
      render();
      paintRings();
    }
  }
  function sit(n) {
    st.panel = null;
    view.mine = st.step;
    goOut(n);
    if (st.tab === 'free') {
      st.sel = null;
      paintRings();
      render();
    }
  }
  /* ── 실행 ── */
  function size() {
    const r = $('view').getBoundingClientRect();
    if (!r.width || !r.height) return;
    wh[0] = r.width;
    wh[1] = r.height;
    gl.setSize(r.width, r.height, false);
    cam3.aspect = r.width / r.height;
    need = true;
  }
  let last = 0,
    acc = 0,
    rt = 0,
    live = false,
    slow = 0.02,
    slowN = 0,
    upN = 0;
  /* ── 화질 ── 고른 단계를 그대로 쓰고, 자동이면 몇 장을 그려 걸린 시간으로 고른다 */
  function quality() {
    slowN = upN = 0;
    slow = 0.02;
    if (mem.q !== 'auto' && QLT[mem.q]) {
      setQuality(mem.q);
      return size();
    }
    setQuality('mid');
    size();
    const g = gl.getContext(),
      px = new Uint8Array(4),
      T = [];
    cam3.updateProjectionMatrix();
    cam3.updateMatrixWorld();
    for (let i = 0; i < 8; i++) {
      const t = performance.now();
      renderWorld();
      cabinSun();
      gl.render(scene, cam3);
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); // 그리기가 끝날 때까지 기다린다
      if (i > 2) T.push(performance.now() - t);
    }
    const ms = T.sort((a, b) => a - b)[2];
    if (ms < 5) setQuality('high');
    else if (ms > 24) setQuality('low');
    size();
  }
  /* 자동에서 그리는 동안 느리면 화질 단계를 내리고, 가장 낮은 단계에서도 느리면 해상도를 낮춘다.
     오래 매끄러우면 해상도를 한 번만 되올린다 */
  function pace(dt) {
    if (mem.q !== 'auto' && QN !== 'low') return;
    slow = slow * 0.96 + Math.min(0.1, dt) * 0.04;
    slowN++;
    const r = gl.getPixelRatio();
    if (slowN > 60 && slow > 0.03) {
      if (mem.q === 'auto' && QN !== 'low') {
        setQuality(QN === 'high' ? 'mid' : 'low');
        st.tab === 'free' && render();
      } else if (r > 0.9) gl.setPixelRatio(Math.max(0.85, r * 0.8));
      else return;
    } else if (slowN > 900 && slow < 0.019 && !upN && r < Math.min(devicePixelRatio || 1, QLT[QN].pr) - 0.01) {
      upN = 1;
      gl.setPixelRatio(Math.min(devicePixelRatio || 1, QLT[QN].pr, r * 1.25));
    } else return;
    size();
    slowN = 0;
    slow = 0.02;
  }
  /* ── 몸으로 느끼는 움직임 ──
     그리기 직전에 카메라에만 더하고 저장된 시점(view)은 그대로 둔다. y 위아래, z 앞뒤(m), p 끄덕임, r 기울임(라디안) */
  const shk = {
    on: 0,
    y: 0,
    z: 0,
    p: 0,
    r: 0,
    g: 0,
    a: 0,
    d: 0,
    alt: 0,
    hit: 9,
    amp: 0,
    pos: v3(0, 0, 0),
    q: new X3.Quaternion(),
  };
  const shE = new X3.Euler(),
    shQ = new X3.Quaternion(),
    shV = v3(0, 0, 0);
  function unshake() {
    if (!shk.on) return;
    cam3.position.copy(shk.pos);
    cam3.quaternion.copy(shk.q);
    shk.on = 0;
  }
  /* 이음매(7.5m)마다 얼마나 튀는가(0~1). 대부분은 매끈하고, 다섯 칸(37.5m)에 하나만 자리와 세기를 바꿔 가며 튄다.
     소리와 덜컹임이 같은 값을 쓴다 */
  const rnd1 = (n) => {
    const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const jolt = (n) => {
    const g = Math.floor(n / 5);
    return n - g * 5 === Math.floor(rnd1(g) * 4) ? 0.4 + 0.6 * rnd1(g + 0.5) : 0;
  };
  /* 구른 거리와 이음매 소리. 흔들림을 꺼도 소리는 난다 */
  function roll(dt) {
    const f = S.fl,
      gs = f.gs || 0;
    if (sim.pause || f.stop || f.wait || !(dt > 0) || f.alt > 0) return;
    const a = shk.d,
      b = (shk.d += gs * dt);
    if (sim.ff || away() || gs < 1.5) return;
    // 앞바퀴, 그리고 12.6m 뒤의 주바퀴
    [0, 12.6].forEach((o, main) => {
      const n = Math.floor((b - o) / 7.5);
      if (n !== Math.floor((a - o) / 7.5) && jolt(n)) SND.joint(gs, main, jolt(n));
    });
  }
  function shake(dt) {
    const f = S.fl,
      k = shk;
    k.on = 0;
    if (!mem.mv || away() || sim.ff) return ((k.g = f.gs || 0), (k.alt = f.alt || 0), (k.a = 0), (k.hit = 9));
    const gs = f.gs || 0,
      gnd = !(f.alt > 0);
    if (!sim.pause && dt > 0) {
      // 쏠림: 속도가 변하는 만큼. 자리가 갑자기 바뀐 것(절차 시작)은 거른다
      let a = (gs - k.g) / dt;
      if (Math.abs(a) > 40) a = 0;
      a = clampv(a, -4, 4) * (gnd ? 1 : 0.4);
      k.a += (a - k.a) * Math.min(1, dt * 2.5);
      if (k.alt > 0 && gnd && gs > 30) ((k.hit = 0), (k.amp = clampv((f.td || 150) / 200, 0.5, 1.4)));
      k.hit += dt;
      k.g = gs;
      k.alt = f.alt || 0;
      // 이음매(7.5m)를 밟을 때의 덜컹임은 느릴 때, 빨라지면 잔떨림으로 바뀐다
      const v = Math.min(1, gs / 65),
        on = gnd ? Math.min(1, gs / 4) : 0,
        sm = ((k.d / 7.5) % 1) * 7.5,
        jt = Math.exp(-sm * 1.3) * Math.sin(sm * 3.2) * (1 - v) * 0.0011 * Math.max(0.2, jolt(Math.floor(k.d / 7.5))),
        t = clk() / 1000,
        nz = (Math.sin(t * 61) + Math.sin(t * 43.7 + 1) + Math.sin(t * 27.1 + 2)) / 3,
        ht = k.hit < 1.5 ? Math.exp(-k.hit * 4.5) * Math.sin(k.hit * 17) * k.amp : 0;
      k.y = on * (jt + nz * v * 0.0011) - ht * 0.011;
      k.r = on * v * Math.sin(t * 19.3) * 0.0007;
      k.p = k.a * 0.0022 + on * nz * v * 0.0005 - ht * 0.009;
      k.z = k.a * 0.0035;
    }
    // 패널에 바짝 붙었을 때는 글자를 읽고 누를 수 있게 줄인다
    const s = view.mode === 'panel' ? 0.3 : 1;
    if (Math.abs(k.y) + Math.abs(k.z) + Math.abs(k.p) + Math.abs(k.r) < 2e-5) return;
    k.pos.copy(cam3.position);
    k.q.copy(cam3.quaternion);
    k.on = 1;
    cam3.position.add(shV.set(0, k.y * s, k.z * s));
    cam3.quaternion.premultiply(shQ.setFromEuler(shE.set(k.p * s, 0, k.r * s)));
    if (!sim.pause) need = true;
  }
  let ambT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    acc += dt;
    rt += dt;
    // 움직이는 동안은 화면마다 계산해야 바깥이 부드럽게 흐른다
    const mvg = !sim.pause && (S.fl.gm || (S.fl.on && (S.fl.run || S.fl.ph) && !S.fl.stop));
    runLaters();
    if (sim.pause) acc = 0;
    if (acc > (mvg ? 0.01 : 0.066)) {
      let b = false;
      duT += acc;
      if (sim.ff) b = ffRun(acc);
      else for (let a = acc; a > 0; a -= 0.025) b = step(Math.min(0.025, a)) || b;
      acc = 0;
      if (mvg && !S.fl.wait) need = true;
      if (duT > (b || live ? 0.12 : 1)) {
        paintDU();
        duT = 0;
      }
      live = b;
    }
    if (rt > 0.25) {
      rt = 0;
      if (!sim.pause) {
        SND.ext = view.mode === 'ext';
        SND.tick();
        flush();
        procTick();
      }
      if (live || cur()) {
        repaint();
        render();
        paintRings();
      }
    }
    if (!sim.pause && W.ready) {
      if (bridge()) need = true;
      // 서 있을 때도 바깥의 차와 새가 움직인다. 밖이 보이는 시점에서만, 조금 느린 박자로 그린다
      ambT += dt;
      if (ambT > (away() ? 0.015 : 0.045) && view.mode !== 'panel' && !calm) {
        ambT = 0;
        need = true;
      }
    }
    glideStep(dt);
    stepMovers(dt);
    stepPress(dt);
    if (!sim.pause) wipeStep(dt);
    if (!sim.pause && surfStep(dt)) {
      ['rudL', 'rudR', 'toeL', 'toeR', 'stickL', 'stickR', 'tillerL'].forEach((k) => movers[k]());
      rudUI();
      need = true;
      if (duT > 0.1) {
        if (S.rtm || rtWas) repaint();
        rtWas = S.rtm;
        paintDU();
        duT = 0;
      }
    }
    const p = pose(view);
    if (fly) {
      fly.t += dt * 1000;
      const k = Math.min(1, fly.t / fly.ms),
        e = k * k * k * (k * (k * 6 - 15) + 10);
      cam3.position.lerpVectors(fly.a.pos, p.pos, e);
      cam3.quaternion.slerpQuaternions(fly.a.q, p.q, e);
      cam3.fov = fly.a.fov + (p.fov - fly.a.fov) * e;
      need = true;
      if (k >= 1) fly = null;
    } else {
      cam3.position.copy(p.pos);
      cam3.quaternion.copy(p.q);
      cam3.fov = p.fov;
    }
    if (rings.some((r) => r.userData.pulse) && !calm) {
      ringT.value = t / 1000;
      need = true;
    }
    roll(dt);
    shake(dt);
    if (need && !document.hidden) pace(dt);
    if (need) {
      cam3.updateProjectionMatrix();
      cam3.updateMatrixWorld();
      if (view.mode === 'ext') renderWorld('ext');
      else {
        renderWorld();
        cabinSun();
        gl.render(scene, cam3);
      }
      camK = away() ? view.mode : 'ck';
      placeTags();
      placeAims();
      need = false;
    }
  }
  /* 로딩 화면. 3D를 못 켜면 설명 카드를 쓸 수 있게 3D 자리로 옮긴다 */
  function loadFail(m) {
    $('loadt').textContent = m;
    $('load').classList.add('inview', 'stop');
    $('view').append($('load'));
  }
  const loadBar = (k) => ($('loadb').style.transform = `scaleX(${k})`);
  function loadDone() {
    loadBar(1);
    $('load').classList.add('out');
    setTimeout(() => $('load').remove(), 700);
  }
  async function boot() {
    resetSim();
    Object.assign(SND, { on: mem.on, vol: mem.vol, voice: mem.voice });
    $('snd').textContent = mem.on ? '소리 켜짐' : '소리 꺼짐';
    render();
    const say = (m, k) => {
      $('loadt').textContent = m;
      loadBar(k);
      return new Promise((r) => setTimeout(r, 60));
    };
    if (!window.THREE) {
      loadFail('3D 도구를 내려받지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요.');
      return;
    }
    try {
      gl = new X3.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      loadFail('이 브라우저에서는 3D 화면을 켤 수 없습니다. 찾기 탭에서 설명은 읽을 수 있습니다.');
      setTab('find');
      return;
    }
    gl.autoClear = false;
    await say('글자체를 불러오는 중', 0.25);
    await Promise.race([
      Promise.all(
        ['700 20px B612', '400 20px "B612 Mono"', '700 20px "B612 Mono"']
          .map((f) => document.fonts.load(f))
          .concat(document.fonts.load('700 20px "IBM Plex Sans KR"', '예비 냉각')),
      ),
      new Promise((r) => setTimeout(r, 4000)),
    ]).catch(() => {});
    await say(`버튼과 화면 ${Object.keys(C).length}개를 만드는 중`, 0.62);
    buildScene();
    await say('공항을 짓는 중', 0.86);
    buildWorld();
    setTime(mem.tod);
    setProc(proc); // 밤이면 시동 순서가 다르다
    repaint(true);
    paintDU(1);
    size();
    new ResizeObserver(size).observe($('view'));
    const p = pose(view);
    cam3.position.copy(p.pos);
    cam3.quaternion.copy(p.q);
    cam3.fov = p.fov;
    await say('화질을 맞추는 중', 0.96);
    quality();
    domeTip();
    fold(mem.fold);
    screenUI();
    peek();
    if (mem.imm) toast('몰입 모드입니다. 화면을 건드리면 ‘몰입 끝내기’가 나옵니다.');
    goLook();
    fly = null;
    paintRings();
    requestAnimationFrame((t) => {
      last = t;
      frame(t);
      loadDone();
    });
    window.__t = {
      st,
      view,
      goRect,
      goPanel,
      goCtl,
      goLook,
      gotoStep,
      kick,
      rudCmd,
      select,
      setTab,
      pause,
      fold,
      goAt,
      sit,
      aims,
      hot,
      stepDo,
      prep,
      startProc,
      goOut,
      goExt,
      skip,
      procTick,
      traf,
      mem,
      shk,
      quality,
    };
  }
  boot().catch((e) => {
    console.error(e);
    loadFail('조종석을 만드는 중에 문제가 생겼습니다. 새로 고쳐 주세요.');
  });
}
