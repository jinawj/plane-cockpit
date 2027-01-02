/* 조종석 뒤쪽과 좌석: 좌석, 옆 콘솔, 창틀, 보조 의자, 차단기 벽, 문, 비상 장비.
   공개된 조종석 사진에서 각도를 재어 배치와 비율을 맞췄다. 사진 자체는 쓰지 않았다. 단위는 m */
const RC = {
  blue: '#58788a', // 내장판
  pale: '#7f9fb0', // 창틀
  navy: '#222c3b', // 아래쪽 벽과 틀
  ink: '#10151c', // 오목한 곳
};
/* 벽 하나를 평면처럼 다루는 묶음. x는 보는 사람의 오른쪽, y는 위, z는 방 안쪽 */
function wallG(o, U, V) {
  const g = new X3.Group(),
    u = v3(...U).normalize(),
    v = v3(...V).normalize();
  g.position.set(...o);
  g.quaternion.setFromRotationMatrix(new X3.Matrix4().makeBasis(u, v, v3(0, 0, 0).crossVectors(u, v)));
  return g;
}
/* 구운 빛이 번지도록 평평한 면을 잘게 쪼갠다 */
function finer(geo, L = 0.1) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    p = g.attributes.position.array,
    Q = [],
    out = [];
  for (let i = 0; i < p.length; i += 9) Q.push([0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2]]));
  while (Q.length) {
    const t = Q.pop(),
      d = [0, 1, 2].map((i) => Math.hypot(...[0, 1, 2].map((k) => t[i][k] - t[(i + 1) % 3][k]))),
      i = d.indexOf(Math.max(...d));
    if (d[i] <= L) {
      out.push(...t.flat());
      continue;
    }
    const a = t[i],
      b = t[(i + 1) % 3],
      c = t[(i + 2) % 3],
      m = a.map((e, k) => (e + b[k]) / 2);
    Q.push([a, m, c], [m, b, c]);
  }
  const r = new X3.BufferGeometry();
  r.setAttribute('position', new X3.Float32BufferAttribute(out, 3));
  r.computeVertexNormals();
  const uv = [];
  for (let i = 0; i < out.length; i += 3) uv.push(out[i], out[i + 1]);
  r.setAttribute('uv', new X3.Float32BufferAttribute(uv, 2));
  return r;
}
/* 둥근 네모. c가 있으면 모서리를 비스듬히 깎는다 */
function rrect(S0, x, y, w, h, r, c) {
  const a = w / 2,
    b = h / 2,
    k = c || r;
  const P0 = [
    [a, -b + k, a, b - k, a, b],
    [a - k, b, -a + k, b, -a, b],
    [-a, b - k, -a, -b + k, -a, -b],
    [-a + k, -b, a - k, -b, a, -b],
  ];
  S0.moveTo(x + P0[0][0], y + P0[0][1]);
  P0.forEach((p, i) => {
    const n = P0[(i + 1) % 4];
    S0.lineTo(x + p[2], y + p[3]);
    if (c) S0.lineTo(x + n[0], y + n[1]);
    else S0.quadraticCurveTo(x + p[4], y + p[5], x + n[0], y + n[1]);
  });
  return S0;
}
/* 구멍이 뚫린 판. 구멍마다 테두리와 오목한 상자를 만든다. h: [가운데 x, y, 너비, 높이, 깊이, 반지름, 재질] */
function slab(g, W, H, m, holes = [], x0 = 0, y0 = 0) {
  const s = new X3.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x0 + W, y0);
  s.lineTo(x0 + W, y0 + H);
  s.lineTo(x0, y0 + H);
  for (const [x, y, w, h, d, r = 0.015, mi] of holes) {
    s.holes.push(rrect(new X3.Path(), x, y, w, h, r));
    const e = rrect(new X3.Shape(), x, y, w, h, r),
      L = e.getPoints(5),
      pos = [];
    L.forEach((a, i) => {
      const b = L[(i + 1) % L.length];
      if (a.distanceTo(b) < 1e-5) return;
      pos.push(a.x, a.y, 0, b.x, b.y, -d, b.x, b.y, 0, a.x, a.y, 0, a.x, a.y, -d, b.x, b.y, -d);
    });
    const side = new X3.BufferGeometry();
    side.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
    const mm = mi || RM.ink;
    g.add(mesh(finer(side), mm), mesh(finer(new X3.ShapeGeometry(e)), mm, 0, 0, -d), lip(x, y, w, h, r, m));
  }
  g.add(mesh(finer(new X3.ShapeGeometry(s, 5)), m));
}
/* 구멍 둘레의 도톰한 테두리 */
function lip(x, y, w, h, r, m, t = 0.008, z = 0.003) {
  const s = rrect(new X3.Shape(), 0, 0, w + t * 2, h + t * 2, r + t);
  s.holes.push(rrect(new X3.Path(), 0, 0, w, h, r));
  return mesh(
    new X3.ExtrudeGeometry(s, {
      depth: z,
      bevelSize: 0.002,
      bevelThickness: 0.002,
      bevelSegments: 2,
      curveSegments: 5,
    }),
    m,
    x,
    y,
    0,
  );
}
/* 속이 찬 쿠션: 모서리까지 둥글게 부푼 덩어리. e가 1에 가까울수록 공, 작을수록 상자 */
function pad3(w, h, d, e, m, x, y, z, rx = 0) {
  const g = new X3.SphereGeometry(1, 36, 24),
    p = g.attributes.position,
    uv = g.attributes.uv,
    f = (q) => Math.sign(q) * Math.abs(q) ** e;
  for (let i = 0; i < p.count; i++) {
    const th = Math.asin(Math.max(-1, Math.min(1, p.getY(i)))),
      ph = Math.atan2(p.getZ(i), p.getX(i)),
      c = f(Math.cos(th)),
      a = [(c * f(Math.cos(ph)) * w) / 2, (f(Math.sin(th)) * h) / 2, (c * f(Math.sin(ph)) * d) / 2];
    p.setXYZ(i, ...a);
    uv.setXY(i, a[0] / 0.07, (a[1] + a[2]) / 0.07);
  }
  g.computeVertexNormals();
  // 공의 이음매에서 법선이 갈라지지 않게 맞춘다
  const n = g.attributes.normal;
  for (let j = 0; j <= 24; j++) {
    const a = j * 37,
      b = a + 36,
      v = v3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  const o = mesh(g, m, x, y, z);
  o.rotation.x = rx;
  return o;
}
const tubeM = (pts, r, m, n = 8) =>
  mesh(new X3.TubeGeometry(new X3.CatmullRomCurve3(pts.map((p) => v3(...p))), pts.length * 8, r, n), m);
/* 꼬인 전화선 */
function coil(a, b, sag, m, turns = 22) {
  const P0 = [];
  for (let i = 0; i <= turns * 8; i++) {
    const t = i / (turns * 8),
      w = t * turns * Math.PI * 2;
    P0.push([
      a[0] + (b[0] - a[0]) * t + Math.cos(w) * 0.008,
      a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag,
      a[2] + (b[2] - a[2]) * t + Math.sin(w) * 0.008,
    ]);
  }
  return mesh(new X3.TubeGeometry(new X3.CatmullRomCurve3(P0.map((p) => v3(...p))), P0.length * 2, 0.0024, 5), m);
}
const tag = (w, h, t, x, y, z = 0.004, bg = '#b3221b', fg = '#ffffff') => {
  const o = plate(w, h, t, bg, fg);
  o.position.set(x, y, z);
  return o;
};
let RM = {};
function rearMats() {
  const two = (c, e, r = 0.92) => {
      const m = Mt(c, r, 0, e);
      m.side = X3.DoubleSide;
      return m;
    },
    noise = (g, n, A) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = A[i % A.length];
        g.fillRect((i * 37) % 64, (i * 53 + ((i * i) % 11)) % 64, 2, 1);
      }
    };
  RM = {
    blue: two(RC.blue, 0.34, 0.85),
    pale: two(RC.pale, 0.34, 0.75),
    navy: two(RC.navy, 0.4, 0.8),
    ink: two(RC.ink, 0.3),
    lea: Mt('#181d24', 0.5, 0.05, 0.3),
    shell: Mt('#252c36', 0.5, 0.1, 0.34),
    belt: Mt('#1c2024', 0.9, 0, 0.35),
    grey: Mt('#868f95', 0.85),
    lite: new X3.MeshStandardMaterial({
      color: '#e9eef0',
      emissive: '#f4f8fa',
      emissiveIntensity: 0.55,
      roughness: 0.5,
    }),
    // 남색 바탕에 하늘색 점선
    cloth: Tx(
      pattern(64, 64, (g) => {
        g.fillStyle = '#26395c';
        g.fillRect(0, 0, 64, 64);
        noise(g, 500, ['#1d2d4b', '#30466c', '#22335a']);
        g.fillStyle = '#6fb4d6';
        for (let x = 8; x < 64; x += 32) for (let y = 0; y < 64; y += 8) g.fillRect(x, y, 2, 5);
      }),
      0.95,
      0.36,
    ),
    soft: Tx(
      pattern(64, 64, (g) => {
        g.fillStyle = '#7697a8';
        g.fillRect(0, 0, 64, 64);
        noise(g, 900, ['#6a8b9c', '#86a7b7', '#7192a4']);
      }),
      1,
      0.34,
    ),
    perf: Tx(
      pattern(
        32,
        32,
        (c) => {
          c.fillStyle = '#77868e';
          c.fillRect(0, 0, 32, 32);
          c.fillStyle = '#15191d';
          for (const [x, y] of [
            [8, 8],
            [24, 24],
          ]) {
            c.beginPath();
            c.arc(x, y, 6, 0, 7);
            c.fill();
          }
        },
        18,
        18,
      ),
      0.7,
      0.3,
    ),
    carpet: Tx(
      pattern(
        64,
        64,
        (g) => {
          g.fillStyle = '#2c3a63';
          g.fillRect(0, 0, 64, 64);
          noise(g, 1300, ['#1f2a4a', '#3d4d7c', '#26335a', '#4a5b8c', '#1b2440']);
          g.fillStyle = 'rgba(12,17,38,.5)';
          for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 2);
        },
        22,
        26,
      ),
      1,
      0.34,
    ),
  };
  RM.lite.userData.e0 = 0.55;
  glow.push(RM.lite);
}
/* 만든 것을 장치 id에 묶는다. 누르면 설명이 나온다 */
function putG(g, id) {
  bake(g);
  if (id)
    g.children.forEach((m) => {
      m.userData.ctl = id;
      pickables.push(m);
    });
  scene.add(g);
  return g;
}
/* 창틀: 네 꼭짓점 사이를 막고 모서리가 둥근 구멍을 낸다 */
function winFrame(q, m, inset, cut, fit) {
  const P0 = q.map((e) => v3(...e)),
    U = (P0[0].distanceTo(P0[1]) + P0[3].distanceTo(P0[2])) / 2,
    Vv = (P0[0].distanceTo(P0[3]) + P0[1].distanceTo(P0[2])) / 2,
    N = v3(0, 0, 0).crossVectors(P0[2].clone().sub(P0[0]), P0[3].clone().sub(P0[1])).normalize(),
    c = P0[0].clone().add(P0[2]).multiplyScalar(0.5);
  const flip = N.dot(v3(0, 1.3, 0).sub(c)) < 0;
  if (flip) N.negate();
  const s = new X3.Shape();
  s.moveTo(0, 0);
  s.lineTo(U, 0);
  s.lineTo(U, Vv);
  s.lineTo(0, Vv);
  s.holes.push(rrect(new X3.Path(), U / 2, Vv / 2, U - inset * 2, Vv - inset * 2, cut * 1.15));
  const g = new X3.ExtrudeGeometry(s, { depth: 0.018, bevelSize: 0.01, bevelThickness: 0.008, bevelSegments: 3 }),
    f = finer(g, 0.12),
    p = f.attributes.position,
    A = v3(0, 0, 0),
    B = v3(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / U,
      v = p.getY(i) / Vv;
    A.copy(P0[0]).lerp(P0[1], u);
    B.copy(P0[3]).lerp(P0[2], u);
    A.lerp(B, v).addScaledVector(N, p.getZ(i) - 0.006);
    fit && fit(A);
    p.setXYZ(i, A.x, A.y, A.z);
  }
  // 뒤집힌 쪽은 삼각형 도는 방향도 뒤집는다
  if (flip)
    for (let i = 0; i < p.count; i += 3) {
      const a = [p.getX(i), p.getY(i), p.getZ(i)];
      p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
      p.setXYZ(i + 1, ...a);
    }
  f.computeVertexNormals();
  scene.add(mesh(f, m));
}
/* 모서리를 둥글린 다각형 */
function rpoly(S0, pts, r) {
  const n = pts.length,
    to = (a, b, d) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        k = Math.min(0.5, d / l);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    };
  pts.forEach((p, i) => {
    const R = p[2] ?? r,
      a = to(p, pts[(i + n - 1) % n], R),
      b = to(p, pts[(i + 1) % n], R);
    i ? S0.lineTo(...a) : S0.moveTo(...a);
    S0.quadraticCurveTo(p[0], p[1], ...b);
  });
  S0.closePath();
  return S0;
}
/* 삼각형을 가로세로 격자선(X, Y)에서 자른다. 휘는 면을 길쭉한 삼각형으로 두면 음영이 깃털처럼 번진다 */
function gridded(geo, X, Y) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    names = ['position', 'normal'],
    src = names.map((n) => g.attributes[n].array),
    out = [[], []],
    // 볼록 다각형 L을 축 k의 선 c에서 둘로 나눈다
    cut = (L, k, c) => {
      const a = [],
        b = [];
      L.forEach((p, i) => {
        const n = L[(i + 1) % L.length],
          d = p[k] - c,
          e = n[k] - c;
        if (d <= 0) a.push(p);
        if (d >= 0) b.push(p);
        if (d * e < 0) {
          // 어느 쪽에서 재도 같은 점이 나오게 늘 작은 쪽에서 잰다
          const [s, t, w] = d < 0 ? [p, n, d / (d - e)] : [n, p, e / (e - d)],
            m = s.map((v, j) => v + (t[j] - v) * w);
          m[k] = c;
          a.push(m);
          b.push(m);
        }
      });
      return [a, b];
    },
    slabs = (L, k, C) => {
      const R = [];
      for (const c of C) {
        const v = L.map((p) => p[k]);
        if (c <= Math.min(...v) + 1e-6) continue;
        if (c >= Math.max(...v) - 1e-6) break;
        const [a, b] = cut(L, k, c);
        R.push(a);
        L = b;
      }
      R.push(L);
      return R;
    };
  for (let i = 0; i < src[0].length; i += 9) {
    const T = [0, 3, 6].map((k) => src.flatMap((a) => [a[i + k], a[i + k + 1], a[i + k + 2]]));
    for (const s of slabs(T, 0, X))
      for (const p of slabs(s, 1, Y))
        for (let j = 1; j < p.length - 1; j++)
          for (const v of [p[0], p[j], p[j + 1]]) {
            out[0].push(v[0], v[1], v[2]);
            out[1].push(v[3], v[4], v[5]);
          }
  }
  const o = new X3.BufferGeometry();
  names.forEach((n, i) => o.setAttribute(n, new X3.Float32BufferAttribute(out[i], 3)));
  return o;
}
/* 여닫는 옆창의 두꺼운 틀. 앞 기둥은 얇고, 기둥 밑에서 창턱이 조종석 안쪽으로 비스듬히 튀어나왔다가
   둥근 모서리를 넘어 아래 벽으로 떨어진다. 은색 판, 걸쇠, 고정 구멍은 창턱 비탈에, 손잡이 홈은 아래 벽에 있다.
   q: -1 기장 쪽, 1 부기장 쪽. 평면 좌표는 x 뒤→앞, t 아래→위(0이 창턱 높이), h 조종석 안쪽(FACE가 겉면).
   치수는 사용자 사진의 카메라 자리를 역산해 사진의 선을 겉면으로 되쏜 어림값이다 */
