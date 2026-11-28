// 根据车辆遥测更新合成引擎和路噪，提示音共用限幅输出。
// Everything is Web Audio fed by buffers synthesised in plain JS (engine_model.js, synth.js);
// no audio files, no worklets.
//
//   engine   a physically modelled cross-plane V8 rendered offline into short loops, one pair
//            (on load / overrun) per RPM band. Only the one or two bands around the current RPM
//            play: each is a looped buffer pitched by playbackRate, equal-power cross-faded with
//            its neighbour over the middle of the gap. An ignition gain chops the engine for the
//            upshift cut and the rev limiter. Intake roar noise under load, gear whine.
//            loadEngineSamples() swaps in recorded loops later.
//   events   overrun burble and crackle (afterfire pops rendered through the same exhaust),
//            downshift blips, upshift ignition-cut stutter, shift clunks, wall thud and scrape.
//   chassis  tyre scrub and squeal from tel.slip, wind and road roar from speed, wet hiss,
//            kerb rumble (tel.kerb) and gravel / grass crunch (tel.offroad).
//   mix      bus -> compressor -> limiter -> soft clipper, so nothing reaches 0 dBFS hard.
//
// The float synthesis starts shortly after load, in idle slices of a few ms, so the first touch
// only has to wrap finished arrays in AudioBuffers.
import { ambience } from './ambience.js';
import { getItem, setItem } from '../store.js';
import { ENGINE_BANDS, engineLoopSteps, renderPop } from './engine_model.js';
import {
  renderCrunch, renderKerb, renderShift, squealSteps, renderThud, brownNoise, whiteNoise,
} from './synth.js';

