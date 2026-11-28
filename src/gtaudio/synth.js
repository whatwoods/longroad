// Offline sound synthesis for the chassis and one-shot sounds: plain Float32Array maths, no
// Web Audio, so Node can render the same data (audition/). index.js turns these into
// AudioBuffers once the context exists. The engine and its pops are in engine_model.js.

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

// RBJ biquad coefficients [b0, b1, b2, a1, a2]; 'bp' has 0 dB peak gain.
function bq(type, f, q, sr) {
  const w = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr;
  const cs = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  let b0;
  let b1;
  let b2;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al;
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cs) / a0, (1 - al) / a0];
}

// y = filter(x), or y += g * filter(x) when add.
function filt(c, x, y, add, g) {
  const b0 = c[0]; const b1 = c[1]; const b2 = c[2]; const a1 = c[3]; const a2 = c[4];
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  for (let n = 0; n < x.length; n++) {
    const xn = x[n];
    const yn = b0 * xn + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xn; y2 = y1; y1 = yn;
    if (add) y[n] += g * yn; else y[n] = yn;
  }
}

function rms(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s / a.length);
}

function peak(a) {
  let p = 0;
  for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > p) p = v; }
  return p;
}

// Scale channels together to an RMS target, then down if any sample would pass `ceil`.
function level(chs, target, ceil) {
  let r = 0;
  for (const c of chs) r = Math.max(r, rms(c));
  let k = r > 0 ? target / r : 1;
  let p = 0;
  for (const c of chs) p = Math.max(p, peak(c));
  if (p * k > ceil) k = ceil / p;
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k;
  return chs;
}

// Last period of a signal rendered over `reps` periods of length L: the filters have settled,
// so the loop point is seamless.
const lastPeriod = (a, L) => a.slice(a.length - L);

// Plain white noise, `sec` long.
export function whiteNoise(sr, sec, seed) {
  const r = rng(seed);
  const a = new Float32Array(Math.round(sr * sec));
  for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1;
  return a;
}

// Brown-ish noise (leaky integrator), levelled, seamless at the loop point by a short crossfade.
export function brownNoise(sr, sec, seed) {
  const r = rng(seed);
  const n = Math.round(sr * sec);
  const x = Float32Array.from({ length: n + 2048 }, () => r() * 2 - 1);
  let y = 0;
  for (let i = 0; i < x.length; i++) { y = 0.995 * y + 0.05 * x[i]; x[i] = y; }
  const a = crossLoop(x, n, 2048);
  return level([a], 0.25, 0.95)[0];
}

// A loop of length n from x (n + f long): its tail crossfades into its head.
function crossLoop(x, n, f) {
  const a = x.slice(0, n);
  for (let i = 0; i < f; i++) {
    const t = i / f;
    a[i] = a[i] * Math.sqrt(t) + x[n + i] * Math.sqrt(1 - t);
  }
  return a;
}

// Smooth periodic random curve over n samples: sum of sines with whole cycles per loop.
function wobble(n, r, lo, hi, parts, sr) {
  const out = new Float32Array(n);
  const dur = n / sr;
  for (let p = 0; p < parts; p++) {
    const cyc = Math.max(1, Math.round((lo + (hi - lo) * r()) * dur));
    const ph = r() * 2 * Math.PI;
    const a = 1 / parts;
    // a rotating phasor instead of a sin per sample (same curve, a tenth of the time)
    const dc = Math.cos((2 * Math.PI * cyc) / n); const ds = Math.sin((2 * Math.PI * cyc) / n);
    let c = Math.cos(ph); let s = Math.sin(ph);
    for (let i = 0; i < n; i++) {
      out[i] += a * s;
      const c1 = c * dc - s * ds;
      s = s * dc + c * ds;
      c = c1;
    }
  }
  return out;
}

