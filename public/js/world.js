/* 창밖 풍경: 김포와 제주공항의 실제 배치(airports.js)에 건물 높이, 도시, 구름을 어림해 더했다. 조종실과 따로 그린 뒤 그 위에 조종실을 겹친다.
   좌표는 flight.js와 같다. 공항 하나가 묶음(W.g) 하나이고, 쓸 때 만들어 번갈아 보인다 */
'use strict';
const wscene = new X3.Scene(),
  wcam = new X3.PerspectiveCamera(60, 1, 1, 60000);
/* 시간대. az는 해의 진방위, el은 고도(도), sl 햇빛, am 하늘빛, gd 땅에서 되비친 빛, hz 지평선, gl 해 쪽 안개 빛, far 안개 거리 */
const TODS = {
  day: {
    n: '낮',
    sky: ['#2a69ad', '#6fa9d2', '#cfe1ea'],
    gl: '#fff3d6',
    sl: [1.02, 0.96, 0.84],
    am: [0.45, 0.51, 0.6],
    gd: [0.3, 0.31, 0.28],
    az: 197,
    el: 42,
    far: 17000,
    lit: '#4c6f86',
    lamp: 0.5,
    d: 1,
    cloud: 0.95,
    sun: ['#fffbe8', 4200],
  },
  dusk: {
    n: '노을',
    sky: ['#2c3f74', '#a9748c', '#f5b083'],
    gl: '#ffd08a',
    sl: [1.35, 0.72, 0.36],
    am: [0.36, 0.34, 0.46],
    gd: [0.24, 0.19, 0.2],
    az: 268,
    el: 8,
    far: 14000,
    lit: '#ffd28a',
    lamp: 0.95,
    d: 0.5,
    cloud: 0.8,
    sun: ['#fff0c0', 5200],
  },
  night: {
    n: '밤',
    sky: ['#04070f', '#0a1322', '#1b2a40'],
    gl: '#2a3a52',
    sl: [0.09, 0.11, 0.16],
    am: [0.075, 0.095, 0.145],
    gd: [0.06, 0.06, 0.07],
    az: 285,
    el: 34,
    far: 15000,
    lit: '#a3814e',
    lamp: 1.25,
    d: 0,
    cloud: 0.1,
    sun: ['#dfe8f5', 1500],
  },
};
let TOD = 'day';
const W = { lit: [], set: {}, g: null, ready: 0 };
/* ── 빛 ──
   재질마다 같은 값을 나눠 쓴다. 햇빛과 하늘빛, 그림자 지도, 구름 그림자, 거리에 따라 번지는 안개를 한 번에 계산한다 */
