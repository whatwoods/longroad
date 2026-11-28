// Physically informed engine sound, rendered offline into short seamless loops (plain JS,
// Float32Array in, Float32Array out; no Web Audio here, so Node can run it too).
//
// After Baldan, Lachambre, Delle Monache & Boussard, "Physically informed car engine sound synthesis
// for virtual and augmented environments" (2015), by way of engine-sound-generator
// (c) 2021-2022 Antonio-R1, MIT licence (see CREDITS.md): valve-gated waveguides whose end
// reflection moves between a closed and an open value with the valve lift, a muffler of parallel
// waveguide elements, and three paths with their own gains (intake, engine block, exhaust).
// Rewritten here for offline rendering with events instead of per-sample cylinder state.
//
// The engine: a 90-degree cross-plane V8, firing order 1-8-7-2-6-5-4-3, odd cylinders on the left
// bank. Each bank fires unevenly (gaps of 180-270-180-90 degrees), and every cylinder has its
// own header length, so the merged sound carries the half- and first-order lope of a V8 and
// not a buzz at the firing frequency.
//
// Per firing, at the exhaust valve opening the cylinder blows down: the flow is valve area x
// remaining pressure (a fast rise and an exponential fall, the asymmetric pulse), then the
// piston pushes the rest out. Turbulence noise rides on the flow. Each engine cycle in the loop
// has its own combustion strength (a few % on load, misfires and weak burns on the overrun)
// and timing (about 1 % of a firing gap). Header runners (valve end reflection gated by the
// valve) meet at a collector junction, then a secondary pipe, an expansion chamber muffler
// with a perforated core (parallel elements), a tailpipe and an open end that reflects the
// lows and lets the highs out. The intake is suction pulses and noise through an airbox
// snorkel; the block is the combustion knock and pressure thump through a few body modes.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRING = [1, 8, 7, 2, 6, 5, 4, 3];
// header runner length (m) per cylinder 1..8: unequal, as packaging makes them
const RUNNER = [0.62, 0.71, 0.79, 0.66, 0.74, 0.87, 0.69, 0.82];
const C_HOT = 560; // m/s in the headers
const C_WARM = 470; // m/s downstream
const C_AIR = 345;
// valve timing as fractions of the 720-degree cycle after the cylinder's firing TDC
const EVO = 0.19; const EVC = 0.54; const IVO = 0.47; const IVC = 0.83;

// Exhaust layout per bank (lengths in m, areas relative to a runner).
const BANK = [
  { sec: 0.93, cham: 0.36, tail: 0.41, hz: 1500 },
  { sec: 1.04, cham: 0.36, tail: 0.46, hz: 1400 },
];
const A_RUN = 1; const A_SEC = 2.3; const A_CHAM = 7.5; const A_TAIL = 2.3;
// The muffler's perforated core: elements of the chamber of different lengths, averaged
// (engine-sound-generator's muffler). Fractions of the chamber length.
const MUFF = [1, 0.95, 0.9, 0.84];

// One waveguide: two delay lines of D samples sharing an index.
function wg(D) { return { D: Math.max(1, D | 0), f: new Float32Array(Math.max(1, D | 0)), b: new Float32Array(Math.max(1, D | 0)), i: 0 }; }

// Junction reflection for pressure waves from area a1 into a2.
const kj = (a1, a2) => (a1 - a2) / (a1 + a2);

// Valve lift (0..1 over the open window) and the flow area it opens: the curtain area grows
// fast at small lift, so the area is near full early (the blowdown's steep front).
function lift(t) {
  if (t <= 0 || t >= 1) return 0;
  const s = Math.sin(Math.PI * t);
  return s * Math.sqrt(s);
}
function area(t) {
  if (t <= 0 || t >= 1) return 0;
  const s = 1 - Math.sin(Math.PI * t);
  return 1 - s * s * s;
}

// Piston speed (normalised, connecting-rod ratio 0.3) at crank angle th (radians).
const piston = (th) => Math.sin(th) + 0.15 * Math.sin(2 * th);