function sideFrame(q, lo0, lo1, hi1, hi0, M0) {
  const A = [lo0, lo1, hi1, hi0].map((e) => v3(...e)),
    U = (A[0].distanceTo(A[1]) + A[3].distanceTo(A[2])) / 2,
    H = (A[0].distanceTo(A[3]) + A[1].distanceTo(A[2])) / 2,
    N = v3(0, 0, 0).crossVectors(A[2].clone().sub(A[0]), A[3].clone().sub(A[1])).normalize(),
    N0 = v3(0, 0, 0)
      .crossVectors(A[1].clone().sub(A[0]), v3(0, 1, 0))
      .normalize(),
    FACE = 0.05,
    ease = (e) => ((e = Math.max(0, Math.min(1, e))), e * e * (3 - 2 * e)),
    // 0과 v 가운데 큰 값. 바뀌는 자리를 폭 e로 둥글린다(딱 꺾으면 음영이 톱니처럼 보인다)
    soft = (v, e) => (v > e * 20 ? v : e * Math.log(1 + Math.exp(v / e))),
    // 창턱 비탈이 아래 벽으로 꺾이는 높이. 앞으로 갈수록 올라간다
    crease = (x) => -0.03 + 0.11 * ease((x - U + 0.4) / 0.3),
    // 유리 면에서 겉면까지의 거리. 기둥은 앞으로 갈수록 살짝 안쪽으로 나오고, 창턱 아래는 15cm 튀어나온다
    depth = (x, t) => {
      const w = ease((x - U + 0.22) / 0.11),
        top = 0.1 + 0.11 * w,
        F = 0.035 + 0.3 * soft(x - (U - 0.14 - 0.25 * soft(t - 0.1, 0.02)), 0.015),
        e = 0.07 + 0.15 * w;
      let k = soft((top - t) / (top - crease(x)), 0.05);
      k = Math.max(0, Math.min(1, k - soft(k - 1, e)));
      return F + (0.05 + 0.1 * ease(x / 0.3) - F) * (k * (1 - w) + k ** 1.8 * w);
    };
  if (N.x * q > 0) N.negate();
  if (N0.x * q > 0) N0.negate();
  /* 창턱 아래의 앞쪽은 계기판 면보다 조종사 쪽으로 나와 있고, 그 사이를 남색 덩어리가 잇는다.
     사진의 카메라 자리 EYE 쪽으로만 당기므로 사진에서 보이는 윤곽은 그대로다. 얼마나 나왔는지는 사진만으로 알 수 없어 어림했다 */
  const EYE = v3(q * 0.235, 1.153, 0.8),
    pull = (x, t) => 0.085 * ease((x - U + 0.5) / 0.38) * ease((0.1 - t) / 0.17);
  // 창턱 위는 유리 기울기를, 아래는 벽을 따라 곧게 내려간다
  const at = (x, t, h) => {
      const u = x / U,
        p = A[0].clone().lerp(A[1], u),
        d = depth(x, t),
        out = pull(x, t) * Math.max(0, Math.min(1, h / (FACE / 2)));
      if (t > 0) p.lerp(A[3].clone().lerp(A[2], u), t / H);
      else p.y += t;
      const k = ease((0.12 - t) / 0.18);
      // 겉면 쪽 절반은 겉면과 나란하고, 뒤쪽 절반은 유리 면까지 늘어난다(속이 비어 보이지 않게)
      h = h > FACE / 2 ? d + h - FACE : (Math.max(0, h) / (FACE / 2)) * (d - FACE / 2);
      return p.addScaledVector(N.clone().lerp(N0, k).normalize(), h).lerp(EYE, out);
    },
    // 창턱이 휘는 곳만 촘촘하게 쪼갠다
    row = (a, b, d) => [...Array(Math.round((b - a) / d))].map((_, i) => a + i * d),
    GX = [...row(0.05, U - 0.4, 0.05), ...row(U - 0.4, U - 0.28, 0.02), ...row(U - 0.28, U - 0.06, 0.01)],
    GT = [...row(-0.15, -0.05, 0.05), ...row(-0.05, 0.04, 0.015), ...row(0.04, 0.24, 0.01), ...row(0.24, H, 0.05)],
    solid = (sh, z0, z1, m, b = 0.006) => {
      const g = new X3.ExtrudeGeometry(sh, {
          depth: z1 - z0 - b * 2,
          bevelSize: b,
          bevelThickness: b,
          bevelSegments: 3,
          curveSegments: 8,
        }).translate(0, 0, z0 + b),
        f = gridded(g, GX, GT),
        p = f.attributes.position,
        nr = f.attributes.normal,
        e = 0.002;
      for (let i = 0; i < p.count; i++) {
        const P0 = [p.getX(i), p.getY(i), p.getZ(i)],
          w = at(...P0),
          [a, c, d] = [0, 1, 2].map((k) => at(...P0.map((v, j) => v + (j === k ? e : 0))).sub(w)),
          n = v3(0, 0, 0).crossVectors(a, c),
          s = Math.sign(n.dot(d)) || 1;
        // 면이 비탈지면 법선도 함께 눕는다. 이 계산이 없으면 튀어나온 창턱이 납작하게 보인다
        n.multiplyScalar(nr.getZ(i))
          .addScaledVector(v3(0, 0, 0).crossVectors(c, d), nr.getX(i))
          .addScaledVector(v3(0, 0, 0).crossVectors(d, a), nr.getY(i))
          .multiplyScalar(s)
          .normalize();
        p.setXYZ(i, w.x, w.y, w.z);
        nr.setXYZ(i, n.x, n.y, n.z);
      }
      if (q > 0) flip(p, nr);
      const o = mesh(f, m);
      o.userData.sm = 1;
      scene.add(o);
    },
    flip = (...L) => {
      for (const p of L)
        for (let i = 0; i < p.count; i += 3) {
          const a = [p.getX(i), p.getY(i), p.getZ(i)];
          p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
          p.setXYZ(i + 1, ...a);
        }
    },
    poly = (pts, r) => rpoly(new X3.Shape(), pts, r),
    hole = (pts, r) => rpoly(new X3.Path(), pts, r),
    // 꼭짓점을 가운데 쪽으로 d만큼 당긴다
    inset = (pts, d) => {
      const c = [0, 1].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length);
      return pts.map((p) => {
        const l = Math.hypot(p[0] - c[0], p[1] - c[1]);
        return [p[0] + ((c[0] - p[0]) / l) * d, p[1] + ((c[1] - p[1]) / l) * d, ...p.slice(2)];
      });
    },
    // 틀 위의 한 점에 맞춘 묶음. 가로가 앞쪽(기장석에서는 오른쪽)을 본다
    // a: 묶음을 뒤로 눕히는 각도
    spotA = (a, x, t, h, ...L) => {
      const o = new X3.Group(),
        c = at(x, t, h),
        e = 0.008,
        Y = at(x - Math.sin(a) * e, t + Math.cos(a) * e, h).sub(at(x + Math.sin(a) * e, t - Math.cos(a) * e, h)),
        X = at(x - q * Math.cos(a) * e, t - q * Math.sin(a) * e, h)
          .sub(at(x + q * Math.cos(a) * e, t + q * Math.sin(a) * e, h))
          .normalize(),
        Z = v3(0, 0, 0).crossVectors(X, Y.normalize()).normalize();
      Y.crossVectors(Z, X);
      o.quaternion.setFromRotationMatrix(new X3.Matrix4().makeBasis(X, Y, Z));
      o.position.copy(c);
      o.add(...L);
      bake(o);
      scene.add(o);
      return o;
    },
    spot = (...a) => spotA(0, ...a),
    // 앞변: 위에서 아래로 [앞 끝에서 뒤로 잰 거리, 높이]. 뒤의 고무 띠와 기둥 띠도 이 선을 따라간다
    EDGE = [
      [0.128, H + 0.005, 0.004],
      [0.1, 0.415, 0.08],
      [0.084, 0.25, 0.06],
      [0.084, 0.15, 0.05],
      [0.1, 0.07, 0.05],
      [0.096, 0.005, 0.03],
      [0.073, -0.062, 0.006],
      [0.115, -0.096, 0.01],
      [0.199, -0.158, 0.008],
    ],
    edge = (d, a = 0, b = EDGE.length) => EDGE.slice(a, b).map(([x, t, r]) => [U - x + d, t, r]),
    pocket = [
      [U - 0.12, -0.052, 0.008],
      [U - 0.158, 0.022, 0.012],
      [U - 0.223, 0.001, 0.03],
      [U - 0.37, -0.045, 0.03],
      [U - 0.47, -0.075, 0.016],
      [U - 0.462, -0.11, 0.016],
      [U - 0.251, -0.101, 0.03],
      [U - 0.176, -0.087, 0.012],
    ],
    body = poly([...edge(0), [0.012, -0.162, 0.01], [0.012, H + 0.005, 0.01]], 0.02);
  body.holes.push(
    hole([
      [0.13, 0.064, 0.05],
      [U - 0.176, 0.108, 0.02],
      [U - 0.15, 0.2, 0.05],
      [U - 0.19, 0.36, 0.05],
      [U - 0.238, H - 0.065, 0.045],
      [0.15, H - 0.085, 0.06],
    ]),
    hole(pocket, 0.03),
  );
  solid(body, 0, FACE, RM.pale, 0.009);
  // 남색 덩어리가 고무 띠 속으로 꽂히는 선(위에서 아래로)
  (M0.lead || (M0.lead = {}))[q] = EDGE.slice(4).map(([x, t]) => at(U - x + 0.016, t, FACE - 0.018).toArray());
  // 앞변을 따라 도는 검은 고무. 글레어실드와 남색 판의 끝이 이 속으로 꽂혀 들어간다
  solid(poly([...edge(0.026, 3), ...edge(-0.012, 3).reverse()], 0.01), 0, FACE - 0.005, M0.seal, 0.004);
  solid(poly([...edge(0.05, 0, 4), ...edge(-0.012, 0, 4).reverse()], 0.01), 0, FACE - 0.03, M0.seal, 0.004);
  // 손잡이 홈: 사방이 비스듬히 깎인 쟁반
  {
    const In = [
        [U - 0.168, -0.046],
        [U - 0.182, -0.006],
        [U - 0.232, -0.021],
        [U - 0.37, -0.062],
        [U - 0.452, -0.084],
        [U - 0.45, -0.099],
        [U - 0.252, -0.088],
        [U - 0.196, -0.072],
      ],
      Ho = FACE - 0.007,
      Hi = FACE - 0.034,
      c = [U - 0.3, -0.066],
      out = inset(pocket, -0.006),
      pos = [],
      put = (...L) => L.forEach(([x, t, h]) => pos.push(...at(x, t, h).toArray()));
    In.forEach((a, i) => {
      const j = (i + 1) % In.length,
        [x0, t0] = out[i],
        [x1, t1] = out[j],
        b = In[j];
      // 겉면이 휘어 있어 긴 변을 한 번에 이으면 쟁반이 겉면을 뚫고 나온다. 짧게 나눠 잇는다
      const n = Math.ceil(Math.hypot(x1 - x0, t1 - t0) / 0.015),
        mx = (A, B, e) => A.map((v, k) => v + ((B[k] - v) * e) / n);
      for (let e = 0; e < n; e++) {
        const [o0, o1] = [e, e + 1].map((e) => [...mx([x0, t0], [x1, t1], e), Ho]),
          [i0, i1] = [e, e + 1].map((e) => [...mx(a, b, e), Hi]);
        put(o0, i1, o1, o0, i0, i1, i0, [...c, Hi], i1);
      }
    });
    const g = new X3.BufferGeometry();
    g.setAttribute('position', new X3.Float32BufferAttribute(pos, 3));
    if (q < 0) flip(g.attributes.position);
    g.computeVertexNormals();
    scene.add(mesh(g, M0.tray));
  }
  // 홈을 비스듬히 가로지르는 넓적한 검은 손잡이
  solid(
    poly(
      [
        [U - 0.168, 0.016],
        [U - 0.202, 0.002],
        [U - 0.285, -0.071],
        [U - 0.276, -0.096],
        [U - 0.243, -0.088],
        [U - 0.158, -0.004],
      ],
      0.008,
    ),
    FACE - 0.024,
    FACE + 0.003,
    M0.grip,
    0.006,
  );
  // 창턱의 은색 판: 김 서림을 막는 바람이 나오는 검은 홈과 나사
  {
    const x0 = 0.14,
      x1 = U - 0.19,
      low = (x) => 0.066 - ((U - 0.215 - x) / (U - 0.355)) * 0.042,
      high = (x) => 0.101 - ((U - 0.182 - x) / (U - 0.322)) * 0.04,
      mid = (x, k) => low(x) + (high(x) - low(x)) * k;
    solid(
      poly(
        [
          [x0, low(x0)],
          [x0, high(x0)],
          [x1, high(x1)],
          [U - 0.218, low(U - 0.218)],
        ],
        0.005,
      ),
      FACE - 0.004,
      FACE + 0.0025,
      M0.sil,
      0.001,
    );
    const a = x0 + 0.07,
      b = U - 0.25;
    solid(
      poly(
        [
          [a, mid(a, 0.44)],
          [a, mid(a, 0.72)],
          [b + 0.012, mid(b, 0.76)],
          [b, mid(b, 0.42)],
        ],
        0.003,
      ),
      FACE - 0.002,
      FACE + 0.0045,
      mBlk,
      0.001,
    );
    for (const [x, k] of [
      [U - 0.204, 0.8],
      [U - 0.224, 0.18],
      [x0 + 0.02, 0.8],
      [x0 + 0.02, 0.2],
    ])
      spot(x, mid(x, k), FACE + 0.003, Cy(0.0034, 0.0034, 0.002, mMet, 0, 0, 0, 12).rotateX(Math.PI / 2));
  }
  // 걸쇠: 검은 틈 속에 두 쪽으로 갈라진 판, 옆에는 금속 고리
  spotA(
    0.42,
    U - 0.272,
    0.032,
    FACE,
    tile(0.036, 0.046, 0.003, 0.002, mBlk, 0, 0, 0),
    tile(0.013, 0.038, 0.004, 0.0015, M0.sil, -0.0085, 0, 0.001),
    tile(0.013, 0.038, 0.004, 0.0015, M0.sil, 0.0065, 0, 0.001),
    Cy(0.0022, 0.0022, 0.036, mMet, -q * 0.0165, 0, 0.005, 10),
    tile(0.008, 0.008, 0.006, 0.0015, M0.sil, -q * 0.0165, 0.016, 0.002),
    tile(0.008, 0.008, 0.006, 0.0015, M0.sil, -q * 0.0165, -0.016, 0.002),
  );
  // 기둥의 둥근 마개와 창턱 앞쪽의 고정 구멍
  spot(U - 0.13, 0.296, FACE, Cy(0.0105, 0.0115, 0.004, M0.plug, 0, 0, 0.001, 24).rotateX(Math.PI / 2));
  spot(
    U - 0.139,
    0.08,
    FACE,
    Cy(0.0095, 0.0095, 0.002, mBlk, 0, 0, 0.0015, 20).rotateX(Math.PI / 2),
    mesh(new X3.TorusGeometry(0.0062, 0.0014, 8, 24), M0.brass, 0, -0.001, 0.003),
  );
  postUnit(at, spotA, U, FACE, q, M0);
}
/* 옆창 앞 기둥의 조작판. 실제 사진대로 모서리가 둥근 직사각형 판 한 장이 기둥 겉면에 얹히고,
   노브, 단추, ON/OFF 스위치가 모두 판에 수직으로 서며 판의 변과 나란하다. 좌표는 판 가운데가 원점(m) */