const vec0 = () => new X3.Vector3();
const LU = {
  uCam: { value: vec0() },
  uSun: { value: new X3.Vector3(0, 1, 0) },
  uSl: { value: vec0() },
  uAm: { value: vec0() },
  uGd: { value: vec0() },
  uHz: { value: new X3.Color() },
  uMid: { value: new X3.Color() },
  uTop: { value: new X3.Color() },
  uGl: { value: new X3.Color() },
  uFar: { value: 17000 },
  uNight: { value: 0 },
  uCl: { value: 1 },
  uT: { value: 0 },
  uN: { value: null },
  uSh: { value: null },
  uShM: { value: new X3.Matrix4() },
  uShP: { value: 1 / 2048 },
  uFl: { value: new X3.Vector4(0, 0, 1, 1) }, // 계류장 조명: 가운데와 반지름
  uLp: { value: new X3.Vector4() }, // 착륙등: 자리와 방향
  uLk: { value: 0 },
};
/* 하늘과 안개가 같은 색을 써야 지평선이 이어진다 */
const SKYFN = `
  uniform vec3 uSun,uHz,uMid,uTop,uGl; uniform float uNight;
  vec3 hazeC(vec3 d){ float a=max(dot(normalize(vec3(d.x,0.02,d.z)),normalize(vec3(uSun.x,0.02,uSun.z))),0.);
    return mix(uHz,uGl,pow(a,6.)*.6); }
  vec3 skyC(vec3 d){ float e=max(d.y,0.); vec3 c=mix(hazeC(d),uMid,smoothstep(0.,.2,e)); c=mix(c,uTop,smoothstep(.12,.75,e));
    float a=max(dot(d,uSun),0.); return c+uGl*(pow(a,24.)*.22+pow(a,350.)*.5)*(1.-uNight*.85); }
`;
const LIT_V = (q) => {
  Object.assign(q.uniforms, LU);
  q.vertexShader = q.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform vec3 uCam; uniform vec2 uAp; varying vec3 vW,vR; varying float vAp;\n#ifdef K_PAVE\nattribute vec3 rw; varying vec3 vP;\n#endif\n#if defined(K_HILL)||defined(K_HULL)\nvarying vec3 vN;\n#endif',
    )
    // 공항 풍경의 가장자리: 산과 건물은 낮아지면서 투명해진다(바깥은 land.js가 그린 땅)
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      { float d=length((modelMatrix*vec4(transformed,1.)).xz); vAp=1.-smoothstep(uAp.x-uAp.y,uAp.x,d);
      #if defined(K_HILL)||defined(K_CITY)||defined(K_TREE)
        transformed.y*=vAp;
      #endif
      }`,
    )
    .replace(
      '#include <fog_vertex>',
      `vW=(modelMatrix*vec4(transformed,1.)).xyz; vR=vW-uCam;
      #ifdef K_PAVE
        vP=rw;
      #endif
      #if defined(K_HILL)||defined(K_HULL)
        vN=(modelMatrix*vec4(normal,0.)).xyz;
      #endif`,
    );
  q.fragmentShader = q.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      #include <packing>
      #ifdef K_PAVE
        varying vec3 vP;
      #endif
      varying vec3 vW,vR; varying float vAp; uniform vec2 uAp,uCap; uniform vec3 uSl,uAm,uGd; uniform float uFar,uCl,uT,uShP,uLk; uniform sampler2D uN,uSh; uniform mat4 uShM; uniform vec4 uFl,uLp;
      #if defined(K_HILL)||defined(K_HULL)
        varying vec3 vN;
      #endif
      ${SKYFN}
      vec2 near0(vec2 p){ return p-floor(p/64.)*64.; } // 좌표가 크면 무늬가 지글거린다
      float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      // 너비 w인 줄이 p마다 반복된다. 멀어지면 흐려진다
      float seam(float v,float p,float w,float f){ float d=abs(fract(v/p+.5)-.5)*p; return smoothstep(w*.5+f,w*.5,d)*min(1.,w/(f+.001)); }
      #ifdef texture2DLodEXT
      #define SHTEX(u) texture2DLodEXT(uSh,u,0.)
      #else
      #define SHTEX(u) texture2D(uSh,u)
      #endif
      float shT(vec2 u,float z){ return smoothstep(-.0004,.0004,unpackRGBAToDepth(SHTEX(u))-z+.0008); }
      float shadow(){ vec4 p=uShM*vec4(vW,1.); vec2 e=abs(p.xy-.5);
        float k=smoothstep(.5,.42,max(e.x,e.y)); if(k<=0.||p.z>1.) return 1.;
        vec2 u=p.xy/uShP, f=fract(u), b=(floor(u)+.5)*uShP; float s=0.;
        for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 o=vec2(float(i),float(j));
          vec2 w=vec2(i<0?1.-f.x:i>0?f.x:1., j<0?1.-f.y:j>0?f.y:1.); s+=w.x*w.y*shT(b+o*uShP,p.z); }
        return mix(1.,s*.25,k); }`,
    )
    .replace(
      '#include <fog_fragment>',
      `{
      vec3 c=gl_FragColor.rgb, V=normalize(vR), em=vec3(0.); float D=length(vR);
      #if defined(K_FLAT)||defined(K_WATER)||defined(K_PAVE)
        vec3 n=vec3(0.,1.,0.);
      #elif defined(K_HILL)
        vec3 n=normalize(vN);
      #elif defined(K_HULL)
        vec3 n=normalize(vN); n=normalize(n-V*max(dot(n,V),0.)*1.01);
        em=vec3(1.,.8,.52)*(1.-gl_FragColor.a)*1.6*uNight; gl_FragColor.a=1.;
      #else
        vec3 n=normalize(cross(dFdx(vR),dFdy(vR))); if(dot(n,V)>0.) n=-n;
      #endif
      float cs=mix(1.,smoothstep(.68,.5,texture2D(uN,vW.xz/11000.+uT*.0004).r)*.45+.55,uCl);
      float nl=max(dot(n,uSun),0.), sh=1.;
      if(nl>0.) sh=shadow();
      #ifdef K_WATER
        vec2 wv=(texture2D(uN,vW.xz/90.+uT*.01).rg-.5)+(texture2D(uN,vW.xz/700.-uT*.002).gr-.5);
        vec3 wn=normalize(vec3(wv.x*.16,1.,wv.y*.16)*vec3(1.,1.+D/2500.,1.)); vec3 rr=reflect(V,wn); rr.y=abs(rr.y);
        float fr=.05+.95*pow(1.-max(dot(-V,wn),0.),5.);
        c=mix(c*(uAm+uSl*.5*cs),skyC(rr),min(fr,.85))+uSl*pow(max(dot(rr,uSun),0.),180.)*1.2*cs;
      #else
        #ifdef K_PAVE
          // 포장 위에 덧씌우는 얇은 막: 알갱이, 이음매, 때운 금, 바퀴 자국. a가 음수면 어둡게, 양수면 밝게
          float fx=fwidth(vP.x)*1.2, fs=fwidth(vP.y)*1.2, n1=texture2D(uN,vW.xz/2.1).r-.5, n2=texture2D(uN,vW.xz/13.+.4).g-.5, n3=texture2D(uN,vW.xz/64.).r-.5;
          float a=n1*.5*smoothstep(70.,6.,D)+n2*.38*smoothstep(700.,60.,D)+n3*.22, dk=0.;
          if(vP.z<0.){ // 계류장 콘크리트 판
            vec2 sl=floor(vec2(vP.x,vP.y)/7.5+.5); a+=(h1(sl*.37)-.5)*.14;
            dk=max(seam(vP.x-3.75,7.5,.09,fx),seam(vP.y-3.75,7.5,.09,fs))*.5;
            float oil=texture2D(uN,vW.xz/37.+.17).g*texture2D(uN,vW.xz/8.3).r; dk=max(dk,smoothstep(.43,.72,oil)*.24);
          } else {
            a+=(h1(floor(vec2(vP.x/7.5,vP.y/230.)))-.5)*.13;
            dk=seam(vP.x,7.5,.07,fx)*.45;
            float ck=texture2D(uN,vW.xz/47.).r, cm=texture2D(uN,vW.xz/210.).g;
            dk=max(dk,smoothstep(.011,.003,abs(ck-.5))*smoothstep(.5,.62,cm)*.5*smoothstep(260.,50.,D));
            float wx=abs(vP.x), st=texture2D(uN,vec2(vP.x/5.,vP.y/260.)).r, rb;
            if(vP.z>0.){
              float e=min(vP.y,vP.z-vP.y), q=(e-430.)/(e<430.?190.:330.);
              rb=exp(-q*q)*(exp(-pow((wx-4.2)/3.1,2.))*.75+exp(-pow(wx/10.,2.))*.25)*smoothstep(.18,.72,st)+exp(-pow(wx/9.,2.))*.1;
            } else rb=exp(-pow((wx-3.8)/1.3,2.))*.2*(st+.4)+exp(-pow(wx/.9,2.))*.12;
            dk=max(dk,rb*.85);
          }
          a=a*.8; gl_FragColor.a=max(abs(a),dk); c=a>0.&&a>dk?vec3(.8,.8,.77):vec3(.085,.09,.095);
        #endif
        #ifdef K_FLAT
          float n9=texture2D(uN,vW.xz/97.+.6).g-.5;
          c*=1.+(texture2D(uN,vW.xz/3.3).g-.5)*.5*smoothstep(80.,5.,D)+n9*.26*smoothstep(3500.,400.,D);
          if(c.g>c.b*1.25&&c.g>c.r) c*=mix(vec3(.9,1.,.92),vec3(1.08,1.01,.9),clamp(.5+n9*1.4+(texture2D(uN,vW.xz/410.).r-.5)*1.2,0.,1.));
          float nf=texture2D(uN,vW.xz/23.).r, nm=texture2D(uN,vW.xz/310.+.3).g, nb=texture2D(uN,vW.xz/2900.).r;
          c*=1.+(nf-.5)*.42*smoothstep(900.,60.,D)+(nm-.5)*.3*smoothstep(9000.,900.,D)+(nb-.5)*.3;
        #endif
        #ifdef K_HILL
          float hn=texture2D(uN,vW.xz/900.).r+texture2D(uN,vW.xz/210.).g*.6;
          c*=.62+hn*.5;
        #endif
        #ifdef K_CITY
          if(abs(n.y)<.5){ vec2 w=vec2(dot(near0(vW.xz),normalize(vec2(-n.z,n.x)))/3.4,vW.y/3.1); vec2 g=fract(w); float fw=max(fwidth(w.x),fwidth(w.y));
            float m=smoothstep(.16,.24,g.x)*smoothstep(.84,.76,g.x)*smoothstep(.28,.36,g.y)*smoothstep(.86,.78,g.y);
            m=mix(m,.34,smoothstep(.3,.9,fw)); c=mix(c,vec3(.24,.32,.38)+.25*uHz*(1.-uNight),m*.6);
            float on=mix(step(.62,h1(floor(w)+floor(n.xz*3.))),.3,smoothstep(.4,1.2,fw)); em=vec3(1.,.78,.47)*m*on*uNight*.95; }
          else c*=.8;
        #endif
        #ifdef K_TERM
          // 건물 외벽: 판 이음매, 판마다 조금 다른 밝기, 아래층 문과 환기창
          if(abs(n.y)<.5){ float u=dot(vW.xz,normalize(vec2(-n.z,n.x)+1e-5)), fu=fwidth(u)*1.2, fy=fwidth(vW.y)*1.2;
            c*=1.+(h1(floor(vec2(u/3.,vW.y/1.5)))-.5)*.07*smoothstep(400.,60.,D);
            c*=1.-.3*max(seam(u,3.,.05,fu),seam(vW.y,1.5,.05,fy))*smoothstep(320.,40.,D);
            c*=1.-.06*smoothstep(.5,.8,texture2D(uN,vec2(u/9.,vW.y/60.)).r);
            if(vW.y<4.3&&vW.y>.1){ vec2 k=vec2(u/6.,vW.y); float q=fract(k.x), id=h1(vec2(floor(k.x),3.)), w=id>.62?.36:id>.35?.12:0.;
              float m=step(abs(q-.5),w)*step(vW.y,id>.62?3.9:2.3); float rib=.8+.2*step(.25,fract(vW.y/.34));
              c=mix(c*.82,(id>.62?vec3(.36,.41,.44):vec3(.2,.24,.27))*mix(1.,rib,smoothstep(120.,20.,D)),m); em+=vec3(1.,.8,.5)*m*uNight*step(.9,id)*.5; } }
          else c*=.86+(texture2D(uN,vW.xz/17.).r-.5)*.3;
        #endif
        #if defined(K_CITY)||defined(K_BLD)||defined(K_TERM)
          c*=mix(.7,1.,smoothstep(0.,7.,vW.y));
        #endif
        vec3 L=mix(uGd,uAm,n.y*.5+.5)+uSl*nl*sh*cs;
        #ifdef K_GLASS
          float ux=dot(near0(vW.xz),normalize(vec2(-n.z,n.x)+1e-4)); float fr=.22+.78*pow(1.-max(dot(-V,n),0.),4.);
          vec3 rr=reflect(V,n); rr.y=abs(rr.y); vec3 gc=mix(c*.55,skyC(rr),fr*(1.-uNight*.8)); em=c*uNight*(.12+.88*step(.45,h1(vec2(floor(ux/5.4),floor(vW.y/4.5)))))*(.6+.4*h1(vec2(floor(ux/1.8+.5),floor(vW.y/1.5+.5))));
          float mu=smoothstep(.07,.03,abs(fract(ux/1.8)-.5)*2.-.0)*smoothstep(260.,40.,D); mu=max(mu,smoothstep(.06,.03,abs(fract(vW.y/1.5)-.5)*1.5)*smoothstep(200.,30.,D)); gc*=.91+.15*h1(floor(vec2(ux/1.8+.5,vW.y/1.5+.5)))*smoothstep(500.,80.,D); c=mix(gc*mix(.45,1.,1.-uNight)*mix(.8,1.1,sh),c*.35,mu); em*=1.-mu*.7;
        #else
          // 계류장 조명과 비행기 착륙등
          vec2 q=(vW.xz-uFl.xy)/uFl.zw; L+=vec3(1.,.86,.62)*.62*uNight*exp(-dot(q,q))*(n.y*.35+.65);
          vec2 o=vW.xz-uLp.xy; float fd=dot(o,uLp.zw), sd=dot(o,vec2(-uLp.w,uLp.z));
          if(fd>0.) L+=vec3(1.,.96,.86)*min(1.,uLk*smoothstep(4.,35.,fd)*exp(-fd/120.)*exp(-sd*sd/(40.+fd*fd*.05))*1.5);
          c*=L;
          #ifdef K_HULL
            vec3 rr=reflect(V,n); rr.y=abs(rr.y);
            c=mix(c,skyC(rr)*(1.-uNight*.7),.03+.35*pow(1.-max(dot(-V,n),0.),4.))+uSl*pow(max(dot(rr,uSun),0.),60.)*.35*sh;
          #endif
        #endif
      #endif
      float fz=1.-exp(-pow(D/uFar,1.35)); fz=max(fz,smoothstep(uCap.x,uCap.y,D));
      gl_FragColor.rgb=mix(c+em,hazeC(V),fz);
      // 공항에서 멀어지면 공항 풍경은 지우되, 내 비행기(K_OWN)는 어디서든 남긴다
      #ifdef K_PAVE
        gl_FragColor.a*=vAp;
      #elif !defined(K_OWN)
        gl_FragColor.a=1.-smoothstep(uAp.x-uAp.y,uAp.x,length(vW.xz));
      #endif
      }`,
    );
};
const wMat = (o, kind = 'BLD') => {
  const m = new X3.MeshBasicMaterial({ fog: false, ...o });
  // transparent를 켜지 않고 섞는다. 켜면 그리는 순서가 바뀐다
  if (!o.transparent)
    Object.assign(m, {
      blending: X3.CustomBlending,
      blendSrcAlpha: X3.OneFactor,
      blendDstAlpha: X3.OneMinusSrcAlphaFactor,
    });
  m.defines = { ['K_' + kind]: 1 };
  m.extensions = { derivatives: true };
  m.onBeforeCompile = LIT_V;
  return m;
};
/* 이어 붙여도 티 안 나는 얼룩 그림. 풀밭, 구름, 물결, 구름 그림자에 함께 쓴다 */
function noiseTex(R) {
  const N = 256,
    out = new Uint8Array(N * N * 4),
    lay = (n) => {
      const g = Float32Array.from({ length: n * n }, () => R());
      return (x, y) => {
        const a = (x / N) * n,
          b = (y / N) * n,
          i = a | 0,
          j = b | 0,
          u = (a - i) ** 2 * (3 - 2 * (a - i)),
          v = (b - j) ** 2 * (3 - 2 * (b - j)),
          q = (p, r) => g[(p % n) + (r % n) * n];
        return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
      };
    };
  for (let c = 0; c < 2; c++) {
    const L = [4, 8, 16, 32, 64, 128].map(lay);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let v = 0,
          a = 0.5;
        for (const l of L) {
          v += l(x, y) * a;
          a *= 0.55;
        }
        out[(y * N + x) * 4 + c] = Math.max(0, Math.min(255, ((v / 1.08 - 0.5) * 1.7 + 0.5) * 255));
      }
  }
  for (let i = 0; i < N * N; i++) out[i * 4 + 3] = 255;
  const t = new X3.DataTexture(out, N, N, X3.RGBAFormat);
  t.wrapS = t.wrapT = X3.RepeatWrapping;
  t.magFilter = X3.LinearFilter;
  t.minFilter = X3.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
/* 늘 같은 모양이 나오는 난수 */
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
/* 바닥 그림 모으기: 나중에 넣은 것이 위에 그려진다 */
function flat() {
  const P3 = [],
    K = [],
    c = new X3.Color(),
    put = (col, ...p) => {
      c.set(col);
      for (const q of p) {
        P3.push(q[0], 0, q[1]);
        K.push(c.r, c.g, c.b);
      }
    };
  const f = {
    tri: put,
    quad: (col, a, b, d, e) => put(col, a, b, d, a, d, e),
    // 가운데 좌표와 크기
    rect: (col, x, z, w, l) =>
      f.quad(col, [x - w / 2, z - l / 2], [x - w / 2, z + l / 2], [x + w / 2, z + l / 2], [x + w / 2, z - l / 2]),
    line: (col, p, w) => {
      for (let i = 0; i < p.length - 1; i++) {
        const [a, b] = [p[i], p[i + 1]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = ((b[1] - a[1]) / l) * (w / 2),
          nz = (-(b[0] - a[0]) / l) * (w / 2);
        f.quad(col, [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]);
      }
    },
    mesh: (ord, kind = 'FLAT') => {
      const g = new X3.BufferGeometry();
      g.setAttribute('position', new X3.Float32BufferAttribute(P3, 3));
      g.setAttribute('color', new X3.Float32BufferAttribute(K, 3));
      const m = new X3.Mesh(
        g,
        wMat({ vertexColors: true, side: X3.DoubleSide, depthTest: false, depthWrite: false }, kind),
      );
      m.renderOrder = ord;
      m.frustumCulled = false;
      W.g.add(m);
      return m;
    },
  };
  return f;
}
/* 상자 모으기: 밝고 어두움은 빛 계산이 맡고, k는 아주 조금만 섞는다 */
function blocks() {
  const P3 = [],
    K = [],
    c = new X3.Color(),
    face = (col, k, a, b, d, e) => {
      c.set(col).multiplyScalar(0.94 + (k - 0.85) * 0.12);
      for (const q of [a, b, d, a, d, e]) {
        P3.push(q[0] * mx + mc, q[1], q[2] + mz);
        K.push(c.r, c.g, c.b);
      }
    };
  let mx = 1,
    mc = 0,
    mz = 0;
  const o = {
    face: (...a) => face(...a),
    tri: (col, k, ...p) => {
      c.set(col).multiplyScalar(0.94 + (k - 0.85) * 0.12);
      for (const q of p) {
        P3.push(q[0] * mx + mc, q[1], q[2] + mz);
        K.push(c.r, c.g, c.b);
      }
    },
    // 좌우 뒤집고 옮기기: x' = m*x + c, z' = z + oz
    flip: (m, c, oz = 0) => ((mx = m), (mc = c), (mz = oz)),
    box: (col, x, y, z, w, h, d) => {
      const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
      face(col, 1.06, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
      face(col, 0.98, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      face(col, 0.66, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
      face(col, 0.78, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
      face(col, 0.88, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    },
    // 둥근 통: 축은 x(0), y(1), z(2)
    tube: (col, x, y, z, r0, r1, l, ax = 0, n = 12) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832,
          p = (t, r, e) =>
            ax === 1
              ? [x + Math.cos(t) * r, y + e, z + Math.sin(t) * r]
              : ax === 2
                ? [x + Math.cos(t) * r, y + Math.sin(t) * r, z + e]
                : [x + e, y + Math.sin(t) * r, z + Math.cos(t) * r],
          k = ax === 1 ? 0.85 - 0.18 * Math.cos(a) : 0.82 + 0.24 * Math.sin((a + b) / 2);
        face(col, k, p(a, r0, 0), p(b, r0, 0), p(b, r1, l), p(a, r1, l));
      }
    },
    // 땅에 닿은 바퀴: 반지름 r, 폭 w, 축은 x(0) 또는 z(2). 옆면과 휠까지 막는다
    wheel: (x, z, r, w, ax = 0, y = 0) => {
      const at = (e) => (ax === 2 ? [x, y + r, z + e] : [x + e, y + r, z]);
      o.tube('#17191b', ...at(-w / 2), r, r, w, ax);
      for (const e of [-w / 2, w / 2]) {
        o.tube('#222628', ...at(e), r, r * 0.5, 0, ax);
        o.tube('#a2abb0', ...at(e * 1.04), r * 0.5, 0.01, 0, ax);
      }
    },
    mesh: (m, kind) => {
      const g = new X3.BufferGeometry();
      g.setAttribute('position', new X3.Float32BufferAttribute(P3, 3));
      g.setAttribute('color', new X3.Float32BufferAttribute(K, 3));
      const q = new X3.Mesh(g, m || wMat({ vertexColors: true, side: X3.DoubleSide }, kind));
      q.layers.enable(1); // 그림자를 드리우는 것
      W.g.add(q);
      return q;
    },
  };
  return o;
}
/* 세워 둔 비행기: 공개된 A320 치수(길이 37.6 m, 폭 35.8 m, 높이 11.8 m)에 맞춘 매끈한 모양. 항공사는 지어낸 색이다.
   st는 기수 끝에서 뒤로 잰 거리, y는 동체 중심에서 잰 높이, z는 가운데에서 잰 거리. 단위는 m */
const FUSE = [
  [0, -0.5, 0.02, 0.02],
  [0.04, -0.5, 0.25, 0.24],
  [0.14, -0.49, 0.46, 0.44],
  [0.32, -0.47, 0.69, 0.66],
  [0.6, -0.43, 0.93, 0.88],
  [0.95, -0.37, 1.14, 1.07],
  [1.35, -0.3, 1.32, 1.26],
  [1.8, -0.22, 1.48, 1.45],
  [2.3, -0.15, 1.61, 1.63],
  [3, -0.07, 1.76, 1.83],
  [4, -0.015, 1.89, 1.98],
  [5.3, 0, 1.95, 2.05],
  [7, 0, 1.975, 2.07],
  [15, 0, 1.975, 2.07],
  [23.5, 0, 1.975, 2.07],
  [25.5, 0.05, 1.95, 2.01],
  [26.5, 0.11, 1.9, 1.94],
  [27.5, 0.2, 1.83, 1.84],
  [28.5, 0.3, 1.735, 1.73],
  [29.5, 0.42, 1.62, 1.6],
  [30.5, 0.545, 1.48, 1.46],
  [31.5, 0.67, 1.32, 1.3],
  [32.5, 0.79, 1.15, 1.14],
  [33.5, 0.9, 0.97, 0.98],
  [35.3, 1.07, 0.63, 0.68],
  [36.7, 1.18, 0.37, 0.42],
  [37.4, 1.23, 0.22, 0.25],
];
/* 날개, 꼬리, 엔진의 치수. own.js와 함께 쓴다. 자리와 크기는 에어버스의 공항 계획용 공개 문서(docs/SOURCES.md)의
   숫자와 그림에서 쟀고, 두께와 비틀림은 어림값이다. 날개: 앞전, 시위, 높이, |z|, 두께, 플랩 앞 경계까지의 길이, 비틀림 */
const WSEC = [
    [12.48, 6.38, -0.92, 1.2, 0.14, 5.57, 0.06],
    [15.2, 3.66, -0.44, 6.4, 0.115, 2.85, 0.035],
    [18, 2.55, 0.06, 11.8, 0.11, 1.94, 0.02],
    [20.65, 1.5, 0.53, 16.9, 0.1, 1.14, 0.01],
  ],
  // 샤크렛: 앞전, 시위, 높이, |z|
  SHK = [
    [20.65, 1.5, 0.53, 16.9],
    [20.8, 1.46, 0.56, 17.1],
    [21.05, 1.4, 0.69, 17.33],
    [21.35, 1.3, 0.95, 17.5],
    [21.7, 1.17, 1.36, 17.61],
    [22.15, 0.95, 2.0, 17.74],
    [22.8, 0.62, 2.95, 17.88],
  ],
  // 플랩 레일 덮개: 앞 끝, |z|, 길이
  TRK = [
    [16.9, 4.87, 2.5],
    [17.85, 8.3, 2.15],
    [19.2, 11.91, 2.1],
  ],
  // 수직 꼬리날개(밑동, 아래, 위)와 수평 꼬리날개(안, 밖)
  FNS = [
    [27.6, 7.9, 1.6, 0, 0.022],
    [30, 5.5, 2.35, 0, 0.1],
    [35.05, 1.7, 7.94, 0, 0.09],
  ],
  HSS = [
    [31.6, 4, 0.85, 0.7, 0.11],
    [35.5, 1.25, 1.45, 6.22, 0.1],
  ],
  // CFM56 겉통: 자리, 반폭, 축 위 높이, 축 아래 높이, 입구가 앞으로 기운 정도
  EY = -1.98,
  EZ = 5.75,
  NAC = [
    [11.08, 0.86, 0.86, 0.86, 0.36],
    [11.01, 0.89, 0.89, 0.9, 0.36],
    [11, 0.92, 0.92, 0.95, 0.36],
    [11.05, 0.965, 0.96, 1.01, 0.35],
    [11.15, 1, 0.99, 1.07, 0.33],
    [11.35, 1.03, 1.02, 1.13, 0.26],
    [11.93, 1.05, 1.05, 1.21, 0],
    [12.6, 1.055, 1.06, 1.23, 0],
    [13.23, 1.035, 1.03, 1.18, 0],
    [14, 0.96, 0.96, 1.05, 0],
    [14.43, 0.9, 0.9, 0.95, 0],
  ],
  // 겉통 위의 점. a는 꼭대기에서 잰 각도, e는 바깥으로 띄운 거리
  nacP = (st, a, q, e = 0) => {
    const i = Math.max(
        4,
        NAC.findIndex((v) => v[0] >= st && v[0] > 11.1),
      ),
      [m, n] = [NAC[i - 1], NAC[i]],
      k = (st - m[0]) / (n[0] - m[0]),
      [, w, u, d, f] = m.map((v, j) => v + (n[j] - v) * k),
      c = Math.cos(a);
    return [st + (f * (1 - c)) / 2, EY + c * ((c > 0 ? u : d) + e), q * EZ + Math.sin(a) * (w + e)];
  },
  nacR = ([st, w, u, d, f], q, n) =>
    Array.from({ length: n }, (_, i) => {
      const c = Math.cos((i / n) * 6.2832);
      return [st + (f * (1 - c)) / 2, EY + c * (c > 0 ? u : d), q * EZ + Math.sin((i / n) * 6.2832) * w];
    }),
  // 안쪽 통과 가운데 배기구
  DUCT = [
    [11.08, 0.86, 0.36],
    [11.35, 0.81, 0.24],
    [11.7, 0.83, 0.08],
    [12, 0.87, 0],
    [12.2, 0.87, 0],
  ],
  CORE = [
    [14.1, 0.63],
    [14.43, 0.6],
    [14.76, 0.55],
    [14.77, 0.53],
    [15.95, 0.33],
    [15.96, 0.29],
    [15.6, 0.27],
  ],
  PYL = [
    [14.7, 1.5, -1.62],
    [14.2, 2.7, -1.35],
    [12.3, 4.7, -1.02],
    [12.8, 4.7, -0.84],
    [14, 3.2, -0.68],
    [14.8, 1.6, -0.5],
  ];
const fuseU = (st) => (st < 6 ? (st / 6) * 0.25 : 0.25 + ((st - 6) / 31.6) * 0.75);
/* 동체 그림: 가로는 앞뒤, 세로는 꼭대기(0)에서 배(180도)까지. 투명도를 낮춘 곳은 밤에 불이 켜진다 */
function hullTex() {
  const at = (st) => {
    const i = Math.max(
        1,
        FUSE.findIndex((q) => q[0] >= st),
      ),
      [p, q] = [FUSE[i - 1], FUSE[i]],
      k = (st - p[0]) / (q[0] - p[0]);
    return [p[1] + (q[1] - p[1]) * k, p[3] + (q[3] - p[3]) * k];
  };
  const t = signTex(2048, 512, (g) => {
    const X = (st) => fuseU(st) * 2048,
      // 높이 y에 해당하는 세로 자리
      Y = (st, y) => {
        const [c, h] = at(st);
        return (Math.acos(Math.max(-0.999, Math.min(0.999, (y - c) / h))) / Math.PI) * 490;
      },
      pane = (p) => {
        g.beginPath();
        p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](X(a), b < 9 ? Y(a, b) : b - 100));
        g.closePath();
        g.fill();
        g.stroke();
      };
    g.fillStyle = '#f4f6f6';
    g.fillRect(0, 0, 2048, 512);
    const k = g.createLinearGradient(0, 318, 0, 372);
    k.addColorStop(0, '#f4f6f6');
    k.addColorStop(1, '#b9c1c6');
    g.fillStyle = k;
    g.fillRect(0, 318, 2048, 174);
    // 외판 이음매
    g.strokeStyle = 'rgba(90,105,115,.16)';
    g.lineWidth = 1;
    for (const a of [3.9, 6, 8.6, 11.2, 13.8, 16.4, 19, 21.6, 24.2, 26.8, 29.4, 32, 34.4]) {
      g.beginPath();
      g.moveTo(X(a), 0);
      g.lineTo(X(a), 490);
      g.stroke();
    }
    // 객실 창
    const wins = [14.43, 15.28];
    for (let a = 13.85; a > 6.1; a -= 0.533) wins.push(a);
    for (let a = 15.86; a < 28; a += 0.533) wins.push(a);
    for (const a of wins) {
      const x = X(a),
        y = Y(a, 0.68),
        w = 13,
        h = 25;
      g.fillStyle = 'rgba(120,132,140,.5)';
      g.beginPath();
      g.ellipse(x, y, w / 2 + 1.5, h / 2 + 1.5, 0, 0, 7);
      g.fill();
      g.save();
      g.beginPath();
      g.ellipse(x, y, w / 2, h / 2, 0, 0, 7);
      g.clip();
      g.clearRect(x - 9, y - 15, 18, 30);
      g.fillStyle = ((a * 7.3) | 0) % 4 ? 'rgba(38,50,60,.5)' : 'rgba(208,212,212,.72)'; // 덮개를 내린 창
      g.fillRect(x - 9, y - 15, 18, 30);
      g.restore();
    }
    // 문과 비상구
    g.strokeStyle = '#66747d';
    g.lineWidth = 2.5;
    for (const [a, w, lo, hi] of [
      [5.03, 0.81, -0.42, 1.43],
      [14.43, 0.51, 0.06, 1.08],
      [15.28, 0.51, 0.06, 1.08],
      [29.6, 0.81, -0.38, 1.47],
    ]) {
      const y0 = Y(a, hi),
        y1 = Y(a, lo);
      g.strokeRect(X(a - w / 2), y0, X(a + w / 2) - X(a - w / 2), y1 - y0);
      g.fillStyle = 'rgba(38,50,60,.85)';
      if (w > 0.6) g.fillRect(X(a) - 4, Y(a, 0.86), 8, 14);
    }
    // 조종석 유리
    g.strokeStyle = '#8b979e';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.fillStyle = '#1b2730';
    pane([
      [1.02, 108],
      [1.32, 0.42],
      [2.0, 1.02],
      [1.95, 108],
    ]);
    pane([
      [1.42, 0.4],
      [2.28, 0.38],
      [2.72, 1.0],
      [2.1, 1.03],
    ]);
    pane([
      [2.4, 0.38],
      [3.02, 0.42],
      [3.22, 0.86],
      [2.84, 0.99],
    ]);
    // 다른 부품이 쓰는 흰 칸
    g.fillStyle = '#fff';
    g.fillRect(0, 492, 2048, 20);
  });
  t.flipY = false;
  return t;
}
/* 플랩 레일 덮개의 높이: 날개 아랫면에 반쯤 묻힌다 */
const trkY = (z) => {
  const i = z < 6.4 ? 0 : 1,
    [a, b] = [WSEC[i], WSEC[i + 1]],
    [, ch, y, , th, , tw] = a.map((v, j) => v + ((b[j] - v) * (z - a[3])) / (b[3] - a[3]));
  return y - 0.17 * th * ch - 0.75 * ch * tw - 0.08;
};
const mixC = (a, b, k) => '#' + new X3.Color(a).lerp(new X3.Color(b), Math.max(0, Math.min(1, k))).getHexString();
const hullMat = () => wMat({ vertexColors: true, map: W.htx || (W.htx = hullTex()), side: X3.DoubleSide }, 'HULL');
/* 시위의 c에서 잘라 낸 날개 앞부분 */
const cutP = (c) => {
  const t = (a) => 0.6 - ((a - 0.7) / 0.3) * 0.55 * (a > 0.7 ? 1 : 2.4) * (a > 0.7 ? 1 : 0.9),
    b = (a) => -0.35 + ((a - 0.7) / 0.3) * 0.4;
  return [
    [0, 0],
    [0.03, 0.42],
    [0.14, 0.85],
    [0.38, 1],
    [c - 0.06, t(c - 0.06)],
    [c, t(c)],
    [c, b(c)],
    [0.38, -0.7],
    [0.14, -0.62],
    [0.03, -0.35],
  ];
};
function hull() {
  const A3 = [],
    N3 = [],
    K = [],
    U = [],
    I = [],
    c = new X3.Color();
  let ox = 0,
    oz = 0,
    d = 1;
  /* 단면 고리를 이어 매끈한 면을 만든다. 점은 [st, y, z], in은 안쪽을 보는 면 */
  const loft = (R, col, o = {}) => {
    const b = A3.length / 3,
      n = R[0].length,
      m = R.length,
      sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    R.forEach((r, i) => {
      const mid = [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n);
      c.set(Array.isArray(col) ? col[i] : col);
      r.forEach((p, j) => {
        const e = sub(
            r[o.open ? Math.min(n - 1, j + 1) : (j + 1) % n],
            r[o.open ? Math.max(0, j - 1) : (j + n - 1) % n],
          ),
          f = sub(R[Math.min(m - 1, i + 1)][j], R[Math.max(0, i - 1)][j]);
        let v = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const l = Math.hypot(...v) || 1,
          w = sub(p, mid),
          s = (v[0] * w[0] + v[1] * w[1] + v[2] * w[2] < 0 ? -1 : 1) * (o.in ? -1 : 1);
        v = v.map((q) => (q / l) * s);
        A3.push(ox - d * p[0], 3.8 + p[1], oz + d * p[2]);
        N3.push(-d * v[0], v[1], d * v[2]);
        if (o.pc) c.set(o.pc(i, j));
        K.push(c.r, c.g, c.b);
        U.push(...(o.uv ? o.uv(i, j) : [0.5, 0.98]));
        if (i < m - 1 && (!o.open || j < n - 1)) {
          const j1 = (j + 1) % n;
          I.push(
            b + i * n + j,
            b + i * n + j1,
            b + (i + 1) * n + j,
            b + i * n + j1,
            b + (i + 1) * n + j1,
            b + (i + 1) * n + j,
          );
        }
      });
    });
  };
  // 앞뒤로 놓인 둥근 단면
  const ring = (st, y, z, w, h = w, n = 14) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.2832;
      return [st, y + Math.cos(a) * h, z + Math.sin(a) * w];
    });
  // 날개 단면: 앞전, 시위 길이, 두께. up이면 세워진 날개
  const foil = (st, ch, y, z, th, up, cut, tw = 0) =>
    (cut
      ? cutP(cut)
      : [
          [0, 0],
          [0.03, 0.42],
          [0.14, 0.85],
          [0.38, 1],
          [0.7, 0.6],
          [1, 0.05],
          [0.7, -0.35],
          [0.38, -0.7],
          [0.14, -0.62],
          [0.03, -0.35],
        ]
    ).map(([a, b]) =>
      up ? [st + a * ch, y, z + b * th * ch * 0.5] : [st + a * ch, y + b * th * ch * 0.5 - a * ch * tw, z],
    );
  // 날개 위 이음매(조종면 경계). a는 시위에서의 자리, side는 윗면 1, 아랫면 -1
  const seam = (secs, a, up, side = 1, w = 0.035, col = '#6f7a81') => {
    const top = [
        [0.03, 0.42],
        [0.14, 0.85],
        [0.38, 1],
        [0.7, 0.6],
        [1, 0.05],
      ],
      i = top.findIndex((q) => q[0] >= a),
      [m, n] = [top[i - 1], top[i]],
      b = m[1] + ((n[1] - m[1]) * (a - m[0])) / (n[0] - m[0]);
    loft(
      secs.map(([st, ch, y, z, th, , tw = 0]) =>
        [-w, w].map((e) => {
          const t = side * (b * th * ch * 0.5 + 0.012) - a * ch * tw;
          return up ? [st + a * ch + e, y, z + t] : [st + a * ch + e, y + t, z];
        }),
      ),
      col,
      { open: 1 },
    );
  };
  const mid = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const shut = (r) => r.map(() => [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / r.length));
  const wheel = (st, r, z, w, col = '#1a1d1f') => {
    const y = r - 3.8,
      disc = (q, e) =>
        Array.from({ length: 14 }, (_, i) => [
          st + Math.cos((i / 14) * 6.2832) * q,
          y + Math.sin((i / 14) * 6.2832) * q,
          e,
        ]);
    loft(
      [
        disc(0.01, z - w / 2),
        disc(r * 0.5, z - w / 2),
        disc(r, z - w * 0.32),
        disc(r, z + w * 0.32),
        disc(r * 0.5, z + w / 2),
        disc(0.01, z + w / 2),
      ],
      ['#b9c0c4', '#8f989d', col, col, '#8f989d', '#b9c0c4'],
    );
  };
  const post = (st, z, y0, y1, r) =>
    loft(
      [y0, y1].map((y) =>
        Array.from({ length: 8 }, (_, i) => [st + Math.cos(i * 0.7854) * r, y, z + Math.sin(i * 0.7854) * r]),
      ),
      '#c3cacd',
    );
  /* 수직 꼬리날개. cut이면 방향타가 들어갈 뒤쪽을 비워 둔다 */
  const fin = (tail, cut) => {
    const fn = FNS.map((v) => foil(...v, 1, cut));
    fn.push(shut(fn[2]));
    loft(fn, [tail, tail, tail, tail]);
    // 방향타 경계와 지어낸 흰 사선 무늬
    for (const q of [-1, 1]) {
      const [, A, B] = FNS,
        at = (k, a) => {
          const [st, ch, y, , th] = mid(A, B, k),
            b = a < 0.14 ? 0.85 : a < 0.38 ? 0.85 + ((a - 0.14) / 0.24) * 0.15 : 1 - ((a - 0.38) / 0.32) * 0.4;
          return [st + a * ch, y, q * (b * th * ch * 0.5 + 0.045)];
        };
      if (!cut) seam([mid(A, B, 0.02), mid(A, B, 0.97)], 0.69, 1, q, 0.03, '#39434a');
      for (const [lo, w] of [
        [0.3, 0.1],
        [0.46, 0.045],
      ])
        loft(
          [0.14, 0.26, 0.38, 0.5, 0.6, 0.67].map((a) => [at(lo + a * 0.5, a), at(lo + w + a * 0.5, a)]),
          '#f4f6f6',
          { open: 1 },
        );
    }
  };
  return {
    loft,
    ring,
    foil,
    post,
    wheel,
    mid,
    shut,
    fin,
    flipX() {
      d = -1;
    },
    // own이면 움직이는 부분과 날개, 엔진을 빼고 동체만 만든다(own.js가 따로 만든다)
    plane(x, z, dir, tail, own) {
      ox = x;
      oz = z;
      d = dir;
      const n = 16;
      // 동체는 좌우 반쪽씩: 그림을 거울처럼 쓴다
      for (const q of [-1, 1])
        loft(
          FUSE.map(([st, cy, w, h]) =>
            Array.from({ length: n + 1 }, (_, i) => {
              const a = (i / n) * Math.PI;
              return [st, cy + Math.cos(a) * h, Math.sin(a) * w * q];
            }),
          ),
          '#ffffff',
          {
            open: 1,
            uv: (i, j) => [fuseU(FUSE[i][0]), (j / n) * 0.957],
            // 꼬리 쪽은 수직 꼬리날개 색이 비스듬히 번져 내려온다
            pc: (i, j) => mixC('#ffffff', tail, (FUSE[i][0] - 27.2 - (j / n) * 5.5) / 3.2),
          },
        );
      // 보조동력장치 배기구
      loft(
        [ring(37.4, 1.23, 0, 0.22, 0.25), ring(37.55, 1.24, 0, 0.17, 0.2), ring(37.3, 1.24, 0, 0.01)],
        ['#8d969b', '#43494d', '#15181a'],
      );
      // 날개 뿌리 덮개
      loft(
        [
          [10.4, 0.02, 0.02],
          [11.4, 1.25, 0.5],
          [13, 1.85, 0.8],
          [17.5, 2.02, 0.9],
          [19.8, 1.6, 0.72],
          [21.8, 0.02, 0.02],
        ].map(([st, w, h]) => ring(st, -1.42, 0, w, h, 18)),
        '#c3cacf',
      );
      // 화물칸 문은 오른쪽에만 있다: 앞, 뒤, 벌크
      const sk = (st, y) => {
        const i = FUSE.findIndex((v) => v[0] >= st),
          [cy, w, h] = [1, 2, 3].map((j) => {
            const [m, n] = [FUSE[i - 1], FUSE[i]];
            return m[j] + ((n[j] - m[j]) * (st - m[0])) / (n[0] - m[0]);
          });
        return [st, y, w * Math.sqrt(Math.max(0, 1 - ((y - cy) / h) ** 2)) + 0.012];
      };
      for (const [st, w, lo, hi] of [
        [8.16, 0.91, -1.78, -0.48],
        [22.69, 0.91, -1.74, -0.46],
        [26.29, 0.47, -1.5, -0.55],
      ]) {
        const K7 = [0, 1, 2, 3, 4, 5, 6].map((i) => i / 6),
          o = { open: 1 };
        for (const s of [st - w, st + w])
          loft(
            K7.map((k) => [-0.016, 0.016].map((e) => sk(s + e, lo + (hi - lo) * k))),
            '#7d8990',
            o,
          );
        for (const y of [lo, hi])
          loft(
            K7.map((k) => [-0.016, 0.016].map((e) => sk(st - w + 2 * w * k, y + e))),
            '#7d8990',
            o,
          );
      }
      for (const q of own ? [] : [-1, 1]) {
        const g = '#c5ccd1';
        loft(
          WSEC.map(([st, ch, y, z, th, , tw]) => foil(st, ch, y, q * z, th, 0, 0, tw)),
          g,
        );
        // 앞전 슬랫, 플랩, 에일러론, 스포일러 경계
        const [R0, R1, R2, R3] = WSEC.map((v) => v.map((e, i) => (i === 3 ? q * e : e)));
        seam([mid(R0, R1, 0.25), R1, R2, R3], 0.13);
        seam([mid(R0, R1, 0.25), R1, R2, R3], 0.76);
        seam([mid(R0, R1, 0.4), R1, mid(R1, R2, 0.9)], 0.58, 0, 1, 0.02);
        for (const r of [R1, mid(R1, R2, 0.5), mid(R2, R3, 0.1), mid(R2, R3, 0.9)]) {
          const [st, ch, y, z, th, , tw] = r;
          loft(
            [0.76, 0.99].map((a) =>
              [-0.03, 0.03].map((e) => [
                st + a * ch,
                y + (a < 0.8 ? 0.49 : 0.07) * th * ch * 0.5 + 0.014 - a * ch * tw,
                z + e,
              ]),
            ),
            '#6f7a81',
            { open: 1 },
          );
        }
        // 끝에서 위로 휜 샤크렛
        const sk = [0, 2, 4, 6].map((i) => {
          const [a, ch, y, e] = SHK[i];
          return foil(a, ch, y, q * e, 0.1, i > 2);
        });
        sk.push(shut(sk[3]));
        loft(sk, [g, g, tail, tail, tail]);
        // 플랩 레일 덮개
        for (const [st, e, l] of TRK) {
          const y = trkY(e);
          loft(
            [0, 0.3, 0.7, 1].map((k, i) =>
              ring(st + k * l, y, q * e, [0.01, 0.17, 0.15, 0.01][i], [0.01, 0.26, 0.2, 0.01][i], 8),
            ),
            '#b7bfc4',
          );
        }
        // 엔진: 겉통, 입술, 안쪽 통, 팬, 배기 원뿔
        const ez = q * EZ,
          ey = EY,
          E = (L, col, o) =>
            loft(
              L.map(([st, r]) => ring(st, ey, ez, r, r, 20)),
              col,
              o,
            );
        loft(
          [0, 2, 4, 5].map((i) => nacR(NAC[i], q, 20)),
          '#cfd5d8',
        );
        loft(
          [5, 6, 7, 8, 9, 10].map((i) => nacR(NAC[i], q, 20)),
          ['#eef1f2', '#eef1f2', '#eef1f2', '#eef1f2', '#e3e7e9', '#d3d9dc'],
        );
        for (const st of [11.93, 13.23, 13.99])
          loft(
            [st, st + 0.03].map((v) => Array.from({ length: 20 }, (_, i) => nacP(v, (i / 20) * 6.2832, q, 0.008))),
            '#7d888e',
          );
        loft(
          DUCT.map(([st, r, f]) => nacR([st, r, r, r, f], q, 20)),
          ['#c6cdd0', '#9aa4a9', '#7c868c', '#4b5358', '#4b5358'],
          { in: 1 },
        );
        // 팬 날개는 밝고 어두운 띠로 흉내 낸다
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * 6.2832,
            p = (r, t, s) => [s, ey + Math.cos(t) * r, ez + Math.sin(t) * r];
          loft(
            [
              [p(0.28, a, 11.9), p(0.28, a + 0.3, 12.02)],
              [p(0.86, a + 0.12, 11.9), p(0.86, a + 0.34, 12.05)],
            ],
            ['#3c444a', '#59636a'],
            { open: 1 },
          );
        }
        E(
          [
            [12.1, 0.87],
            [12.1, 0.01],
          ],
          '#14181a',
        );
        E(
          [
            [11.45, 0.01],
            [11.6, 0.14],
            [11.95, 0.29],
          ],
          '#2a3035',
        );
        E(
          [[14.43, 0.9], [14.3, 0.84], ...CORE],
          ['#aab2b6', '#1b2023', '#1b2023', '#9aa2a6', '#868e92', '#5d6468', '#6d7478', '#2b3033', '#15181a'],
        );
        E(
          [
            [15.6, 0.14],
            [16.1, 0.07],
            [16.15, 0.01],
          ],
          '#70777b',
        );
        // 엔진을 매다는 기둥
        loft(
          PYL.map(([st, ch, y]) => foil(st, ch, y, ez, 0.4 / ch, 1)),
          '#d5dadd',
        );
        // 수평 꼬리날개
        const hs = HSS.map(([st, ch, y, z, th]) => foil(st, ch, y, q * z, th));
        hs.push(shut(hs[1]));
        loft(hs, '#d3d9dc');
        seam(
          [
            [31.81, 3.85, 0.88, q * 1, 0.11],
            [35.43, 1.3, 1.44, q * 6.1, 0.1],
          ],
          0.7,
        );
        // 주 바퀴
        post(17.7, q * 3.8, -3.2, -1, 0.14);
        for (const e of [-0.46, 0.46]) wheel(17.7, 0.58, q * 3.8 + e, 0.42);
        loft([foil(17.25, 0.85, -2.35, q * 4.36, 0.05, 1), foil(17.15, 1.05, -1.1, q * 4.25, 0.05, 1)], '#b4bcc1');
        // 앞바퀴 문과 등
        loft([foil(4.2, 1.5, -2.55, q * 0.42, 0.04, 1), foil(4.2, 1.6, -1.95, q * 0.34, 0.04, 1)], '#d5dadd');
        loft([ring(4.93, -2.5, q * 0.16, 0.1, 0.1, 10), ring(4.92, -2.5, q * 0.16, 0.01, 0.01, 10)], '#f6f4e6');
        wheel(5.1, 0.38, q * 0.25, 0.22);
      }
      if (!own) post(5.1, 0, -3.4, -1.9, 0.09);
      if (!own) fin(tail);
      // 안테나
      for (const st of [9, 20]) loft([foil(st, 0.5, 2, 0, 0.12, 1), foil(st + 0.2, 0.25, 2.4, 0, 0.12, 1)], '#eef1f2');
    },
    mesh(to = W.g, mat) {
      const g = new X3.BufferGeometry();
      g.setAttribute('position', new X3.Float32BufferAttribute(A3, 3));
      g.setAttribute('normal', new X3.Float32BufferAttribute(N3, 3));
      g.setAttribute('color', new X3.Float32BufferAttribute(K, 3));
      g.setAttribute('uv', new X3.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      const q = new X3.Mesh(g, mat || hullMat());
      q.layers.enable(1);
      to.add(q);
      return q;
    },
  };
}
/* 지상 차량과 장비. 모두 blocks()에 더한다. 짐수레와 끄는 차는 길이가 x 쪽이다 */
function dolly(b, x, z, col) {
  b.box('#59636a', x, 0.5, z, 2.8, 0.14, 1.6);
  b.box('#59636a', x - 1.8, 0.52, z, 0.9, 0.07, 0.1); // 앞 수레와 잇는 막대
  for (const i of [-0.95, 0.95]) for (const j of [-0.72, 0.72]) b.wheel(x + i, z + j, 0.27, 0.2, 2);
  // 컨테이너: 위쪽 한 귀퉁이가 깎인 상자와 덮개 천
  b.box(col, x, 0.64, z, 2.3, 1.15, 1.45);
  b.box(col, x, 1.79, z, 1.9, 0.22, 1.45);
  b.box('#c9d0d3', x, 2.01, z, 1.94, 0.05, 1.5);
  for (const i of [-1.16, 0, 1.16]) b.box('#aeb6ba', x + i, 0.64, z, 0.06, 1.17, 1.49);
}
function bagTug(b, x, z) {
  b.box('#e8ebe9', x, 0.4, z, 2.8, 0.55, 1.5);
  b.box('#e8ebe9', x - 0.95, 0.95, z, 0.9, 0.3, 1.45);
  b.box('#27333b', x - 0.38, 1.25, z, 0.08, 0.62, 1.3); // 앞 유리
  for (const i of [-0.35, 0.95]) for (const j of [-0.66, 0.66]) b.box('#6f7b81', x + i, 0.95, z + j, 0.08, 1.1, 0.08);
  b.box('#e8ebe9', x + 0.3, 2.05, z, 1.55, 0.09, 1.5);
  b.box('#33393d', x + 0.75, 0.95, z, 0.5, 0.55, 1.1); // 의자
  b.box('#f6a821', x + 0.3, 2.14, z, 0.18, 0.16, 0.18);
  for (const i of [-0.95, 0.95]) for (const j of [-0.72, 0.72]) b.wheel(x + i, z + j, 0.36, 0.28, 2);
}
/* 짐칸에 대는 벨트 차. side 쪽에서 짐을 싣고 -side 쪽 끝이 비행기로 올라간다 */
function beltLoader(b, x, z, side) {
  b.box('#e3e6e4', x, 0.42, z, 1.8, 0.5, 5);
  b.box('#e3e6e4', x + 0.6, 0.92, z + side * 1.5, 0.75, 0.7, 1.1);
  b.box('#27333b', x + 0.6, 1.62, z + side * 1.5, 0.7, 0.55, 1);
  b.box('#e3e6e4', x + 0.6, 2.17, z + side * 1.5, 0.82, 0.08, 1.15);
  const strip = (col, x0, x1, y0, y1) =>
    b.face(
      col,
      1,
      [x0, y0, z + side * 3.2],
      [x1, y0, z + side * 3.2],
      [x1, y1, z - side * 2.8],
      [x0, y1, z - side * 2.8],
    );
  strip('#33383c', x - 0.75, x + 0.15, 1.02, 2.6);
  for (const e of [-0.8, 0.2]) strip('#e0b02c', x + e - 0.05, x + e + 0.05, 1.14, 2.72);
  b.box('#8b9498', x - 0.3, 0.92, z - side * 1.4, 0.14, 1.05, 0.14);
  b.box('#8b9498', x - 0.3, 0.92, z + side * 2.4, 0.14, 0.2, 0.14);
  for (const i of [-0.82, 0.82]) for (const j of [-1.75, 1.75]) b.wheel(x + i, z + j, 0.4, 0.32);
}
function trafficCone(b, x, z) {
  b.box('#d9531e', x, 0, z, 0.42, 0.05, 0.42);
  b.tube('#e8622a', x, 0.05, z, 0.17, 0.03, 0.65, 1, 8);
  b.tube('#f2f4f2', x, 0.32, z, 0.12, 0.09, 0.12, 1, 8);
}
/* 내 자리의 장비. 기수 앞 오른쪽, 기준점에서 13m 안에 둔다: 비행기는 뒤로 밀려나고 견인차는 16m 앞에서 드나든다 */
function standGear(b, [x, z]) {
  bagTug(b, x + 4.8, z + 10.5);
  ['#7a5b3e', '#3f5d70'].forEach((c, i) => dolly(b, x + 8.4 + i * 3.4, z + 10.5, c));
  beltLoader(b, x + 8, z + 16.5, 1);
  for (const [i, j] of [
    [3.4, 8.6],
    [3.4, 20],
    [11, 20],
  ])
    trafficCone(b, x + i, z + j);
}
/* 비행기 둘레의 지상 장비. x는 기수 끝, z는 동체 가운데, d는 기수가 보는 쪽.
   화물문과 급유차는 오른쪽(e가 d와 같은 부호)이다. 왼쪽은 탑승교 자리 */
function service(b, x, z, d, n) {
  b.flip(-d, x, z);
  const wh = (st, e, r = 0.3) => b.wheel(st, e, r, 0.24, 2),
    side = d;
  // 짐수레와 끄는 차: 엔진 바깥에 세운다
  if (n % 3) {
    ['#7a5b3e', '#3f5d70', '#56504a'].slice(0, 1 + (n % 3)).forEach((c, i) => dolly(b, 9.5 + i * 3.4, side * 9.5, c));
    bagTug(b, 5.9, side * 9.5);
  }
  // 짐칸에 대는 벨트 차
  if (n % 2) beltLoader(b, 8.16, side * 4.4, side); // 앞 화물문 자리
  // 급유차
  if (n % 3 === 1) {
    b.box('#e9ecea', 20, 0.7, side * 12.5, 6.2, 0.3, 2.2);
    b.box('#2f4450', 15.9, 0.7, side * 12.5, 1.9, 1, 2.2);
    b.box('#e9ecea', 15.9, 0.7, side * 12.5, 2, 0.95, 2.3);
    b.box('#223038', 15.9, 1.6, side * 12.5, 1.7, 0.8, 2.1);
    b.tube('#eef0ee', 17.3, 2, side * 12.5, 1.1, 1.1, 5.8, 0, 16);
    for (const e of [17.3, 23.1]) b.tube('#dfe2e0', e, 2, side * 12.5, 1.1, 0.01, 0, 0, 16);
    for (const i of [15.9, 19.5, 21.4]) for (const j of [-1, 1]) wh(i, side * 12.5 + j, 0.46);
  }
  // 지상 전원차와 고깔
  b.box('#dfe3e1', 3.4, 0.35, -side * 4.3, 2.4, 1.2, 1.4);
  b.box('#3a444a', 3.4, 0.75, -side * 4.3, 1.8, 0.5, 1.42);
  for (const i of [-0.8, 0.8]) for (const j of [-0.55, 0.55]) wh(3.4 + i, -side * 4.3 + j, 0.22);
  for (const [st, e] of [
    [-1.6, 0],
    [20, 19],
    [20, -19],
    [39, 0],
  ])
    trafficCone(b, st, e);
  b.flip(1, 0);
}
function signTex(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'));
  const t = new X3.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
function buildWorld() {
  const R = rng(7);
  wscene.fog = new X3.Fog('#cfe0e8', 2500, 38000); // 구름 조각에만 쓴다
  LU.uN.value = noiseTex(R);
  const sz = matchMedia('(max-width: 760px)').matches ? 1024 : 2048;
  W.sh = new X3.WebGLRenderTarget(sz, sz, { minFilter: X3.NearestFilter, magFilter: X3.NearestFilter });
  LU.uSh.value = W.sh.texture;
  LU.uShP.value = 1 / sz;
  W.shC = new X3.OrthographicCamera(-1, 1, 1, -1, 10, 9000);
  W.shC.layers.set(1);
  W.shM = new X3.MeshDepthMaterial({ depthPacking: X3.RGBADepthPacking, side: X3.DoubleSide });
  // 하늘: 높은 구름은 얼룩 그림을 겹쳐 만든다
  W.sky = new X3.Mesh(
    new X3.SphereGeometry(40000, 32, 24),
    new X3.ShaderMaterial({
      uniforms: LU,
      side: X3.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; uniform sampler2D uN; uniform float uT,uCl; uniform vec3 uSl,uAm; ${SKYFN}
        void main(){ vec3 d=normalize(vD), c=skyC(d);
          if(d.y>.015){ vec2 p=d.xz/(d.y+.09); float a=texture2D(uN,p*.11+uT*.0006).r, b=texture2D(uN,p*vec2(.34,.19)+a*.12).g;
            float k=smoothstep(.5,.86,a*.62+b*.45)*smoothstep(.015,.2,d.y)*.62;
            float g=pow(max(dot(d,uSun),0.),5.); c=mix(c,(uAm*.9+uSl*(.48+.4*g)),k*(1.-uNight*.5)); }
          gl_FragColor=vec4(c,1.); }`,
    }),
  );
  W.sky.renderOrder = -20;
  W.sky.frustumCulled = false;
  lscene.add(W.sky);
  const soft = signTex(128, 128, (g) => {
    const k = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    k.addColorStop(0, '#fff');
    k.addColorStop(0.16, '#fff');
    k.addColorStop(0.24, 'rgba(255,255,255,.45)');
    k.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = k;
    g.fillRect(0, 0, 128, 128);
  });
  W.sun = new X3.Sprite(new X3.SpriteMaterial({ map: soft, fog: false, depthTest: false, depthWrite: false }));
  W.sun.renderOrder = -19;
  lscene.add(W.sun);
  const st = [];
  for (let i = 0; i < 700; i++) {
    const a = R() * 6.283,
      e = Math.asin(R() * 0.96 + 0.04);
    st.push(Math.cos(a) * Math.cos(e) * 38000, Math.sin(e) * 38000, Math.sin(a) * Math.cos(e) * 38000);
  }
  const sg = new X3.BufferGeometry();
  sg.setAttribute('position', new X3.Float32BufferAttribute(st, 3));
  W.stars = new X3.Points(
    sg,
    new X3.PointsMaterial({
      color: '#cfdcf0',
      size: 1.6,
      sizeAttenuation: false,
      fog: false,
      depthTest: false,
      depthWrite: false,
    }),
  );
  W.stars.renderOrder = -18;
  W.stars.frustumCulled = false;
  lscene.add(W.stars);
  W.pt = new X3.ShaderMaterial({
    uniforms: { k: { value: 1 }, px: { value: 1 }, far: { value: 0 }, hl: { value: 1 }, uAp: LU.uAp, uFar: LU.uFar },
    vertexShader: `attribute vec3 color; attribute float sz; uniform vec2 uAp; uniform float k,px,far,hl,uFar; varying vec3 c; varying float a;
      void main(){ vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; float d=-p.z;
        float s = abs(sz); gl_PointSize = px*s*clamp(900./max(d,1.),1.7,9.)*hl; c=color;
        a = (sz<0.? far : k)*clamp(1.25-d/max(26000.,uFar*1.2),0.,1.)*(1.-smoothstep(uAp.x-uAp.y,uAp.x,length(position.xz))); }`,
    // 가운데는 밝은 알맹이, 둘레는 번진 빛. 밤에는 hl이 커져 더 번진다
    fragmentShader: `uniform float hl; varying vec3 c; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
        float q=r*hl, core=max(0.,1.-q*q), halo=(1.-r)*(1.-r)*.42*step(1.01,hl);
        gl_FragColor=vec4(mix(c,vec3(1.),.55*core), min(1.,a*(core*1.5+halo))); }`,
    transparent: true,
    depthWrite: false,
  });
  clouds(R);
  W.ready = 1;
  useAP(S.fl.ap);
}
/* 공항 바꾸기. 처음 쓰는 공항은 이때 만든다 */
function useAP(k) {
  if (!W.ready || W.ap === k) return;
  W.ap = k;
  const t = W.set[k];
  for (const q of Object.values(W.set)) q.g.visible = false;
  if (t) {
    Object.assign(W, t);
    W.g.visible = true;
  } else {
    W.g = new X3.Group();
    wscene.add(W.g);
    W.jb = W.mar = null;
    W.mv = [];
    const A = APT[k],
      R = rng(k === 'ss' ? 11 : 23),
      tw = [];
    ground(k, A);
    airport(k, A, R);
    scenery(k, A, R, tw);
    lightsW(k, A, R, tw);
    W.set[k] = { g: W.g, pts: W.pts, papi: W.papi, jb: W.jb, mv: W.mv, mar: W.mar };
    worldQuality(QLT[QN]); // 새로 만든 공항에도 화질 단계를 맞춘다
  }
  setTime(TOD); // 해의 방향이 공항마다 다르다
  need = true;
}
const inPoly = (p, x, z) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
      c = !c;
  return c;
};
/* 다각형을 세모로 나눈다 */
const tris = (p) => {
  const q = p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1] ? p.slice(0, -1) : p,
    v = q.map((a) => new X3.Vector2(a[0], a[1]));
  return X3.ShapeUtils.triangulateShape(v, []).map((t) => t.map((i) => q[i]));
};
/* 들판 무늬: 한 장이 3km. 김포는 논과 비닐하우스, 제주는 돌담 두른 밭과 귤밭. 실제 필지를 옮긴 것은 아니다 */
function fieldTex(ss) {
  const R = rng(ss ? 5 : 6),
    pick = (a) => a[(R() * a.length) | 0];
  const dots = (g, cols, n, x, y, w, h, r) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = pick(cols);
      g.beginPath();
      g.arc(x + r + R() * (w - 2 * r), y + r + R() * (h - 2 * r), r * (0.6 + R() * 0.6), 0, 6.29);
      g.fill();
    }
  };
  const t = signTex(1024, 1024, (g) => {
    g.fillStyle = ss ? '#7b8f63' : '#6f8457';
    g.fillRect(0, 0, 1024, 1024);
    if (ss) {
      const rice = ['#7f9460', '#8d9c66', '#6f8958', '#99a06a', '#a8a274', '#748c5c', '#86975f'],
        dry = ['#9a8a62', '#8c7a58', '#7c8c58', '#a39a70', '#6d8050'];
      for (let by = 0; by < 1024; by += 128)
        for (let bx = 0; bx < 1024; bx += 128) {
          const kind = R(),
            across = R() < 0.5;
          g.save();
          g.translate(bx + 64, by + 64);
          if (across) g.rotate(Math.PI / 2);
          g.translate(-64, -64);
          if (kind < 0.7 || kind >= 0.74) {
            // 논(좁고 긴 배미)과 밭
            const cols = kind < 0.7 ? rice : dry;
            for (let y = 0; y < 128; y += 11)
              for (let x = 0; x < 128;) {
                const w = Math.min(128 - x, pick([32, 42, 64]));
                g.fillStyle = pick(cols);
                g.fillRect(x, y, w - 1, 10);
                x += w;
              }
          }
          if (kind >= 0.7 && kind < 0.74) {
            // 비닐하우스
            g.fillStyle = '#8a8466';
            g.fillRect(0, 0, 128, 128);
            g.fillStyle = '#b3bab2';
            for (let x = 6; x < 120; x += 8) for (const y of [8, 68]) if (R() < 0.85) g.fillRect(x, y, 4, 50);
          } else if (kind >= 0.88 && kind < 0.95) {
            g.fillStyle = '#6a835a';
            g.fillRect(10, 14, 108, 100);
            dots(g, ['#557048', '#5f7a4e', '#4e6842'], 110, 0, 0, 128, 128, 5);
          }
          g.restore();
        }
      // 수로와 농로
      for (let v = 0; v <= 1024; v += 128) {
        g.fillStyle = v % 256 ? '#5d7158' : '#a9a690';
        const w = v % 256 ? 2 : 3;
        g.fillRect(v - 1, 0, w, 1024);
        g.fillRect(0, v - 1, 1024, w);
      }
      return;
    }
    // 제주: 비뚤비뚤한 밭을 검은 돌담이 두른다. 가장자리가 이어지게 꼭짓점을 되풀이한다
    const N = 32,
      J = Array.from({ length: N * N }, () => [(R() - 0.5) * 20, (R() - 0.5) * 20]),
      C = Array.from({ length: N * N }, () => [R(), R(), R()]),
      at = (i, j) => ((j + N) % N) * N + ((i + N) % N),
      v = (i, j) => [i * 32 + J[at(i, j)][0], j * 32 + J[at(i, j)][1]];
    for (let j = -1; j <= N; j++)
      for (let i = -1; i <= N; i++) {
        const [k, q, p] = C[at(i, j)],
          pts = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)],
          path = () => {
            g.beginPath();
            pts.forEach((a, n) => (n ? g.lineTo(...a) : g.moveTo(...a)));
            g.closePath();
          };
        path();
        g.fillStyle =
          k < 0.46
            ? ['#718a52', '#7f9459', '#668049', '#8a9a62'][(q * 4) | 0]
            : k < 0.6
              ? ['#8c7355', '#7e6a50'][(q * 2) | 0]
              : k < 0.7
                ? '#a09771'
                : k < 0.91
                  ? '#647a4b'
                  : '#4f6a41';
        g.fill();
        if (k >= 0.7) {
          // 귤밭은 줄 맞춘 나무, 곶자왈은 빽빽한 수풀
          g.save();
          g.clip();
          g.fillStyle = k < 0.91 ? '#3b5a36' : '#3d5836';
          const [x0, y0] = [i * 32 - 10, j * 32 - 10],
            step = k < 0.91 ? 7 : 5;
          for (let y = 0; y < 52; y += step)
            for (let x = 0; x < 52; x += step) {
              g.beginPath();
              g.arc(x0 + x + (k < 0.91 ? 0 : ((x * 7 + y * 3) % 5) - 2), y0 + y, k < 0.91 ? 2.2 : 3.2, 0, 6.29);
              g.fill();
            }
          g.restore();
        }
        path();
        g.strokeStyle = p < 0.85 ? '#585a50' : '#75785f';
        g.lineWidth = 1.5;
        g.stroke();
      }
  });
  t.wrapS = t.wrapT = X3.RepeatWrapping;
  return t;
}
function ground(k, A) {
  const plane = (m, ord) => {
    const q = new X3.Mesh(new X3.PlaneGeometry(150000, 150000), m);
    q.rotation.x = -Math.PI / 2;
    q.renderOrder = ord;
    W.g.add(q);
  };
  const mat = (o, kind) => wMat({ depthTest: false, depthWrite: false, side: X3.DoubleSide, ...o }, kind);
  if (k === 'ss') {
    const t = fieldTex(true);
    t.repeat.set(50, 50);
    plane(wMat({ map: t, depthTest: false, depthWrite: false, side: X3.DoubleSide }, 'FLAT'), -10);
    for (const [c, w, o, kind] of [
      ['#8f9f78', 1150, -9.5, 'FLAT'],
      ['#3d6c80', 950, -9, 'WATER'],
    ]) {
      const r = flat();
      for (const l of A.river) {
        r.line(c, l, w);
        for (const p of l) for (let i = 0; i < 10; i++) r.tri(c, p, disc(p, w / 2, i), disc(p, w / 2, i + 1));
      }
      r.mesh(o, kind);
    }
    return;
  }
  plane(mat({ color: '#2c6480' }, 'WATER'), -11);
  W.land = A.coast.concat(A.south);
  const near = flat();
  for (const [c, w] of [
    ['#3b7890', 760],
    ['#4d8c9c', 420],
  ]) {
    near.line(c, A.coast, w);
    // 꺾이는 곳의 틈을 둥글게 메운다
    for (let n = 1; n < A.coast.length - 1; n++) {
      const [a, p, b] = [A.coast[n - 1], A.coast[n], A.coast[n + 1]],
        t = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
      if (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 0.2)
        for (let i = 0; i < 10; i++) near.tri(c, p, disc(p, w / 2, i), disc(p, w / 2, i + 1));
    }
  }
  near.mesh(-10.5, 'WATER');
  const T = tris(W.land),
    g = new X3.BufferGeometry(),
    P3 = [],
    U = [];
  for (const t of T)
    for (const p of t) {
      P3.push(p[0], 0, p[1]);
      U.push(p[0] / 3000, p[1] / 3000);
    }
  g.setAttribute('position', new X3.Float32BufferAttribute(P3, 3));
  g.setAttribute('uv', new X3.Float32BufferAttribute(U, 2));
  const m = new X3.Mesh(g, mat({ map: fieldTex(false) }, 'FLAT'));
  m.renderOrder = -10;
  m.frustumCulled = false;
  W.g.add(m);
  const sh = flat();
  sh.line('#4b4f4c', A.coast, 26);
  sh.mesh(-9);
}
const disc = (p, r, i) => [p[0] + Math.cos(i * 0.6283) * r, p[1] + Math.sin(i * 0.6283) * r];
function airport(k, A, R) {
  const ss = k === 'ss',
    AS = '#5b6266',
    CON = '#8f9696',
    TX = '#70777a',
    YL = '#e9bd33',
    WH = '#eef1ef',
    g = flat(),
    [a2, b2] = A.rw2;
  // 잔디밭, 유도로, 계류장
  if (ss) {
    g.rect('#7f9a63', 90, -1750, 1300, 4300);
    g.rect('#86a169', -180, -1800, 560, 4200);
  } else {
    g.rect('#7f9a63', 130, -1600, 760, 3800);
    g.line('#7f9a63', [a2, b2], 300);
  }
  // 깎은 잔디의 결: 활주로 옆으로 밝고 어두운 띠
  for (let i = 0; i < 9; i++)
    for (const q of [-1, 1]) g.rect(i % 2 ? '#8aa66c' : '#7a965f', q * (37 + i * 13), -A.len / 2, 13, A.len + 200);
  for (const t of A.tw) g.line('#666b64', t, 36); // 갓길
  for (const t of A.tw) g.line('#c9a23a', t, 24.6); // 가장자리 노란 선: 포장을 덮어 바깥 테두리만 남긴다
  for (const t of A.tw) g.line(TX, t, 23.4);
  const ap = ss
    ? A.apron
    : [
        [
          [200, -1440],
          [460, -1440],
          [500, -1950],
          [500, -2400],
          [610, -2590],
          [800, -2740],
          [760, -2860],
          [351, -2700],
          [200, -2600],
        ],
      ];
  for (const p of ap) for (const t of tris(p)) g.tri(CON, ...t);
  if (ss) g.rect(CON, 590, -1080, 130, 760);
  g.mesh(-8);
  const top = paved(),
    con = paved();
  for (const p of ap) con.poly(p);
  if (ss)
    con.poly([
      [525, -1460],
      [525, -700],
      [655, -700],
      [655, -1460],
    ]);
  con.mesh(-7.5);
  for (const t of A.tw) top.strip(t, 23.4, 0);
  // 활주로: a에서 b 쪽으로 그린다
  const r = flat(),
    rwy = (a, b, w, full, ends) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        at = (x, s) => [a[0] + u[0] * s - u[1] * x, a[1] + u[1] * s + u[0] * x],
        bar = (c, x, s, ww, ll) =>
          r.quad(
            c,
            at(x - ww / 2, s - ll / 2),
            at(x - ww / 2, s + ll / 2),
            at(x + ww / 2, s + ll / 2),
            at(x + ww / 2, s - ll / 2),
          );
      bar('#6b7275', 0, l / 2, w + 15, l + 130);
      bar(AS, 0, l / 2, w, l);
      if (ends) {
        bar('#858c8d', 0, ends[0] / 2, w, ends[0]);
        bar('#858c8d', 0, l - ends[1] / 2, w, ends[1]);
      }
      top.strip([a, b], w, l);
      // 활주로 앞뒤의 노란 갈매기표: 굴러도 되는 곳이 아니라는 뜻
      for (const e of [0, 1])
        for (const d of [6, 30]) {
          const s = (q) => (e ? l + q : -q);
          r.line(YL, [at(-w / 2, s(d + 22)), at(0, s(d)), at(w / 2, s(d + 22))], 0.9);
        }
      // 바퀴 자국: 닿는 곳에 몰려 있다
      for (let i = 0; i < 26; i++)
        for (const e of [0, 1]) {
          const s = 260 + R() * 420,
            o = (R() - 0.5) * 5;
          for (const q of [-3.8, 3.8]) bar(i % 3 ? '#454b4e' : '#3c4144', q + o, e ? l - s : s, 0.3, 30 + R() * 90);
        }
      for (const q of [-1, 1]) bar(WH, q * (w / 2 - 0.9), l / 2, 0.9, l);
      for (let s = 110; s < l - 100; s += 60) bar(WH, 0, s, 0.9, 30);
      const n = w > 50 ? 8 : 6;
      for (const e of [0, 1]) {
        const s = (d) => (e ? l - d : d);
        for (let i = 0; i < n; i++) for (const q of [-1, 1]) bar(WH, q * (3 + i * 3.1), s(21), 1.8, 30);
        if (full)
          for (const q of [-1, 1]) {
            bar(WH, q * 9.5, s(425), 7, 50); // 조준점: 400m에서 시작
            for (const [d, m] of [
              [150, 3],
              [300, 3],
              [600, 2],
              [750, 2],
              [900, 1],
            ])
              for (let i = 0; i < m; i++) bar(WH, q * (8 + i * 3.6), s(d + 11), 1.8, 22.5);
          }
      }
    };
  rwy(a2, b2, ss ? 60 : 45, ss);
  rwy([0, 0], [0, -A.len], 45, 1, ss && [151, 156]);
  for (const t of A.tw.concat(
    A.pp.filter((l) => !l.some((p) => OWN[k] && Math.hypot(p[0] - OWN[k][0], p[1] - OWN[k][1]) < 20)),
  ))
    r.line(YL, t, 0.3);
  for (const q of ['push', 'taxi', 'line', 'vacate', 'stand'])
    if (ss === ['push', 'taxi', 'line'].includes(q))
      r.line(
        YL,
        // 활주로 가운데 흰 선과 겹치는 곳은 빼고 1m 옆에서 멈춘다
        ROUTE[q].p.filter((p, i, a) => (i % 4 === 0 || i === a.length - 1) && Math.abs(p[0]) > 1),
        0.3,
      );
  if (ss) {
    for (const x of [84, 85.2]) r.rect(YL, x, -17, 0.4, 26);
    for (const x of [86.6, 87.8]) for (let z = -29; z < -4; z += 1.8) r.rect(YL, x, z, 0.4, 0.9);
  }
  r.mesh(-7);
  top.mesh(-5.5);
  const num = (t, x, z, rot, w = 9, h = 16, L) => {
    const m = new X3.Mesh(
      new X3.PlaneGeometry(w, h),
      wMat(
        {
          map: signTex(128, 228, (c) => {
            c.fillStyle = WH;
            c.font = '700 110px B612,sans-serif';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            if (L) c.fillText(L, 64, 180);
            c.scale(0.86, 1.2);
            c.fillText(t, 74, L ? 55 : 95);
          }),
          transparent: true,
          depthWrite: false,
        },
        'FLAT',
      ),
    );
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(x, 0, z);
    m.renderOrder = -6;
    W.g.add(m);
  };
  const two = (t) => [t.slice(0, 2), t[2]];
  const [n1, l1] = two(A.rw),
    [n2, l2] = two(A.op);
  num(n1, 0, -56, 0, 13, 23, l1);
  num(n2, 0, -A.len + 56, Math.PI, 13, 23, l2);
  const an = Math.atan2(-(b2[0] - a2[0]), -(b2[1] - a2[1])),
    al = (d, p = a2, s = 1) => [p[0] - Math.sin(an) * d * s, p[1] - Math.cos(an) * d * s];
  num(ss ? '32' : '13', ...al(56), an, 13, 23, ss ? 'L' : '');
  num(ss ? '14' : '31', ...al(56, b2, -1), an + Math.PI, 13, 23, ss ? 'R' : '');
  // 건물. 바닥 모양은 실제, 높이와 겉모습은 어림
  const b = blocks(),
    tb = blocks(),
    lit = blocks(),
    area = (p) => p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0),
    build = (p, h, wall, roof, glass) => {
      const o = area(p) > 0 ? 1 : -1;
      for (let i = 0; i < p.length - 1; i++) {
        const [c, d] = [p[i], p[i + 1]],
          l = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1,
          nx = ((d[1] - c[1]) / l) * o,
          nz = (-(d[0] - c[0]) / l) * o,
          s = 0.86 - 0.16 * nx + 0.1 * nz,
          q = (e, y, w) => [e[0] + nx * w, y, e[1] + nz * w];
        const m = Math.round(l / 9) || 1,
          t = (f) => [c[0] + (d[0] - c[0]) * f, c[1] + (d[1] - c[1]) * f],
          // 벽을 따라 붙는 덩어리: f0~f1 사이, 벽에서 w0~w1, 높이 y0~y1
          bar = (col, f0, f1, w0, w1, y0, y1) => {
            const [e, g] = [t(f0), t(f1)];
            tb.face(col, s, q(e, y0, w1), q(g, y0, w1), q(g, y1, w1), q(e, y1, w1));
            tb.face(col, 1, q(e, y1, w0), q(e, y1, w1), q(g, y1, w1), q(g, y1, w0));
            tb.face(col, 0.7, q(e, y0, w0), q(e, y0, w1), q(g, y0, w1), q(g, y0, w0));
            tb.face(col, 0.8, q(e, y0, w0), q(e, y0, w1), q(e, y1, w1), q(e, y1, w0));
            tb.face(col, 0.8, q(g, y0, w0), q(g, y0, w1), q(g, y1, w1), q(g, y1, w0));
          };
        tb.face(wall, s, q(c, 0, 0), q(d, 0, 0), q(d, h, 0), q(c, h, 0));
        const ov = 1.6 / l;
        bar(roof, -ov, 1 + ov, 0, 1.9, h - 0.9, h + 0.4); // 처마
        if (l > 26)
          // 옥상 설비
          for (let x = 12; x < l - 10; x += 17 + R() * 22) {
            const w = 3 + R() * 5;
            bar(R() < 0.5 ? '#a9b2b5' : '#8f9a9f', x / l, (x + w) / l, -5 - R() * 3, -3, h, h + 1.2 + R() * 1.8);
          }
        if (!glass || l < 6) continue;
        bar('#8c979d', 0, 1, 0, 2.6, 4.45, 4.75); // 아래층 차양
        bar('#dfe4e6', 0, 1, 0, 0.7, 11.9, 12.6); // 층 사이 띠
        for (let j = 0; j <= m; j++) bar('#eceff0', j / m - 0.28 / l, j / m + 0.28 / l, 0, 0.95, 0, h - 0.9); // 기둥
        for (let j = 0; j < m; j++)
          for (const [y0, y1] of glass)
            lit.face(
              '#ffffff',
              s,
              q(t((j + 0.05) / m), y0, 0.25),
              q(t((j + 0.95) / m), y0, 0.25),
              q(t((j + 0.95) / m), y1, 0.25),
              q(t((j + 0.05) / m), y1, 0.25),
            );
      }
      for (const t of tris(p)) tb.face(roof, 1.05, ...[t[0], t[1], t[2], t[2]].map((q) => [q[0], h, q[1]]));
    };
  for (const p of A.term)
    build(p, 19, '#c6ced2', '#e6eaeb', [
      [5.5, 11.5],
      [13, 16],
    ]);
  for (const p of A.hang) build(p, 24, '#b7c2c8', '#93a2ab');
  // 탑승교
  for (const l of A.jb) {
    if (OWNJB[k].some(([x, z]) => Math.hypot(l[0][0] - x, l[0][1] - z) < 2)) continue; // 내 자리 것은 따로 움직인다
    for (let i = 0; i < l.length - 1; i++) {
      const [c, d] = [l[i], l[i + 1]],
        e = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1,
        nx = ((d[1] - c[1]) / e) * 1.6,
        nz = (-(d[0] - c[0]) / e) * 1.6,
        q = (p, s, y) => [p[0] + nx * s, y, p[1] + nz * s];
      for (const s of [-1, 1]) {
        b.face('#a5b1b7', 0.85, q(c, s, 4), q(d, s, 4), q(d, s, 7), q(c, s, 7));
        lit.face('#ffffff', 0.9, q(c, s * 1.04, 5.1), q(d, s * 1.04, 5.1), q(d, s * 1.04, 6.2), q(c, s * 1.04, 6.2));
      }
      b.face('#b9c3c8', 1.05, q(c, 1, 7), q(d, 1, 7), q(d, -1, 7), q(c, -1, 7));
      b.face('#7d8a91', 0.6, q(c, 1, 4), q(d, 1, 4), q(d, -1, 4), q(c, -1, 4));
      b.box('#5d686e', d[0], 0, d[1], 0.9, 4, 0.9);
    }
  }
  // 세워 둔 비행기: 내 자리 둘레는 비운다
  const own = ss ? [543, -1026] : [476, -2202],
    tails = ['#2f6ea5', '#c4483c', '#2f8f7a', '#e0a23a', '#5d5590'],
    spot = [];
  const hl = hull();
  const park = (x, z, d) => {
    if (Math.hypot(x - own[0], z - own[1]) < 48 || spot.some((q) => Math.hypot(q[0] - x, q[1] - z) < 46)) return;
    spot.push([x, z]);
    hl.plane(x - d * 5, z, d, tails[spot.length % 5]);
    service(b, x - d * 5, z, d, spot.length);
  };
  detail(k, A, b, own);
  standGear(b, own);
  if (ss) {
    for (const [x, z] of A.st) if (x > 500 && x < 556 && z < -740 && z > -1420) park(x - 2, z, 1);
    for (const [x, z] of A.st) if (x > 255 && x < 275 && z < 120 && z > -1450 && R() < 0.45) park(x, z, -1);
  } else {
    for (const [x, z] of [
      [478, -2273],
      [480, -2128],
      [455, -2070],
      [460, -1966],
      [470, -1802],
      [440, -1597],
    ])
      park(x, z, 1);
    for (const z of [-1557, -1833, -1950, -2118, -2201, -2304, -2390]) park(232, z, -1);
  }
  hl.mesh();
  // 관제탑
  const [tx, tz, th] = ss ? [820, -600, 60] : [640, -1750, 55]; // 자리와 높이는 어림
  b.tube('#dfe4e4', tx, 0, tz, 5.5, 4.2, th, 1, 16);
  b.tube('#b9c3c8', tx, th, tz, 4.2, 9, 5, 1, 16);
  lit.tube('#9fc3d6', tx, th + 5, tz, 8.4, 9.6, 5, 1, 16);
  b.tube('#eef1f0', tx, th + 10, tz, 10, 7, 2, 1, 16);
  b.tube('#c9483c', tx, th + 12, tz, 0.4, 0.2, 12, 1, 6);
  // 표지판, 바람 자루
  if (ss)
    for (const z of [-36, 2]) {
      b.box('#c02a22', 86, 0.5, z, 0.4, 1.3, 4);
      b.box('#f2f4f2', 86.25, 0.8, z, 0.05, 0.7, 2.6);
    }
  b.tube('#dfe3e3', -70, 0, -330, 0.16, 0.12, 7, 1, 6);
  b.tube('#ef7c34', -70, 6.6, -330, 0.7, 0.35, 4, 0, 8);
  // 활주로 가장자리 등 기둥
  for (let z = 0; z >= -A.len; z -= 60) for (const x of [-24, 24]) b.box('#e7c23c', x, 0, z, 0.22, 0.34, 0.22);
  b.mesh();
  tb.mesh(0, 'TERM');
  const lm = wMat({ vertexColors: true, color: TODS[TOD].lit, side: X3.DoubleSide }, 'GLASS');
  W.lit.push(lm);
  lit.mesh(lm);
  if (!ss) return;
  // 견인차: 후진할 때만 붙는다. 좌표는 비행기 기준점이 0, 기수가 -z. 앞바퀴는 z 2.8이다
  const t = blocks(),
    yl = '#d9a520';
  t.box('#2c3338', 0, 0.35, -5.2, 2.5, 0.25, 5);
  t.box(yl, 0, 0.6, -5.2, 2.7, 0.55, 5.2);
  t.box(yl, 0, 1.15, -7.1, 2.5, 0.32, 1.4); // 기관 덮개
  t.box('#33393d', 0, 1.2, -7.83, 1.7, 0.2, 0.04);
  t.box(yl, 0, 1.15, -3.4, 2.6, 0.18, 1.6);
  // 운전실: 아래 벽, 유리, 기둥, 지붕, 경광등
  t.box(yl, 0, 1.15, -5.35, 2.3, 0.4, 1.9);
  t.box('#2b414f', 0, 1.55, -5.35, 2.2, 0.75, 1.8);
  for (const q of [-1.11, 1.11]) for (const z of [-6.26, -5.35, -4.44]) t.box(yl, q, 1.55, z, 0.09, 0.75, 0.09);
  t.box(yl, 0, 2.3, -5.35, 2.4, 0.14, 2);
  t.box('#f6a821', 0, 2.44, -5.35, 0.22, 0.2, 0.22);
  for (const q of [-0.9, 0.9]) {
    t.box('#f2f4ee', q, 0.85, -7.82, 0.3, 0.18, 0.04);
    t.box('#b9362c', q, 0.85, -2.58, 0.3, 0.14, 0.04);
  }
  for (let i = 0; i < 9; i++) t.box(i % 2 ? '#17191b' : yl, -1.2 + i * 0.3, 0.6, -2.57, 0.3, 0.2, 0.03);
  for (const q of [-1.28, 1.28]) for (const z of [-6.8, -3.6]) t.wheel(q, z, 0.58, 0.42);
  // 견인 막대: 가운데 작은 바퀴와 앞바퀴를 무는 갈래
  t.box('#8b9498', 0, 0.55, -2.45, 0.3, 0.14, 0.3);
  t.box('#d8dcda', 0, 0.42, -0.1, 0.17, 0.17, 4.9);
  for (const q of [-0.3, 0.3]) t.wheel(q, -0.9, 0.18, 0.12);
  t.box('#8b9498', 0, 0.18, -0.9, 0.5, 0.25, 0.08);
  t.box('#c23a30', 0, 0.42, 2.38, 0.74, 0.17, 0.16);
  for (const q of [-0.3, 0.3]) t.box('#c23a30', q, 0.42, 2.66, 0.12, 0.14, 0.44);
  W.tug = t.mesh();
}
/* 포장 겉면의 잔무늬를 덧그린다. 좌표 rw = [가운데에서 옆으로, 길이 방향, 종류(활주로는 길이, 유도로 0, 콘크리트 -1)] */
function paved() {
  const P3 = [],
    Q = [],
    tri = (...v) => v.forEach(([p, r]) => (P3.push(p[0], 0, p[1]), Q.push(...r)));
  const o = {
    strip: (p, w, kind) => {
      let s = 0;
      for (let i = 0; i < p.length - 1; i++) {
        const [a, b] = [p[i], p[i + 1]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = (-(b[1] - a[1]) / l) * (w / 2),
          nz = ((b[0] - a[0]) / l) * (w / 2),
          at = (e, k, t) => [
            [e[0] + nx * k, e[1] + nz * k],
            [(k * w) / 2, t, kind],
          ],
          [c, d, e, f] = [at(a, 1, s), at(b, 1, s + l), at(b, -1, s + l), at(a, -1, s)];
        tri(c, d, e);
        tri(c, e, f);
        s += l;
      }
    },
    poly: (p) => {
      for (const t of tris(p)) tri(...t.map((q) => [q, [q[0], q[1], -1]]));
    },
    mesh: (ord) => {
      const g = new X3.BufferGeometry();
      g.setAttribute('position', new X3.Float32BufferAttribute(P3, 3));
      g.setAttribute('rw', new X3.Float32BufferAttribute(Q, 3));
      const m = new X3.Mesh(g, wMat({ transparent: true, depthWrite: false, side: X3.DoubleSide }, 'PAVE'));
      m.renderOrder = ord;
      m.frustumCulled = false;
      W.g.add(m);
    },
  };
  return o;
}
/* 글자가 적힌 유도로 표지판. rot은 보는 쪽(0이면 +z) */
function sign(t, x, z, rot, bg, fg) {
  const w = 0.75 * t.length + 0.6,
    m = new X3.Mesh(
      new X3.PlaneGeometry(w, 1.1),
      wMat({
        map: signTex(64 * t.length + 48, 96, (g) => {
          g.fillStyle = bg;
          g.fillRect(0, 0, 999, 96);
          g.strokeStyle = fg;
          g.lineWidth = 5;
          if (bg === '#14181a') g.strokeRect(5, 5, 64 * t.length + 38, 86);
          g.fillStyle = fg;
          g.font = '700 74px B612,sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(t, 32 * t.length + 24, 52, 64 * t.length + 20);
        }),
      }),
    );
  m.position.set(x + Math.sin(rot) * 0.22, 1, z + Math.cos(rot) * 0.22);
  m.rotation.y = rot;
  W.g.add(m);
  return w;
}
/* 내 자리에 붙는 탑승교. root는 회전 기둥, dock은 문에 붙었을 때 머리의 가운데, back은 물러난 자리.
   dock은 앞문(L1: 기수에서 5.05m, 동체 반폭 1.95m)에 주름막 끝(머리 가운데에서 2.4m)이 닿게 잡았다.
   바깥 비행기의 문 자리가 바뀌면 함께 고친다 */
/* 지도 자료에 있는 탑승교 가운데 내 자리 것(첫 점). 이것은 고정으로 그리지 않고 따로 움직인다 */
const OWNJB = {
  ss: [[579.3, -1035.9]],
  pc: [[467.9, -2200.7]],
};
const JBS = {
  ss: { root: [564.9, -1037], dock: [540.25, -1030.4], back: [556, -1044] },
  pc: { root: [491.6, -2229.1], dock: [473.25, -2206.4], back: [482, -2222] },
};
const jbSm = (v) => ((v = Math.max(0, Math.min(1, v))), v * v * (3 - 2 * v));
/* 머리의 자리. k 0→0.66은 회전 기둥을 중심으로 돌며 늘어나고, 0.66→0.88은 문 앞에서 곧게 다가간다.
   마지막은 주름막만 내민다. 물러날 때는 거꾸로라서 주름막, 곧게 후진, 돌아 나가기 순서가 된다 */
function jbPos({ root, dock, back }, k) {
  const pre = [dock[0], dock[1] - 2.6];
  if (k >= 0.66) return [dock[0], pre[1] + (dock[1] - pre[1]) * jbSm((k - 0.66) / 0.22)];
  const e = jbSm(k / 0.66),
    pol = (p) => [Math.atan2(p[1] - root[1], p[0] - root[0]), Math.hypot(p[0] - root[0], p[1] - root[1])],
    [a0, l0] = pol(back),
    [a1, l1] = pol(pre),
    a = a0 + (((a1 - a0 + 9.4248) % 6.2832) - 3.1416) * e,
    l = l0 + (l1 - l0) * e;
  return [root[0] + Math.cos(a) * l, root[1] + Math.sin(a) * l];
}
function ownBridge(k) {
  const J = JBS[k],
    LEN = 10.4,
    glass = wMat({ vertexColors: true, color: TODS[TOD].lit, side: X3.DoubleSide }, 'GLASS'),
    group = (at, ...c) => {
      const g = new X3.Group();
      if (c.length) g.add(...c);
      at.add(g);
      return g;
    };
  W.lit.push(glass);
  // 늘어나는 통로 한 칸. 안쪽 칸일수록 조금 좁고 낮다
  const tunnel = (w, col) => {
    const b = blocks(),
      g = blocks(),
      y = (1.75 - w) * 0.45,
      h = 2.75 - (1.75 - w);
    b.box('#59646b', LEN / 2, y - 0.26, 0, LEN, 0.26, w * 2 + 0.12);
    b.box('#d5dbde', LEN / 2, y + h, 0, LEN, 0.14, w * 2 + 0.16);
    for (const s of [-1, 1]) {
      b.box(col, LEN / 2, y, s * w, LEN, 0.95, 0.06);
      b.box(col, LEN / 2, y + 2.05, s * w, LEN, h - 2.05, 0.06);
      b.box('#7c878e', LEN / 2, y + 0.46, s * (w + 0.035), LEN, 0.05, 0.02);
      g.box('#ffffff', LEN / 2, y + 0.95, s * w, LEN, 1.1, 0.03);
      for (let x = 0; x <= 8; x++) b.box('#87929a', (LEN * x) / 8, y + 0.95, s * (w + 0.01), 0.08, 1.1, 0.07);
      for (const x of [0.11, LEN - 0.11]) b.box('#737e85', x, y - 0.26, s * (w + 0.04), 0.22, h + 0.4, 0.09);
    }
    for (const x of [0.11, LEN - 0.11]) b.box('#737e85', x, y + h + 0.08, 0, 0.22, 0.12, w * 2 + 0.18);
    const t = new X3.Group();
    t.add(b.mesh(), g.mesh(glass));
    return t;
  };
  // 터미널에서 나오는 고정 통로와 둥근 회전 기둥
  const r = blocks(),
    rg = blocks();
  r.tube('#8d989e', 0, 0, 0, 0.75, 0.6, 3.15, 1, 14);
  r.tube('#59646b', 0, 3.1, 0, 2.4, 2.4, 0.3, 1, 20);
  r.tube('#c6ced2', 0, 3.4, 0, 2.25, 2.25, 0.95, 1, 20);
  rg.tube('#ffffff', 0, 4.35, 0, 2.23, 2.23, 1.1, 1, 20);
  r.tube('#c6ced2', 0, 5.45, 0, 2.25, 2.25, 0.7, 1, 20);
  r.tube('#d5dbde', 0, 6.15, 0, 2.45, 2.4, 0.2, 1, 20);
  r.tube('#a9b2b7', 0, 6.35, 0, 2.4, 0.05, 0.25, 1, 20);
  if (k === 'ss') {
    r.box('#c6ced2', 9, 3.4, 0.6, 14, 2.75, 3.3);
    r.box('#d5dbde', 9, 6.15, 0.6, 14, 0.2, 3.5);
    for (const s of [-1, 1]) {
      rg.box('#ffffff', 9, 4.35, 0.6 + s * 1.66, 13.6, 1.1, 0.04);
      for (let x = 3; x <= 15; x += 1.5) r.box('#87929a', x, 4.35, 0.6 + s * 1.68, 0.09, 1.1, 0.04);
    }
  }
  const rm = group(W.g, r.mesh(), rg.mesh(glass));
  rm.position.set(J.root[0], 0, J.root[1]);
  const g = group(W.g);
  g.position.copy(rm.position);
  const t = [tunnel(1.75, '#b3bec4'), tunnel(1.6, '#c1cbd0'), tunnel(1.45, '#cfd7db')],
    arm = group(g, ...t);
  arm.position.y = 3.4;
  // 바퀴 달린 다리: 두 기둥과 가로대. 아래의 바퀴 대차는 가는 방향으로 돈다
  const w = blocks();
  for (const s of [-1, 1]) {
    w.tube('#aeb7bc', 0, 1.15, s * 1.98, 0.23, 0.23, 1.15, 1, 10);
    w.tube('#6c767c', 0, 2.3, s * 1.98, 0.14, 0.14, 0.75, 1, 10);
  }
  w.box('#8b969c', 0, 2.9, 0, 0.5, 0.3, 4.4);
  w.box('#8b969c', 0, 1.75, 0, 0.2, 0.16, 3.9);
  w.box('#e0b02c', 0, 1.05, 0, 0.5, 0.35, 4.4);
  w.tube('#5d686e', 0, 0.75, 0, 0.3, 0.3, 0.35, 1, 10);
  const wh = group(g, w.mesh()),
    y = blocks();
  y.box('#e0b02c', 0, 0.5, 0, 2.2, 0.28, 0.4);
  for (const x of [-1.05, 1.05]) {
    y.tube('#17191b', x - 0.25, 0.55, 0, 0.55, 0.55, 0.5, 0, 14);
    for (const e of [-0.25, 0.25]) {
      y.tube('#1f2224', x + e, 0.55, 0, 0.55, 0.24, 0, 0, 14);
      y.tube('#9aa3a8', x + e, 0.55, 0, 0.24, 0.01, 0, 0, 14);
    }
  }
  const bog = group(wh, y.mesh());
  bog.rotation.y = Math.PI / 2;
  // 문에 대는 머리(바닥이 y 0, 비행기는 +z 쪽). 오른쪽에 조작실 창, 문, 지상으로 내려가는 계단
  const c = blocks(),
    cg = blocks();
  c.tube('#59646b', 0, -0.34, 0, 1.75, 1.75, 0.34, 1, 18);
  c.tube('#59646b', 0, -0.34, 0, 1.75, 0.01, 0, 1, 18);
  c.box('#c1cbd0', 0, 0, -0.05, 3.3, 2.75, 2.7);
  c.box('#d5dbde', 0, 2.75, -0.05, 3.5, 0.18, 2.9);
  c.box('#f6a821', 1.2, 2.93, 0.7, 0.2, 0.2, 0.2);
  c.box('#39444b', 0, 0.02, 1.31, 2.3, 2.35, 0.03);
  c.box('#39444b', 1.66, 0, -0.6, 0.03, 2.1, 0.85);
  cg.box('#ffffff', 1.66, 1.15, 0.55, 0.04, 1.05, 1.25);
  cg.box('#ffffff', -1.66, 1.15, 0.25, 0.04, 1.05, 1.9);
  cg.box('#ffffff', 0, 1.15, -1.41, 2.6, 1.05, 0.04);
  for (const z of [-0.08, 0.55, 1.18]) c.box('#737e85', 1.68, 1.15, z, 0.03, 1.05, 0.07);
  // 계단: 발판, 옆판, 난간
  c.box('#8d999f', 2.2, -0.1, -0.5, 1.1, 0.1, 1.2);
  for (let i = 1; i <= 11; i++) c.box('#8d999f', 2.2, -i * 0.276 - 0.05, -1.1 - i * 0.3 + 0.15, 1, 0.05, 0.3);
  for (const x of [1.68, 2.72]) {
    const rail = (col, lo, hi) =>
      c.face(col, 0.85, [x, lo, -1.1], [x, lo - 3.3, -4.6], [x, hi - 3.3, -4.6], [x, hi, -1.1]);
    rail('#6f7b81', -0.24, 0.02);
    rail('#e0b02c', 0.98, 1.07);
    for (let i = 0; i <= 3; i++) c.box('#8d999f', x, -i * 1.1, -1.1 - i * 1.167, 0.06, 1.05, 0.06);
    c.box('#e0b02c', x, 0.98, -0.5, 0.06, 0.09, 1.2);
  }
  // 주름막: 접히는 천 덮개. z 배율로 내밀고 접는다
  const h = blocks();
  for (let i = 0; i < 6; i++) {
    const col = i % 2 ? '#4b545a' : '#6a747b',
      hw = i % 2 ? 1.42 : 1.5,
      top = i % 2 ? 2.48 : 2.56,
      z = i * 0.183 + 0.092;
    for (const s of [-1, 1]) h.box(col, s * (hw - 0.1), 0, z, 0.2, top, 0.183);
    h.box(col, 0, top - 0.24, z, hw * 2, 0.24, 0.183);
  }
  h.face('#434b51', 0.9, [-1.42, 2.5, 1.1], [1.42, 2.5, 1.1], [1.42, 2.05, 1.5], [-1.42, 2.05, 1.5]);
  h.box('#8b969c', 0, -0.1, 0.55, 2.7, 0.1, 1.1);
  h.box('#e0b02c', 0, -0.14, 1.07, 2.7, 0.14, 0.08);
  const hood = new X3.Group();
  hood.add(h.mesh());
  hood.position.z = 1.3;
  const cab = group(g, c.mesh(), cg.mesh(glass), hood);
  cab.position.y = 3.3;
  W.jb = { g, arm, t, wh, bog, cab, hood, J, LEN, k: 1, at: -1 };
}
/* 탑승교를 S.fl.jk에 맞춰 놓는다. 자리가 바뀌었으면 true */
function bridge() {
  const B = W.jb;
  if (!B) return false;
  B.k = S.fl.jk === undefined ? jbWant() : S.fl.jk;
  if (B.k === B.at) return false;
  B.at = B.k;
  const { root } = B.J,
    rel = (k) => {
      const p = jbPos(B.J, k);
      return [p[0] - root[0], p[1] - root[1]];
    },
    [x, z] = rel(B.k),
    a = Math.atan2(-z, x),
    l = Math.hypot(x, z),
    // 다리가 선 자리. 바퀴가 굴러가는 방향을 앞뒤의 차이로 구한다
    foot = (k) => {
      const [u, v] = rel(k),
        s = 1 - 5 / Math.hypot(u, v);
      return [u * s, v * s];
    },
    p = foot(Math.max(0, B.k - 0.01)),
    q = foot(Math.min(1, B.k + 0.01));
  B.g.rotation.y = a;
  B.arm.rotation.z = Math.atan2(-0.1, l);
  B.t[1].position.x = Math.max(0, (l - B.LEN) / 2);
  B.t[2].position.x = Math.max(0, l - B.LEN);
  B.wh.position.x = l - 5;
  if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02) B.bog.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]) - a;
  B.cab.position.x = l;
  B.cab.rotation.y = -a;
  B.hood.scale.z = 0.2 + 0.8 * jbSm((B.k - 0.88) / 0.12);
  return true;
}
/* 작은 것들: 조명탑, 표지판, 정지선, 계기착륙 안테나, 돌아다니는 차, 유도하는 사람, 새, 다른 비행기 */
function detail(k, A, b, own) {
  const ss = k === 'ss',
    f = flat(),
    zs = (
      ss
        ? A.st.filter(([x, z]) => x > 500 && x < 556 && z < -740 && z > -1420)
        : [
            [478, -2273],
            [480, -2128],
            [470, -1802],
            [460, -1966],
          ]
    )
      .filter(([x, z]) => Math.hypot(x - own[0], z - own[1]) > 15)
      .concat([own])
      .sort((p, q) => p[1] - q[1]);
  W.mast = [];
  zs.forEach(([x, z], i) => {
    f.rect('#e9bd33', x - 24, z, 62, 0.35);
    f.rect('#eef1ef', x + 3, z, 0.5, 6);
    f.rect('#c23a30', x + 7, z, 0.3, 30);
    const n = zs[i + 1];
    if (!n || n[1] - z < 30) return;
    const mx = (ss ? 20 : 12) + Math.min(x, n[0]),
      mz = (z + n[1]) / 2;
    if (A.term.some((t) => inPoly(t, mx, mz)) || Math.abs(mz - own[1]) < 20) return;
    W.mast.push([mx, mz]);
  });
  // 차가 다니는 길
  const lane = ss ? 487 : 431;
  for (const q of [-3.6, 3.6]) f.rect('#eef1ef', lane + q, ss ? -1080 : -2060, 0.2, ss ? 640 : 560);
  for (let z = ss ? -1390 : -2330; z < (ss ? -770 : -1790); z += 8) f.rect('#eef1ef', lane, z, 0.16, 3);
  f.mesh(-6.5);
  for (const [x, z] of W.mast) {
    b.tube('#9aa5aa', x, 0, z, 0.38, 0.2, 24, 1, 8);
    b.box('#6f7b81', x, 23.4, z, 1.2, 0.3, 4.6);
    for (const q of [-1.7, -0.6, 0.6, 1.7]) b.box('#e9eef0', x - 0.5, 23.7, z + q, 0.5, 0.6, 0.8);
  }
  // 활주로 끝의 방위각 안테나(주황색 줄)와 옆의 활공각 안테나
  for (let x = -14; x <= 14; x += 2) {
    b.box('#d9531e', x, 0, -A.len - 290, 0.12, 2.6, 0.12);
    b.box('#d9531e', x, 1.6, -A.len - 290, 1.3, 0.16, 0.9);
  }
  b.box('#e9ecea', 120 * (ss ? -1 : 1) * 0.9, 0, -310, 3, 2.6, 4);
  for (let i = 0; i < 8; i++) b.box(i % 2 ? '#f2f4f2' : '#d2452f', -108 * (ss ? 1 : -1), i * 1.7, -318, 0.5, 1.7, 0.5);
  // 표지판: 글자는 실제 유도로 이름, 자리는 어림
  const S0 = ss
    ? [
        ['A', 359, -560, Math.PI, 1],
        ['R', 430, -880, Math.PI, 1],
        ['A', 358, -130, Math.PI, 1],
      ]
    : [
        ['P6', 62, -1640, 0, 0],
        ['P', 196, -2010, 0, 1],
        ['R', 338, -2078, -Math.PI / 2, 1],
      ];
  for (const [t, x, z, r, loc] of S0) {
    const w = sign(t, x, z, r, loc ? '#14181a' : '#f2c21c', loc ? '#f2c21c' : '#14181a'),
      sd = Math.abs(Math.sin(r)) > 0.5;
    b.box('#2b3033', x, 0.2, z, sd ? 0.36 : w, 1.35, sd ? w : 0.36);
  }
  if (ss) for (const z of [-36, 2]) sign('14L-32R', 86.1, z, Math.PI / 2, '#c02a22', '#f4f6f4');
  // 돌아다니는 차
  const put = (m) => {
      m.traverse((q) => q.layers.disable(1));
      const g = new X3.Group();
      g.add(m);
      W.g.add(g);
      return g;
    },
    car = (col, l, h, top) => {
      const c = blocks();
      c.box(col, 0, 0.45, 0, 2, h, l);
      c.box('#26323a', 0, 0.45 + h, l * top, 1.85, 0.75, l * 0.5);
      c.box(col, 0, 1.2 + h, l * top, 1.9, 0.1, l * 0.52);
      c.box('#f6a821', 0, 1.3 + h, l * top, 0.5, 0.16, 0.3);
      for (const x of [-0.92, 0.92]) for (const z of [-0.32, 0.32]) c.wheel(x, z * l, 0.37, 0.28);
      for (const x of [-0.65, 0.65]) {
        c.box('#f2f4ee', x, 0.75, l / 2, 0.35, 0.16, 0.04);
        c.box('#b9362c', x, 0.75, -l / 2, 0.35, 0.14, 0.04);
      }
      return c.mesh();
    },
    bus = () => {
      const c = blocks();
      c.box('#e8ecec', 0, 0.4, 0, 2.7, 2.7, 12);
      c.box('#22303a', 0, 1.5, 0, 2.74, 1.1, 11.2);
      c.box('#2f6ea5', 0, 0.7, 0, 2.75, 0.35, 12.04);
      for (const x of [-1.22, 1.22]) for (const z of [-4, 4]) c.wheel(x, z, 0.5, 0.36);
      for (let z = -5.6; z <= 5.6; z += 1.4) c.box('#e8ecec', 0, 1.5, z, 2.76, 1.1, 0.14);
      return c.mesh();
    },
    z0 = ss ? -1400 : -2340,
    z1 = ss ? -760 : -1780;
  W.mv = [
    { g: put(car('#e6e8e4', 4.4, 0.7, 0.08)), x: lane + 1.8, z0, z1, d: 1, v: 8, z: z0 + 120 },
    { g: put(car('#d9b02c', 3.2, 0.8, -0.1)), x: lane - 1.8, z0, z1, d: -1, v: 5.5, z: z0 + 420 },
    { g: put(bus()), x: lane + 1.8, z0, z1, d: 1, v: 7, z: z0 + 330 },
  ];
  if (ss)
    W.mv.push(
      { g: put(car('#dfe4e6', 4.2, 0.8, 0.1)), x: 571, z0: -1046, z1: -800, d: 1, v: 5, z: -960, turn: 1 },
      { g: put(car('#3f6d8c', 3, 0.7, -0.12)), x: 568, z0: -1040, z1: -850, d: -1, v: 3.6, z: -880, turn: 1 },
    );
  // 다른 비행기: 김포는 옆 활주로에서 뜨고, 제주는 바다 위를 지나간다
  const h = hull();
  h.plane(15, 0, 1, '#2f6ea5');
  const fm = h.mesh(),
    fg = put(fm);
  fm.position.y = 0;
  W.mv.push({ g: fg, fly: 1, ss, A, t: ss ? 20 : 60 });
  // 새
  const bd = blocks();
  for (let i = 0; i < 8; i++) {
    const x = (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 3.2 + Math.sin(i * 7) * 1.2,
      z = ((i + 1) >> 1) * 2.8 + Math.cos(i * 5) * 1.3,
      y = Math.sin(i * 3) * 1.4;
    for (const s of [-1, 1])
      bd.face(
        '#33383b',
        0.8,
        [x, y, z - 0.3],
        [x + s * 0.55, y + 0.34, z - 0.1],
        [x + s * 1.1, y + 0.1, z + 0.25],
        [x, y, z + 0.3],
      );
  }
  W.mv.push({ g: put(bd.mesh()), bird: 1 });
  // 유도하는 사람
  const p = blocks(),
    arm = () => {
      const a = blocks();
      a.box('#d8e02c', 0, -0.6, 0, 0.14, 0.6, 0.14);
      a.box('#ff7a2a', 0, -1.15, 0, 0.07, 0.55, 0.07);
      return a.mesh();
    };
  for (const s of [-0.11, 0.11]) p.box('#2a3440', 0, 0, s, 0.18, 0.85, 0.17);
  p.box('#d8e02c', 0, 0.85, 0, 0.28, 0.62, 0.46);
  p.box('#e8ecec', 0, 1.05, 0, 0.29, 0.08, 0.47);
  p.tube('#c99a78', 0, 1.47, 0, 0.1, 0.11, 0.22, 1, 8);
  p.tube('#f2f4f2', 0, 1.64, 0, 0.14, 0.07, 0.11, 1, 8);
  const mg = put(p.mesh()),
    L = put(arm()),
    Rr = put(arm());
  L.position.set(0, 1.42, -0.3);
  Rr.position.set(0, 1.42, 0.3);
  mg.add(L, Rr);
  mg.position.set(own[0] + (ss ? 15 : 17.5), 0, own[1]);
  W.mar = { g: mg, a: [L, Rr] };
  ownBridge(k);
  bridge();
}
/* 저절로 움직이는 것들을 시간에 맞춰 놓는다 */
let mvT = 0;
function ambient(f) {
  const t = clk() / 1000,
    dt = Math.min(0.2, Math.max(0, t - mvT));
  mvT = t;
  const low = f.alt < 1500;
  for (const m of W.mv || []) {
    m.g.visible = low;
    if (m.fly) {
      m.t = (m.t + dt) % 170;
      const q = m.t;
      m.g.visible = low || !m.ss;
      if (m.ss) {
        const r = Math.max(0, Math.min(34, q - 8)),
          c = Math.max(0, q - 42),
          d = 1.1 * r * r + c * 75,
          [a, b] = m.A.rw2,
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        m.g.position.set(a[0] + u[0] * (d + 40), c < 4 ? c * c * 0.5 : 8 + (c - 4) * 9, a[1] + u[1] * (d + 40));
        m.g.rotation.set(0, Math.atan2(-u[0], -u[1]) + Math.PI / 2, Math.min(0.2, c * 0.06));
      } else {
        m.g.position.set(-5200 + q * 70, 900 + q * 5, 3500 - q * 95);
        m.g.rotation.set(0, Math.atan2(-70, 95) + Math.PI / 2, 0.06);
      }
    } else if (m.bird) {
      m.g.visible = f.alt < 300 && TOD !== 'night';
      const yw = (f.yaw * Math.PI) / 180,
        a = t * 0.13;
      m.c =
        m.c && Math.hypot(m.c[0] - f.x, m.c[1] - f.z) < 700
          ? m.c
          : [f.x - Math.sin(yw) * 260, f.z - Math.cos(yw) * 260];
      m.g.position.set(m.c[0] + Math.cos(a) * 120, 38 + Math.sin(a * 2.3) * 9, m.c[1] + Math.sin(a) * 120);
      m.g.rotation.y = Math.PI - a;
      m.g.scale.y = Math.sin(t * 9) * 1.3;
    } else {
      const n = m.z + m.d * m.v * dt;
      // 비행기가 지나갈 때는 멈춰서 기다린다
      if (!(
        f.run &&
        Math.abs(n - f.z) < 42 &&
        Math.abs(n - f.z) <= Math.abs(m.z - f.z) + 0.001 &&
        Math.abs(m.x - f.x) < 90
      ))
        m.z = n;
      if (m.z > m.z1 || m.z < m.z0) {
        if (m.turn) m.d = m.z > m.z1 ? -1 : 1;
        else m.z = m.d > 0 ? m.z0 : m.z1;
      }
      m.g.position.set(m.x, 0, m.z);
      m.g.rotation.y = m.d > 0 ? 0 : Math.PI;
    }
  }
  if (W.mar) {
    W.mar.g.visible = f.ap === 'pc' && (f.run === 'stand' || atGate());
    const go = f.run === 'stand',
      w = go ? Math.sin(t * 3.4) * 0.5 + 2.2 : 2.9;
    W.mar.a[0].rotation.x = w;
    W.mar.a[1].rotation.x = -w;
    if (jbWant()) W.mar.a.forEach((a) => (a.rotation.x = 0));
  }
  cloudStep(f, t);
}
/* 구름 조각은 비행기 둘레 54km 안에서 되풀이된다. 기준 공항이 바뀌면 묶음째 옮겨 제자리에 있게 한다 */
const CBOX = 27000;
function cloudStep(f, t) {
  const g = W.cg;
  if (g.ap !== f.ap) {
    if (g.ap && f.rt) {
      // 새 공항 좌표에서 본 옛 좌표: 비행기 자리를 맞추고 활주로 방위의 차이만큼 돌린다
      const a = g.rotation.y + (ORG[f.ap].b - ORG[g.ap].b) * D2R,
        [lx, lz] = g.lp;
      g.rotation.y = a;
      g.position.set(f.x - (lx * Math.cos(a) + lz * Math.sin(a)), 0, f.z - (-lx * Math.sin(a) + lz * Math.cos(a)));
    } else (g.position.set(0, 0, 0), (g.rotation.y = 0));
    g.ap = f.ap;
  }
  const c = Math.cos(g.rotation.y),
    s = Math.sin(g.rotation.y),
    dx = f.x - g.position.x,
    dz = f.z - g.position.z,
    lx = dx * c - dz * s,
    lz = dx * s + dz * c,
    y = f.alt * FT,
    w = (v) => v - Math.floor((v + CBOX) / (2 * CBOX)) * 2 * CBOX;
  g.lp = [lx, lz];
  for (const o of g.children) {
    const u = o.userData,
      x = w(u.x + t * 3 - lx),
      z = w(u.z - lz),
      d = Math.hypot(x, z),
      near = Math.hypot(d, y - u.y) / u.w,
      // 테두리에서는 작아지며 사라지고, 코앞에 오면 작아진다
      k = Math.max(0.001, Math.min(1, (CBOX - d) / 6000, f.alt > 1500 ? near * 1.1 - 0.15 : 1));
    o.position.set(x + lx, u.y, z + lz);
    o.scale.set(u.w * k, u.w * 0.42 * k, 1);
  }
}
function scenery(k, A, R, tw) {
  const ss = k === 'ss',
    b = blocks(),
    ct = blocks();
  // 산: 자리와 높이는 실제, 모양은 어림
  const vl = blocks(), // 시골 마을 집. 화질 '낮음'에서는 감춘다
    HP = [],
    HK = [],
    HI = [],
    hc = new X3.Color(),
    cone = (x, z, prof, col, n = 24, m = 9) => {
      const o = HP.length / 3,
        F = Array.from({ length: 5 }, (_, i) => [2 + i * 3 + ((R() * 2) | 0), R() * 6.283, 0.06 / (1 + i * 0.45)]),
        H = prof[0][0],
        // 중심에서 r, 각도 a인 자리의 (골짜기로 흔들린 반지름, 높이)
        wob = (a, r) => F.reduce((s, [k, p, g]) => s + g * Math.sin(a * k + p + (r / H) * 2.2), 0),
        high = (a, r, e) => {
          const i = Math.max(
              1,
              prof.findIndex((q) => q[0] <= r),
            ),
            [r0, y0] = prof[i - 1],
            [r1, y1] = prof[i],
            y = y0 + ((y1 - y0) * (r0 - r)) / (r0 - r1 || 1),
            b = Math.sin(a * 11 + F[0][1] * 3) * Math.sin(a * 5 + F[1][1]) * 0.1;
          return Math.max(0, y * (1 + (b + wob(a, r) * 0.5) * Math.min(1, e / 2) * (r / H)));
        };
      for (let e = 0; e <= m; e++) {
        // 높이 단면을 잘게 나누고, 골짜기가 아래로 갈수록 깊어지게 한다
        const r = H * (1 - e / m);
        for (let q = 0; q < n; q++) {
          const a = (q / n) * 6.2832,
            w = wob(a, r),
            y = high(a, r, e);
          HP.push(x + Math.cos(a) * r * (1 + w), y, z + Math.sin(a) * r * (1 + w));
          (typeof col === 'function' ? col(y, hc) : hc.set(col)).multiplyScalar(0.92 + R() * 0.16);
          HK.push(hc.r, hc.g, hc.b);
          if (e < m) {
            const A0 = o + e * n,
              q1 = (q + 1) % n;
            HI.push(A0 + q, A0 + n + q, A0 + q1, A0 + q1, A0 + n + q, A0 + n + q1);
          }
        }
      }
      // 땅 위 한 점의 산 높이(건물과 길을 비탈에 얹을 때 쓴다)
      return (px, pz) => {
        const a = (Math.atan2(pz - z, px - x) + 6.2832) % 6.2832,
          d = Math.hypot(px - x, pz - z),
          r = d / (1 + wob(a, d));
        return r >= H ? 0 : high(a, r, m * (1 - r / H));
      };
    };
  // 한라산은 높이에 따라 밭, 숲, 바위 색
  const HC = [
      [0, '#6f8457'],
      [180, '#647c4c'],
      [450, '#47653f'],
      [1300, '#3d5a3d'],
      [1650, '#5d6a4a'],
      [1900, '#85806e'],
    ].map(([y, c]) => [y, new X3.Color(c)]),
    halla = (y, c) => {
      const i = Math.max(
        1,
        HC.findIndex((q) => q[0] >= y),
      );
      const [y0, c0] = HC[i - 1],
        [y1, c1] = HC[i];
      c.copy(c0).lerp(c1, Math.max(0, Math.min(1, (y - y0) / (y1 - y0))));
      // 비탈의 숲과 풀밭 얼룩
      return c.multiplyScalar(y > 40 && y < 1500 && R() < 0.3 ? 0.74 + R() * 0.12 : 1);
    };
  let hy = () => 0;
  const peaks = []; // [x, z, 반지름, 높이 함수]. 실제 건물과 길을 산비탈에 얹을 때 쓴다
  A.pk.forEach(([x, z, h], i) => {
    if (!ss && i === 0)
      return (hy = cone(
        x,
        z,
        [
          [14500, 0],
          [12500, 90],
          [9500, 320],
          [5600, 900],
          [2700, 1420],
          [900, 1850],
          [420, 1925],
          [0, 1890],
        ],
        halla,
        96,
        40,
      ));
    if (!ss && Math.hypot(x - A.pk[0][0], z - A.pk[0][1]) < 6500) return;
    const r = ss ? h * 2.1 + 500 : 420 + h * 0.5;
    const top = cone(
      x,
      z,
      [
        [r, 0],
        [r * 0.55, h * 0.5],
        [r * 0.2, h * 0.88],
        [0, h],
      ],
      ss ? '#4d6f49' : '#5d8550',
      26,
    );
    peaks.push([x, z, r * 1.25, top]);
  });
  const bx = CITY[k].box,
    hyP = peaks.filter(([x, z, r]) => inPoly(bx, x, z) || bx.some((q, i) => sd(bx[(i || 4) - 1], q, x, z) < r));
  const hyC = (x, z) =>
    hyP.reduce((m, p) => (Math.hypot(p[0] - x, p[1] - z) < p[2] ? Math.max(m, p[3](x, z)) : m), hy(x, z));
  // 도시와 시골: 받은 범위(CITY의 box) 안은 실제 도로와 건물, 그 밖은 지어낸 것
  const bins = new Map();
  if (!ss)
    W.land.forEach((p, i) => {
      const q = W.land[(i || W.land.length) - 1];
      for (let n = Math.floor(Math.min(p[1], q[1]) / 300); n <= Math.floor(Math.max(p[1], q[1]) / 300); n++) {
        if (!bins.has(n)) bins.set(n, []);
        bins.get(n).push([p, q]);
      }
    });
  const inLand = (x, z) => {
    let c = false;
    for (const [p, q] of bins.get(Math.floor(z / 300)) || [])
      if (p[1] > z !== q[1] > z && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0]) c = !c;
    return c;
  };
  const pick = (a) => a[(R() * a.length) | 0],
    cs = ['#c9cdca', '#bfc4c4', '#d6cfc0', '#b4bbbd', '#c2b3a2', '#dcdbd4'],
    roofs = ['#7d5248', '#56626b', '#6b6d66', '#8a8e8c', '#51685f', '#8f6f58'],
    inAp = (x, z) => (ss ? x > -700 && x < 900 && z > -4600 && z < 700 : x > -260 && x < 850 && z > -3900 && z < 900),
    wet = (x, z) =>
      ss
        ? A.river.some((l) => l.some((p, i) => i && sd(p, l[i - 1], x, z) < 640))
        : !inLand(x - 60, z) || !inLand(x + 60, z),
    inBox = (x, z) => inPoly(CITY[k].box, x, z),
    off = (x, z) => inAp(x, z) || wet(x, z) || inBox(x, z),
    // 이륙과 착륙 길 아래는 활주로 끝에서 멀어지는 만큼만 높아질 수 있다(2%)
    cap = (x, z, h) => (Math.abs(x) < 700 ? Math.min(h, 5 + Math.max(z, -A.len - z, 0) * 0.02) : h);
  // 돌려 놓은 상자. ang: 긴 쪽(w)이 +x에서 +z로 돈 각
  const local = (x, y, z, ang) => {
    const c = Math.cos(ang),
      n = Math.sin(ang);
    return (u, h, v) => [x + u * c - v * n, y + h, z + u * n + v * c];
  };
  const rbox = (col, x, y, z, w, h, d, ang, side = col) => {
    const P = local(x, y, z, ang),
      [u, v] = [w / 2, d / 2];
    ct.face(col, 1.06, P(-u, h, v), P(u, h, v), P(u, h, -v), P(-u, h, -v));
    ct.face(side, 0.98, P(-u, 0, -v), P(-u, 0, v), P(-u, h, v), P(-u, h, -v));
    ct.face(side, 0.66, P(u, 0, v), P(u, 0, -v), P(u, h, -v), P(u, h, v));
    ct.face(side, 0.78, P(-u, 0, v), P(u, 0, v), P(u, h, v), P(-u, h, v));
    ct.face(side, 0.88, P(u, 0, -v), P(-u, 0, -v), P(-u, h, -v), P(u, h, -v));
  };
  // 박공지붕 집
  const house = (x, y, z, w, h, d, ang) => {
    const P = local(x, y, z, ang),
      [u, v, t] = [w / 2, d / 2, h + d * 0.28],
      wall = pick(cs),
      roof = pick(roofs);
    vl.face(wall, 0.98, P(-u, 0, -v), P(-u, 0, v), P(-u, h, v), P(-u, h, -v));
    vl.face(wall, 0.66, P(u, 0, v), P(u, 0, -v), P(u, h, -v), P(u, h, v));
    vl.face(wall, 0.78, P(-u, 0, v), P(u, 0, v), P(u, h, v), P(-u, h, v));
    vl.face(wall, 0.88, P(u, 0, -v), P(-u, 0, -v), P(-u, h, -v), P(u, h, -v));
    vl.face(roof, 1.06, P(-u, h, v), P(u, h, v), P(u, t, 0), P(-u, t, 0));
    vl.face(roof, 0.88, P(-u, t, 0), P(u, t, 0), P(u, h, -v), P(-u, h, -v));
    vl.face(wall, 0.66, P(u, h, v), P(u, h, -v), P(u, t, 0), P(u, t, 0));
    vl.face(wall, 0.98, P(-u, h, -v), P(-u, h, v), P(-u, t, 0), P(-u, t, 0));
  };
  // 땅에 그리는 길과 터. 비탈에 걸치면 조금 띄워 얹는다
  const rd = flat();
  const road = (col, a, b, w) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(len / 160)),
      nx = (((b[1] - a[1]) / (len || 1)) * w) / 2,
      nz = ((-(b[0] - a[0]) / (len || 1)) * w) / 2;
    for (let i = 0; i < n; i++) {
      const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n],
        q = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n],
        m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (inAp(...m) || inBox(...m) || (!ss && !inLand(...m))) continue;
      const c = [
          [p[0] + nx, p[1] + nz],
          [q[0] + nx, q[1] + nz],
          [q[0] - nx, q[1] - nz],
          [p[0] - nx, p[1] - nz],
        ],
        y = c.map((o) => hy(...o));
      if (Math.max(...y) < 0.5) rd.quad(col, ...c);
      else ct.face(col, 1.06, ...c.map((o, j) => [o[0], y[j] + 4, o[1]]));
    }
  };
  const real = city(k, A, R, { ct, vl, rd, b, tw, hyC, cap, inLand });
  // 시가지: [x, z, 반지름, 아파트 단지 수, 낮은 건물이 찬 정도, 블록 간격]. 받은 범위 안의 것은 짓지 않는다
  const towns = (
    ss
      ? [
          [2600, -1200, 1700, 7, 0.5, 62],
          [1800, 2600, 2300, 11, 0.45, 70],
          [-2600, 1400, 2000, 8, 0.4, 70],
          [6500, 7500, 3600, 26, 0.55, 95],
          [-5200, -2600, 1900, 9, 0.25, 80],
          [4200, -7200, 2400, 12, 0.35, 85],
          [-5000, -12000, 2200, 8, 0.25, 90],
        ]
      : [
          [900, -4900, 1900, 2, 0.75, 52],
          [1900, -2400, 1300, 1, 0.7, 48],
          [3300, -4600, 1600, 3, 0.6, 58],
          [1500, 700, 1300, 1, 0.5, 55],
          [800, 1900, 1200, 0, 0.25, 70],
          [1500, -9000, 2000, 1, 0.3, 75],
          [700, 7000, 2200, 0, 0.15, 85],
        ]
  ).filter((t) => !inBox(t[0], t[1]));
  // 남쪽: 김포는 활주로 방향에서 135도, 제주는 31.5도 오른쪽. 아파트는 남향이 많다
  const east = ss ? Math.PI / 4 : -1.02;
  for (const [cx, cz, r, apt, fill, gap] of towns) {
    const ang = R() * 1.57,
      c = Math.cos(ang),
      n = Math.sin(ang),
      N = Math.ceil(r / gap),
      grid = (i, j) => [cx + (i * c - j * n) * gap, cz + (i * n + j * c) * gap],
      used = [];
    for (let a = 0; a < apt; a++) {
      const t = R() * 6.283,
        d = Math.sqrt(R()) * r * 0.85,
        x = cx + Math.cos(t) * d,
        z = cz + Math.sin(t) * d,
        cols = 2 + ((R() * 3) | 0),
        H = ss ? 34 + R() * 30 : 30 + R() * 14,
        P = local(x, 0, z, east + (R() - 0.5) * 0.25),
        col = pick(['#d9d6cc', '#cdd0cd', '#d6cbb8', '#c3c9cc']);
      if (off(x - 120, z - 120) || off(x + 120, z + 120) || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < 240))
        continue;
      used.push([x, z]);
      for (let i = 0; i < cols; i++)
        for (let j = -1; j <= 1; j++) {
          const [px, , pz] = P((i - (cols - 1) / 2) * 62, 0, j * 55),
            h = cap(px, pz, H);
          rbox('#8d908c', px, 0, pz, 46, h, 12, east, col);
          if (j && i % 2) tw.push([px, h * R(), pz]);
        }
    }
    // 낮은 건물: 바둑판 길을 따라
    for (let i = -N; i <= N; i++)
      for (let j = -N; j <= N; j++) {
        const [x, z] = grid(i + 0.5, j + 0.5),
          d = Math.hypot(x - cx, z - cz) / r;
        if (d > 1 || R() > fill * (1.25 - d * d) || off(x, z) || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < 150))
          continue;
        const y = hy(x, z),
          P = local(x, 0, z, ang),
          e = gap * 0.47;
        // 블록 바닥(포장과 마당). 비탈에서는 건물만 세운다
        if (y < 0.5)
          rd.quad(
            pick(['#989a8e', '#a09e94', '#8f9488']),
            ...[
              [-e, -e],
              [e, -e],
              [e, e],
              [-e, e],
            ].map(([u, v]) => P(u, 0, v).filter((_, k) => k !== 1)),
          );
        for (const side of [-1, 1]) {
          const [px, , pz] = P(0, 0, side * gap * 0.22),
            h = cap(px, pz, 6 + R() * (ss ? 9 : 6) + (R() < 0.03 ? 10 + R() * (ss ? 40 : 18) : 0)),
            w = gap * (0.35 + R() * 0.42),
            dp = gap * (0.18 + R() * 0.17),
            lid = R();
          rbox(lid < 0.3 ? '#5f8270' : lid < 0.4 ? '#8a6156' : '#a3a59f', px, hy(px, pz), pz, w, h, dp, ang, pick(cs));
        }
        if (R() < 0.35) tw.push([x, y + 5 + R() * 6, z]);
        if (R() < 0.18) tw.push([x + R() * 40 - 20, y + 4, z + R() * 40 - 20]);
      }
    for (let i = -N; i <= N; i += 2)
      for (const flip of [0, 1]) {
        const half = Math.sqrt(Math.max(0, N * N - i * i)),
          w = i % 4 ? 6 : 12;
        for (let j = -half; j < half; j += 3) {
          const j1 = Math.min(half, j + 3),
            a = flip ? grid(j, i) : grid(i, j),
            b = flip ? grid(j1, i) : grid(i, j1);
          if (!wet(...a) && !wet(...b)) road('#8f928d', a, b, w);
        }
      }
  }
  // 낮은 언덕과 오름. 이륙과 착륙 길 아래, 강, 시가지는 비운다
  const hills = A.pk.map(([x, z, h], i) => [x, z, ss ? h * 2.1 + 500 : i ? 420 + h * 0.5 : 0]),
    free = (x, z, m) =>
      !(inBox(x, z) && real.near(x, z)) &&
      !towns.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + m) &&
      !hills.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + m);
  for (let i = 0, made = 0; i < 400 && made < (ss ? 22 : 14); i++) {
    let x = (R() - 0.5) * 30000,
      z = (R() - 0.5) * 30000;
    if (!ss) x = Math.abs(x) * 0.8 + 1500;
    if (Math.abs(x) < 2600 || inAp(x, z) || !free(x, z, 500) || wet(x, z) || (ss && wet(x + 900, z + 900))) continue;
    if (!ss && (hy(x, z) > 60 || !inLand(x - 700, z - 700) || !inLand(x + 700, z + 700))) continue;
    made++;
    const dir = R() * 3.14;
    for (let n = ss ? 2 + ((R() * 4) | 0) : 1, j = 0; j < n; j++) {
      const h = 35 + R() * (ss ? 110 : 80),
        r = h * (ss ? 4.5 : 3.6) + 120,
        px = x + Math.cos(dir) * j * 420 + (R() - 0.5) * 200,
        pz = z + Math.sin(dir) * j * 420 + (R() - 0.5) * 200;
      if (Math.abs(px) < 2000 || wet(px, pz)) continue;
      const foot = new X3.Color(ss ? '#7b9062' : '#6f8457'),
        wood = new X3.Color(ss ? '#53704a' : '#5a7745');
      cone(
        px,
        pz,
        [
          [r, 0],
          [r * 0.62, h * 0.42],
          [r * 0.28, h * 0.86],
          [0, h],
        ],
        (y, c) => c.copy(foot).lerp(wood, Math.min(1, y / (h * 0.4))),
        22,
        7,
      );
      hills.push([px, pz, r * 0.85]);
    }
  }
  // 마을과 들길
  const S9 = ss ? 1900 : 1700,
    nodes = new Map();
  for (let i = -8; i <= 8; i++)
    for (let j = -8; j <= 8; j++) {
      const x = i * S9 + (R() - 0.5) * S9 * 0.7,
        z = j * S9 + (R() - 0.5) * S9 * 0.7;
      if (R() < 0.18 || (!ss && (x < -1500 || !inLand(x, z) || hy(x, z) > 330))) continue;
      if (!off(x, z) && free(x, z, 100)) nodes.set(i + ',' + j, [x, z]);
    }
  for (const [key, [x, z]] of nodes) {
    const [i, j] = key.split(',').map(Number);
    for (const o of [nodes.get(i + 1 + ',' + j), nodes.get(i + ',' + (j + 1))]) {
      if (!o || R() < 0.2) continue;
      let p = [x, z];
      for (let n = 1; n <= 4; n++) {
        const bend = n < 4 ? (R() - 0.5) * 320 : 0,
          q = [x + ((o[0] - x) * n) / 4 + bend, z + ((o[1] - z) * n) / 4 - bend];
        road('#a3a398', p, q, 8);
        p = q;
      }
    }
    const ang = R() * 3.14,
      c = Math.cos(ang),
      n = Math.sin(ang),
      many = 12 + R() * 20;
    for (let k = 0; k < many; k++) {
      const u = (R() - 0.5) * 420,
        v = (R() - 0.5) * 170,
        px = x + u * c - v * n,
        pz = z + u * n + v * c;
      if (off(px, pz)) continue;
      const y = hy(px, pz);
      // 마당: 위에서 볼 때 마을이 들판과 구별되게
      if (y < 0.5)
        rd.quad(
          pick(['#aca791', '#9d9b8c', '#a99a7c']),
          ...[
            [-13, -10],
            [13, -10],
            [13, 10],
            [-13, 10],
          ].map(([a, e]) => [px + a * c - e * n, pz + a * n + e * c]),
        );
      house(
        px,
        y,
        pz,
        12 + R() * 11,
        cap(px, pz, 3.5 + R() * 3),
        8 + R() * 5,
        ang + (R() < 0.2 ? 1.57 : 0) + (R() - 0.5) * 0.3,
      );
      if (k % 7 === 0) tw.push([px, y + 4, pz]);
    }
    // 마을 나무
    for (let k = 0; k < 6; k++) {
      const px = x + (R() - 0.5) * 500,
        pz = z + (R() - 0.5) * 300,
        h = 7 + R() * 7;
      if (!off(px, pz)) b.tube(pick(['#4a6d45', '#557a4a', '#3f6142']), px, hy(px, pz), pz, h * 0.5, 0.2, h, 1, 6);
    }
    // 김포 들판의 비닐하우스
    if (ss && R() < 0.35) {
      const [gx, gz] = [x + 380, z + 260];
      if (!off(gx, gz) && !off(gx + 120, gz + 60) && free(gx, gz, 0))
        for (let k = 0; k < 9; k++)
          rbox('#c6ccc7', gx + k * 13 * -n, 0, gz + k * 13 * c, 70 + R() * 20, 3, 8, ang, '#aeb5b0');
    }
  }
  // 김포: 한강 양쪽 둑길
  if (ss)
    for (const l of A.river)
      for (const side of [-640, 640]) {
        const q = l.map((p, i) => {
          const a = l[Math.max(0, i - 1)],
            e = l[Math.min(l.length - 1, i + 1)],
            d = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
          return [p[0] + ((e[1] - a[1]) / d) * side, p[1] - ((e[0] - a[0]) / d) * side];
        });
        for (let i = 1; i < q.length; i++) road('#8b8e8a', q[i - 1], q[i], 20);
      }
  rd.mesh(-9.7);
  // 나무
  const tr = ['#4a6d45', '#557a4a', '#3f6142'];
  for (let i = 0; i < 700; i++) {
    const s = i % 2 ? 1 : -1,
      x = s > 0 ? 860 + R() * 900 : (ss ? -640 : -230) - R() * 900,
      z = 900 - R() * 5200,
      h = 7 + R() * 9;
    if (!wet(x, z) && !real.busy(x, z)) {
      b.tube('#5b4a38', x, 0, z, 0.35, 0.3, h * 0.3, 1, 4);
      b.tube(tr[i % 3], x, h * 0.22, z, h * 0.34, h * 0.3, h * 0.3, 1, 7);
      b.tube(tr[(i + 1) % 3], x, h * 0.52, z, h * 0.3, 0.1, h * 0.48, 1, 7);
    }
  }
  b.mesh(null, 'TREE');
  ct.mesh(null, 'CITY');
  vl.mesh(null, 'CITY').userData.fill = 1;
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(HP, 3));
  g.setAttribute('color', new X3.Float32BufferAttribute(HK, 3));
  g.setIndex(HI);
  g.computeVertexNormals();
  W.g.add(new X3.Mesh(g, wMat({ vertexColors: true, side: X3.DoubleSide }, 'HILL')));
}
/* 실제 도로와 건물(city.js). 자리와 크기는 OpenStreetMap, 색과 창문과 불빛은 지어낸 것.
   높이가 적히지 않은 건물(김포 약 2/3, 제주 대부분)의 높이는 어림이고, 먼 곳의 작은 건물은 몇 채를 하나로 묶었다 */