function biquadBP(f, q, fs) {
  const w = (2 * Math.PI * f) / fs;
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  return [al / a0, 0, -al / a0, (-2 * Math.cos(w)) / a0, (1 - al) / a0];
}
function biquadLP(f, q, fs) {
  const w = (2 * Math.PI * Math.min(f, fs * 0.45)) / fs;
  const cs = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  return [(1 - cs) / 2 / a0, (1 - cs) / a0, (1 - cs) / 2 / a0, (-2 * cs) / a0, (1 - al) / a0];
}
function biquadHP(f, q, fs) {
  const w = (2 * Math.PI * f) / fs;
  const cs = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  return [(1 + cs) / 2 / a0, -(1 + cs) / a0, (1 + cs) / 2 / a0, (-2 * cs) / a0, (1 - al) / a0];
}
// y (+)= g * filter(x)
function filt(c, x, y, g, add) {
  const b0 = c[0]; const b1 = c[1]; const b2 = c[2]; const a1 = c[3]; const a2 = c[4];
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  for (let n = 0; n < x.length; n++) {
    const xn = x[n];
    const yn = b0 * xn + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xn; y2 = y1; y1 = yn;
    if (add) y[n] += g * yn; else y[n] = g * yn;
  }
  return y;
}

// The exhaust system of one bank. inj / refl hold, interleaved per sample (n * 4 + k for
// runner k), the wave injected at each exhaust valve and the valve-end reflection; col
// (optional) is injected at the collector (afterfire). Returns the pressure radiated from
// the tailpipe. Flat typed arrays: this loop is most of the render time.
function exhaust(fs, bank, runnerLen, inj, refl, col, N) {
  const NR = 4; const NM = MUFF.length;
  const rD = new Int32Array(NR); const rO = new Int32Array(NR); const rI = new Int32Array(NR);
  let tot = 0;
  for (let k = 0; k < NR; k++) { rD[k] = Math.max(1, Math.round((runnerLen[k] / C_HOT) * fs)); rO[k] = tot; tot += rD[k]; }
  const rf = new Float32Array(tot); const rb = new Float32Array(tot);
  const mD = new Int32Array(NM); const mO = new Int32Array(NM); const mI = new Int32Array(NM);
  tot = 0;
  for (let m = 0; m < NM; m++) { mD[m] = Math.max(1, Math.round(((bank.cham * MUFF[m]) / C_WARM) * fs)); mO[m] = tot; tot += mD[m]; }
  const mf = new Float32Array(tot); const mb = new Float32Array(tot);
  const sD = Math.round((bank.sec / C_WARM) * fs); const sf = new Float32Array(sD); const sb = new Float32Array(sD);
  const tD = Math.round((bank.tail / C_WARM) * fs); const tf = new Float32Array(tD); const tb = new Float32Array(tD);
  let si = 0; let ti = 0;
  const out = new Float32Array(N);
  const jR = (2 * A_RUN) / (NR * A_RUN + A_SEC); const jS = (2 * A_SEC) / (NR * A_RUN + A_SEC);
  const k1 = kj(A_SEC, A_CHAM); const k2 = kj(A_CHAM, A_TAIL);
  const lossR = 0.985; const lossS = 0.99; const lossM = 0.995;
  // open end: reflection -0.95 below the corner, falling above it (one-pole)
  const ae = Math.exp((-2 * Math.PI * bank.hz) / fs);
  let lpE = 0;
  // valve-end loss (wall friction, heat): one-pole low-pass per runner
  const lpV = new Float32Array(NR);
  const av = Math.exp((-2 * Math.PI * 5000) / fs);
  // chamber core: high frequencies leak through the perforations into the packing
  let lpC = 0;
  const ac = Math.exp((-2 * Math.PI * 4500) / fs);
  const inv = 1 / NM;
  for (let n = 0; n < N; n++) {
    // collector: waves arriving from the runners and from the secondary pipe
    let sum = 0;
    for (let k = 0; k < NR; k++) sum += rf[rO[k] + rI[k]];
    const sBack = sb[si];
    const pJ = jR * sum + jS * sBack + (col ? col[n] : 0);
    const n4 = n * NR;
    for (let k = 0; k < NR; k++) {
      const j = rO[k] + rI[k];
      const arrive = rb[j];
      const v = arrive + (lpV[k] - arrive) * av;
      lpV[k] = v;
      const fwdOut = rf[j];
      rf[j] = lossR * refl[n4 + k] * v + inj[n4 + k];
      rb[j] = pJ - fwdOut;
      rI[k] = rI[k] + 1 === rD[k] ? 0 : rI[k] + 1;
    }
    // secondary pipe -> chamber
    const sFwd = sf[si];
    let cb = 0;
    let cf = 0;
    for (let m = 0; m < NM; m++) { const j = mO[m] + mI[m]; cb += mb[j]; cf += mf[j]; }
    cb *= inv; cf *= inv;
    const toCham = (1 + k1) * sFwd * lossS - k1 * cb;
    sb[si] = k1 * sFwd + (1 - k1) * cb;
    sf[si] = pJ - sBack;
    si = si + 1 === sD ? 0 : si + 1;
    // chamber -> tailpipe
    lpC = cf + (lpC - cf) * ac;
    const tBack = tb[ti];
    const toTail = (1 + k2) * lpC - k2 * tBack;
    const toCh = (k2 * lpC + (1 - k2) * tBack) * lossM;
    for (let m = 0; m < NM; m++) {
      const j = mO[m] + mI[m];
      mf[j] = toCham; mb[j] = toCh;
      mI[m] = mI[m] + 1 === mD[m] ? 0 : mI[m] + 1;
    }
    // tailpipe -> open end
    const tFwd = tf[ti];
    lpE = tFwd + (lpE - tFwd) * ae;
    const back = -0.95 * lpE;
    tf[ti] = toTail; tb[ti] = back;
    ti = ti + 1 === tD ? 0 : ti + 1;
    out[n] = tFwd + back; // transmitted: the highs and the change of the lows
  }
  return out;
}