// Tyre squeal, 2 s loop at a 1 kHz fundamental: three inharmonic partials whose pitch and
// level wander (stick-slip), over narrow-band noise. Pitch it with playbackRate.
export function renderSqueal(sr, seed) {
  const g = squealSteps(sr, seed);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// The same, yielding after each partial (spread over idle slices).
export function* squealSteps(sr, seed) {
  const r = rng(seed);
  const n = Math.round(sr * 2);
  const dur = n / sr;
  const out = new Float32Array(n);
  const parts = [[1, 1], [1.52, 0.45], [2.07, 0.25], [0.5, 0.18]];
  for (const [ratio, amp] of parts) {
    const f0 = Math.round(1000 * ratio * dur) / dur;
    const fm = wobble(n, r, 3, 14, 4, sr);
    const am = wobble(n, r, 6, 30, 5, sr);
    let ph = r() * 2 * Math.PI;
    // FM by whole-cycle sines integrates to zero over the loop, so the phase closes too.
    for (let i = 0; i < n; i++) {
      ph += (2 * Math.PI * f0 * (1 + 0.035 * fm[i])) / sr;
      out[i] += amp * (0.55 + 0.45 * am[i] * 1.6) * Math.sin(ph);
    }
    yield 0;
  }
  const N = n * 2;
  const w = whiteNoise(sr, N / sr, seed + 1);
  const nb = new Float32Array(N);
  filt(bq('bp', 1100, 6, sr), w, nb, false, 1);
  filt(bq('bp', 2300, 5, sr), w, nb, true, 0.5);
  const tail = lastPeriod(nb, n);
  const nr = rms(tail);
  for (let i = 0; i < n; i++) out[i] += (0.35 / (nr || 1)) * 0.3 * tail[i];
  return level([out], 0.22, 0.95)[0];
}

// Gravel / grass crunch, 1 s loop: dense random grit impacts and a low rumble.
export function renderCrunch(sr, seed) {
  const r = rng(seed);
  const n = Math.round(sr);
  const N = 2 * n;
  const x = new Float32Array(N);
  for (let k = 0; k < 900; k++) {
    const t = Math.floor(r() * n);
    const a = (r() * 2 - 1) * (0.3 + r() * r());
    const d = (0.0004 + r() * 0.0015) * sr;
    for (let i = 0; i < d * 5; i++) {
      const v = a * Math.exp(-i / d) * (r() * 2 - 1);
      x[t + i] += v;
      x[(t + i + n) % N] += v;
    }
  }
  const y = new Float32Array(N);
  filt(bq('bp', 2200, 0.8, sr), x, y, false, 1);
  filt(bq('lp', 160, 0.9, sr), x, y, true, 6);
  return level([lastPeriod(y, n)], 0.2, 0.95)[0];
}

// One kerb ridge passing under a tyre, `sec` long (looped at speed / ridge length).
export function renderKerb(sr, sec) {
  const n = Math.round(sr * sec);
  const a = new Float32Array(n);
  const r = rng(77);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    a[i] = Math.sin(2 * Math.PI * 62 * t) * Math.exp(-t / 0.012) * 0.9
      + Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t / 0.006) * 0.4
      + (r() * 2 - 1) * Math.exp(-t / 0.002) * 0.3;
  }
  return level([a], 0.3, 0.95)[0];
}

// Sequential gearbox: dog-ring clunk (a low thud), a metallic click and a short ring.
export function renderShift(sr, seed) {
  const r = rng(seed);
  const n = Math.round(sr * 0.14);
  const y = new Float32Array(n);
  const x = new Float32Array(n);
  for (let i = 0; i < 0.004 * sr; i++) x[i] = (r() * 2 - 1) * Math.exp(-i / (0.0012 * sr));
  filt(bq('bp', 3600, 2, sr), x, y, false, 1);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    y[i] += 0.9 * Math.sin(2 * Math.PI * 48 * t) * Math.exp(-t / 0.03) * Math.min(1, t * sr / 40)
      + 0.18 * Math.sin(2 * Math.PI * 1830 * t) * Math.exp(-t / 0.025)
      + 0.1 * Math.sin(2 * Math.PI * 2710 * t) * Math.exp(-t / 0.018);
  }
  return level([y], 0.28, 0.95)[0];
}

// Wall contact: a hard body thud.
export function renderThud(sr, seed) {
  const r = rng(seed);
  const n = Math.round(sr * 0.25);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (r() * 2 - 1) * Math.exp(-i / (0.01 * sr));
  const y = new Float32Array(n);
  filt(bq('lp', 900, 0.8, sr), x, y, false, 1);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    y[i] += Math.sin(2 * Math.PI * 55 * t) * Math.exp(-t / 0.06) * Math.min(1, t * sr / 30);
  }
  return level([y], 0.3, 0.95)[0];
}