function city(k, A, R, { ct, vl, rd, b, tw, hyC, cap, inLand }) {
  const ss = k === 'ss',
    bytes = (t) => Uint8Array.from(atob(t), (q) => q.charCodeAt(0)),
    // 0.5m 단위의 두 바이트를 m로
    half = (v, i) => (((v[i] | (v[i + 1] << 8)) << 16) >> 16) / 2,
    pick = (a) => a[(R() * a.length) | 0],
    river = (x, z) => {
      let m = 1e9;
      if (ss) for (const l of A.river) for (let i = 1; i < l.length; i++) m = Math.min(m, sd(l[i - 1], l[i], x, z));
      return m;
    },
    dry = (x, z) => ss || inLand(x, z), // 한강 위의 건물은 city.mjs가 뺐다
    // 활주로 연장선 옆으로 벗어나면 벗어난 만큼 높아질 수 있다(옆 경사 1:7)
    lid = (x, z, h) => {
      const c = cap(x, z, h),
        side = Math.abs(x) - 150 - Math.max(z, -A.len - z, 0) * 0.15;
      return side > 0 ? Math.min(h, c + side * 0.143) : c;
    },
    // 벽 색: 그 밖, 아파트, 집, 상가·사무실, 공장·창고, 학교·공공, 비닐하우스, 지어낸 집
    WALL = [
      ['#c4c0b6', '#b9b3a8', '#cbc8c0', '#b3a292', '#a98f7e'],
      ['#d9d6cc', '#cdd0cd', '#d6cbb8', '#c9cdcf'],
      ['#b08f7c', '#b9a999', '#c9c3b7', '#a58474', '#c2b3a2'],
      ['#b4bbbd', '#c6c8c5', '#a9b0b3', '#cfcac0'],
      ['#b9c0c2', '#aeb9bd', '#c6c8c4'],
      ['#cfc8ba', '#c8b9a6', '#d3d1c9'],
      ['#aeb5b0'],
      ['#b9a999', '#c9c3b7', '#a58474', '#c4c0b6'],
    ],
    roof = (t) => {
      const r = R();
      if (t === 6) return '#c6ccc7';
      if (t === 1) return '#8d908c';
      if (t === 4) return r < 0.5 ? '#7f8f98' : r < 0.7 ? '#6f8a80' : '#a3a8a8';
      return r < 0.3 ? '#5f8270' : r < 0.38 ? '#8a6156' : r < 0.7 ? '#a3a59f' : '#8f928e';
    },
    PAD = ['#989a8e', '#9c9b91', '#94978b'],
    grid = new Set(), // 24m 칸: 건물이나 길이 있는 곳(나무를 비킨다)
    wide = new Set(), // 400m 칸(지어낸 언덕을 비킨다)
    mark = (x, z) => {
      if (x > -2600 && x < 2600 && z > -5000 && z < 1300) grid.add(Math.round(x / 24) * 4096 + Math.round(z / 24));
      wide.add(Math.round(x / 400) * 4096 + Math.round(z / 400));
    },
    lamp = (t, x, y, z, h) => {
      if (R() < (t === 1 ? 0.25 : h > 20 ? 0.2 : 0.08)) tw.push([x, y + h * (0.2 + R() * 0.7), z]);
    };
  // 상자로 줄인 건물
  const B = bytes(CITY[k].b);
  for (let i = 0; i < B.length; i += 9) {
    const x = half(B, i),
      z = half(B, i + 2);
    if (!dry(x, z)) continue;
    const [w, d] = [(B[i + 4] / 16) ** 2, (B[i + 5] / 16) ** 2],
      an = (B[i + 6] / 256) * Math.PI,
      t = B[i + 8],
      y = hyC(x, z),
      h = lid(x, z, B[i + 7]),
      [c, n] = [Math.cos(an), Math.sin(an)],
      P = (u, v, e) => [x + u * c - v * n, e, z + u * n + v * c],
      wall = pick(WALL[t]),
      [u, v, o, e] = [w / 2, d / 2, y > 0.5 ? y - 6 : 0, y + h],
      // 작은 건물(김포는 먼 것도)은 화질 '낮음'에서 감춘다
      q = t === 7 || (h < 24 && (w * d < (ss ? 1000 : 420) || (ss && Math.hypot(x, z + 1800) > 6500))) ? vl : ct;
    q.face(roof(t), 1.06, P(-u, v, e), P(u, v, e), P(u, -v, e), P(-u, -v, e));
    q.face(wall, 0.98, P(-u, -v, o), P(-u, v, o), P(-u, v, e), P(-u, -v, e));
    q.face(wall, 0.66, P(u, v, o), P(u, -v, o), P(u, -v, e), P(u, v, e));
    q.face(wall, 0.78, P(-u, v, o), P(u, v, o), P(u, v, e), P(-u, v, e));
    q.face(wall, 0.88, P(u, -v, o), P(-u, -v, o), P(-u, -v, e), P(u, -v, e));
    // 건물 둘레의 포장된 터. 이웃끼리 겹쳐 시가지 바닥이 된다
    if (y < 0.5 && t !== 6) {
      const m = t === 1 ? 24 : 13,
        g = (a, f) => [x + a * c - f * n, z + a * n + f * c];
      rd.quad(PAD[(i / 9) % 3], g(-u - m, v + m), g(u + m, v + m), g(u + m, -v - m), g(-u - m, -v - m));
    }
    for (let a = -u; a <= u; a += 20) for (let f = -v; f <= v; f += 20) mark(x + a * c - f * n, z + a * n + f * c);
    lamp(t, x, y, z, h);
  }
  // 윤곽을 살린 건물
  const G = bytes(CITY[k].p);
  for (let i = 0; i < G.length;) {
    const n = G[i],
      t = G[i + 2],
      p = Array.from({ length: n }, (_, j) => [half(G, i + 3 + j * 4), half(G, i + 5 + j * 4)]),
      [x, z] = p.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]),
      H = G[i + 1];
    i += 3 + n * 4;
    if (!dry(x, z)) continue;
    const y = hyC(x, z),
      h = lid(x, z, H),
      o = y > 0.5 ? y - 6 : 0,
      e = y + h,
      wall = pick(WALL[t]),
      top = roof(t),
      T = tris(p.concat([p[0]]));
    for (const [a, c, d] of T) ct.tri(top, 1.06, [a[0], e, a[1]], [c[0], e, c[1]], [d[0], e, d[1]]);
    p.forEach((a, j) => {
      const c = p[(j + 1) % n];
      ct.face(wall, 0.84, [a[0], o, a[1]], [c[0], o, c[1]], [c[0], e, c[1]], [a[0], e, a[1]]);
      for (let s = 0, l = Math.hypot(c[0] - a[0], c[1] - a[1]); s <= l; s += 20)
        mark(a[0] + ((c[0] - a[0]) * s) / l, a[1] + ((c[1] - a[1]) * s) / l);
    });
    if (y < 0.5)
      for (const q of T)
        rd.tri(
          PAD[n % 3],
          ...q.map((a) => {
            const l = Math.hypot(a[0] - x, a[1] - z) || 1;
            return [a[0] + ((a[0] - x) / l) * 18, a[1] + ((a[1] - z) / l) * 18];
          }),
        );
    lamp(t, x, y, z, h);
  }
  // 길: 좁은 것부터 그려 큰길이 위에 온다
  const D = bytes(CITY[k].r),
    ways = [];
  for (let i = 0; i < D.length;) {
    const n = D[i];
    ways.push([
      D[i + 1] & 15,
      D[i + 1] >> 4,
      D[i + 2] / 4,
      Array.from({ length: n }, (_, j) => [half(D, i + 3 + j * 4), half(D, i + 5 + j * 4)]),
    ]);
    i += 3 + n * 4;
  }
  ways.sort((a, c) => c[0] - a[0]);
  const COL = ['#6b7174', '#747a7b', '#82877f', '#8c8f89', '#94968e'];
  for (const [cls, br, w, p0] of ways) {
    // 강 위의 다리와 산비탈은 잘게 나눠 높이를 준다
    const over = br && p0.some((q) => river(...q) < 620);
    let p = p0;
    if (over || p0.some((q) => hyC(...q) > 0.5)) {
      p = [p0[0]];
      for (let i = 1; i < p0.length; i++) {
        const [a, c] = [p0[i - 1], p0[i]],
          m = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / (over ? 60 : 120));
        for (let j = 1; j <= m; j++) p.push([a[0] + ((c[0] - a[0]) * j) / m, a[1] + ((c[1] - a[1]) * j) / m]);
      }
    }
    // 꺾이는 곳은 두 변의 가운데 방향으로 맞춰 틈이 없게 한다
    const E = p.map((q, i) => {
      const a = p[Math.max(0, i - 1)],
        c = p[Math.min(p.length - 1, i + 1)],
        n = (s, t) => {
          const l = Math.hypot(t[0] - s[0], t[1] - s[1]) || 1;
          return [(t[1] - s[1]) / l, -(t[0] - s[0]) / l];
        },
        n0 = n(i ? a : q, i ? q : c),
        n1 = n(i < p.length - 1 ? q : a, i < p.length - 1 ? c : q),
        m = [n0[0] + n1[0], n0[1] + n1[1]],
        l = Math.hypot(...m) || 1,
        f = (w / 2) * Math.min(1.8, 2 / l) * (1 / l);
      return [
        [q[0] + m[0] * f, q[1] + m[1] * f],
        [q[0] - m[0] * f, q[1] - m[1] * f],
      ];
    });
    let s = 0;
    for (let i = 1; i < p.length; i++) {
      const [a, c] = [p[i - 1], p[i]],
        m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (!ss && !inLand(...m) && !br) continue;
      const q = [E[i - 1][0], E[i][0], E[i][1], E[i - 1][1]];
      if (over) {
        const y = (v) => 10.1 * Math.max(0, Math.min(1, (600 - river(...v)) / 110)),
          Y = [y(a), y(c), y(c), y(a)],
          top = q.map((v, j) => [v[0], Y[j] + 0.1, v[1]]),
          low = q.map((v, j) => [v[0], Math.max(0, Y[j] - 1.2), v[1]]);
        ct.face(COL[cls], 1.06, ...top);
        ct.face('#a9adab', 0.9, low[0], low[1], top[1], top[0]);
        ct.face('#a9adab', 0.7, low[2], low[3], top[3], top[2]);
        if (i % 2 && Y[0] > 9) b.tube('#9a9e9c', a[0], 0, a[1], 1.6, 1.6, 9, 1, 5);
      } else {
        const y = q.map((v) => hyC(...v));
        if (Math.max(...y) < 0.5) rd.quad(COL[cls], ...q);
        else ct.face(COL[cls], 1.06, ...q.map((v, j) => [v[0], y[j] + 3, v[1]]));
      }
      for (let f = 0; f < l; f += 15) mark(a[0] + ((c[0] - a[0]) * f) / l, a[1] + ((c[1] - a[1]) * f) / l);
      // 가로등 불빛
      for (const gap = [360, 360, 600, 800, 1500][cls]; s < l; s += gap) {
        const [x, z] = [a[0] + ((c[0] - a[0]) * s) / l, a[1] + ((c[1] - a[1]) * s) / l];
        if (over || (dry(x, z) && river(x, z) > 490)) tw.push([x, (over ? 10 : hyC(x, z)) + 9, z]);
      }
      s -= l;
    }
  }
  return {
    busy: (x, z) => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          if (grid.has((Math.round(x / 24) + i) * 4096 + Math.round(z / 24) + j)) return true;
      return false;
    },
    near: (x, z) => {
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (wide.has((Math.round(x / 400) + i) * 4096 + Math.round(z / 400) + j)) return true;
      return false;
    },
  };
}
/* 점에서 선분까지 거리 */
function sd(a, b, x, z) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
/* 불빛: 멀어도 점으로 보이게 크기를 고정 범위로 묶는다 */
function lightsW(k, A, R, tw) {
  const ss = k === 'ss',
    L = A.len,
    P3 = [],
    K = [],
    Z = [],
    c = new X3.Color(),
    put = (col, x, y, z, s = 1) => {
      c.set(col);
      P3.push(x, y, z);
      K.push(c.r, c.g, c.b);
      Z.push(s);
      return P3.length / 3 - 1;
    };
  for (let z = 0; z >= -L; z -= 60) for (const x of [-24, 24]) put(z < 600 - L ? '#ffc45a' : '#fff6de', x, 0.4, z);
  // 중심선등: 김포 32R에는 없다(AIP AD 2.14). 제주 07은 15m 간격, 끝 900m부터 빨강·하양, 끝 300m는 빨강
  if (!ss)
    for (let z = -15, i = 0; z >= 10 - L; z -= 15, i++)
      put(z < 300 - L || (z < 900 - L && i % 2) ? '#ff4a3a' : '#fff6de', 0, 0.1, z, 0.55);
  // 나란한 14R/32L과 가로지르는 13/31의 가장자리 등(14R/32L은 중심선등도)
  {
    const [a, b] = A.rw2,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      at = (x, s) => [a[0] + u[0] * s - u[1] * x, a[1] + u[1] * s + u[0] * x],
      e = (ss ? 60 : 45) / 2 + 1.5,
      on = (x, z) => Math.abs(x) < 26 && z < 30 && z > -L - 30; // 쓰는 활주로 위는 비운다
    for (let s = 0; s <= l; s += 60)
      for (const x of [-e, e]) {
        const [px, pz] = at(x, s);
        if (!on(px, pz)) put('#fff6de', px, 0.4, pz, 0.8);
      }
    if (ss)
      for (let s = 15; s < l; s += 30) {
        const [px, pz] = at(0, s);
        put(s > l - 300 ? '#ff4a3a' : '#fff6de', px, 0.1, pz, 0.5);
      }
  }
  if (!ss) for (let x = 24; x <= 30; x += 3) for (const q of [-1, 1]) put('#45ff8a', q * x, 0.4, 2);
  for (let x = -22; x <= 22; x += 3) {
    put('#45ff8a', x, 0.4, 2);
    put('#ff4030', x, 0.4, -L - 2);
  }
  for (let z = -150; z >= -900; z -= 30)
    for (const q of [-1, 1]) for (const d of [8, 9.5, 11]) put('#fff6de', q * d, 0.1, z, 0.55);
  for (let d = 30; d <= 900; d += 30)
    for (let x = -2; x <= 2; x++)
      put(d <= 270 && x && d % 60 ? '#ff5040' : '#ffffff', d <= 300 ? x * 2 : x, 0.6, d, 1.2);
  for (let x = -15; x <= 15; x += 1.5) put('#ffffff', x, 0.6, 300, 1.2);
  // 나란한 유도로의 파란 등
  for (const t of A.tw)
    for (let i = 0; i < t.length - 1; i++) {
      const [a, b] = [t[i], t[i + 1]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 50) continue;
      for (let s = 15; s < l; s += 45)
        for (const q of [-13, 13]) {
          const x = a[0] + ((b[0] - a[0]) * s) / l + ((b[1] - a[1]) / l) * q,
            z = a[1] + ((b[1] - a[1]) * s) / l - ((b[0] - a[0]) / l) * q;
          if (Math.abs(x) > 32) put('#4a7dff', x, 0.4, z, 0.8);
        }
    }
  for (const q of ss ? ['push', 'taxi', 'line'] : ['vacate', 'stand'])
    ROUTE[q].p.forEach((p, i) => i % 18 || Math.abs(p[0]) < 2 || put('#3dff8c', p[0], 0.1, p[1], 0.45));
  for (const t of A.term) for (const p of t) put('#fff0cc', p[0], 22, p[1], -1.5);
  for (const [x, z] of W.mast) for (const q of [-1.2, 1.2]) put('#fff3d6', x - 0.9, 24, z + q, -2.2);
  W.papi = [0, 1, 2, 3].map((i) => put('#ffffff', -33 - (3 - i) * 9, 0.8, -360, 2.1)); // 착지 조준점 옆
  // 도시 불빛: 밤에만
  for (const p of tw) put(R() < 0.75 ? '#ffd08a' : '#dfeaff', ...p, -(0.8 + R()));
  const g = new X3.BufferGeometry();
  g.setAttribute('position', new X3.Float32BufferAttribute(P3, 3));
  g.setAttribute('color', new X3.Float32BufferAttribute(K, 3));
  g.setAttribute('sz', new X3.Float32BufferAttribute(Z, 1));
  W.pts = new X3.Points(g, W.pt);
  W.pts.frustumCulled = false;
  W.pts.renderOrder = 5;
  W.g.add(W.pts);
}
function clouds(R) {
  const tx = [0, 1].map(() =>
    signTex(256, 128, (g) => {
      // 아래는 회색, 위는 흰색 덩어리를 겹쳐 부피를 낸다
      for (let i = 0; i < 90; i++) {
        const up = i / 89,
          t = R(),
          x = 30 + t * 196,
          e = Math.sin(Math.PI * (0.06 + t * 0.88)),
          r = (9 + R() * 17) * (0.45 + e * 0.75),
          y = 96 - up * 52 * e * (0.5 + R() * 0.5) - r * 0.3,
          w = (186 + up * 69) | 0,
          k = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
        k.addColorStop(0, `rgba(${w},${w},${Math.min(255, w + 8)},.5)`);
        k.addColorStop(0.5, `rgba(${w},${w},${Math.min(255, w + 8)},.26)`);
        k.addColorStop(1, `rgba(${w},${w},${w},0)`);
        g.fillStyle = k;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }),
  );
  W.cloud = tx.map((map) => new X3.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: true }));
  W.cg = new X3.Group();
  wscene.add(W.cg);
  for (let i = 0; i < 90; i++) {
    const s = new X3.Sprite(W.cloud[i % 2]),
      w = 900 + R() * 2200,
      a = R() * 6.283,
      d = 2500 + Math.sqrt(R()) * 24000;
    s.userData = { w, x: Math.cos(a) * d, y: 1050 + R() * 900, z: Math.sin(a) * d - 3000 };
    s.renderOrder = 3;
    W.cg.add(s);
  }
}
/* 화질 단계(scene.js의 QLT)를 바깥 풍경에 맞춘다 */
function worldQuality(q) {
  const sz = q.wsh || (matchMedia('(max-width: 760px)').matches ? 1024 : 2048);
  if (W.sh.width !== sz) {
    W.sh.setSize(sz, sz);
    LU.uShP.value = 1 / sz;
  }
  W.shK = '';
  W.cg.children.forEach((s, i) => (s.visible = i < W.cg.children.length * q.cloud));
  wscene.traverse((m) => {
    if (m.userData.fill) m.visible = q.tree >= 1;
    if (!m.isMesh || !m.material.defines || !m.material.defines.K_TREE) return;
    const g = m.geometry,
      n = (g.index || g.attributes.position).count;
    g.setDrawRange(0, q.tree < 1 ? Math.floor((n * q.tree) / 3) * 3 : Infinity);
  });
}
function setTime(t) {
  TOD = TODS[t] ? t : 'day';
  const T = TODS[TOD];
  if (W.ready) {
    const night = TOD === 'night' ? 1 : TOD === 'dusk' ? 0.35 : 0,
      set = (k, a) => LU[k].value.set(...a);
    LU.uTop.value.set(T.sky[0]);
    LU.uMid.value.set(T.sky[1]);
    LU.uHz.value.set(T.sky[2]);
    LU.uGl.value.set(T.gl);
    set('uSl', T.sl);
    set('uAm', T.am);
    set('uGd', T.gd);
    LU.uFar.value = T.far;
    LU.uNight.value = night;
    LU.uCl.value = TOD === 'day' ? 1 : 0.4;
    // 해의 방위는 공항의 활주로 방향에 맞춰 돌린다: 화면의 -z가 활주로 진방위
    const a = ((T.az - (W.ap === 'pc' ? 58.5 : 315)) * Math.PI) / 180,
      e = (T.el * Math.PI) / 180;
    LU.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    set('uFl', W.ap === 'pc' ? [420, -2050, 190, 620] : [470, -1060, 210, 620]);
    W.shK = '';
    wscene.fog.color.set(T.sky[2]);
    for (const m of W.lit) m.color.set(T.lit);
    W.pt.uniforms.k.value = T.lamp;
    W.pt.uniforms.far.value = T.d > 0.9 ? 0 : 1 - T.d * 0.8;
    W.pt.uniforms.hl.value = TOD === 'night' ? 2.6 : TOD === 'dusk' ? 1.9 : 1;
    W.pt.blending = TOD === 'day' ? X3.NormalBlending : X3.AdditiveBlending;
    W.stars.visible = TOD === 'night';
    for (const m of W.cloud) {
      m.color.set(TOD === 'day' ? '#ffffff' : TOD === 'dusk' ? '#f0b49c' : '#2a3648');
      m.opacity = TOD === 'night' ? 0.45 : T.cloud;
    }
    W.sun.material.color.set(T.sun[0]);
    W.sun.scale.set(T.sun[1], T.sun[1], 1);
  }
  setLight(T.d);
  need = true;
}
/* 비행기의 자리와 자세. 비행 중이 아니면 탑승구 앞 */
const acM = new X3.Matrix4(),
  acQ = new X3.Quaternion(),
  acE = new X3.Euler(0, 0, 0, 'YXZ');