function rms(a, n0) {
  let s = 0;
  for (let i = n0 || 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s / (a.length - (n0 || 0)));
}
function peak(a) {
  let p = 0;
  for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > p) p = v; }
  return p;
}

// Shared white noise (the per-event read position comes from the event's seed).
const NOISE = (() => {
  const r = rng(0x5eed);
  const a = new Float32Array(1 << 15);
  for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1;
  return a;
})();

// Engine bands (RPM centres), dense where a race spends its time (5000..9000).
export const ENGINE_BANDS = [1100, 1900, 3000, 4200, 5300, 6300, 7200, 8100, 9000];

// One loop at about `rpm`, on load (on) or on the overrun. fs is the render rate (the buffer
// is played at that rate). Returns { rpm: exact loop RPM, sr: fs, ch: [L, R] }.
// An overrun loop should get its band's on-load result's `norm` as mix.ref (same scales).
// `mix` (optional): { ref, ex, in, bl (path gains), nosat, w (warm-up seconds) }.
export function renderEngineLoop(fs, rpm, on, seed, mix) {
  const g = engineLoopSteps(fs, rpm, on, seed, mix);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// The same as a generator that yields between its four stages (events, bank A, bank B, mix),
// so a caller can spread one loop over several idle slices.
export function* engineLoopSteps(fs, rpm, on, seed, mix) {
  const rnd = rng(seed);
  const idle = rpm < 1500;
  const cyc = 120 / rpm; // seconds per cycle
  const nc = Math.max(4, Math.round(0.34 / cyc));
  const L = Math.round(nc * cyc * fs);
  const Cs = L / nc; // samples per cycle (fractional)
  const W = Math.round((mix && mix.w !== undefined ? mix.w : rpm < 2500 ? 0.1 : 0.075) * fs); // warm-up: the pipes settle
  const X = Math.round(0.004 * fs); // seam cross-fade
  const N = W + L + X;
  const cw = Math.ceil(W / Cs) + 1;

  // cylinder constants: small build differences
  const cylAmp = []; const cylDt = [];
  for (let i = 0; i < 8; i++) { cylAmp.push(1 + (rnd() - 0.5) * 0.16); cylDt.push((rnd() - 0.5) * 0.004); }
  // per cycle and cylinder: combustion strength, timing, noise seed
  const P = new Float32Array(nc * 8); const J = new Float32Array(nc * 8); const S = new Uint32Array(nc * 8);
  const cycJ = new Float32Array(nc); // crank speed wobble per cycle
  for (let c = 0; c < nc; c++) cycJ[c] = (rnd() - 0.5) * 0.012;
  for (let k = 0; k < nc * 8; k++) {
    let p;
    if (on) p = 1 + (rnd() - 0.5) * 0.1;
    else if (idle) p = rnd() < 0.08 ? 0.12 : 0.34 + (rnd() - 0.5) * 0.16;
    else { const r = rnd(); p = r < 0.1 ? 0.1 + rnd() * 0.12 : r < 0.3 ? 0.05 + rnd() * 0.04 : 0.025; }
    P[k] = p;
    J[k] = (rnd() - 0.5) * 0.0028 + cycJ[(k / 8) | 0];
    S[k] = (rnd() * 4294967296) >>> 0;
  }

  // per bank: injected wave and valve-end reflection, interleaved per runner
  const inj = [new Float32Array(N * 4), new Float32Array(N * 4)];
  const refl = [new Float32Array(N * 4).fill(0.93), new Float32Array(N * 4).fill(0.93)];
  const runLen = [[], []];
  const rIdx = new Int8Array(9);
  for (let cyl = 1; cyl <= 8; cyl++) { const b = cyl & 1 ? 0 : 1; rIdx[cyl] = runLen[b].length; runLen[b].push(RUNNER[cyl - 1]); }
  const intk = new Float32Array(N);
  const blockX = new Float32Array(N); // knock (broadband)
  const thump = new Float32Array(N); // pressure (low)

  const kb = 1 / (0.00045 * fs); // blowdown rate at full lift
  const kd = 0.035 * (rpm / 9000); // displacement flow
  const sig = on ? 0.32 : 0.2; // turbulence, relative to the flow
  const thr = on ? 1 : idle ? 0.16 : 0.06; // intake air
  // Shapes over each window, the same for every event of this loop: flow area, lift x piston
  // speed (exhaust stroke), lift x piston speed (intake stroke), combustion hump and knock.
  const exW = Math.round((EVC - EVO) * Cs); const inW = Math.round((IVC - IVO) * Cs);
  const exA = new Float32Array(exW); const exD = new Float32Array(exW);
  for (let i = 0; i < exW; i++) {
    const tau = i / exW;
    exA[i] = area(tau);
    exD[i] = lift(tau) * Math.max(0, -piston(4 * Math.PI * (EVO + tau * (EVC - EVO)))) * kd;
  }
  const inA = new Float32Array(inW); const inV = new Float32Array(inW);
  for (let i = 0; i < inW; i++) {
    const tau = i / inW;
    inA[i] = lift(tau);
    inV[i] = Math.max(0, piston(4 * Math.PI * (IVO + tau * (IVC - IVO)) - 2 * Math.PI));
  }
  const fireW = 0.09 * Cs;
  const fW = Math.round(fireW * 2);
  const hump = new Float32Array(fW);
  for (let i = 0; i < fW; i++) { const d = i / fireW; hump[i] = d * Math.exp(1 - d * 2.2) * 0.5; }
  const kW = Math.round(0.0054 * fs);
  const knock = new Float32Array(kW);
  for (let i = 0; i < kW; i++) knock[i] = Math.exp(-i / (0.00045 * fs));
  const NZ = NOISE.length - 1;
  const an = Math.exp((-2 * Math.PI * 3200) / fs); // turbulence band
  const ai = Math.exp((-2 * Math.PI * 2400) / fs);
  const sOff = Math.round(EVO * Cs); const iOff = Math.round(IVO * Cs);
  const vOff = [Math.round(EVC * Cs), Math.round(IVC * Cs)];

  for (let c = -cw; c < nc; c++) {
    const cm = ((c % nc) + nc) % nc;
    for (let s = 0; s < 8; s++) {
      const cyl = FIRING[s];
      const k = cm * 8 + s;
      const b = cyl & 1 ? 0 : 1;
      const r = rIdx[cyl];
      const t0 = Math.round(W + (c + s / 8 + J[k] + cylDt[cyl - 1]) * Cs); // firing TDC
      const p0 = P[k] * cylAmp[cyl - 1];
      let q = S[k] & NZ; // noise read position
      const I = inj[b]; const RF = refl[b];
      // exhaust: blowdown + displacement + turbulence
      let p = p0;
      let nz = 0;
      const e0 = t0 + sOff;
      for (let i = Math.max(0, -e0); i < exW && e0 + i < N; i++) {
        const a = exA[i];
        const flow = a * p * kb;
        p -= flow;
        const u = flow + exD[i];
        const w = NOISE[q = (q + 1) & NZ];
        nz = w + (nz - w) * an;
        const j = (e0 + i) * 4 + r;
        I[j] += u * (1 + sig * nz);
        RF[j] = 0.93 - 1.05 * a; // closed 0.93 ... open -0.12
      }
      // block: combustion pressure (smooth hump) and knock (sharp, noisy)
      const kk = on ? p0 : p0 * 0.6;
      for (let i = Math.max(0, -t0); i < fW && t0 + i < N; i++) thump[t0 + i] += p0 * hump[i];
      for (let i = Math.max(0, -t0); i < kW && t0 + i < N; i++) blockX[t0 + i] += kk * NOISE[q = (q + 1) & NZ] * knock[i];
      // valve closings: small clicks (valvetrain)
      for (let v = 0; v < 2; v++) {
        const n0 = t0 + vOff[v];
        for (let i = Math.max(0, -n0); i < 12 && n0 + i < N; i++) blockX[n0 + i] += 0.06 * NOISE[q = (q + 1) & NZ] * knock[i * 2];
      }
      // intake: suction while the inlet is open, with turbulence
      const i0 = t0 + iOff;
      let nzi = 0;
      for (let i = Math.max(0, -i0); i < inW && i0 + i < N; i++) {
        const w = NOISE[q = (q + 1) & NZ];
        nzi = w + (nzi - w) * ai;
        const vp = inV[i];
        intk[i0 + i] += thr * inA[i] * (-vp * 0.6 + nzi * (0.15 + 0.5 * vp));
      }
    }
  }

  yield 0;
  // exhaust banks
  const bankOut = [exhaust(fs, BANK[0], runLen[0], inj[0], refl[0], null, N)];
  yield 1;
  bankOut.push(exhaust(fs, BANK[1], runLen[1], inj[1], refl[1], null, N));
  yield 2;
  // intake snorkel: plenum end (reflection 0.7) to the open mouth
  const sn = wg(Math.round((0.42 / C_AIR) * fs));
  const intOut = new Float32Array(N);
  {
    const am = Math.exp((-2 * Math.PI * 1800) / fs);
    let lp = 0;
    for (let n = 0; n < N; n++) {
      const i = sn.i;
      const f = sn.f[i]; const bk = sn.b[i];
      lp = f + (lp - f) * am;
      const rb = -0.9 * lp;
      sn.f[i] = 0.7 * bk + intk[n];
      sn.b[i] = rb;
      sn.i = i + 1 === sn.D ? 0 : i + 1;
      intOut[n] = f + rb;
    }
  }
  const intF = new Float32Array(N);
  filt(biquadBP(420, 1.2, fs), intOut, intF, 1, false);
  filt(biquadBP(1300, 1.6, fs), intOut, intF, 0.6, true);
  // block: a few body modes on the knock, the thump low-passed
  const blk = new Float32Array(N);
  filt(biquadBP(760, 4, fs), blockX, blk, 1, false);
  filt(biquadBP(1650, 5, fs), blockX, blk, 0.8, true);
  filt(biquadBP(3100, 6, fs), blockX, blk, 0.45, true);
  filt(biquadLP(140, 0.8, fs), thump, blk, 6, true);

  // Path gains, each path normalised on load. An overrun loop takes its band's on-load
  // scales (ref), so the closed throttle is as much quieter, and as much less intake and
  // combustion knock, as the model makes it.
  const ref = mix && mix.ref;
  const gEx = mix && mix.ex !== undefined ? mix.ex : 1;
  const gIn = mix && mix.in !== undefined ? mix.in : 0.3;
  const gBl = mix && mix.bl !== undefined ? mix.bl : 0.16;
  const re = ref ? ref.re : Math.max(rms(bankOut[0], W), rms(bankOut[1], W)) || 1;
  const ri = ref ? ref.ri : rms(intF, W) || 1;
  const rb = ref ? ref.rb : rms(blk, W) || 1;
  const l = new Float32Array(N); const rr = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const a = bankOut[0][n] / re; const b = bankOut[1][n] / re;
    const m = (gIn * intF[n]) / ri + (gBl * blk[n]) / rb;
    l[n] = gEx * (a + 0.62 * b) + m;
    rr[n] = gEx * (b + 0.62 * a) + m;
  }
  // big pulses steepen: a little asymmetric saturation (rasp) on load
  const hp = biquadHP(30, 0.7, fs);
  const chs = [l, rr].map((x) => {
    const y = filt(hp, x, new Float32Array(N), 1, false);
    if (on && !(mix && mix.nosat)) {
      const k = 0.55 / (rms(y, W) || 1);
      for (let n = 0; n < N; n++) { const v = y[n] * k; y[n] = (v + 0.22 * v * Math.abs(v)) / (1 + 0.1 * v * v) / k; }
    }
    // loop: the samples after W+L cross-fade into the head
    const o = y.slice(W, W + L);
    for (let i = 0; i < X; i++) {
      const t = i / X;
      o[i] = o[i] * Math.sqrt(t) + y[W + L + i] * Math.sqrt(1 - t);
    }
    return o;
  });
  // level: on load RMS 0.2 (the overrun on the same scale), peaks under 0.95
  let k = ref ? ref.k : 0.2 / (Math.max(rms(chs[0]), rms(chs[1])) || 1);
  const pk = Math.max(peak(chs[0]), peak(chs[1]));
  if (pk * k > 0.95) k = 0.95 / pk;
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k;
  return { rpm: (nc * 120 * fs) / L, sr: fs, ch: chs, norm: { re, ri, rb, k } };
}

