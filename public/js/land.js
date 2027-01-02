/* 공항 둘레 밖의 땅과 바다. 지도 그림(map/land.png 높이와 해안, map/river.png 강)을 입힌 그물을
   비행기의 위도·경도에 맞춰 놓는다. 하늘 → 이 땅 → 공항 풍경 순서로 그리고, 공항 풍경은 가장자리에서 투명해진다.
   높이와 해안, 강, 큰 도시의 자리는 공개 지도에서 왔고 색, 밭과 시가지의 무늬, 불빛은 지어낸 것이다 */
'use strict';
const lscene = new X3.Scene(),
  lcam = new X3.PerspectiveCamera(60, 1, 30, 700000);
const LD = { on: 0, r: 1e6, ch: [], g: {} };
const LN = 4,
  LM = 10; // 지도를 나누는 칸 수
Object.assign(LU, {
  uAp: { value: new X3.Vector2(1e6, 4000) }, // 공항 풍경을 보여 줄 반지름과 번지는 폭
  uCap: { value: new X3.Vector2(38000, 56000) },
  uOrg: { value: new X3.Vector4() }, // 비행기의 지도 자리(u, v), 1u와 1v의 미터
  uRot: { value: new X3.Vector4(0, 1, 0, 0) }, // 활주로 진방위의 sin, cos, 비행기의 x, z
  uLat: { value: new X3.Vector4() }, // 비행기 위도의 sin, cos, v 한 장이 몇 라디안인지
  uLand: { value: null },
  uRiv: { value: null },
  uTown: { value: null },
  uFdS: { value: null }, // 밭 무늬: 공항 둘레와 같은 그림
  uFdJ: { value: null },
  uHm: { value: RMAP.hmax },
});
const LAND_V = `
  attribute float sk; uniform vec4 uOrg,uRot,uLat; uniform vec2 uAp; uniform vec3 uCam; uniform sampler2D uLand; uniform float uHm;
  varying vec2 vU; varying vec3 vW; varying float vF;
  void main(){
    vec2 u=(modelMatrix*vec4(position.xy,0.,1.)).xy; vU=u;
    // 메르카토르 그림의 v를 위도 차이로 바꾼다(비행기 둘레에서 3차까지 펼친 식)
    float q=(uOrg.y-u.y)*uLat.z, dl=uLat.y*q*(1.-.5*uLat.x*q-q*q*(1.-2.*uLat.x*uLat.x)/6.);
    float N=dl*6357000., E=(u.x-uOrg.x)*uOrg.z*(uLat.y-uLat.x*dl*.5);
    vec3 p=vec3(uRot.z+E*uRot.y-N*uRot.x, 0., uRot.w-(E*uRot.x+N*uRot.y));
    vec4 t=texture2D(uLand,u); float h=t.r*t.r*uHm*smoothstep(.49,.52,t.g);
    vF=smoothstep(uAp.x-uAp.y*1.6,uAp.x,length(p.xz)); // 공항 풍경 밑에서는 납작하게
    float d=length(p.xz-uCam.xz);
    p.y=h*vF-d*d/12742000.-sk*600.; vW=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const LAND_F = () => `
  precision highp float;
  varying vec2 vU; varying vec3 vW; varying float vF;
  uniform vec3 uCam,uSl,uAm,uGd; uniform vec4 uRot; uniform float uFar,uCl,uT,uHm; uniform vec2 uCap; uniform sampler2D uN,uLand,uRiv,uTown,uFdS,uFdJ;
  ${SKYFN}
  float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float ht(vec2 u){ float r=texture2D(uLand,u).r; return r*r*uHm; }
  void main(){
    vec3 vR=vW-uCam, V=normalize(vR); float D=length(vR);
    vec2 m=vU*vec2(250000.,625000.); // 무늬 좌표(m쯤)
    vec4 a=texture2D(uN,m/5200.), b=texture2D(uN,m/1700.+.3), c9=texture2D(uN,m/23000.+.6);
    vec4 t=texture2D(uLand,vU); float h=t.r*t.r*uHm;
    // 해안: 칸보다 잔 굴곡은 얼룩으로 흔든다
    float ds=(t.g-.5)*255.*12.+(b.r-.5)*170., w=fwidth(ds)+8., land=smoothstep(-w,w,ds);
    float rv=texture2D(uRiv,vU).r+(b.g-.5)*.12, rw=min(.25,fwidth(rv)); land*=1.-smoothstep(.2-rw,.42+rw,rv)*smoothstep(-.02,.1,rv);
    vec2 e=vec2(1./512.,1./1280.);
    vec2 g=vec2(ht(vU+vec2(e.x,0.))-ht(vU-vec2(e.x,0.)),ht(vU+vec2(0.,e.y))-ht(vU-vec2(0.,e.y)))/980.; // 동쪽, 남쪽 기울기
    float sl=length(g), mt=smoothstep(.022,.085,sl+h*.0001+(b.r-.5)*.03);
    // 골짜기와 능선의 잔무늬
    float eb=150./1700.*.5; vec2 bp=vec2(texture2D(uN,m/1700.+.3+vec2(eb,0.)).r-b.r,texture2D(uN,m/1700.+.3+vec2(0.,eb)).r-b.r);
    vec2 ap=vec2(texture2D(uN,m/5200.+vec2(.03,0.)).r-a.r,texture2D(uN,m/5200.+vec2(0.,.03)).r-a.r);
    g=g*2.3+(bp*1.1*smoothstep(60000.,12000.,D)+ap*.9*smoothstep(160000.,30000.,D))*mt;
    vec3 n=normalize(vec3(-g.x*uRot.y+g.y*-uRot.x,1.,g.x*uRot.x-g.y*uRot.y));
    float cs=mix(1.,smoothstep(.68,.5,texture2D(uN,vW.xz/11000.+uT*.0004).r)*.45+.55,uCl), nl=max(dot(n,uSun),0.);
    vec3 em=vec3(0.);
    // 땅 빛깔
    vec2 fu=vW.xz/3000.; vec3 fl=mix(texture2D(uFdS,fu).rgb,texture2D(uFdJ,fu).rgb,step(.79,vU.y));
    fl*=mix(vec3(1.05,1.02,.96),vec3(.84,.93,.84),smoothstep(.35,.65,a.g))*(.86+b.g*.28);
    vec3 fo=mix(vec3(.27,.38,.24),vec3(.34,.46,.27),b.r); fo=mix(fo,vec3(.50,.47,.40),smoothstep(1450.,1800.,h));
    vec3 c=mix(fl,fo,clamp(mt+smoothstep(.6,.72,a.r)*.22,0.,1.));
    float tw0=texture2D(uTown,vU).r, tw=tw0*smoothstep(.11,.03,sl)*smoothstep(260.,60.,h);
    tw=smoothstep(.12,.6,tw+(b.g-.5)*.34*step(.02,tw)+(a.r-.5)*.2*step(.02,tw));
    vec2 bk=m/95.; float bf=smoothstep(26000.,6000.,D), bh=h1(mod(floor(bk),512.)); vec2 bq=abs(fract(bk)-.5);
    vec3 tc=mix(vec3(.60,.60,.57),vec3(.52,.53,.53),b.r)*(1.+(bh-.5)*.5*bf-smoothstep(.38,.46,max(bq.x,bq.y))*.22*bf);
    c=mix(c,tc,tw*.86);
    c*=.93+c9.r*.16;
    c*=mix(uGd,uAm,n.y*.5+.5)+uSl*nl*cs;
    // 밤: 도시 불빛과 드문드문한 마을
    if(uNight>.01&&land>.02){ float fw=fwidth(bk.x)+fwidth(bk.y), k=smoothstep(.3,1.6,fw);
      float on=mix(step(.72,bh)*smoothstep(.34,.05,length(fract(bk)-.5))*3.4,.75*smoothstep(.3,.75,a.r*.4+b.g*.6)*(.25+tw0),k), vl=step(.985,h1(mod(floor(m/420.),512.)))*(1.-mt)*.8;
      em=mix(vec3(1.,.62,.3),vec3(1.,.86,.66),h1(mod(floor(bk*.25),256.)))*uNight*(tw*on*1.5+vl*mix(smoothstep(.2,.04,length(fract(m/420.)-.5)),.1,smoothstep(.1,.5,fw*.25))*(1.-tw)); }
    // 물: 물가는 옅고 먼바다는 짙다
    if(land<.99){
      vec2 wv=(texture2D(uN,vW.xz/700.-uT*.002).gr-.5)+(texture2D(uN,vW.xz/4100.+uT*.0006).rg-.5)*.7;
      vec3 wn=normalize(vec3(wv.x*.13,1.+D/5200.,wv.y*.13)); vec3 rr=reflect(V,wn); rr.y=abs(rr.y);
      float fr=.04+.9*pow(1.-max(dot(-V,wn),0.),5.);
      vec3 wc=mix(vec3(.27,.43,.46),vec3(.13,.31,.41),smoothstep(0.,-1500.,ds)); wc*=.92+.16*c9.g;
      wc=mix(wc*(uAm+uSl*.5*cs),skyC(rr),min(fr,.8))+uSl*(pow(max(dot(rr,uSun),0.),140.)*.8+pow(max(dot(rr,uSun),0.),14.)*.1)*cs;
      c=mix(wc,c,land); em*=land;
    }
    float fz=1.-exp(-pow(D/uFar,1.35)); fz=max(fz,smoothstep(uCap.x*3.,uCap.y*3.,D));
    gl_FragColor=vec4(mix(c+em,hazeC(V),fz),1.);
  }`;
/* 칸 하나의 그물. 둘레에 치마를 달아 촘촘함이 다른 칸 사이의 틈을 가린다 */
function landGrid(n) {
  if (LD.g[n]) return LD.g[n];
  const P = [],
    K = [],
    I = [],
    w = n + 3;
  for (let j = -1; j <= n + 1; j++)
    for (let i = -1; i <= n + 1; i++) {
      const c = (q) => Math.max(0, Math.min(n, q)) / n;
      P.push(c(i), c(j), 0);
      K.push(i < 0 || j < 0 || i > n || j > n ? 1 : 0);
      if (i <= n && j <= n) {
        const a = (j + 1) * w + i + 1;
        I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(P, 3));
  g.setAttribute('sk', new X3.Float32BufferAttribute(K, 1));
  g.setIndex(I);
  return (LD.g[n] = g);
}
/* 시가지의 짙고 옅음: 도시마다 인구에 맞춘 동그라미를 겹친다 */
function townTex() {
  const c = document.createElement('canvas'),
    w = (c.width = 512),
    h = (c.height = 1280),
    g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  for (const [lat, lon, p] of RMAP.P) {
    const x = mapU(lon) * w,
      y = mapV(lat) * h,
      km = (RMAP.dx * 360 * 111.32 * Math.cos(lat * D2R)) / w,
      r = Math.max(1.6, (0.56 * Math.sqrt(p / 10)) / km),
      k = g.createRadialGradient(x, y, 0, x, y, r),
      a = Math.min(0.9, 0.35 + p / 400);
    k.addColorStop(0, `rgba(255,255,255,${a})`);
    k.addColorStop(0.55, `rgba(255,255,255,${a * 0.7})`);
    k.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = k;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return new X3.CanvasTexture(c);
}
function landTex(t) {
  t.flipY = false;
  t.generateMipmaps = true;
  t.minFilter = X3.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
/* 이륙하기 전에 미리 만들어 둔다 */
function landBuild() {
  if (LD.m || !MAPD.a) return;
  const ri = new Image(),
    fd = (ss) => {
      const t = fieldTex(ss);
      t.wrapS = t.wrapT = X3.RepeatWrapping;
      return t;
    };
  LU.uFdS.value = fd(true);
  LU.uFdJ.value = fd(false);
  LU.uLand.value = landTex(new X3.Texture(MAPD.im));
  LU.uTown.value = landTex(townTex());
  LU.uRiv.value = landTex(new X3.DataTexture(new Uint8Array(4), 1, 1, X3.RGBAFormat));
  ri.onload = () => {
    LU.uRiv.value = landTex(new X3.Texture(ri));
    need = true;
  };
  ri.src = 'map/river.png';
  LD.m = new X3.ShaderMaterial({
    uniforms: LU,
    vertexShader: LAND_V,
    fragmentShader: LAND_F(),
    side: X3.DoubleSide,
    extensions: { derivatives: true },
  });
  for (let j = 0; j < LM; j++)
    for (let i = 0; i < LN; i++) {
      const m = new X3.Mesh(landGrid(32), LD.m);
      m.position.set(i / LN, j / LM, 0);
      m.scale.set(1 / LN, 1 / LM, 1);
      m.updateMatrixWorld();
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.visible = false;
      m.userData.c = [(i + 0.5) / LN, (j + 0.5) / LM];
      lscene.add(m);
      LD.ch.push(m);
    }
}
const sm01 = (a, b, v) => ((v = Math.max(0, Math.min(1, (v - a) / (b - a)))), v * v * (3 - 2 * v));
const ldF = new X3.Frustum(),
  ldM = new X3.Matrix4(),
  ldS = new X3.Sphere();
/* 그릴 때마다: 공항 풍경을 얼마나 보여 줄지 정하고, 보이는 칸만 켠다 */
function landPose(f) {
  const alt = f.alt || 0,
    T = TODS[TOD],
    ss = f.ap === 'ss',
    dist = Math.hypot(f.x || 0, f.z || 0);
  if (!LD.m && (alt > 0 || f.ph === 'lined' || f.ph === 'roll')) landBuild();
  // 제주에 내린 뒤에는 그대로 둔다: 착륙하는 순간 산이 바뀌어 보이지 않게
  if (alt > 30) f.ld = 1;
  const on = LD.m && (ss ? alt > 900 : f.ld && alt + 1 > 0),
    R = ss ? 19000 : 13500;
  LD.r = !on ? 1e6 : (ss ? 62000 - (62000 - R) * sm01(900, 3600, alt) : R) * sm01(76000, 46000, dist);
  LU.uAp.value.set(LD.r, Math.max(1, Math.min(5000, LD.r * 0.3)));
  W.g.visible = LD.r > 500;
  W.pts.visible = LD.r > 500;
  // 높이 올라갈수록 멀리 보인다
  const k = 1 + 6.2 * sm01(1500, 26000, alt);
  LU.uFar.value = T.far * k;
  LU.uCap.value.set(38000 * Math.min(2.6, k), 56000 * Math.min(2.6, k));
  const dk = 1 - 0.42 * sm01(8000, 30000, alt);
  LU.uTop.value.set(T.sky[0]).multiplyScalar(dk);
  LU.uMid.value.set(T.sky[1]).multiplyScalar(1 - (1 - dk) * 0.45);
  for (const m of LD.ch) m.visible = false;
  if (!on) return;
  const [lat, lon] = posLL(),
    u = mapU(lon),
    v = mapV(lat),
    b = ORG[f.ap].b * D2R,
    s = Math.sin(b),
    c = Math.cos(b),
    mu = RMAP.dx * 2 * Math.PI * 6384000, // 적도에서 그림 한 장의 폭(m)
    cl = Math.cos(lat * D2R);
  LU.uOrg.value.set(u, v, mu, 0);
  LU.uRot.value.set(s, c, f.x, f.z);
  LU.uLat.value.set(Math.sin(lat * D2R), cl, RMAP.dy * 2 * Math.PI, 0);
  const cu = mu * cl,
    cv = RMAP.dy * 2 * Math.PI * 6371000 * cl,
    rad = Math.hypot(cu / LN, cv / LM) * 0.56;
  ldF.setFromProjectionMatrix(ldM.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse));
  const q = QLT[QN].fx,
    far = Math.min(520000, 3800 * Math.sqrt(Math.max(200, alt) * FT) + 60000);
  for (const m of LD.ch) {
    const E = (m.userData.c[0] - u) * cu,
      N = (v - m.userData.c[1]) * cv,
      d = Math.hypot(E, N) - rad;
    ldS.center.set(f.x + E * c - N * s, 0, f.z - (E * s + N * c));
    ldS.radius = rad + 2500;
    m.visible = d < far && ldF.intersectsSphere(ldS);
    if (m.visible)
      m.geometry = landGrid(q > 1 ? (d < 45000 ? 128 : d < 150000 ? 64 : 32) : q ? (d < 90000 ? 64 : 32) : 32);
  }
}