function acPose() {
  const f = S.fl,
    k = Math.PI / 180,
    sh = f.alt > 0 || f.ias < 12 || S.fl.wait ? 0 : Math.min(1, f.ias / 120) * 0.006;
  acE.set((f.pitch || 0) * k + sh * 0.25 * Math.sin(f.z * 1.7), f.yaw * k, -(f.roll || 0) * k);
  acM.compose(
    new X3.Vector3(f.x, 3.4 - 1.2 + (f.alt || 0) * FT + sh * Math.sin(f.z * 2.3), f.z),
    acQ.setFromEuler(acE),
    new X3.Vector3(1, 1, 1),
  );
  return f;
}
/* 그림자 지도: 비행기 앞쪽만 담고, 충분히 움직였을 때만 다시 그린다 */
const shB = new X3.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
  shCol = new X3.Color();
function shadowMap(f, yw, ext) {
  // 바깥에서 볼 때는 내 비행기 둘레만 촘촘하게 담는다
  ext = ext && f.alt < 500;
  const r = ext ? 190 : f.alt > 1500 ? 2600 : f.alt > 250 ? 1300 : 520,
    st = ext ? (r * 2) / 2048 : r * 0.25,
    ah = ext ? 0 : r * 0.62,
    cx = Math.round((f.x - Math.sin(yw) * ah) / st) * st,
    cz = Math.round((f.z - Math.cos(yw) * ah) / st) * st,
    own = ext
      ? [f.yaw.toFixed(1), f.pitch.toFixed(1), (f.alt | 0) + '', OW.cur && OW.cur.flap.toFixed(1), S.gr.toFixed(1)]
      : '',
    tug = W.tug && W.tug.visible ? W.tug.position.x.toFixed(0) + W.tug.position.z.toFixed(0) : '',
    k = [W.ap, TOD, r, cx, cz, tug, own, W.jb && Math.round(W.jb.k * 40)].join();
  if (k === W.shK) return;
  W.shK = k;
  const c = W.shC,
    s = LU.uSun.value;
  c.left = c.bottom = -r;
  c.right = c.top = r;
  c.position.set(cx + s.x * 4500, s.y * 4500, cz + s.z * 4500);
  c.lookAt(cx, 0, cz);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  LU.uShM.value.copy(shB).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  gl.getClearColor(shCol);
  const a = gl.getClearAlpha();
  wscene.overrideMaterial = W.shM;
  gl.setRenderTarget(W.sh);
  gl.setClearColor('#ffffff', 1);
  gl.clear();
  gl.render(wscene, c);
  gl.setRenderTarget(null);
  gl.setClearColor(shCol, a);
  wscene.overrideMaterial = null;
}
/* 견인차: 연결되면 비행기와 함께, 떼면 앞으로 빠졌다가 옆으로 돌아 나간다 */
function tugPose(f) {
  const [bx, bz, yaw, side] = f.tk === 1 || !f.tb ? [f.x, f.z, f.yaw, 1] : f.tb,
    a = (yaw * Math.PI) / 180,
    sm = (v) => ((v = Math.max(0, Math.min(1, v))), v * v * (3 - 2 * v)),
    at = (q) => [side * 27 * sm((q - 0.22) / 0.9), -11 * sm(q / 0.55)],
    q = 1 - (f.tk || 0),
    [x, z] = at(q),
    [x1, z1] = at(Math.min(1, q + 0.02)),
    [x0, z0] = at(Math.max(0, q - 0.02)),
    h = q > 0.01 ? Math.atan2(-(x1 - x0), -(z1 - z0)) : 0;
  // 차의 가운데는 비행기 기준점에서 5.2m 앞이다. 그 점을 중심으로 돈다
  const px = x + Math.sin(h) * 5.2,
    pz = z - 5.2 + Math.cos(h) * 5.2;
  W.tug.position.set(bx + Math.cos(a) * px + Math.sin(a) * pz, 0, bz - Math.sin(a) * px + Math.cos(a) * pz);
  W.tug.rotation.y = a + h;
}
/* mode: 없음 조종실에서 내다보기, ext 밖에서 보기(cam3가 바깥 좌표) */
function renderWorld(mode) {
  useAP(S.fl.ap);
  const f = acPose();
  wcam.matrixAutoUpdate = false;
  cam3.updateMatrixWorld();
  if (mode === 'ext') wcam.matrix.copy(cam3.matrixWorld);
  else wcam.matrix.multiplyMatrices(acM, cam3.matrixWorld);
  wcam.matrixWorldNeedsUpdate = true;
  if (wcam.aspect !== cam3.aspect || wcam.fov !== cam3.fov) {
    wcam.aspect = cam3.aspect;
    wcam.fov = cam3.fov;
    wcam.updateProjectionMatrix();
  }
  const e = wcam.matrix.elements,
    x = e[12],
    y = e[13],
    z = e[14];
  LU.uCam.value.set(x, y, z);
  LU.uT.value = clk() / 1000;
  mode ? ownStep(mode, LU.uCam.value) : ownHide();
  ambient(f);
  const yw = (f.yaw * Math.PI) / 180,
    ld = Q.pwr() ? (V('landl') === 2) + (V('landr') === 2) + V('nose') * 0.35 : 0;
  LU.uLp.value.set(f.x, f.z, -Math.sin(yw), -Math.cos(yw));
  LU.uLk.value = LU.uNight.value * ld * 0.5 * Math.max(0, 1 - f.alt / 400);
  W.sky.position.set(x, y, z);
  W.stars.position.set(x, y, z);
  const sn = LU.uSun.value;
  W.sun.position.set(x + sn.x * 36000, y + sn.y * 36000, z + sn.z * 36000);
  W.pt.uniforms.px.value = gl.getPixelRatio();
  if (W.tug) W.tug.visible = f.ap === 'ss' && !f.alt && !f.ph;
  if (W.tug && W.tug.visible) tugPose(f);
  // 진입각 표시등: 3도보다 높으면 흰색이 늘고 낮으면 빨간색이 는다
  const an = (Math.atan2(y - 0.8, Math.max(1, z + 360)) * 180) / Math.PI,
    c = W.pts.geometry.attributes.color;
  W.papi.forEach((i, j) => {
    const w = an > [2.5, 2.83, 3.17, 3.5][j];
    c.setXYZ(i, 1, w ? 1 : 0.12, w ? 0.95 : 0.08);
  });
  c.needsUpdate = true;
  shadowMap(f, yw, mode === 'ext');
  // 하늘과 먼 땅을 먼저 그리고 그 위에 공항 풍경을 얹는다
  lcam.matrixAutoUpdate = false;
  lcam.matrix.copy(wcam.matrix);
  lcam.aspect = wcam.aspect;
  lcam.fov = wcam.fov;
  lcam.near = Math.max(20, Math.min(2500, y * 0.3));
  lcam.updateProjectionMatrix();
  lcam.updateMatrixWorld(true);
  landPose(f);
  gl.clear();
  gl.render(lscene, lcam);
  gl.clearDepth();
  gl.render(wscene, wcam);
  gl.clearDepth();
}