// Exhaust pop / afterfire: unburnt fuel lighting in the collector, run through the same
// pipes from the collector on (runners shut). big: a bang with a boom, else a crackle.
export function renderPop(sr, seed, big) {
  const r = rng(seed);
  const N = Math.round(sr * (big ? 0.16 : 0.09));
  const col = new Float32Array(N);
  const bursts = big ? 1 + Math.floor(r() * 2) : 1 + Math.floor(r() * 3);
  let t = Math.floor(0.001 * sr);
  for (let h = 0; h < bursts; h++) {
    const a = (h === 0 ? 1 : 0.3 + r() * 0.5) * (big ? 1 : 0.6);
    const rise = (0.00015 + r() * 0.0002) * sr;
    const dec = (big ? 0.0012 + r() * 0.0012 : 0.0004 + r() * 0.0006) * sr;
    for (let i = 0; t + i < N && i < rise + dec * 8; i++) {
      const env = i < rise ? i / rise : Math.exp(-(i - rise) / dec);
      col[t + i] += a * env * (0.7 + 0.6 * (r() * 2 - 1));
    }
    t += Math.floor((0.004 + r() * 0.018) * sr);
  }
  const b = BANK[seed & 1];
  const y = exhaust(sr, b, RUNNER.slice(0, 4), new Float32Array(N * 4), new Float32Array(N * 4).fill(0.93), col, N);
  const out = filt(biquadHP(big ? 40 : 160, 0.7, sr), y, new Float32Array(N), 1, false);
  // fade the last 10 ms
  const f = Math.round(0.01 * sr);
  for (let i = 0; i < f; i++) out[N - 1 - i] *= i / f;
  const p = peak(out) || 1;
  for (let i = 0; i < N; i++) out[i] *= 0.9 / p;
  return out;
}