const RPM_LIMIT = 8920; // at or above this on full throttle the limiter cuts
const MUTE_KEY = 'gt.mute';
const TICK = 1 / 30; // parameter updates per second (cheap, and smooth with setTargetAtTime)
const ENGINE_SR = 24000; // engine loops: the exhaust's useful band, half the work of 48 kHz
const FX_SR = 48000; // one-shots keep their crack
const SQUEAL_SR = 24000; // a 1-2.5 kHz sound
const XFADE = 0.5; // share of each band gap (log RPM) spent cross-fading
const SLICE_MS = 1.2;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export default function createAudio({ tel, gestureEl, spec }) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;

  let ctx = null;
  let paused = false;
  let menu = null;
  let nextRoom = 0;
  let muted = getItem(MUTE_KEY) === '1';
  let ready = false; // graph built
  let n = null; // nodes
  let bins = []; // engine bands: [{ rpm, on: { buf, rpm }, off: { buf, rpm }, v: voice | null, idle }]
  const buf = {}; // one-shot and loop buffers
  const raw = {}; // synthesised float data, waiting for the context
  let acc = 0;
  // event state
  let liftArmed = false; // throttle was open: the next lift may crackle
  let popT = 0;
  let popMax = 1;
  let blipT = 0;
  let limNext = 0;
  let ignBusy = 0; // the ignition gain is scheduled up to here
  let scrape = 0;
  let wallQuiet = 0;
  let rpmShown = 0;
  let wander = 0;
  let lastGear = 0;

  // ---------- offline synthesis (no context needed) ----------
  const jobs = [];
  const engineRaw = [];
  for (let i = 0; i < ENGINE_BANDS.length; i++) {
    const rpm = ENGINE_BANDS[i];
    const band = { rpm };
    engineRaw.push(band);
    for (const on of [true, false]) {
      let gen = null;
      jobs.push(() => {
        // the overrun loop shares its band's on-load scales (rendered first)
        if (!gen) gen = engineLoopSteps(ENGINE_SR, rpm, on, 1000 + i * 2 + (on ? 0 : 1), on ? null : { ref: band.on.norm });
        const r = gen.next();
        if (!r.done) return false; // more stages
        band[on ? 'on' : 'off'] = r.value;
        return true;
      });
    }
  }
  for(const [key,seed,big] of [['popBig',30,true],['popSmall',40,false]]){
    const pops=[];
    for(let i=1;i<=4;i++)jobs.push(()=>{
      pops.push(renderPop(FX_SR,seed+i,big));if(i===4)raw[key]=pops;return true;
    });
  }
  {
    const g = squealSteps(SQUEAL_SR, 21);
    jobs.push(() => { const r = g.next(); if (r.done) raw.squeal = r.value; return r.done; });
  }
  jobs.push(() => { raw.crunch = renderCrunch(FX_SR, 22); raw.kerb = renderKerb(FX_SR, 0.05); return true; });
  jobs.push(() => { raw.shift = [renderShift(FX_SR, 41), renderShift(FX_SR, 42)]; raw.thud = renderThud(FX_SR, 43); return true; });
  jobs.push(() => { raw.engine = engineRaw; return true; });

  const later = window.requestIdleCallback
    ? (f) => window.requestIdleCallback(f, { timeout: 300 })
    : (f) => setTimeout(() => f(null), 20);
  let pumping = false;
  function pump(dl) {
    const t0 = performance.now();
    while (jobs.length) {
      let done = true;
      try { done = jobs[0](); } catch (e) { console.warn('audio synth', e); }
      if (done) jobs.shift();
      if (performance.now()-t0>SLICE_MS || (dl && dl.timeRemaining()<2)) break;
    }
    realize();
    // once the context is open the engine is wanted now: plain timer slices, no idle wait
    if (!jobs.length) pumping = false;
    else if (ctx) setTimeout(() => pump(null), 0);
    else later(pump);
  }
  function startPump() {
    if (pumping || !jobs.length) return;
    pumping = true;
    later(pump);
  }
  setTimeout(startPump, 600); // out of the way of the boot

  // ---------- unlock ----------
  function unlock() {
    if (!ctx) {
      try { ctx = new AC(); } catch (e) { return; }
      // iOS (webkit) only opens the output after a sound starts inside a gesture.
      try {
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        s.connect(ctx.destination);
        s.start(0);
      } catch (e) { /* ignore */ }
      build();
      startPump();
    }
    if (!paused && ctx.state !== 'running' && ctx.resume) ctx.resume().catch(() => {});
  }
  // iOS may not count pointerdown as activation; pointerup / touchend do.
  const target = gestureEl || window;
  for (const ev of ['pointerdown', 'pointerup', 'touchend']) target.addEventListener(ev, unlock, true);
  window.addEventListener('keydown', (e) => {
    unlock();
    if (e.code === 'KeyM') api.setMuted(!muted);
  });

  // ---------- graph ----------
  function makeBuffer(chs, sr) {
    const b = ctx.createBuffer(chs.length, chs[0].length, sr || ctx.sampleRate);
    for (let c = 0; c < chs.length; c++) {
      if (b.copyToChannel) b.copyToChannel(chs[c], c);
      else b.getChannelData(c).set(chs[c]);
    }
    return b;
  }
  function loop(b, dest, offset) {
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = true;
    s.connect(dest);
    s.start(0, offset || 0);
    return s;
  }
  function gain(dest, v) {
    const g = ctx.createGain();
    g.gain.value = v || 0;
    g.connect(dest);
    return g;
  }
  function filter(type, f, q, dest) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.connect(dest);
    return b;
  }
  function softClip() {
    const w = ctx.createWaveShaper();
    const k = 1024;
    const c = new Float32Array(k);
    for (let i = 0; i < k; i++) {
      const x = (i / (k - 1)) * 2 - 1;
      const a = Math.abs(x);
      // linear to 0.7, then a tanh knee that never passes 0.98
      c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
    }
    w.curve = c;
    w.connect(ctx.destination);
    return w;
  }

  // ---------- music ----------
  // The track's loop (tools/music.sh -> assets/music/<track>.js, base64 MP3: the container takes no
  // audio files). Straight into the limiter, past the bus compressor, so the engine doesn't pump it.
  // The loop region is 0.5 .. 60.5 s; the file repeats 0.5 s of it either side, so a decoder's
  // priming delay does not move the seam.
  // 冰岛环线沿用半岛环线的海岸曲（tools/music/pack.mjs 生成 public/music/coast.js）
  const MUSIC = 'music/coast.js';
  // 音乐音量由设置页调节，默认 0.55
  let MUSIC_VOL = 0.55;
  let racing = false;
  const musicGain = () => muted ? 0 : MUSIC_VOL * .36 * (racing ? .501187 : 1);
  const ENGINE_VOL = 0.6;
  let vol = 1; // 图形史赛车：设置页的音量
  function startMusic() {
    if (!MUSIC || !ctx || !n || n.music) return;
    const go = () => {
      const b64 = window.__gtMusic;
      window.__gtMusic = null;
      if (!b64 || n.music) return;
      let bin;
      try { bin = atob(b64); } catch (e) { return; }
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      // callback form: older webviews return no promise
      ctx.decodeAudioData(u8.buffer, (buf) => {
        if (n.music) return;
        n.music = ctx.createGain();
        n.music.gain.value = 0;
        n.music.connect(n.lim);
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.loop = true;
        s.loopStart = 0.5;
        s.loopEnd = Math.min(60.5, buf.duration);
        s.connect(n.music);
        s.start(ctx.currentTime + 0.05, 0.5);
        n.music.gain.setTargetAtTime(musicGain(), ctx.currentTime, 1.2);
      }, () => {});
    };
    if (window.__gtMusic) { go(); return; }
    const el = document.createElement('script');
    el.src = MUSIC;
    el.onload = go;
    document.head.appendChild(el);
  }

  function build() {
    const sr = ctx.sampleRate;
    n = {};
    const clip = softClip();
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    lim.connect(clip);
    n.lim = lim;
    if (__DEBUG__) {
      // probes: limiter output (before the clipper) and the final output
      n.anPre = ctx.createAnalyser(); n.anPre.fftSize = 2048; lim.connect(n.anPre);
      n.anOut = ctx.createAnalyser(); n.anOut.fftSize = 2048; clip.connect(n.anOut);
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.25;
    comp.connect(lim);
    n.master = gain(comp, 0);
    n.master.gain.setTargetAtTime(muted ? 0 : ENGINE_VOL * vol, ctx.currentTime, 0.2);

    // engine path: bands -> eng -> ignition -> tilt -> low-pass (also stops the 24 kHz images)
    n.drive = gain(n.master, paused || menu ? 0 : 1);
    n.room = gain(n.master, paused ? 0 : menu ? 0.45 : 0.8);
    n.engLP = filter('lowpass', 6000, 0.6, n.drive);
    n.tilt = ctx.createBiquadFilter();
    n.tilt.type = 'highshelf'; n.tilt.frequency.value = 2000; n.tilt.gain.value = 0;
    n.tilt.connect(n.engLP);
    n.ign = gain(n.tilt, 1);
    n.eng = gain(n.ign, 0.45);

    // one shared white noise source feeds every noise filter
    buf.white = makeBuffer([whiteNoise(sr, 2.3, 11)]);
    buf.brown = makeBuffer([brownNoise(sr, 3.1, 12)]);
    const white = ctx.createBufferSource();
    white.buffer = buf.white;
    white.loop = true;
    white.start(0);
    const brown=ctx.createBufferSource();brown.buffer=buf.brown;brown.loop=true;brown.start();
    n.ambience=ambience(ctx,n.room,n.engLP,white,brown);
    const noiseInto = (dest) => { white.connect(dest); };

    n.intake = gain(n.eng, 0);
    noiseInto(filter('bandpass', 650, 0.9, n.intake));

    n.whine = gain(n.drive, 0);
    n.whineOsc = ctx.createOscillator();
    n.whineOsc.type = 'triangle';
    n.whineOsc.frequency.value = 400;
    n.whineOsc.connect(filter('bandpass', 1500, 1.5, n.whine));
    n.whineOsc.start(0);
    n.propGain = gain(n.drive, 0);
    n.propeller = ctx.createOscillator();
    n.propeller.type = 'sawtooth';
    n.propeller.connect(filter('lowpass', 530, .7, n.propGain));
    n.propeller.start();

    n.road = gain(n.drive, 0);
    n.roadLP = filter('lowpass', 200, 0.7, n.road);
    loop(buf.brown, n.roadLP, 0);

    n.wind = gain(n.drive, 0);
    n.windLP = filter('lowpass', 500, 0.5, n.wind);
    noiseInto(n.windLP);
    n.whistle = gain(n.drive, 0);
    n.whistleBP = filter('bandpass', 1000, 7, n.whistle);
    noiseInto(n.whistleBP);

    n.wet = gain(n.drive, 0);
    noiseInto(filter('highpass', 2600, 0.7, n.wet));

    n.scrub = gain(n.drive, 0);
    n.scrubBP = filter('bandpass', 700, 0.8, n.scrub);
    noiseInto(n.scrubBP);

    n.scrape = gain(n.drive, 0);
    noiseInto(filter('bandpass', 2400, 1.4, n.scrape));

    n.pops = gain(n.drive, 0.54);
    n.fx = gain(n.drive, 0.78);
    ready = true;
    setTimeout(startMusic, 400);
    realize();
  }

  // Wrap whatever the synthesis has finished in buffers and nodes (once each).
  function realize() {
    if (!ready) return;
    const take = (k) => { const v = raw[k]; raw[k] = null; return v; };
    if (raw.squeal) { buf.squeal = makeBuffer([take('squeal')], SQUEAL_SR); n.squeal = gain(n.drive, 0); n.squealSrc = loop(buf.squeal, n.squeal); }
    if (raw.crunch) { buf.crunch = makeBuffer([take('crunch')], FX_SR); n.crunch = gain(n.drive, 0); n.crunchSrc = loop(buf.crunch, n.crunch); }
    if (raw.kerb) { buf.kerb = makeBuffer([take('kerb')], FX_SR); n.kerb = gain(n.drive, 0); n.kerbSrc = loop(buf.kerb, n.kerb); }
    if (raw.popBig) buf.popBig = take('popBig').map((a) => makeBuffer([a], FX_SR));
    if (raw.popSmall) buf.popSmall = take('popSmall').map((a) => makeBuffer([a], FX_SR));
    if (raw.shift) buf.shift = take('shift').map((a) => makeBuffer([a], FX_SR));
    if (raw.thud) buf.thud = makeBuffer([take('thud')], FX_SR);
    if (raw.engine && !bins.length) {
      setEngine(take('engine').filter((b) => b.on && b.off).map((b) => ({
        rpmOn: b.on.rpm, rpmOff: b.off.rpm, on: makeBuffer(b.on.ch, b.on.sr), off: makeBuffer(b.off.ch, b.off.sr),
      })));
    }
  }

  // bands: [{ rpmOn, rpmOff, on: AudioBuffer, off: AudioBuffer }], any order. Voices start when
  // a band is needed and stop a while after it falls silent.
  function setEngine(bands) {
    for (const b of bins) dropVoice(b, 0.05);
    bins = bands.slice().sort((a, b) => a.rpmOn - b.rpmOn).map((b) => ({
      rpm: b.rpmOn,
      lr: Math.log(b.rpmOn),
      on: { buf: b.on, rpm: b.rpmOn },
      off: { buf: b.off, rpm: b.rpmOff || b.rpmOn },
      v: null,
      idle: 0,
    }));
  }
  function startVoice(b, rpm) {
    const layer = (l) => {
      const g = gain(n.eng, 0);
      const s = ctx.createBufferSource();
      s.buffer = l.buf;
      s.loop = true;
      s.playbackRate.value = clamp(rpm / l.rpm, 0.25, 4);
      s.connect(g);
      s.start(0, Math.random() * l.buf.duration);
      return { g, s, rpm: l.rpm };
    };
    b.v = { on: layer(b.on), off: layer(b.off) };
    b.idle = 0;
  }
  function dropVoice(b, tc) {
    if (!b.v) return;
    const t = ctx.currentTime;
    for (const l of [b.v.on, b.v.off]) {
      l.g.gain.setTargetAtTime(0, t, tc);
      try { l.s.stop(t + tc * 8); } catch (e) { /* ignore */ }
      const g = l.g;
      l.s.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } };
    }
    b.v = null;
  }

  // ---------- events ----------
  function oneShot(b, dest, g, rate, when) {
    if (!b) return;
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate || 1;
    const gg = ctx.createGain();
    gg.gain.value = g;
    s.connect(gg);
    gg.connect(dest);
    s.start(when || ctx.currentTime);
  }
  // big: a low afterfire bang (burble), else a sharp crackle
  function pop(level, when, big) {
    const set = big ? buf.popBig : buf.popSmall;
    if (!set) return;
    const b = set[Math.floor(Math.random() * set.length)];
    oneShot(b, n.pops, 1.3 * level * (0.45 + Math.random() * 0.55), (big ? 0.85 : 0.9) + Math.random() * 0.35, when);
  }
  function crackle(sec) {
    popT = Math.max(popT, sec);
    popMax = Math.max(popT, 0.01);
  }
  // Ignition cut: chop the engine on a cut / fire pattern from t (seconds, gain values).
  function ignCut(t, pattern) {
    const g = n.ign.gain;
    g.cancelScheduledValues(t);
    let at = t;
    for (let i = 0; i < pattern.length; i += 2) {
      g.setTargetAtTime(pattern[i + 1], at, 0.0025);
      at += pattern[i];
    }
    g.setTargetAtTime(1, at, 0.006);
    ignBusy = Math.max(ignBusy, at);
  }

  // ---------- per frame ----------
  function tick(dt) {
    const t = ctx.currentTime;
    const set = (p, v, tc) => p.setTargetAtTime(v, t, tc || 0.04);
    const v = tel.speed || 0;
    const thr = clamp(tel.throttle || 0, 0, 1);
    let rpm = clamp(tel.rpm || 1100, 600, 9600);

    // shifts
    // A gear change is the shift, even when its one-step flag was overwritten in a multi-step frame.
    const dg = (tel.gear || 0) - lastGear;
    const shift = dg !== 0 && lastGear > 0 && tel.gear > 0 ? Math.sign(dg) : 0;
    lastGear = tel.gear || 0;
    if (shift > 0) {
      oneShot(buf.shift && buf.shift[0], n.fx, 0.45, 1, t);
      // flat-shift ignition cut: a stutter of misfires while the dogs swap, a pop or two
      const r = () => 0.006 + Math.random() * 0.008;
      ignCut(t, [r(), 0.22, r(), 0.8, r(), 0.18, r(), 0.65, r() + 0.01, 0.25, r(), 0.85, 0.02, 0.4]);
      pop(0.8, t + 0.015 + Math.random() * 0.02, true);
      if (Math.random() < 0.6) pop(0.6, t + 0.05 + Math.random() * 0.04, false);
    } else if (shift < 0) {
      oneShot(buf.shift && buf.shift[1], n.fx, 0.3, 0.9, t);
      blipT = 0.13;
      crackle(0.5);
    }

    // lift-off: a short burble, then crackle
    // (armed by an open throttle, not by the last tick's: the throttle eases off over ~2 ticks)
    if (thr > 0.6) liftArmed = true;
    else if (liftArmed && thr < 0.35) {
      liftArmed = false;
      if (rpm > 4200 && tel.brake) crackle(0.45 + Math.random() * 0.8);
    }

    // rev limiter: ignition cut bounce at ~13 Hz, the revs sag on every cut
    const load = thr;
    if (rpm >= RPM_LIMIT && thr > 0.9) {
      if (limNext < t) limNext = t;
      while (limNext < t + TICK + 0.02) {
        const cut = 0.026 + Math.random() * 0.012;
        ignCut(limNext, [cut, 0.2, 0.001, 1]);
        if (Math.random() < 0.45) pop(0.6, limNext + 0.005, Math.random() < 0.4);
        limNext += cut + 0.045 + Math.random() * 0.012;
      }
      rpm -= 150 + 120 * Math.random();
    } else if (t > ignBusy) {
      set(n.ign.gain, tel.stalled?0:1, 0.01);
    }

    // downshift blip: the throttle stabs open, the revs flare
    let ld = load;
    if (blipT > 0) {
      blipT -= dt;
      ld = Math.max(ld, 0.75);
      rpm += 500 * clamp(blipT / 0.13, 0, 1);
    }
    // idle hunting
    wander += dt;
    if (rpm < 1600) rpm += Math.sin(wander * 8.2) * 25 + Math.sin(wander * 2.3) * 20;
    rpmShown = rpm;

    // engine bands: the pair around the RPM, cross-faded over the middle XFADE of their gap
    const tcE = 0.025;
    if (bins.length) {
      const lr = Math.log(rpm * spec.pitch);
      const level = 0.45 + 0.55 * Math.pow(rpm / 9000, 0.9);
      const on = Math.pow(ld, 0.6) * level;
      const off = Math.sqrt(1 - ld) * 1.1 * level; // the overrun loops are ~10 dB down already
      const last = bins.length - 1;
      let i0 = 0; let w0 = 1; let w1 = 0;
      if (lr >= bins[last].lr) i0 = last;
      else if (lr > bins[0].lr) {
        while (i0 < last - 1 && lr >= bins[i0 + 1].lr) i0++;
        const u = (lr - bins[i0].lr) / (bins[i0 + 1].lr - bins[i0].lr);
        const s = clamp((u - (1 - XFADE) / 2) / XFADE, 0, 1);
        w0 = Math.cos((s * Math.PI) / 2); w1 = Math.sin((s * Math.PI) / 2);
      }
      for (let i = 0; i < bins.length; i++) {
        const b = bins[i];
        const w = i === i0 ? w0 : i === i0 + 1 ? w1 : 0;
        if (w > 0.001 && !b.v) startVoice(b, rpm);
        if (!b.v) continue;
        if (w <= 0.001) {
          b.idle += dt;
          if (b.idle > 0.35) { dropVoice(b, 0.02); continue; }
        } else b.idle = 0;
        set(b.v.on.g.gain, w * on, tcE);
        set(b.v.off.g.gain, w * off, tcE);
        set(b.v.on.s.playbackRate, clamp(rpm * spec.pitch / b.v.on.rpm, 0.25, 4), tcE * 0.6);
        set(b.v.off.s.playbackRate, clamp(rpm * spec.pitch / b.v.off.rpm, 0.25, 4), tcE * 0.6);
      }
    }
    set(n.eng.gain, spec.electric ? 0 : .45, .06);
    set(n.tilt.gain, -7 + 4 * ld, 0.05);
    set(n.engLP.frequency, 1600 + spec.filter * Math.pow(ld, 1.4) + 1000 * (rpm / 9000), 0.05);
    set(n.intake.gain, 0.06 * ld * Math.pow(rpm / 9000, 1.6), 0.04);

    // gear whine: output-shaft speed, louder on the overrun
    const gap = tel.planeGap ?? Infinity;
    set(n.propGain.gain, .23 / (1 + (gap / 65) ** 2), .12);
    set(n.propeller.frequency, 67 + 8 * Math.tanh(gap / 35), .09);
    set(n.whineOsc.frequency, 60 + v * 27, 0.05);
    set(n.whine.gain, spec.electric ? .10 + .16 * ld : 0.025 * clamp(v / 60, 0, 1) * (0.5 + 0.9 * (1 - ld)), 0.08);

    // overrun stream: big burble bangs first, then thinning crackle
    if (popT > 0 && !spec.electric) {
      const f = popT / popMax;
      const rate = 22 * f * clamp((rpm - 2500) / 4000, 0.2, 1);
      let p = rate * dt;
      while (p > 0) {
        if (Math.random() < Math.min(1, p)) {
          const big = Math.random() < 0.25 + 0.6 * f * f;
          pop((big ? 0.7 : 0.5) + 0.35 * (rpm / 9000), t + Math.random() * dt, big);
        }
        p -= 1;
      }
      popT -= dt;
    }

    // tyres
    const slip = clamp(tel.slip || 0, 0, 1);
    const moving = clamp(v / 10, 0, 1);
    const sq = smooth(0.28, 0.9, slip) * moving;
    const sc = smooth(0.05, 0.5, slip) * moving * (1 - 0.5 * sq);
    if (n.squeal) {
      set(n.squeal.gain, 0.32 * sq, 0.06);
      set(n.squealSrc.playbackRate, 0.86 + 0.22 * slip + 0.04 * Math.sin(wander * 3.1), 0.08);
    }
    set(n.scrub.gain, 0.22 * sc, 0.05);
    set(n.scrubBP.frequency, 450 + 600 * slip + 4 * v, 0.08);

    // wind, road, wet
    n.ambience(tel);
    const vs = v / 86;
    set(n.wind.gain, 0.15 * vs * vs * (1 + 0.08 * Math.sin(wander * 0.9)), 0.15);
    set(n.windLP.frequency, 350 + v * 38, 0.15);
    set(n.whistle.gain, 0.035 * vs * vs * vs, 0.2);
    set(n.whistleBP.frequency, 800 + v * 12, 0.2);
    set(n.road.gain, 0.16 * Math.pow(clamp(v / 50, 0, 1), 0.8) + 0.06 * vs, 0.1);
    set(n.roadLP.frequency, 160 + v * 7, 0.1);
    const wet = clamp(Number(tel.wet !== undefined ? tel.wet : wetLevel()) || 0, 0, 1);
    set(n.wet.gain, 0.07 * wet * Math.pow(vs, 0.7), 0.1);

    // surface (optional telemetry)
    const kerb = clamp(tel.kerb || 0, 0, 1) * moving;
    const offr = clamp(tel.offroad || 0, 0, 1) * moving;
    if (n.kerb) {
      set(n.kerb.gain, 0.4 * kerb, 0.03);
      set(n.kerbSrc.playbackRate, clamp((v / 0.9) * 0.05, 0.2, 6), 0.05);
    }
    if (n.crunch) {
      set(n.crunch.gain, 0.35 * offr * (0.5 + 0.5 * clamp(v / 40, 0, 1)), 0.05);
      set(n.crunchSrc.playbackRate, 0.6 + 0.6 * clamp(v / 60, 0, 1), 0.1);
    }

    // wall
    const wall = clamp(tel.wall || 0, 0, 1);
    if (wall > 0 && wallQuiet <= 0) oneShot(buf.thud, n.fx, 0.5 * wall * (0.4 + 0.6 * clamp(v / 40, 0, 1)), 1, t);
    wallQuiet = wall > 0 ? 0.35 : wallQuiet - dt;
    scrape = Math.max(scrape * Math.exp(-dt / 0.15), wall * clamp(v / 25, 0, 1));
    set(n.scrape.gain, 0.3 * scrape, 0.03);
  }

  // Road wetness lives in a shader uniform; read it through the debug handle when present.
  function wetLevel() {
    const g = window.__gt;
    return g && g.shared && g.shared.uWet ? g.shared.uWet.value : 0;
  }

  function cue(event) {
    if(!ready || paused || !ctx || ctx.state!=='running') return;
    const t=ctx.currentTime;
    const boost=event.name==='氮气', pass=event.name==='贴车';
    if(boost || pass) {
      const seconds=boost?.36:clamp(12/event.speed,.10,.42);
      const envelope=gain(n.fx,0);
      const sweep=filter('bandpass',boost?320:2200,1.1,envelope);
      const noise=ctx.createBufferSource();noise.buffer=buf.white;noise.loop=true;noise.connect(sweep);
      sweep.frequency.exponentialRampToValueAtTime(boost?2300:400,t+seconds);
      envelope.gain.setValueAtTime(.001,t);
      envelope.gain.exponentialRampToValueAtTime(boost?.47:.22+.35*(1-event.gap/1.2),t+seconds*.3);
      envelope.gain.exponentialRampToValueAtTime(.001,t+seconds);
      noise.start(t);noise.stop(t+seconds);noise.onended=()=>{noise.disconnect();sweep.disconnect();envelope.disconnect();};
    }
    if(event.combo) {
      const osc=ctx.createOscillator(), env=gain(n.fx,.001);
      osc.type='sine';osc.frequency.value=260*2**((event.combo-1)/5);osc.connect(env);
      env.gain.linearRampToValueAtTime(.14,t+.012);env.gain.exponentialRampToValueAtTime(.001,t+.13);
      osc.start(t);osc.stop(t+.14);osc.onended=()=>{osc.disconnect();env.disconnect();};
    }
  }
  function buses() {
    if (!ready) return;
    const t = ctx.currentTime;
    n.drive.gain.setTargetAtTime(paused || menu ? 0 : 1, t, .05);
    n.room.gain.setTargetAtTime(paused ? 0 : menu ? .45 : .8, t, .12);
  }
  function chime(kind, stars = 1, delay = 0) {
    if (!ready || ctx.state !== 'running') return;
    const notes = {
      click: [370], count: [440], start: [880], gate: [660, 825],
      lastLap: [740, 554, 880], finish: [523, 659, 1047], unlock: [392, 494, 659],
    }[kind] || [659, 831, 988].slice(0, stars);
    notes.forEach((hz, i) => {
      const t = ctx.currentTime + delay + i * .11;
      const length = kind === 'click' ? .055 : kind === 'start' ? .36 : .18;
      const osc = ctx.createOscillator(), env = gain(n.master, .0001);
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * (kind === 'click' ? .72 : .995), t + length);
      env.gain.setValueAtTime(.0001, t);
      env.gain.exponentialRampToValueAtTime(kind === 'click' ? .022 : .062, t + .009);
      env.gain.exponentialRampToValueAtTime(.0001, t + length);
      osc.connect(env);
      osc.start(t);
      osc.stop(t + length);
      osc.onended = () => { osc.disconnect(); env.disconnect(); };
    });
  }
  const api = {
    cue,
    race(active) {
      racing = active;
      if (n?.music) n.music.gain.setTargetAtTime(musicGain(), ctx.currentTime, .18);
    },
    chime,
    menu(state) {
      paused = false;
      menu = state;
      nextRoom = 0;
      buses();
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
    },
    updateRoom() {
      if (!ready || paused || !menu || ctx.currentTime < nextRoom) return;
      nextRoom = ctx.currentTime + .12;
      n.ambience(menu);
    },
    update(dt) {
      if (!ready || paused || !ctx || ctx.state !== 'running') return;
      acc += dt;
      // shifts are one-step events: never let a tick skip one
      if (acc < TICK && tel.gear === lastGear && !tel.wall) return;
      const d = Math.min(0.1, acc);
      acc = 0;
      tick(d);
    },
    pause() {
      paused = true;
      buses();
      if (document.hidden && ctx) ctx.suspend().catch(() => {});
    },
    resume() {
      paused = false;
      menu = null;
      buses();
      if (ctx && ctx.resume) ctx.resume().catch(() => {}); // without a gesture iOS may refuse; unlock() retries
    },
    get muted() { return muted; },
    setVolume(v) {
      vol = v;
      if (n) n.master.gain.setTargetAtTime(muted ? 0 : ENGINE_VOL * vol, ctx.currentTime, 0.05);
    },
    setMusicVolume(v) {
      MUSIC_VOL = Math.max(0, Math.min(1, v));
      if (n && n.music) n.music.gain.setTargetAtTime(musicGain(), ctx.currentTime, 0.05);
    },
    setMuted(m) {
      muted = !!m;
      setItem(MUTE_KEY, muted ? '1' : '0');
      if (n) n.master.gain.setTargetAtTime(muted ? 0 : ENGINE_VOL * vol, ctx.currentTime, 0.05);
      if (n && n.music) n.music.gain.setTargetAtTime(musicGain(), ctx.currentTime, 0.05);
    },
    // Recorded loops: [{ rpm, on, off }] with on / off as AudioBuffer, ArrayBuffer or base64
    // (e.g. from a lazily loaded data script). Resolves once they are playing.
    loadEngineSamples(bands) {
      if (!ctx) return Promise.reject(new Error('audio locked'));
      const decode = (x) => new Promise((res, rej) => {
        if (x && x.getChannelData) { res(x); return; }
        let ab = x;
        if (typeof x === 'string') {
          const s = atob(x);
          const u = new Uint8Array(s.length);
          for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
          ab = u.buffer;
        }
        ctx.decodeAudioData(ab, res, rej); // callback form for old webkit
      });
      return Promise.all(bands.map((b) => Promise.all([decode(b.on), decode(b.off)])
        .then(([on, off]) => ({ rpmOn: b.rpm, rpmOff: b.rpm, on, off }))))
        .then((b) => { raw.engine = null; setEngine(b); });
    },
    info() {
      const lv = (an) => {
        if (!an) return null;
        const a = new Float32Array(an.fftSize);
        an.getFloatTimeDomainData(a);
        let p = 0; let q = 0;
        for (let i = 0; i < a.length; i++) { p = Math.max(p, Math.abs(a[i])); q += a[i] * a[i]; }
        return { peak: +p.toFixed(3), rms: +Math.sqrt(q / a.length).toFixed(3) };
      };
      return {
        pre: n && lv(n.anPre),
        out: n && lv(n.anOut),
        state: ctx ? ctx.state : 'locked',
        rpm: Math.round(rpmShown),
        gear: tel.gear,
        bands: bins.length,
        voices: bins.filter((b) => b.v).length,
        synth: jobs.length,
        muted,
      };
    },
  };
  if (__DEBUG__) window.__gtAudio = api;
  return api;
}
