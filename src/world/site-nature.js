import { finish as f, noise } from './site-mesh.js';

export function waterfall(m, s, fine, groundAt) {
  const h = s.size.height_m,
    w = s.size.width_m;
  if (s.id === 'gullfoss') {
    gullfoss(m, w, h, groundAt, fine);
    return;
  }
  const hex = s.id === 'svartifoss';
  const horseshoe = s.id === 'godafoss',
    split = s.id === 'kirkjufellsfoss';
  function curtain(x, z, width, height, base, curve, diagonal = 0) {
    for (let layer = 0; layer < 3; layer++)
      m.grid(
        fine ? 36 : 8,
        fine ? 14 : 5,
        (u, v) => {
          const k = (u - 0.5) * 2,
            t = 1 - v;
          return [
            x + k * width * 0.5 * (1 + (0.17 + 0.085 * layer) * t),
            base + height * v + 0.12 * layer + 0.37 * Math.sin(u * 32) * v + Math.sin(u * 31) * 0.28 * (1 - v),
            z +
              Math.sin(u * 9) * width * 0.028 +
              layer * (0.28 + 0.026 * height * t) +
              diagonal * k +
              curve * k * k +
              Math.sqrt(t) * Math.max(1.2, height * 0.16) +
              t * 0.35 * Math.sin(u * 43),
          ];
        },
        s.id === 'dettifoss' ? 0xb2b3a5 : 0xdde8e5,
        14 + layer,
      );
    m.grid(
      32,
      4,
      (u, v) => {
        const k = 2 * u - 1;
        return [
          x + k * width * 0.5,
          base + height + 0.34 * Math.sin(Math.PI * v) + 0.28 * Math.sin(32 * u),
          z + curve * k * k + diagonal * k + Math.sin(u * 9) * width * 0.028 - 2.3 * v,
        ];
      },
      0xefede0,
      f.foam,
    );
    m.grid(
      30,
      7,
      (u, v) => {
        const k = 2 * u - 1;
        const zFoot = z + diagonal * k + curve * k * k + height * 0.16;
        const spread = (3 + height * 0.11) * (1 - k * k) * (0.8 + 0.19 * Math.sin(u * 32));
        return [
          x + k * width * 0.63,
          base + 0.18 + 0.12 * Math.sin(u * 42 + v * 11),
          zFoot + (v - 0.34) * spread,
        ];
      },
      0xd7e0de,
      f.foam,
    );
  }
  if (split) {
    for (let i = -1; i <= 1; i++) {
      const width = w * (i === 0 ? .27 : .34);
      const center = i * w * .32;
      m.grid(18, 24, (u, v) => {
        const x = center + (u - .5) * width * (1 + .18 * v);
        const lip = -.7 + 1.15 * Math.sin(x * .41) + .45 * Math.sin(x * 1.17);
        const t = Math.max(0, (v - .34) / .66);
        return [x, h * (1 - t * t) + .13 * Math.sin(x * 1.4 + v * 2),
          lip + Math.min(0, v - .34) * 20 + t * 2.4];
      }, 0xe7ece6, 19);
    }
  } else if (horseshoe) {
    for (let i = -1; i <= 1; i++) curtain(i * w * .39, 3 + i * i * 4, w * (i === 0 ? .23 : .36), h, 0, 2.3);
  } else curtain(0, 1, w, h, 0, hex ? .2 : 1.5);

  if (s.id === 'skogafoss') {
    const reach = 285;
    m.grid(24, 86, (u, v) => {
      const z = 4 + v * reach;
      const width = 30 + 4 * Math.sin(z * .056) + 6 * Math.sin(z * .017);
      const x = z * .31 + 8 * Math.sin(z * .019) + (u - .5) * width;
      const depth = Math.min(1, 7 * Math.min(u, 1 - u));
      return [x, groundAt(x, z) + .07 + depth * (.46 + .12 * Math.sin(x * .61 + z * .23)), z];
    }, 0x789094, 47);
    for (let i = 0; i < (fine ? 62 : 24); i++) {
      const z = 8 + noise(i, 2) * reach;
      const width = 30 + 4 * Math.sin(z * .056) + 6 * Math.sin(z * .017);
      const x = z * .31 + 8 * Math.sin(z * .019) + (i % 2 ? 1 : -1) * (width * .47 + noise(i) * 10);
      const r = .12 + noise(i, 4) ** 3 * .53;
      m.ellipsoid(x, groundAt(x, z) + .18, z, r, r * .53, r * .79, 0x77766a, 34, 6);
    }
  } else {
    m.grid(
      fine ? 12 : 4,
      24,
      (u, v) => {
        const z = h * 0.18 + v * (split ? 36 : Math.min(120, h * 2.4)),
          x = (u - 0.5) * w * (0.87 - 0.34 * v + 0.1 * Math.sin(v * 12)) + Math.sin(v * 5.1) * h * 0.34 * v;
        return [x, groundAt(x, z) + 0.37 + 0.07 * Math.sin(x * 0.61 + z * 0.65), z];
      },
      0x587471,
      split ? 47 : 17,
    );
  }
}
// 用同一条横断面同时生成两岸、河床和水面，瀑唇与跌落面共用位置。
function gullfoss(m, width, height, groundAt, fine) {
  const sections = [
    [-153, 1.09, .94, -.20], [-84, 1.04, .90, -.16], [-45, 1, .84, -.10],
    [-42, .97, .84, -.10], [-40, .87, .84, -.10], [-37, .66, .85, -.09],
    [-33, .62, .86, -.08], [-18, .61, .79, -.04], [2, .60, .65, .02],
    [5, .58, .64, .02], [8, .48, .63, .02], [10, .27, .62, .02],
    [13, .04, .63, .025], [18, .026, .60, .03], [38, .024, .46, .06],
    [68, .018, .41, .08], [108, .012, .28, .12], [160, .006, .24, .17],
  ];
  function stream(u, row) {
    const [along, level, span, center] = row, k = u * 2 - 1;
    const x = width * (center + k * span * .5);
    const tilt = Math.min(1, Math.max(0, (5 - along) / 47));
    const z = along + k * (5 + 20 * tilt) + 4.6 * Math.sin(u * 9.1 + .016 * along) + 2.6 * Math.cos(u * 23.7) + 1.4 * Math.sin(u * 47.3 + along * .03);
    const crest = Math.sin(x * .26) * .55 + Math.sin(x * .47 + along * .21) * .32;
    return [x, height * level + crest + .34 * Math.sin(z * .51 + x * .13), z];
  }
  const last = sections.length - 1;
  function sample(u, t) {
    const j = Math.min(last - 1, Math.floor(t));
    return stream(u, sections[j].map((value, k) => value + (sections[j + 1][k] - value) * (t - j)));
  }
  const columns = fine ? 68 : 30, rows = last * (fine ? 5 : 3);
  m.grid(columns, rows, (u, v) => sample(u, v * last), 0xbac8bc, 18);
  for (const [start, end] of [[2, 6], [8, 13]]) {
    m.grid(columns, 20, (u, v) => {
      const [x, y, z] = sample(u, start + (end - start) * v);
      const spray = v * v * (1 + .56 * Math.sin(x * .52) + .23 * Math.cos(x * 1.13));
      return [x + 1.4 * spray * (2 * u - 1), y - spray * .32, z + .06 + 1.64 * spray];
    }, 0xe3e8e3, 46);
  }
  for (const side of [0, 1]) {
    m.grid(fine ? 9 : 4, rows, (u, v) => {
      const [x, y, z] = sample(side, v * last);
      const spread = 23 + 3.6 * Math.sin(z * .061);
      const xx = x + (side ? 1 : -1) * (u * spread - 7);
      const rim = Math.max(y + 2.6, groundAt(xx, z));
      const ledge = Math.sin(u * Math.PI) * (1.6 + Math.sin(z * .09));
      return [xx, y - 3 + (rim - y + 3) * Math.min(1, u * 3) + ledge - 3 * u ** 4, z];
    }, 0x625e50, 43);
  }
}
export function arch(m, s, fine) {
  const big = s.id === 'dyrholaey',
    w = big ? 94 : 26,
    h = big ? 49 : 12,
    d = big ? 30 : 7;
  const profile = (u, v, k) => {
    const a = u * Math.PI,
      jag = 0.8 + 0.12 * Math.sin(a * 7) + 0.09 * Math.cos(a * 13 + k);
    return [
      Math.cos(a) * (w * 0.31 + v * w * 0.23 * jag) + v * w * 0.06,
      Math.sin(a) * (h * 0.66 + v * h * 0.36 * jag) - 1.6,
      k * d + (v - 0.5) * 2.7 * Math.sin(a * 3),
    ];
  };
  for (const k of [-0.5, 0.5]) m.grid(fine ? 36 : 12, 4, (u, v) => profile(u, v, k), 0x4c4943, f.rock);
  for (const v of [0, 1])
    m.grid(fine ? 36 : 12, 4, (u, k) => profile(u, v, k - 0.5), v ? 0x62624d : 0x494743, f.rock);
  m.rings(
    -w * 0.62,
    -3,
    -d * 0.16,
    [
      [0, w * 0.27, d * 0.72],
      [h * 0.36, w * 0.28, d * 0.7],
      [h * 0.68, w * 0.18, d * 0.43],
      [h * 0.74, w * 0.04, d * 0.22],
    ],
    13,
    0x59564a,
    f.rock,
    1,
  );
}
export function basaltShore(m, fine) {
  const count = fine ? 92 : 35;
  for (let i = 0; i < count; i++) {
    const x = (i / count - 0.5) * 55,
      j = i % 3,
      h = 3 + 13 * (i / count) ** 1.3 + j * 1.6 + 2 * noise(i);
    m.rings(
      x,
      -1,
      -j * 1.22,
      [
        [0, 0.8, 1.3],
        [h, 0.82, 1.31],
        [h + 0.22, 0.67, 1.12],
      ],
      6,
      0x50504b,
      f.rock,
    );
  }
}
export function pools(m, s, fine) {
  const large = s.id === 'svartsengi-geothermal-lagoon',
    jet = s.id === 'strokkur';
  const r = large ? 82 : Math.max(1.7, Math.min(19, s.size.width_m * 0.46));
  m.rings(
    0,
    -0.5,
    0,
    [
      [0, r * 1.36, r * 0.99],
      [0.72, r * 1.15, r * 0.85],
      [0.6, r, r * 0.72],
    ],
    fine ? 40 : 14,
    large ? 0x4f5049 : 0xb4a182,
    large ? f.rock : 0,
    1,
  );
  m.ellipsoid(0, 0.07, 0, r * 1.04, 0.37, r * 0.76, large ? 0x9dc5c5 : 0x5e9e9d, f.pool);
  if (jet)
    m.rings(
      0,
      0.1,
      0,
      [
        [0, 1.7, 1.6],
        [8, 1.2, 1.4],
        [17, 1.4, 1.3],
        [24, 0.92, 1.1],
        [26, 0, 0.1],
      ],
      18,
      0xe3eeea,
      f.jet,
      1,
    );
  for (let i = 0; i < (fine ? 24 : 8); i++) {
    const a = i * 2.4,
      r0 = (0.04 + 0.12 * noise(i)) * r;
    m.ellipsoid(
      Math.cos(a) * r * 1.19,
      0.22,
      Math.sin(a) * r * 0.87,
      r0,
      r0 * 0.57,
      r0 * 0.84,
      0x777262,
      f.rock,
      6,
    );
  }
}
export function gorge(m, s, groundAt, fine) {
  const rift = s.type === 'rift',
    n = fine ? 80 : 32,
    span = rift ? 520 : 460;
  for (const side of [-1, 1]) {
    const rim = (u, v) => {
      const z = (u - 0.5) * span,
        meander = rift ? 3 * Math.sin(z * 0.035) : 18 * Math.sin(z * 0.026) + 11 * Math.sin(z * 0.049);
      const width = rift ? 10 : 26,
        step = rift ? 6 : 12;
      const d = meander + side * (width + step * v + 2.3 * Math.sin(z * 0.19) + 1.2 * Math.cos(z * 0.58));
      const foot = groundAt(meander, z);
      const top =
        groundAt(meander + side * (width + step * 2), z) +
        (rift ? (side > 0 ? 11 : 5) : 14) +
        3 * Math.sin(z * 0.105);
      const gap = rift ? 0 : Math.max(0, 1 - Math.hypot(d - 31, z + 97) / 59);
      return [d, foot - 2 + (Math.max(foot + 3, top) - foot + 2) * v * (1 - gap), z];
    };
    m.grid(n, 6, rim, rift ? 0x504a41 : 0x57534a, f.rock);
    m.grid(
      n,
      4,
      (u, v) => {
        const [x, h, z] = rim(u, 1),
          tx = x + side * v * (rift ? 10 : 23);
        return [tx, h * (1 - v) + (groundAt(tx, z) - 0.5) * v, z];
      },
      rift ? 0x65663f : 0x778344,
      f.grass,
    );
  }
}
export function breakers(m, profile, fine, southern) {
  if (southern) {
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1], b = profile[i];
      if (a == null || b == null || Math.abs(a - b) > 27) continue;
      m.grid(fine ? 5 : 2, fine ? 76 : 38, (u, v) => [
        -810 + 30 * (i - 1 + u), v, a + (b - a) * u - 4 + v * 136,
      ], 0xb6c4c5, 44);
    }
    return;
  }
  for (let k = 0; k < 5; k++) {
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1],
        b = profile[i];
      if (a == null || b == null || Math.abs(a - b) > 27) continue;
      m.grid(
        fine ? 5 : 2,
        5,
        (u, v) => {
          const x = -810 + 30 * (i - 1 + u),
            z = a + (b - a) * u;
          return [x, v, z + 8 + k * 21 + v * (8 + 3 * Math.sin(x * 0.028 + k))];
        },
        0x9eacac,
        12,
      );
    }
  }
}
