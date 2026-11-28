import * as T from 'three';

export const species = ['foliage', 'birch', 'spruce'];
const TAU = Math.PI * 2;
export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function mix3(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

export function treeModel(kind) {
  const tree = species.indexOf(kind),
    random = seeded(41977 + tree * 17492),
    stems = [],
    sprays = [];
  const point = (p, az, reach, rise) => [
    p[0] + Math.cos(az) * reach,
    p[1] + rise,
    p[2] + Math.sin(az) * reach,
  ];
  function spray(root, az, reach, rise, width, roll = 0) {
    sprays.push({
      root,
      az,
      reach,
      rise,
      width,
      roll,
      patch: (tree === 2 ? 2 : 0) + (random() < 0.5 ? 0 : 1),
      sag: tree === 2 ? 0.014 + random() * 0.021 : 0.025 + random() * 0.023,
      light: 0.81 + random() * 0.22,
    });
  }
  function stem(points, radii, sides) {
    stems.push({ points, radii, sides });
  }
  if (tree === 0) {
    const trunk = [
      [0, -0.5, 0],
      [0.006, -0.24, -0.016],
      [-0.026, -0.035, 0],
      [0.018, 0.21, 0.024],
      [0.049, 0.435, 0.015],
    ];
    stem(trunk, [0.024, 0.019, 0.014, 0.008, 0.002], 6);
    for (let i = 0; i < 13; i++) {
      const t = i / 12,
        az = 2.4 * i + random() * 0.47;
      const j = t < 0.37 ? 1 : t < 0.78 ? 2 : 3,
        u = j === 1 ? t / 0.37 : j === 2 ? (t - 0.37) / 0.41 : (t - 0.78) / 0.22;
      const root = mix3(trunk[j], trunk[j + 1], Math.min(0.85, u) * 0.87);
      const reach = (0.235 + 0.049 * random()) * (1 - 0.8 * t);
      const elbow = point(root, az, reach * 0.7, 0.042 + 0.041 * random());
      const tip = point(elbow, az + 0.21, reach * 0.36, 0.05 + 0.045 * random());
      const r = 0.012 * (1 - 0.62 * t);
      stem([root, elbow, tip], [r, r * 0.57, 0.002], 3);
      if (i % 2 === 0)
        spray(
          mix3(root, elbow, 0.5),
          az + (i % 4 ? 1 : -1) * 1.28,
          0.14 * (1 - 0.48 * t),
          0.115,
          0.087,
          (random() - 0.5) * 1.1,
        );
      for (let k = 0; k < 4; k++) {
        const dir = az + (k % 2 ? 1 : -1) * (0.16 + 0.98 * random());
        spray(
          k < 2 ? elbow : tip,
          dir,
          (0.089 + 0.087 * random()) * (1 - 0.54 * t),
          (0.095 + 0.107 * random()) * (1 - 0.4 * t),
          (0.082 + 0.047 * random()) * (1 - 0.32 * t),
          (random() - 0.5) * 1.14,
        );
      }
    }
  } else if (tree === 1) {
    for (let j = 0; j < 4; j++) {
      const az = j * 2.31 + 0.17,
        shift = 0.033 + random() * 0.037,
        tall = j === 0 ? 0.79 : 0.47 + random() * 0.25;
      const root = point([0, -0.5, 0], az, shift, 0);
      const knee = point(root, az, 0.073 + random() * 0.041, tall * 0.26);
      const shoulder = point(knee, az + 0.48, 0.1 + random() * 0.058, tall * 0.27);
      const end = point(shoulder, az - 0.22, 0.054, tall * 0.47);
      const upper = point(mix3(shoulder, end, 0.57), az + (j % 2 ? 1 : -1) * 1.47, 0.036, 0.003);
      stem([root, knee, shoulder, upper, end], [0.014, 0.011, 0.0066, 0.0036, 0.0009], 4);
      spray(end, az - 0.23, 0.065, 0.082, 0.052, 0.27);
      for (let i = 0; i < 5; i++) {
        const t = i / 4,
          dir = az + (i % 2 ? 1 : -1) * (0.61 + random() * 1.31);
        const v = (t - 0.5) * 1.7;
        const start =
          t < 0.5
            ? mix3(knee, shoulder, t * 2)
            : v < 0.57
              ? mix3(shoulder, upper, v / 0.57)
              : mix3(upper, end, (v - 0.57) / 0.43);
        const joint = point(start, dir, 0.1 * (1 - 0.55 * t), 0.058);
        stem([start, joint], [0.0058 * (1 - 0.47 * t), 0.00085], 3);
        if (i > 0 && i < 4)
          spray(
            start,
            dir + (j % 2 ? 1 : -1) * 1.53,
            0.154 - 0.043 * t,
            0.082 + 0.025 * t,
            0.097,
            (random() - 0.5) * 1.36,
          );
        for (const side of [-1, 1])
          spray(
            joint,
            dir + side * (0.28 + 0.6 * random()),
            0.09 + 0.065 * random(),
            0.078 + 0.08 * random(),
            0.087 + 0.045 * random(),
            (random() - 0.5) * 1.28,
          );
      }
    }
  } else {
    const trunk = [
      [0, -0.5, 0],
      [-0.009, -0.17, 0.003],
      [0.004, 0.17, -0.007],
      [0.012, 0.5, -0.005],
    ];
    stem(trunk, [0.019, 0.013, 0.0073, 0.0012], 5);
    // 主枝疏密交错地绕主轴伸展。下枝微垂，梢头回翘，针叶沿实体枝的两侧分生。
    for (let i = 0; i < 43; i++) {
      const t = i / 42,
        season = i % 5;
      const az = i * 2.397 + 0.44 * Math.sin(i * 0.71) + random() * 0.41;
      const y = -0.31 + 0.78 * t + (random() - 0.5) * 0.028;
      const root = [0.012 * t, y, -0.006 * t];
      const extent = (0.041 + 0.37 * (1 - t) ** 0.77) * (0.7 + 0.37 * random()) * (season === 3 ? 0.78 : 1);
      const droop = extent * (0.025 + 0.125 * (1 - t) * random()),
        lift = extent * (0.023 + 0.12 * t);
      const bend = point(root, az, extent * 0.54, -droop);
      const end = point(bend, az + 0.16 * (random() - 0.5), extent * 0.46, lift);
      if (t < 0.78) {
        const base = 0.0086 * (1 - 0.78 * t);
        if (t < 0.38 && i % 2 === 0) stem([root, bend, end], [base, base * 0.44, 0.0012], 3);
        else stem([root, end], [base, 0.0011], 3);
      }
      const fans = t > 0.87 ? 2 : 3 + (i % 3 === 1 ? 1 : 0);
      for (let j = 0; j < fans; j++) {
        const along = (j + 0.55) / fans;
        const start = along < 0.54 ? mix3(root, bend, along / 0.54) : mix3(bend, end, (along - 0.54) / 0.46);
        const side = (j + i) % 2 ? 1 : -1;
        const reach = extent * (0.69 - 0.24 * along) * (0.86 + 0.28 * random());
        const rake = az + side * (0.48 + random() * 0.64);
        const slope = (i + j) % 3 === 0 ? 0.2 + 0.32 * random() : -0.25 - 0.43 * random();
        spray(
          start,
          rake,
          reach,
          reach * slope + 0.028 * t,
          reach * (0.49 + 0.19 * random()),
          side * (0.33 + random() * 0.96),
        );
      }
      const terminal = extent * (0.37 + 0.19 * random());
      spray(
        mix3(bend, end, 0.51),
        az + (random() - 0.5) * 0.38,
        terminal,
        terminal * (0.08 + 0.32 * t),
        terminal * (0.43 + 0.16 * random()),
        (random() - 0.5) * 1.08,
      );
    }
    for (let i = 0; i < 5; i++)
      spray(
        [0.012, 0.432, -0.004],
        i * 1.5,
        0.023 + 0.014 * random(),
        0.044 + 0.022 * random(),
        0.013 + 0.009 * random(),
        (random() - 0.5) * 0.6,
      );
  }
  // 统一树根和冠幅，对应布局给的实际高度、宽度。远景烘制也使用同一套坐标。
  const model = { tree, stems, sprays };
  model.scale = bounds(model);
  return model;
}

export function frondPoint(f, s, t) {
  const dx = Math.cos(f.az),
    dz = Math.sin(f.az),
    across = f.width * s;
  return [
    f.root[0] + dx * f.reach * t - dz * across,
    f.root[1] + f.rise * t + 4 * t * (1 - t) * f.sag + across * f.roll - f.width * 0.26 * s * s * t,
    f.root[2] + dz * f.reach * t + dx * across,
  ];
}

function bounds(model) {
  let top = -0.5,
    radius = 0;
  function sample(p) {
    top = Math.max(top, p[1]);
    radius = Math.max(radius, Math.abs(p[0]), Math.abs(p[2]));
  }
  for (const s of model.stems) for (const p of s.points) sample(p);
  for (const f of model.sprays)
    for (const t of [0, 0.5, 1]) for (const s of [-1, 0, 1]) sample(frondPoint(f, s, t));
  return { w: 0.5 / radius, h: 1 / (top + 0.5) };
}

export function treeGeometry(model, far) {
  const pos = [],
    uv = [],
    color = [],
    features = [],
    normals = [],
    idx = [];
  const { w, h } = model.scale;
  function put(p, patch, u, v, light, feature, normal) {
    pos.push(p[0], p[1], p[2]);
    normals.push(...normal);
    features.push(feature);
    uv.push(((patch % 4) + 0.008 + u * 0.984) / 4, 1 - (Math.floor(patch / 4) + 0.992 - v * 0.984) / 4);
    color.push(light, light, light);
  }
  const trunkPatch = model.tree === 2 ? 7 : 6,
    feature = model.tree === 2 ? 2 : 1;
  const n = new T.Vector3(),
    tangent = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3();
  if (!far) {
    for (const { points, radii, sides } of model.stems) {
      const base = pos.length / 3;
      for (let j = 0; j < points.length; j++) {
        const p = points[j],
          prev = points[Math.max(0, j - 1)],
          next = points[Math.min(points.length - 1, j + 1)];
        tangent.set(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
        u.set(tangent.y, -tangent.x, 0).normalize();
        v.crossVectors(tangent, u);
        for (let i = 0; i <= sides; i++) {
          const a = (TAU * i) / sides;
          n.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
          put(
            [
              (p[0] + n.x * radii[j]) * w,
              (p[1] + n.y * radii[j] + 0.5) * h - 0.5,
              (p[2] + n.z * radii[j]) * w,
            ],
            trunkPatch,
            i / sides,
            j / (points.length - 1),
            (model.tree === 0 ? 0.57 : 0.76) + (0.2 * j) / (points.length - 1),
            0,
            [n.x, n.y, n.z],
          );
        }
      }
      for (let j = 0; j < points.length - 1; j++)
        for (let i = 0; i < sides; i++) {
          const a = base + j * (sides + 1) + i,
            b = a + sides + 1;
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }
    for (const f of model.sprays) {
      const start = pos.length / 3;
      const needle = model.tree === 2;
      const corners = needle
        ? [
            [-1, 0],
            [1, 0],
            [-1, 1],
            [1, 1],
          ]
        : [
            [-1, 0],
            [1, 0],
            [0, 0.5],
            [-1, 1],
            [1, 1],
          ];
      for (const [s, t] of corners) {
        const p = frondPoint(f, s, t);
        const x = p[0] * w,
          y = (p[1] + 0.5) * h - 0.5,
          z = p[2] * w;
        n.set(
          x + 0.091 * Math.cos(f.az),
          0.15 + 0.46 * y + 0.05 * Math.abs(f.roll),
          z + 0.091 * Math.sin(f.az),
        ).normalize();
        put([x, y, z], f.patch, (s + 1) * 0.5, t, f.light * (0.76 + 0.21 * t + 0.19 * (0.5 + y)), feature, [
          n.x,
          n.y,
          n.z,
        ]);
      }
      if (needle) {
        idx.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
        continue;
      }
      idx.push(
        start,
        start + 2,
        start + 1,
        start,
        start + 3,
        start + 2,
        start + 2,
        start + 3,
        start + 4,
        start + 1,
        start + 2,
        start + 4,
      );
    }
  } else {
    // 三个折面轮廓沿树干相交，枝组投影和树冠明暗来自近景模型。
    for (let k = 0; k < 3; k++) {
      const angle = (k * Math.PI) / 3 + 0.17,
        cs = Math.cos(angle),
        sn = Math.sin(angle),
        start = pos.length / 3;
      const patch = model.tree === 2 && k === 1 ? 11 : 8 + model.tree;
      for (const t of [0, 1])
        for (const side of [-1, 0, 1]) {
          const across = side * 0.55,
            curl = (1 - Math.abs(side)) * 0.063;
          n.set(cs * side + sn * 0.42, 0.37, -sn * side + cs * 0.42).normalize();
          const flip = k === 2 ? -1 : 1;
          put(
            [cs * across + sn * curl, t * 1.04 - 0.52, -sn * across + cs * curl],
            patch,
            (side * flip + 1) * 0.5,
            t,
            0.96,
            feature + 2,
            [n.x, n.y, n.z],
          );
        }
      idx.push(
        start,
        start + 3,
        start + 1,
        start + 1,
        start + 3,
        start + 4,
        start + 1,
        start + 4,
        start + 2,
        start + 2,
        start + 4,
        start + 5,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setAttribute('treeSurface', new T.Float32BufferAttribute(features, 1));
  g.setIndex(idx);
  return g;
}
