/* 소리: 녹음 파일 없이 웹 오디오로 흉내 낸다. 브라우저 규칙 때문에 화면을 한 번 건드린 뒤부터 난다 */
'use strict';
const SND = { on: true, vol: 0.6, voice: true, ctx: null };
{
  let A,
    out,
    noiseBuf,
    L = {};
  const now = () => A.currentTime;
  const osc = (type, f, to) => {
    const o = A.createOscillator(),
      g = A.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = 0;
    o.connect(g).connect(to || out);
    o.start();
    return { o, g };
  };
  const noise = (type, f, q, to) => {
    const s = A.createBufferSource(),
      b = A.createBiquadFilter(),
      g = A.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b)
      .connect(g)
      .connect(to || out);
    s.start(0, Math.random());
    return { s, b, g };
  };
  // 짧은 음 하나
  const beep = (f, t, d, v = 0.2, type = 'sine') => {
    const o = A.createOscillator(),
      g = A.createGain(),
      t0 = now() + t;
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.008);
    g.gain.setValueAtTime(v, t0 + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    o.connect(g).connect(out);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  };
  const burst = (f, q, t, d, v, type = 'bandpass') => {
    const s = A.createBufferSource(),
      b = A.createBiquadFilter(),
      g = A.createGain(),
      t0 = now() + t;
    s.buffer = noiseBuf;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    s.connect(b).connect(g).connect(out);
    s.start(t0, Math.random(), d + 0.05);
  };
  // 종을 친 듯한 차임: 치는 순간이 가장 크고 바로 사그라든다
  const bell = (f, t, d, v) => {
    const o = A.createOscillator(),
      g = A.createGain(),
      t0 = now() + t;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + d);
    o.connect(g).connect(out);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  };
  const ding = (f, t, d, v) => (
    bell(f, t, d, v),
    bell(f * 2, t, d * 0.7, v * 0.35),
    bell(f * 2.76, t, d * 0.4, v * 0.2),
    bell(f * 5.4, t, d * 0.15, v * 0.1)
  );
  const ONE = {
    click: () => burst(2600, 1.2, 0, 0.035, 0.5),
    press: () => (burst(1700, 1, 0, 0.04, 0.5), burst(2500, 1.4, 0.05, 0.025, 0.25)),
    tog: () => (burst(1500, 1.6, 0, 0.05, 0.8), beep(210, 0, 0.04, 0.1, 'square')),
    knob: () => burst(2100, 3, 0, 0.03, 0.55),
    // 칸이 없는 노브: 딸깍 소리 없이 옅은 마찰음만
    pot: () => burst(620, 0.8, 0, 0.07, 0.07, 'lowpass'),
    lift: () => burst(900, 1.5, 0, 0.07, 0.5),
    lever: () => (burst(480, 1, 0, 0.12, 1), burst(1300, 1.5, 0.05, 0.05, 0.5)),
    det: () => (burst(700, 0.8, 0, 0.035, 0.35), burst(240, 0.9, 0.004, 0.06, 0.5, 'lowpass')),
    relay: () => (burst(420, 0.9, 0, 0.045, 0.5), burst(900, 1, 0.03, 0.03, 0.2)),
    guard: () => burst(3000, 1.2, 0, 0.05, 0.45),
    cbout: () => (burst(2200, 2, 0, 0.04, 0.9), beep(330, 0, 0.03, 0.12, 'square')),
    cbin: () => (burst(1300, 2, 0, 0.05, 0.9), beep(240, 0, 0.03, 0.12, 'square')),
    fire: () => (burst(700, 1, 0, 0.14, 1.2), burst(1800, 1, 0.06, 0.05, 0.6)),
    agent: () => (beep(70, 0, 0.3, 0.5), burst(1800, 0.5, 0.02, 1.4, 0.7, 'highpass')),
    spray: () => (burst(3800, 0.7, 0, 0.5, 0.35, 'highpass'), burst(900, 1, 0, 0.06, 0.4)),
    sc: () => ding(980, 0, 1.1, 0.34),
    // 객실 표시등 차임: 전자 차임이라 배음이 적고, 조종실에서는 문 너머로 작고 먹먹하게 들린다
    dong: () => {
      const g = A.createGain(),
        f = A.createBiquadFilter(),
        d = A.createDelay(0.3),
        e = A.createGain(),
        t = now() + 0.02;
      f.type = 'lowpass';
      f.frequency.value = 760;
      f.Q.value = 0.4;
      e.gain.value = 0.28;
      d.delayTime.value = 0.085;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.014);
      g.gain.setValueAtTime(0.2, t + 0.12);
      g.gain.setTargetAtTime(0, t + 0.12, 0.42);
      [1, 2, 3].forEach((n) => {
        const o = A.createOscillator(),
          h = A.createGain();
        o.frequency.value = 494 * n;
        h.gain.value = [1, 0.16, 0.06][n - 1];
        o.connect(h).connect(g);
        o.start(t);
        o.stop(t + 2.6);
      });
      g.connect(f).connect(out);
      f.connect(d).connect(e).connect(out);
    },
    call: () => (ding(740, 0, 0.9, 0.2), ding(590, 0.5, 1.2, 0.2)),
    call3: () => [1.4, 2, 2.6].forEach((t) => ding(880, t, 0.5, 0.2)),
    tone: () => beep(600, 0, 1.3, 0.13),
    cavalry: () => [880, 660, 880, 660, 880, 660].forEach((f, i) => beep(f, i * 0.13, 0.12, 0.15, 'triangle')),
    sq: () => burst(1900, 0.7, 0, 0.12, 0.16),
    touch: () => (beep(55, 0, 0.4, 0.7), burst(900, 0.6, 0.02, 0.55, 0.9), burst(160, 1, 0, 0.5, 1.4, 'lowpass')),
    ok: () => (ding(784, 0, 0.35, 0.14), ding(1047, 0.12, 0.6, 0.14)),
  };
  function start() {
    if (sim.pause) return;
    if (SND.ctx || !SND.on) return SND.ctx && SND.ctx.state === 'suspended' && SND.on && SND.ctx.resume();
    const K = window.AudioContext || window.webkitAudioContext;
    if (!K) return;
    A = SND.ctx = new K();
    const c = A.createDynamicsCompressor();
    out = A.createGain();
    out.gain.value = SND.vol;
    out.connect(c).connect(A.destination);
    noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const pan = (x) => {
      if (!A.createStereoPanner) return out;
      const p = A.createStereoPanner();
      p.pan.value = x;
      p.connect(out);
      return p;
    };
    L = { fan: noise('lowpass', 480, 0.3), fanT: osc('sine', 400), pack: noise('bandpass', 1500, 0.4) };
    L.apuN = noise('bandpass', 900, 0.8);
    L.apuT = osc('sawtooth', 300);
    L.wind = noise('lowpass', 500, 0.3);
    L.rum = noise('lowpass', 90, 1);
    L.gear = noise('bandpass', 420, 0.5); // 열린 문과 다리에 부딪히는 바람
    L.gearM = osc('sawtooth', 118); // 유압 모터
    L.gearW = osc('sine', 410);
    [1, 2].forEach((n) => {
      const p = pan(n === 1 ? -0.55 : 0.55);
      L['r' + n] = noise('lowpass', 200, 0.5, p);
      L['w' + n] = osc('sine', 200, p);
      L['v' + n] = osc('triangle', 90, p);
      L['s' + n] = noise('bandpass', 2400, 3, p);
    });
    L.rub = noise('lowpass', 520, 0.4);
    L.pump = osc('sawtooth', 100);
    L.trim = osc('triangle', 210);
  }
  const set = (p, v, tc = 0.12) => p.setTargetAtTime(v, now(), tc);
  let pw,
    gr0 = null,
    crcT = 0,
    evT = 0,
    pumpT = 0;
  /* 화면과 같은 상태값(S)을 보고 계속 나는 소리의 크기와 높이를 맞춘다 */
  function tick() {
    if (!A || A.state !== 'running') return;
    const f = S.fl,
      ac = Q.ac();
    if (pw !== undefined && Q.pwr() !== pw) snd('relay');
    pw = Q.pwr();
    const gsp = (V('gasp1') || 0) + (V('gasp2') || 0);
    set(
      L.fan.g.gain,
      ac ? (V('vblow') && V('vextr') ? 0.05 : 0.028) + (Q.pack(1) || Q.pack(2) ? gsp * 0.003 : 0) : 0,
      0.9,
    );
    set(L.fanT.g.gain, ac ? 0.006 : 0, 0.5);
    set(L.trim.g.gain, S.rtm ? 0.05 : 0, 0.03);
    set(L.pack.g.gain, (Q.pack(1) ? 0.035 : 0) + (Q.pack(2) ? 0.035 : 0), 0.8);
    const a = S.apu.n / 100;
    set(L.apuN.g.gain, a * 0.05);
    set(L.apuN.b.frequency, 300 + a * 900);
    set(L.apuT.g.gain, a > 0.02 ? 0.003 + a * 0.005 : 0);
    set(L.apuT.o.frequency, 60 + a * 820);
    [1, 2].forEach((n) => {
      const e = S.eng[n],
        x = e.n1 / 100,
        y = e.n2 / 100;
      set(L['r' + n].g.gain, x * 0.14 + x * x * 0.42);
      set(L['r' + n].b.frequency, 120 + x * 900);
      set(L['w' + n].g.gain, y > 0.02 ? 0.006 + y * 0.012 : 0);
      set(L['w' + n].o.frequency, 80 + y * 1500);
      set(L['v' + n].g.gain, x > 0.02 ? 0.02 + x * 0.05 : 0);
      set(L['v' + n].o.frequency, 30 + x * 130);
      set(L['s' + n].g.gain, e.sv ? 0.03 : x > 0.7 ? 0.02 : 0);
    });
    const v = f.ias / 250;
    set(L.wind.g.gain, v * v * 0.5);
    set(L.wind.b.frequency, 250 + v * 900);
    set(L.rum.g.gain, !air() && (f.gs || f.ias) > 2 ? 0.15 + Math.min(1, f.ias / 120) * 0.7 : 0);
    /* 랜딩기어: 잠금이 풀리는 철컥, 움직이는 동안 유압 모터 웅 소리와 문으로 드는 바람, 잠기는 쿵.
       객실은 바퀴 바로 위라 훨씬 크게 들린다 */
    const gm = S.gr > 0 && S.gr < 1 && hydOn(),
      cb = SND.cab ? 1.9 : 1,
      gw = air() ? Math.min(1, f.ias / 200) : 0;
    SND.gearOn = gm;
    set(L.gearM.g.gain, gm ? 0.05 * cb : 0, 0.1);
    set(L.gearW.g.gain, gm ? 0.016 * cb : 0, 0.1);
    set(L.gearM.o.frequency, gm ? 112 + Math.sin(S.gr * 9) * 7 : 70, 0.25);
    set(L.gearW.o.frequency, gm ? 400 + Math.sin(S.gr * 9) * 26 : 240, 0.25);
    set(L.gear.g.gain, (gm ? 0.34 * gw + 0.05 : S.gr === 1 ? 0.11 * gw : 0) * cb, 0.35);
    if (gr0 !== null && S.gr !== gr0 && Math.abs(S.gr - gr0) < 0.3) {
      if (gr0 === 0 || gr0 === 1) SND.thud(0.55 * cb, 0);
      else if (S.gr === 0 || S.gr === 1) SND.thud(1 * cb, 1);
    }
    gr0 = S.gr;
    const k = ringing(),
      t = now();
    if (k === 'crc' && t > crcT) {
      for (let i = 0; i < 4; i++) ding(980, 0.02 + i * 0.25, 0.42, 0.32);
      crcT = t + 1;
    }
    if (k === 'evac' && t > evT) {
      beep(520, 0.01, 0.35, 0.16, 'square');
      beep(430, 0.37, 0.35, 0.16, 'square');
      evT = t + 0.76;
    }
    // 한쪽 유압만 있을 때 PTU가 내는 '개 짖는' 소리
    const h = gndRun0();
    if (h && t > pumpT) {
      set(L.pump.o.frequency, 130, 0.01);
      L.pump.g.gain.setValueAtTime(0.05, t);
      L.pump.g.gain.linearRampToValueAtTime(0, t + 0.28);
      L.pump.o.frequency.linearRampToValueAtTime(75, t + 0.3);
      pumpT = t + 0.75;
    }
  }
  /* 기어 잠금 소리. end: 다 움직여 잠기는 쿵(왼쪽, 오른쪽, 앞이 조금씩 어긋난다) */
  SND.thud = (v, end) => {
    if (!A || A.state !== 'running') return;
    for (const t of end ? [0, 0.13, 0.31] : [0]) {
      burst(85, 0.8, t, 0.3, 2.6 * v, 'lowpass');
      beep(end ? 52 : 74, t, 0.2, 0.34 * v);
      burst(620, 1.2, t + 0.01, 0.07, 0.5 * v);
    }
  };
  SND.wipe = () => {
    if (!A || A.state !== 'running') return;
    burst(700, 0.7, 0, 0.3, 0.1);
    burst(140, 1, 0.02, 0.06, 0.5, 'lowpass');
  };
  /* 레버가 미끄러지는 소리: 움직이는 동안만 빠르기에 맞춰 낮게 난다 */
  SND.rub = (v) => {
    if (!A || A.state !== 'running') return;
    const g = L.rub.g.gain,
      t = now();
    g.cancelScheduledValues(t);
    g.setTargetAtTime(Math.min(0.11, v), t, 0.03);
    g.setTargetAtTime(0, t + 0.07, 0.06);
  };
  const gndRun0 = () =>
    V('hptu') && S.eng[1].n2 > 50 !== S.eng[2].n2 > 50 && Q.pwr() && S.eng[1].sv + S.eng[2].sv === 0;
  snd = (n) => {
    if (A && A.state === 'running' && ONE[n]) ONE[n]();
  };
  SND.start = start;
  SND.tick = tick;
  SND.set = (on, vol = SND.vol) => {
    SND.on = on;
    SND.vol = vol;
    if (!on) hush();
    if (!on && window.speechSynthesis) speechSynthesis.cancel();
    if (on) start();
    if (A) {
      on && !sim.pause ? A.resume() : A.suspend();
      set(out.gain, vol, 0.03);
    }
  };
  SND.pause = (p) => {
    const sp = window.speechSynthesis;
    if (sp) p ? sp.pause() : sp.resume();
    if (A) p || !SND.on ? A.suspend() : A.resume();
  };
  /* 미리 만들어 둔 목소리(voice/). 무전이면 좁은 대역과 찌그러짐과 잡음을 더한다 */
  const clips = new Map();
  let talk = null;
  const clip = (f) => {
    if (!clips.has(f))
      clips.set(
        f,
        fetch('voice/' + f)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then((b) => new Promise((ok, no) => A.decodeAudioData(b, ok, no)))
          .catch(() => (clips.delete(f), null)),
      );
    return clips.get(f);
  };
  const hush = () => {
    if (!talk) return;
    for (const q of talk.src)
      try {
        q.stop();
      } catch (e) {
        /* 이미 끝난 소리 */
      }
    talk = null;
  };
  function play(buf, radio) {
    const t = now() + 0.02,
      q = A.createBufferSource();
    q.buffer = buf;
    talk = { src: [q] };
    const g = A.createGain();
    g.connect(out);
    // 스피커 음량 노브와 VHF1 수신 버튼을 그대로 따른다
    const ld = Math.min(1.4, (V('bL2') ?? 5) / 5);
    if (!radio) {
      g.gain.value = 1.1;
      q.connect(g);
      return q.start(t);
    }
    const fl = (type, f) => {
        const b = A.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        return b;
      },
      w = A.createWaveShaper(),
      c = new Float32Array(257);
    for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.6) * 0.75;
    w.curve = c;
    g.gain.value = V('acpLr0') ? ld : 0;
    q.connect(fl('highpass', 380)).connect(w);
    return radioTail(q, w, fl, g, t, buf.duration);
  }
  function radioTail(q, w, fl, g, t, d) {
    const hi = fl('highpass', 320),
      lo = fl('lowpass', 2900);
    w.connect(hi).connect(lo).connect(g);
    // 송신 단추를 누르고 있는 동안만 깔리는 잡음
    const n = A.createBufferSource(),
      ng = A.createGain();
    n.buffer = noiseBuf;
    n.loop = true;
    ng.gain.setValueAtTime(0.035, t);
    ng.gain.setValueAtTime(0.035, t + d + 0.12);
    ng.gain.linearRampToValueAtTime(0, t + d + 0.16);
    n.connect(ng).connect(hi);
    n.start(t);
    n.stop(t + d + 0.2);
    talk.src.push(n);
    q.start(t + 0.06);
  }
  const vox = (o, text) => typeof VOX !== 'undefined' && VOX[o.who + '|' + text];
  // 곧 나올 문구를 미리 받아 둔다
  // 처음으로 돌아갈 때: 하던 말을 끊는다
  SND.hush = () => {
    hush();
    window.speechSynthesis && speechSynthesis.cancel();
  };
  SND.pre = (who, text) => {
    const q = vox({ who }, text);
    A && SND.on && SND.voice && q && clip(q[0]);
  };
  /* 무전과 호출. 읽는 데 걸리는 시간(초)을 돌려준다. 파일이 없으면 기기 목소리로 읽고, 그것도 없으면 자막만 나온다 */
  SND.say = (text, o = {}) => {
    const q = vox(o, text);
    if (!SND.on || !SND.voice || !A) return 0;
    if (!q) return synth(text, o) * (1 + text.length * 0.065);
    hush();
    window.speechSynthesis && speechSynthesis.cancel();
    const me = (talk = { src: [] });
    clip(q[0]).then((b) => {
      if (talk !== me) return; // 그사이 다른 말이 시작됐다
      b ? play(b, /GARAM|[가-힣]* ?관제|관제탑|허가|승무원/.test(text + o.who)) : synth(text, o);
    });
    return q[1];
  };
  const synth = (text, o) => {
    const sp = window.speechSynthesis;
    if (!SND.on || !SND.voice || !sp || !A) return 0;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = o.rate || 1.05;
    u.pitch = o.pitch || 1;
    u.volume = Math.min(1, SND.vol * 1.4);
    const en = sp.getVoices().filter((v) => /^en/i.test(v.lang)),
      good = en.filter((v) => /natural|neural|premium|enhanced|google/i.test(v.name)),
      vs = good.length ? good : en; // 자연스러운 목소리가 있으면 그것만 쓴다
    if (vs.length) u.voice = vs[(o.v || 0) % vs.length];
    if (o.now) sp.cancel();
    sp.speak(u);
    return 1;
  };
  // 다른 탭으로 가면 소리를 멈춘다
  document.addEventListener('visibilitychange', () => {
    if (!A) return;
    document.hidden ? A.suspend() : SND.on && !sim.pause && A.resume();
    if (document.hidden && window.speechSynthesis) speechSynthesis.cancel();
  });
}