function postUnit(at, spotA, U, FACE, q, M0) {
  const W = 0.072,
    L = 0.138,
    A = 0.2, // 기둥을 따라 뒤로 눕는 각도
    X0 = U - 0.15,
    T0 = 0.41,
    body = M0.unit || (M0.unit = Mt('#5b6c80', 0.5, 0.05, 0.36)),
    rim = M0.unitRim || (M0.unitRim = Mt('#8496aa', 0.35, 0.1, 0.36)),
    paddle = M0.unitKey || (M0.unitKey = Mt('#39414d', 0.4, 0.1, 0.36)),
    ring = (w, h, r, iw, ih, ir, z, d, m) => {
      const sh = rrect(new X3.Shape(), 0, 0, w, h, r);
      sh.holes.push(rrect(new X3.Path(), 0, 0, iw, ih, ir));
      const b = 0.0015,
        g = new X3.ExtrudeGeometry(sh, { depth: d - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 3 });
      return mesh(g, m, 0, 0, z + b);
    },
    // 그림을 입힌 납작한 면. 판과 같은 밝기로 빛나 색이 따로 놀지 않는다
    print = (geo, w, h, draw) => {
      const c = document.createElement('canvas'),
        k = 512 / Math.max(w, h);
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
      const g = c.getContext('2d');
      g.translate(c.width / 2, c.height / 2);
      g.scale(k, -k); // 판 좌표(m, 위가 +)로 그린다
      draw(g, k);
      const t = new X3.CanvasTexture(c),
        m = new X3.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', roughness: 0.5 });
      m.emissiveIntensity = m.userData.e0 = 0.36;
      glow.push(m);
      return mesh(geo, shade(m));
    },
    face = print(new X3.PlaneGeometry(W - 0.008, L - 0.008), W - 0.008, L - 0.008, (g, k) => {
      g.fillStyle = '#5b6c80';
      g.fillRect(-W, -L, W * 2, L * 2);
      // 눈금 호: 왼쪽 끝은 가늘고 오른쪽 끝으로 갈수록 굵다
      g.fillStyle = '#ffffff';
      g.beginPath();
      const arc = (u, r) => {
        const a = ((122 - u * 64) * Math.PI) / 180;
        return [Math.cos(a) * r, 0.018 + Math.sin(a) * r];
      };
      for (let i = 0; i <= 24; i++) g[i ? 'lineTo' : 'moveTo'](...arc(i / 24, 0.0258 + (i / 24) * 0.0048));
      for (let i = 24; i >= 0; i--) g.lineTo(...arc(i / 24, 0.025));
      g.fill();
      for (const [s, y] of [
        ['ON', -0.0315],
        ['OFF', -0.0592],
      ]) {
        g.save();
        g.translate(0, y);
        g.scale(1 / k, -1 / k);
        txt(g, s, 0, 0, 0.0062 * k, '#ffffff');
        g.restore();
      }
    }),
    // 노브 앞면: 은색 원 안의 S자 줄무늬
    logo = print(new X3.CircleGeometry(0.0128, 40), 0.0256, 0.0256, (g) => {
      const R = 0.0128,
        disc = (r, c) => {
          g.fillStyle = c;
          g.beginPath();
          g.arc(0, 0, r, 0, Math.PI * 2);
          g.fill();
        };
      disc(R, '#c9cfd6');
      disc(R * 0.86, '#15181d');
      disc(R * 0.76, '#c9cfd6');
      g.strokeStyle = '#15181d';
      g.lineWidth = R * 0.11;
      for (const d of [-0.34, 0, 0.34]) {
        g.beginPath();
        g.moveTo(R * 0.8, (d + 0.3) * R);
        g.bezierCurveTo(-R * 0.7, (d + 0.75) * R, R * 0.7, (d - 0.75) * R, -R * 0.8, (d - 0.3) * R);
        g.stroke();
      }
    }),
    // 노브: 판에서 곧게 솟은 원통. 옆면에 세로 잔홈
    K = 0.018,
    ridges = [...Array(24)].map((_, i) => {
      const a = (i / 24) * Math.PI * 2,
        r = Bx(0.0019, 0.0022, 0.018, mBlk, Math.cos(a) * 0.0163, K + Math.sin(a) * 0.0163, 0.012);
      r.rotation.z = a - Math.PI / 2;
      return r;
    }),
    // 누름 단추와 스위치
    B = -0.0145,
    S = -0.0445,
    rocker = Bx(0.0108, 0.0128, 0.005, paddle, 0, S, 0.0055);
  face.position.z = 0.0026;
  logo.position.set(0, K, 0.0236);
  rocker.rotation.x = -0.2; // ON 쪽이 들어가 있다
  const o = spotA(
    A,
    X0,
    T0,
    FACE,
    tile(W, L, 0.022, 0.012, body, 0, 0, -0.02),
    face,
    ring(W, L, 0.012, W - 0.01, L - 0.01, 0.008, 0.001, 0.0058, body),
    ring(W - 0.007, L - 0.007, 0.0095, W - 0.01, L - 0.01, 0.008, 0.0045, 0.0032, rim),
    Cy(0.0163, 0.017, 0.021, mBlk, 0, K, 0.0128, 40).rotateX(Math.PI / 2),
    ...ridges,
    logo,
    mesh(new X3.TorusGeometry(0.0052, 0.0014, 10, 28), body, 0, B, 0.0032),
    Cy(0.003, 0.0033, 0.004, mBlk, 0, B, 0.0042, 20).rotateX(Math.PI / 2),
    Cy(0.001, 0.001, 0.001, mMet, 0, B, 0.0065, 10).rotateX(Math.PI / 2),
    mesh(ring(0.018, 0.0195, 0.0025, 0.012, 0.0142, 0.001, 0, 0.0048, mBlk).geometry, mBlk, 0, S, 0.0041),
    ring(0.019, 0.0205, 0.003, 0.018, 0.0195, 0.0025, 0, 0.0036, rim).translateY(S).translateZ(0.0028),
    rocker,
  );
  // 겉면 좌표는 비틀려 있어 가로축을 기준으로 잡으면 판이 기둥과 어긋난다. 세로축을 기둥에 맞추고 가로는 거기에 직각
  const e = 0.01,
    surf = (x, t) => at(x, t, FACE),
    Y = surf(X0 - Math.sin(A) * e, T0 + Math.cos(A) * e)
      .sub(surf(X0 + Math.sin(A) * e, T0 - Math.cos(A) * e))
      .normalize(),
    Z = surf(X0 - q * e, T0)
      .sub(surf(X0 + q * e, T0))
      .cross(Y)
      .normalize(),
    X = v3(0, 0, 0).crossVectors(Y, Z);
  o.quaternion.setFromRotationMatrix(new X3.Matrix4().makeBasis(X, Y, Z));
  o.position.copy(surf(X0, T0));
  // 겉면이 휘어 있으니 판이 덮는 자리에서 가장 솟은 곳까지 밀어 올린다
  let lift = 0;
  for (let x = X0 - 0.09; x <= X0 + 0.09; x += 0.004)
    for (let t = T0 - 0.1; t <= T0 + 0.1; t += 0.004) {
      const d = surf(x, t).sub(o.position);
      if (Math.abs(d.dot(X)) < W / 2 && Math.abs(d.dot(Y)) < L / 2) lift = Math.max(lift, d.dot(Z));
    }
  o.position.addScaledVector(Z, lift);
}
/* ── 조종사 좌석 ── */
function seats() {
  const { cloth, soft, shell: sh, lea, belt, grey } = RM;
  for (const q of [-1, 1]) {
    const st = new X3.Group(),
      back = wallG([0, 0, 0], [-1, 0, 0], [0, 1, 0]); // 등받이 뒷면
    st.add(
      // 방석: 앞이 살짝 들린 남색 천, 양옆은 하늘색
      pad3(0.4, 0.12, 0.46, 0.38, cloth, 0, 0.445, 0.25, 0.06),
      pad3(0.075, 0.13, 0.45, 0.45, soft, -0.2, 0.45, 0.25, 0.06),
      pad3(0.075, 0.13, 0.45, 0.45, soft, 0.2, 0.45, 0.25, 0.06),
      // 등받이
      pad3(0.34, 0.6, 0.11, 0.42, cloth, 0, 0.77, 0.52, -0.12),
      pad3(0.1, 0.6, 0.15, 0.55, soft, -0.19, 0.77, 0.505, -0.12),
      pad3(0.1, 0.6, 0.15, 0.55, soft, 0.19, 0.77, 0.505, -0.12),
      pad3(0.43, 0.09, 0.13, 0.5, cloth, 0, 1.07, 0.545, -0.12),
      // 머리 받침: 큰 베개 모양
      pad3(0.34, 0.19, 0.17, 0.72, soft, 0, 1.215, 0.565, -0.25),
      Bx(0.16, 0.05, 0.03, lea, 0, 1.115, 0.585),
      // 뒤 껍데기
      pad3(0.47, 0.72, 0.17, 0.3, sh, 0, 0.72, 0.605, -0.1),
      pad3(0.46, 0.12, 0.5, 0.25, sh, 0, 0.355, 0.3),
      cushion(0.3, 0.24, 0.34, 0.03, sh, 0, 0.18, 0.3),
      Bx(0.05, 0.03, 0.8, mMet, -0.17, 0.018, 0.34),
      Bx(0.05, 0.03, 0.8, mMet, 0.17, 0.018, 0.34),
      // 높이와 앞뒤를 맞추는 레버
      Cy(0.007, 0.007, 0.1, lea, -q * 0.24, 0.35, 0.1, 12).rotateX(1.2),
      pad3(0.02, 0.05, 0.025, 0.6, mMet, -q * 0.245, 0.37, 0.05),
    );
    // 안쪽 긴 팔걸이와 바깥쪽 짧은 팔걸이
    for (const s of [-1, 1]) {
      const ins = s === -q,
        L = ins ? 0.42 : 0.28;
      st.add(
        pad3(0.075, 0.055, L, 0.4, RM.armr || (RM.armr = Mt('#5d7c8c', 0.55)), s * 0.275, 0.665, 0.52 - L / 2, 0.04),
        pad3(0.05, 0.09, 0.12, 0.4, sh, s * 0.265, 0.63, 0.53),
      );
      // 어깨띠
      const b = Bx(0.04, 0.5, 0.004, belt, s * 0.075, 0.82, 0.458);
      b.rotation.set(-0.12, 0, s * 0.09);
      st.add(b);
    }
    st.add(
      Cy(0.03, 0.033, 0.016, mMet, 0, 0.528, 0.33, 28),
      Cy(0.012, 0.012, 0.02, mRed, 0, 0.53, 0.33, 20),
      Bx(0.38, 0.004, 0.038, belt, 0, 0.516, 0.35),
      Bx(0.036, 0.004, 0.2, grey, 0, 0.518, 0.2),
    );
    // 등 뒤 판: 구명조끼 칸과 손잡이 홈
    back.position.set(0, 0.5, 0.69);
    back.rotation.x = 0;
    const pan = new X3.Group();
    slab(pan, 0.36, 0.4, sh, [[0.18, 0.22, 0.13, 0.06, 0.03, 0.02]]);
    pan.add(tag(0.15, 0.042, ['LIFE VEST'], 0.18, 0.31, 0.003), lip(0.18, 0.2, 0.32, 0.34, 0.03, sh, 0.006));
    pan.position.set(0.18, 0.5, 0.697);
    pan.rotation.set(0.1, Math.PI, 0);
    pan.updateMatrix();
    pan.children.slice().forEach((m) => {
      m.updateMatrix();
      const g = m.geometry.clone().applyMatrix4(m.matrix).applyMatrix4(pan.matrix);
      st.add(mesh(g, m.material));
    });
    st.position.set(q * 0.47, 0, 0.06);
    bake(st);
    st.children.forEach((m) => {
      m.userData.seat = q < 0 ? 1 : 2;
      pickables.push(m);
    });
    scene.add(st);
  }
}
/* 접힌 보조 의자 쿠션에 감긴 벨트 */
function buckle(g, x, y, z) {
  g.add(Bx(0.03, 0.05, 0.006, mMet, x, y, z), Bx(0.014, 0.014, 0.008, RM.ink, x, y - 0.012, z));
}
/* ── 뒤쪽 ── */
function rear() {
  const { blue, pale, navy, ink, lea, cloth, soft, belt, perf } = RM,
    R = 0.03,
    Lx = -0.64, // 문 앞 통로의 왼쪽 벽
    Zr = 1.16,
    Zl = 1.28,
    Zd = 1.88,
    X1 = 1.06, // 뒤쪽 콘솔 안쪽 면
    X2 = 1.34,
    Yc = 0.62;
  // 옆벽과 천장
  for (const q of [-1, 1]) {
    const e = q > 0 ? Zr : Zl;
    strip(
      [
        [q * X2, 0, 0.8],
        [q * X2, 1.08, 0.8],
        [q * X2, 1.08, 1.9],
        [q * X2, 0, 1.9],
        [q * X2, 1.08, 0.8],
        [q * 1.1, 1.6, 0.8],
        [q * 1.1, 1.6, 1.9],
        [q * X2, 1.08, 1.9],
      ],
      navy,
    );
    strip(
      [
        [q * 1.1, 1.6, 0.8],
        [q * 0.34, 1.93, 0.55],
        [q * 0.34, 1.93, 1.9],
        [q * 1.1, 1.6, 1.9],
      ],
      blue,
    );
    liner(
      [
        [q * 1.1, 1.6, 0.86],
        [q * 1.1, 1.6, e],
        [q * 0.34, 1.93, e],
        [q * 0.34, 1.93, 0.86],
      ],
      0.03,
      0.97,
      0.08,
      0.9,
      blue,
      RM.ink,
    );
    // 창 위의 검은 가죽 띠
    beam([q * 1.1, 1.6, 0.9], [q * 1.1, 1.6, e], 0.1, lea, 0.05);
    // 머리 위 패널 옆의 어두운 틀
    beam([q * 0.35, 1.925, 0.5], [q * 0.35, 1.925, 1.18], 0.03, lea, 0.03);
  }
  strip(
    [
      [-0.34, 1.93, 0.55],
      [0.34, 1.93, 0.55],
      [0.34, 1.93, 1.9],
      [-0.34, 1.93, 1.9],
    ],
    blue,
  );
  /* 차단기 벽(오른쪽) */
  {
    const g = wallG([X2, 0, Zr], [-1, 0, 0], [0, 1, 0]),
      at = (x) => X2 - x;
    slab(g, X2 - R, 1.93, navy);
    const px = at(0.42);
    g.add(lip(px, 1.38, 0.5, 0.78, 0.01, lea, 0.02, 0.006));
    // 출입 통로 쪽 모서리의 금속 띠
    g.add(Bx(0.014, 1.93, 0.008, mMet, X2 - R - 0.007, 0.965, 0.002));
    // 작은 스피커, 안내문을 꽂는 투명 판
    g.add(
      mesh(new X3.PlaneGeometry(0.07, 0.05), perf, at(0.78), 1.02, 0.003),
      lip(at(0.78), 1.02, 0.07, 0.05, 0.006, lea),
    );
    putG(g);
    // 송수화기와 꼬인 선
    const h = wallG([X2, 0, Zr], [-1, 0, 0], [0, 1, 0]);
    h.add(
      cushion(0.055, 0.2, 0.02, 0.012, lea, at(1.0), 0.95, 0.012),
      pad3(0.045, 0.19, 0.035, 0.45, RM.shell, at(1.0), 0.97, 0.045),
      pad3(0.055, 0.06, 0.05, 0.55, RM.shell, at(1.0), 1.05, 0.05),
      pad3(0.055, 0.055, 0.05, 0.55, RM.shell, at(1.0), 0.89, 0.05),
      coil([at(1.0), 0.86, 0.05], [at(0.93), 0.74, 0.02], 0.09, lea),
    );
    putG(h);
    // 장갑 상자
    const gl1 = wallG([X2, 0, Zr], [-1, 0, 0], [0, 1, 0]);
    gl1.add(
      cushion(0.15, 0.24, 0.07, 0.012, RM.shell, at(0.82), 0.82, 0.036),
      cushion(0.13, 0.015, 0.05, 0.006, ink, at(0.82), 0.941, 0.036),
      tag(0.07, 0.022, ['GLOVES'], at(0.82), 0.86, 0.073),
    );
    putG(gl1, 'eqglove');
    // 손전등
    const fl = wallG([X2, 0, Zr], [-1, 0, 0], [0, 1, 0]);
    fl.add(
      Cy(0.016, 0.016, 0.14, Mt('#c9a520', 0.5), at(0.93), 0.97, 0.03, 24),
      Cy(0.022, 0.017, 0.03, Mt('#c9a520', 0.5), at(0.93), 1.05, 0.03, 24),
      Bx(0.05, 0.014, 0.03, lea, at(0.93), 0.94, 0.016),
      Bx(0.05, 0.014, 0.03, lea, at(0.93), 1.0, 0.016),
    );
    putG(fl, 'eqlite');
    // 도끼: 콘솔 바로 위 벽에 걸려 있다
    const ax = wallG([X2, 0, Zr], [-1, 0, 0], [0, 1, 0]),
      hd = new X3.Shape();
    hd.moveTo(-0.055, 0.012);
    hd.quadraticCurveTo(-0.03, 0.02, 0, 0.018);
    hd.quadraticCurveTo(0.03, 0.022, 0.06, 0.045);
    hd.quadraticCurveTo(0.072, 0, 0.06, -0.045);
    hd.quadraticCurveTo(0.03, -0.018, 0, -0.016);
    hd.lineTo(-0.055, 0.004);
    ax.add(
      mesh(
        new X3.ExtrudeGeometry(hd, {
          depth: 0.008,
          bevelSize: 0.002,
          bevelThickness: 0.002,
          bevelSegments: 2,
          curveSegments: 8,
        }),
        mMet,
        at(1.15),
        1.05,
        0.012,
      ),
      tubeM(
        [
          [at(1.15), 1.07, 0.016],
          [at(1.15), 0.95, 0.016],
          [at(1.148), 0.84, 0.016],
          [at(1.152), 0.73, 0.016],
        ],
        0.0115,
        Mt('#b5261d', 0.5),
        14,
      ),
      Bx(0.05, 0.016, 0.03, lea, at(1.15), 0.99, 0.012),
      Bx(0.05, 0.016, 0.03, lea, at(1.15), 0.79, 0.012),
    );
    putG(ax, 'eqaxe');
    // 접이식 보조 의자: 사다리꼴 등판, 가로 홈, 가로대, 접힌 방석, 아래 상자
    const s = wallG([0.34, 0, Zr], [-1, 0, 0], [0, 1, 0]),
      bk = new X3.Shape(),
      W0 = 0.27,
      W1 = 0.19;
    bk.moveTo(-W0, 0);
    bk.lineTo(W0, 0);
    bk.quadraticCurveTo(W0 + 0.005, 0.05, W0 - 0.008, 0.1);
    bk.lineTo(W1, 0.4);
    bk.quadraticCurveTo(W1 - 0.01, 0.45, W1 - 0.06, 0.45);
    bk.lineTo(-W1 + 0.06, 0.45);
    bk.quadraticCurveTo(-W1 + 0.01, 0.45, -W1, 0.4);
    bk.lineTo(-W0 + 0.008, 0.1);
    bk.quadraticCurveTo(-W0 - 0.005, 0.05, -W0, 0);
    bk.holes.push(rrect(new X3.Path(), 0, 0.24, 0.27, 0.036, 0.008));
    const bg = finer(
      new X3.ExtrudeGeometry(bk, {
        depth: 0.03,
        bevelSize: 0.014,
        bevelThickness: 0.014,
        bevelSegments: 4,
        curveSegments: 6,
      }),
      0.08,
    );
    for (let i = 0, u = bg.attributes.uv; i < u.count; i++) u.setXY(i, u.getX(i) / 0.07, u.getY(i) / 0.07);
    s.add(
      mesh(bg, cloth, 0, 0.6, 0.02),
      pad3(0.54, 0.4, 0.1, 0.22, cloth, 0, 0.35, 0.05),
      Cy(0.014, 0.014, 0.66, RM.shell, 0, 0.575, 0.05, 18).rotateZ(Math.PI / 2),
      cushion(0.045, 0.4, 0.09, 0.012, lea, -0.3, 0.37, 0.045),
      cushion(0.045, 0.4, 0.09, 0.012, lea, 0.3, 0.37, 0.045),
      cushion(0.56, 0.15, 0.16, 0.012, RM.shell, 0, 0.08, 0.06),
      tag(0.17, 0.024, ['LIFE VEST'], 0.12, 0.115, 0.142),
      Bx(0.05, 0.11, 0.01, mMet, 0, 0.1, 0.144),
    );
    for (const x of [-0.038, 0.038]) {
      const b = Bx(0.058, 0.15, 0.006, belt, x, 0.775, 0.072);
      s.add(b, Bx(0.046, 0.045, 0.006, mMet, x, 0.68, 0.076), Bx(0.022, 0.012, 0.008, ink, x, 0.675, 0.076));
    }
    s.add(Bx(0.13, 0.05, 0.012, belt, 0, 0.845, 0.064));
    putG(s, 'eqseat');
  }
  /* 통로: 오른쪽은 차단기 벽의 옆면, 왼쪽은 파란 벽 */
  {
    const a = wallG([R, 0, Zr], [0, 0, 1], [0, 1, 0]);
    slab(a, Zd - Zr, 1.93, navy);
    // 벽 끝 위쪽의 문 감시 화면
    const b = wallG([Lx, 0, Zd], [0, 0, -1], [0, 1, 0]);
    slab(b, Zd - Zl, 1.93, blue);
    b.add(
      Bx(0.02, 1.9, 0.014, mMet, Zd - Zl - 0.012, 0.965, 0.005),
      tag(0.11, 0.032, ['CAUTION'], 0.24, 1.3, 0.004, '#eef1ef', '#b3221b'),
      cushion(0.115, 0.25, 0.003, 0.004, Mt('#e6e9e6', 0.7), 0.24, 1.2, 0.001),
      Bx(0.06, 0.05, 0.004, RM.grey, 0.24, 1.15, 0.003),
      Bx(0.07, 0.014, 0.004, mRed, 0.24, 1.095, 0.003),
    );
    for (let i = 0; i < 6; i++)
      b.add(Bx(0.08 - (i % 3) * 0.015, 0.003, 0.003, RM.grey, 0.235, 1.265 - i * 0.012, 0.003));
    putG(a);
    putG(b);
    const mon = new X3.Group();
    mon.add(
      cushion(0.15, 0.115, 0.035, 0.012, RM.pale, 0, 0, 0),
      mesh(
        new X3.PlaneGeometry(0.11, 0.078),
        new X3.MeshStandardMaterial({ color: '#0b0e10', roughness: 0.15 }),
        -0.008,
        0.004,
        0.021,
      ),
      Cy(0.005, 0.005, 0.006, mBlk, 0.062, 0.03, 0.019, 14).rotateX(Math.PI / 2),
      Cy(0.005, 0.005, 0.006, Mt('#2f9a55'), 0.062, 0.0, 0.019, 14).rotateX(Math.PI / 2),
      Bx(0.02, 0.14, 0.02, mMet, 0.088, 0.0, -0.02),
    );
    mon.position.set(0.1, 1.83, Zr - 0.035);
    mon.rotation.set(0.35, Math.PI, 0, 'YXZ');
    putG(mon);
  }
  /* 문: 위쪽 모서리를 깎은 판, 금속 틀, 비상 해치, 세로 기둥과 잠금 장치 */
  {
    const W = R - Lx,
      g = wallG([R, 0, Zd], [-1, 0, 0], [0, 1, 0]);
    slab(g, W, 1.93, navy);
    const d = new X3.Shape(),
      fr = new X3.Shape(),
      out = (s, a, t) => {
        s.moveTo(a, 0.05);
        s.lineTo(W - a, 0.05);
        s.lineTo(W - a, t - 0.05);
        s.lineTo(W - a - 0.04, t);
        s.lineTo(a + 0.1, t);
        s.lineTo(a, t - 0.06);
        s.lineTo(a, 0.05);
      };
    out(fr, 0.008, 1.84);
    out(d, 0.03, 1.815);
    const ex = { bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 },
      dm = (RM.door = Mt('#587b8d', 0.7));
    g.add(
      mesh(finer(new X3.ExtrudeGeometry(fr, { depth: 0.006, ...ex }), 0.1), RM.grey),
      mesh(finer(new X3.ExtrudeGeometry(d, { depth: 0.014, ...ex }), 0.1), dm),
      // 아래 비상 해치
      lip(0.27, 0.46, 0.36, 0.62, 0.008, ink, 0.003, 0.016),
      tag(0.17, 0.026, ['IN EMERGENCY PULL RINGS,', 'PUSH HATCH OUT'], 0.25, 0.745, 0.019, '#eef1ef', '#b3221b'),
      // 세로 잠금 기둥과 경첩
      cushion(0.055, 1.3, 0.02, 0.006, Mt('#456272', 0.7), W - 0.075, 0.87, 0.026),
      Cy(0.005, 0.005, 1.7, mMet, W - 0.036, 0.92, 0.03, 12),
    );
    for (const y of [0.25, 0.95, 1.62]) g.add(Cy(0.011, 0.011, 0.07, mMet, W - 0.036, y, 0.03, 16));
    // 해치 고정 핀 두 개와 남색 꼬리표
    for (const x of [0.13, 0.4])
      g.add(
        Bx(0.05, 0.02, 0.014, mMet, x, 0.24, 0.024),
        Cy(0.005, 0.005, 0.06, mMet, x + 0.014, 0.24, 0.034, 12).rotateZ(Math.PI / 2),
        mesh(new X3.TorusGeometry(0.011, 0.002, 8, 20), mMet, x - 0.014, 0.222, 0.034),
        Bx(0.018, 0.055, 0.004, Mt('#22408a', 0.6), x - 0.014, 0.185, 0.034),
      );
    // 네모 잠금판과 돌리는 손잡이
    g.add(
      cushion(0.105, 0.105, 0.012, 0.008, mMet, W - 0.1, 0.93, 0.042),
      Cy(0.036, 0.038, 0.012, RM.grey, W - 0.1, 0.93, 0.05, 32).rotateX(Math.PI / 2),
      cushion(0.066, 0.016, 0.016, 0.006, mMet, W - 0.1, 0.93, 0.062),
    );
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        g.add(Cy(0.005, 0.005, 0.004, ink, W - 0.1 + a * 0.042, 0.93 + b * 0.042, 0.049, 12).rotateX(Math.PI / 2));
    // 내다보는 구멍, 위쪽 완충기
    g.add(
      Cy(0.017, 0.019, 0.012, lea, 0.2, 1.52, 0.022, 28).rotateX(Math.PI / 2),
      Cy(0.008, 0.008, 0.014, mGls, 0.2, 1.52, 0.022, 20).rotateX(Math.PI / 2),
      Cy(0.022, 0.022, 0.02, lea, W - 0.13, 1.79, 0.03, 28).rotateX(Math.PI / 2),
    );
    putG(g, 'eqdoor');
    // 문턱의 검은 통풍 격자
    const f = wallG([R, 0.006, 1.74], [-1, 0, 0], [0, 0, -1]);
    f.add(cushion(W - 0.03, 0.29, 0.008, 0.006, ink, W / 2, 0.15, 0));
    for (let i = 0; i < 9; i++)
      for (const x of [0.13, 0.34, 0.55])
        f.add(cushion(0.17, 0.012, 0.004, 0.005, RM.shell, x, 0.035 + i * 0.029, 0.005));
    putG(f);
  }
  /* 왼쪽 뒷벽: 고정 보조 의자 */
  {
    const g = wallG([Lx, 0, Zl], [-1, 0, 0], [0, 1, 0]),
      W = Lx + X1;
    slab(g, W, 1.93, navy, [[0.13, 1.64, 0.1, 0.13, 0.06, 0.012]]);
    g.add(
      // 산소 밸브와 어두운 거울 판
      Cy(0.016, 0.016, 0.07, Mt('#b9983a', 0.3, 0.6), 0.12, 1.635, -0.02, 18).rotateZ(1.1),
      Cy(0.02, 0.02, 0.02, mRed, 0.15, 1.655, -0.015, 20).rotateX(1.2),
      cushion(0.12, 0.13, 0.004, 0.006, mGls, 0.3, 1.63, 0.002),
      tag(0.11, 0.022, ['SMOKE HOOD'], 0.3, 1.545),
    );
    putG(g);
    const hdx = wallG([Lx, 0, Zl], [-1, 0, 0], [0, 1, 0]);
    hdx.add(
      cushion(0.15, 0.11, 0.004, 0.006, RM.shell, 0.3, 1.63, 0.0),
      tag(0.11, 0.022, ['SMOKE HOOD'], 0.3, 1.545, 0.006),
    );
    putG(hdx, 'eqhood');
    const s = wallG([Lx - 0.21, 0, Zl], [-1, 0, 0], [0, 1, 0]),
      rim = Mt('#6f8b9a', 0.8);
    for (const [y, h, d] of [
      [1.34, 0.27, 0.06],
      [0.98, 0.43, 0.07],
      [0.55, 0.38, 0.09],
    ])
      s.add(pad3(0.4, h, d, 0.22, rim, 0, y, 0.025), pad3(0.375, h - 0.012, d + 0.014, 0.25, cloth, 0, y, 0.032));
    s.add(
      Bx(0.42, 1.28, 0.012, RM.shell, 0, 0.86, 0.006),
      cushion(0.4, 0.3, 0.05, 0.012, navy, 0, 0.18, 0.026),
      tag(0.15, 0.022, ['LIFE VEST UNDER SEAT'], 0.06, 0.27, 0.054),
      Cy(0.032, 0.034, 0.02, mBlk, 0.0, 0.93, 0.09, 28).rotateX(Math.PI / 2),
      Cy(0.014, 0.014, 0.024, mMet, 0.0, 0.93, 0.09, 24).rotateX(Math.PI / 2),
      cushion(0.1, 0.02, 0.02, 0.006, RM.shell, 0, 1.195, 0.07),
    );
    const bl = (p) => {
      for (let i = 0; i < p.length - 1; i++) {
        const a = v3(...p[i]),
          b = v3(...p[i + 1]),
          e = Bx(0.04, a.distanceTo(b) + 0.012, 0.005, belt, ...a.clone().add(b).multiplyScalar(0.5).toArray());
        e.quaternion.setFromRotationMatrix(
          new X3.Matrix4().makeBasis(
            v3(0, 0, 0)
              .crossVectors(b.clone().sub(a), v3(0, 0, 1))
              .normalize(),
            b.clone().sub(a).normalize(),
            v3(0, 0, 1),
          ),
        );
        s.add(e);
      }
    };
    bl([
      [-0.03, 1.19, 0.082],
      [-0.045, 1.05, 0.086],
      [-0.012, 0.95, 0.09],
    ]);
    bl([
      [0.03, 1.19, 0.082],
      [0.045, 1.05, 0.086],
      [0.012, 0.95, 0.09],
    ]);
    bl([
      [-0.02, 0.92, 0.09],
      [-0.07, 0.78, 0.09],
      [-0.1, 0.62, 0.1],
      [-0.07, 0.48, 0.1],
    ]);
    bl([
      [0.02, 0.92, 0.09],
      [0.09, 0.8, 0.09],
      [0.05, 0.6, 0.1],
      [-0.06, 0.44, 0.1],
    ]);
    buckle(s, -0.07, 0.46, 0.108);
    putG(s, 'eqseat');
    // 옷장: 깊은 칸, 꽂아 둔 서류, 초록 상자, 바닥의 기어 핀 서랍
    const c = wallG([-X1, 0, Zl], [0, 0, -1], [0, 1, 0]);
    slab(c, Zl - 0.92, 1.64, navy, [[0.18, 0.9, 0.29, 1.34, 0.27, 0.01]]);
    c.add(
      Bx(0.29, 0.012, 0.26, navy, 0.18, 0.62, -0.135),
      cushion(0.16, 0.24, 0.002, 0.004, Mt('#dfe4e2', 0.6), 0.2, 1.18, -0.02),
      Bx(0.018, 1.64, 0.02, pale, Zl - 0.92 - 0.009, 0.82, 0.004),
    );
    for (let i = 0; i < 9; i++)
      c.add(Bx(0.12 - (i % 4) * 0.014, 0.003, 0.002, RM.grey, 0.195, 1.27 - i * 0.02, -0.018));
    const green = Mt('#8f9b3c', 0.5, 0.1);
    c.add(
      cushion(0.2, 0.14, 0.15, 0.012, green, 0.17, 0.7, -0.12),
      Bx(0.205, 0.016, 0.155, Mt('#5d6a2a', 0.7), 0.17, 0.73, -0.12),
      Bx(0.02, 0.145, 0.156, belt, 0.12, 0.7, -0.12),
      Bx(0.02, 0.145, 0.156, belt, 0.22, 0.7, -0.12),
    );
    putG(c);
    const p = wallG([-X1, 0, Zl], [0, 0, -1], [0, 1, 0]);
    p.add(
      cushion(0.3, 0.15, 0.016, 0.01, RM.shell, 0.18, 0.11, 0.006),
      tag(0.09, 0.026, ['L/G PINS'], 0.18, 0.13, 0.016),
      cushion(0.06, 0.012, 0.014, 0.004, mMet, 0.18, 0.085, 0.018),
    );
    putG(p, 'eqpins');
    const k = wallG([-X1, 0, 0.92], [-1, 0, 0], [0, 1, 0]);
    slab(k, X2 - X1, 1.64, blue);
    putG(k);
  }
  /* 뒤쪽 콘솔 */
  for (const q of [-1, 1]) {
    const z0 = 0.06,
      z1 = q > 0 ? Zr : 0.92,
      W = z1 - z0,
      // 안쪽 면. 왼쪽은 뒤에서 앞으로, 오른쪽은 앞에서 뒤로 x가 늘어난다
      f = wallG([q * X1, 0, q > 0 ? z0 : z1], [0, 0, q], [0, 1, 0]),
      t = wallG([q * X1, Yc, q > 0 ? z0 : z1], [0, 0, q], [q, 0, 0]);
    if (q > 0) {
      slab(f, W, Yc, navy, [[0.36, 0.37, 0.28, 0.27, 0.22, 0.02]]);
      f.add(
        tag(0.24, 0.022, ['PORTABLE FIRE EXTINGUISHER'], 0.36, 0.54),
        // 잠긴 작은 문과 열쇠
        lip(0.67, 0.34, 0.26, 0.36, 0.008, ink, 0.003, 0.001),
        Cy(0.009, 0.009, 0.008, mMet, 0.69, 0.42, 0.004, 16).rotateX(Math.PI / 2),
        Bx(0.024, 0.008, 0.003, mMet, 0.705, 0.42, 0.016),
        mesh(new X3.PlaneGeometry(0.18, 0.15), perf, 0.95, 0.48, 0.003),
        lip(0.95, 0.48, 0.18, 0.15, 0.008, navy),
        mesh(new X3.PlaneGeometry(0.18, 0.15), perf, 0.95, 0.27, 0.003),
        lip(0.95, 0.27, 0.18, 0.15, 0.008, navy),
      );
    } else {
      slab(f, W, Yc, navy, [
        [0.17, 0.4, 0.22, 0.2, 0.16, 0.02],
        [0.5, 0.37, 0.24, 0.26, 0.18, 0.02],
      ]);
      f.add(
        // 헤드셋 잭과 선
        cushion(0.07, 0.04, 0.012, 0.005, mMet, 0.12, 0.36, -0.15),
        tubeM(
          [
            [0.12, 0.36, -0.14],
            [0.16, 0.33, -0.08],
            [0.22, 0.34, -0.06],
            [0.2, 0.42, -0.08],
            [0.13, 0.41, -0.1],
          ],
          0.004,
          lea,
        ),
        tubeM(
          [
            [0.42, 0.34, -0.15],
            [0.5, 0.4, -0.12],
            [0.58, 0.34, -0.15],
          ],
          0.008,
          RM.shell,
        ),
      );
      // 컵 받침
      f.add(
        mesh(new X3.TorusGeometry(0.04, 0.007, 12, 36), lea, 0.05, 0.56, 0.045).rotateX(Math.PI / 2),
        Cy(0.036, 0.03, 0.07, ink, 0.05, 0.52, 0.045, 28),
      );
    }
    const bx = q > 0 ? 0.68 : 0.2; // 물건 통 자리
    slab(t, W, X2 - X1 + 0.02, navy, [
      [bx, 0.13, 0.22, 0.19, 0.24, 0.025],
      ...(q > 0 ? [[0.95, 0.13, 0.2, 0.19, 0.2, 0.02]] : []),
    ]);
    t.add(
      // 통 안의 금속 띠 손잡이와 파란 표
      tubeM(
        [
          [bx - 0.08, 0.06, -0.03],
          [bx - 0.05, 0.15, 0.004],
          [bx + 0.05, 0.15, 0.004],
          [bx + 0.08, 0.06, -0.03],
        ],
        0.006,
        mMet,
      ),
      tag(0.03, 0.02, ['i'], bx, 0.245, 0.006, '#2468b0'),
    );
    for (const x of q > 0 ? [0.2, 0.43] : [0.46, 0.7]) {
      t.add(
        cushion(0.215, 0.22, 0.014, 0.012, RM.shell, x, 0.13, 0.006),
        tag(0.08, 0.018, ['STOWAGE'], x, 0.205, 0.0145, '#eef1ef', '#b3221b'),
        cushion(0.07, 0.014, 0.01, 0.005, mMet, x, 0.04, 0.014),
      );
    }
    // 모서리 몰딩
    t.add(cushion(W, 0.016, 0.014, 0.006, RM.shell, W / 2, 0.004, 0.0));
    putG(f);
    putG(t);
    /* 천장 쪽: 탈출 줄 덮개, 헤드셋 칸 */
    const c = wallG([q * 1.1, 1.6, q > 0 ? 0.24 : Zl], [0, 0, q], [-q * 0.917, 0.398, 0]),
      zz = (z) => (q > 0 ? z - 0.24 : Zl - z);
    const hs = zz(1.0);
    c.add(
      cushion(0.27, 0.13, 0.006, 0.03, ink, hs, 0.16, 0.012),
      lip(hs, 0.16, 0.27, 0.13, 0.03, blue, 0.012, 0.016),
      tubeM(
        [
          [hs - 0.07, 0.12, 0.03],
          [hs - 0.05, 0.19, 0.035],
          [hs + 0.05, 0.19, 0.035],
          [hs + 0.07, 0.12, 0.03],
        ],
        0.006,
        lea,
      ),
      pad3(0.05, 0.065, 0.03, 0.6, RM.shell, hs - 0.07, 0.125, 0.03),
      pad3(0.05, 0.065, 0.03, 0.6, RM.shell, hs + 0.07, 0.125, 0.03),
    );
    putG(c);
    const r = wallG([q * 1.1, 1.6, q > 0 ? 0.24 : Zl], [0, 0, q], [-q * 0.917, 0.398, 0]),
      rx = zz(0.98);
    r.add(
      cushion(0.26, 0.2, 0.01, 0.02, blue, rx, 0.42, 0.014),
      cushion(0.11, 0.04, 0.006, 0.019, ink, rx, 0.46, 0.018),
      tag(0.15, 0.034, ['ESCAPE ROPE', 'BEHIND COVER'], rx, 0.38, 0.021),
    );
    putG(r, 'eqrope');
  }
  /* 소화기: 오른쪽 콘솔 칸 안에 누워 있다 */
  {
    const g = wallG([X1, 0, 0.06], [0, 0, 1], [0, 1, 0]),
      red = Mt('#c22a20', 0.3, 0.1),
      o = new X3.Group(),
      bot = mesh(
        new X3.LatheGeometry(
          [
            [0, 0],
            [0.036, 0],
            [0.046, 0.008],
            [0.048, 0.025],
            [0.048, 0.15],
            [0.04, 0.18],
            [0.02, 0.196],
            [0.016, 0.206],
            [0, 0.206],
          ].map((p) => new X3.Vector2(...p)),
          32,
        ),
        red,
        0.25,
        0.3,
        -0.1,
      );
    bot.rotation.z = -1.25;
    g.add(
      bot,
      pad3(0.045, 0.045, 0.045, 0.5, lea, 0.455, 0.365, -0.1),
      tubeM(
        [
          [0.455, 0.38, -0.1],
          [0.44, 0.415, -0.095],
          [0.38, 0.42, -0.09],
          [0.33, 0.4, -0.09],
        ],
        0.007,
        red,
      ),
      tubeM(
        [
          [0.46, 0.35, -0.09],
          [0.475, 0.31, -0.07],
          [0.43, 0.275, -0.05],
          [0.36, 0.27, -0.045],
        ],
        0.008,
        lea,
      ),
      Bx(0.02, 0.13, 0.11, belt, 0.34, 0.33, -0.1),
      Cy(0.01, 0.01, 0.008, Mt('#e9eceb'), 0.455, 0.365, -0.073, 18).rotateX(Math.PI / 2),
    );
    putG(g, 'eqext');
  }
  /* 바닥: 카펫 위 해치 선, 끈으로 짠 고정틀, 의자 레일 */
  {
    const g = wallG([0.6, 0.006, 1.06], [1, 0, 0], [0, 0, -1]),
      w = 0.4,
      h = 0.5;
    g.add(
      lip(w / 2, h / 2, w, h, 0.02, Mt('#1d2745', 0.9), 0.006, 0.0005),
      cushion(0.06, 0.035, 0.003, 0.008, mMet, w / 2, 0.05, 0.001),
      mesh(new X3.TorusGeometry(0.012, 0.002, 8, 24), mMet, w / 2, 0.05, 0.004),
      // 누르기 쉽게 뚜껑 면도 둔다
      mesh(finer(rectG(w, h)), RM.carpet2 || (RM.carpet2 = Mt('#2a375f', 1, 0, 0.3)), w / 2, h / 2, 0.0),
    );
    const c = [
      [0.06, 0.12],
      [0.33, 0.1],
      [0.35, 0.42],
      [0.04, 0.42],
    ];
    c.forEach((a, i) => {
      const b = c[(i + 1) % 4];
      g.add(
        tubeM(
          [
            [a[0], a[1], 0.008],
            [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.005, 0.008],
            [b[0], b[1], 0.008],
          ],
          0.006,
          belt,
        ),
        Bx(0.03, 0.022, 0.008, mMet, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.005, 0.01),
      );
    });
    g.add(
      tubeM(
        [
          [0.06, 0.12, 0.012],
          [0.16, 0.22, 0.02],
          [0.2, 0.33, 0.014],
          [0.35, 0.42, 0.01],
        ],
        0.007,
        belt,
      ),
      tubeM(
        [
          [0.33, 0.1, 0.012],
          [0.25, 0.2, 0.024],
          [0.2, 0.26, 0.02],
          [0.04, 0.42, 0.01],
        ],
        0.007,
        belt,
      ),
    );
    putG(g, 'eqhatch');
  }
  /* 페데스탈 뒤끝: 골이 진 발 받침, 송수화기 */
  {
    const g = new X3.Group();
    // 가운데에서 조금 왼쪽에 걸려 있다
    g.add(
      pad3(0.05, 0.17, 0.045, 0.45, lea, -0.035, 0.42, 0.056),
      pad3(0.058, 0.05, 0.055, 0.55, lea, -0.035, 0.49, 0.056),
      pad3(0.058, 0.05, 0.055, 0.55, lea, -0.035, 0.35, 0.056),
      Cy(0.011, 0.011, 0.006, mRed, 0.018, 0.4, 0.036, 18).rotateX(Math.PI / 2),
      coil([-0.035, 0.325, 0.056], [0.035, 0.38, 0.045], 0.1, lea, 18),
    );
    putG(g, 'handset');
  }
}
const rectG = (w, h) => new X3.PlaneGeometry(w, h);
/* 비상 장비를 보러 갈 때의 눈 자리 [x, y, z, 좌우, 위아래, 화각] */
const EQV = {
  maskL: [-0.72, 0.95, 0.52, 92, -8, 46],
  maskR: [0.72, 0.95, 0.52, -92, -8, 46],
  eqext: [0.35, 0.95, 0.75, -62, -36, 50],
  eqaxe: [0.75, 1.15, 0.6, 218, -14, 46],
  eqglove: [0.6, 1.1, 0.55, 200, -20, 46],
  eqlite: [0.65, 1.15, 0.6, 206, -14, 44],
  eqhood: [-0.6, 1.5, 0.75, 142, 8, 50],
  eqrope: [0.25, 1.35, 0.75, -62, 28, 52],
  eqseat: [0.2, 1.25, 0.35, 190, -24, 62],
  eqdoor: [-0.25, 1.35, 0.7, 176, -14, 62],
  eqpins: [-0.35, 0.95, 0.75, 128, -50, 52],
  eqhatch: [0.35, 1.3, 0.55, 218, -62, 52],
};
