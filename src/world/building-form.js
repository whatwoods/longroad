const housePaints = [
  0xe8e8de, 0xd8dfd3, 0xe2dfd2, 0xbfced2, 0xe1e4da, 0xd0d6c7, 0xeae6db, 0xc8d7d1, 0xdcdccf, 0xded0bd,
  0xe4e4d9, 0xb9c8c9, 0xc5a568, 0x55796d, 0x6c8699, 0xd8dbd1,
];
const workPaints = [0xa5aaa5, 0x85999a, 0xb8b9ac, 0x869087, 0xb4a292];
const pipeColors = [0x707b77, 0x87908d, 0x626c6b];
const gutterRange = [72, 112, 138];
const floorHeights = { 3: 3.5, 4: 3.7, 7: 2.56, 8: 4.1, 9: 2.8, 11: 2.81 };
const roofPitches = { 5: 0.15, 6: 0.29, 7: 0.24, 8: 0.52, 11: 0.37 };
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function classify(use, area, length, span, capital, seed) {
  if (use) return use;
  if (area < 43 && length < 10 && seed % 3 !== 1) return 7;
  if (area > 650 && length > span * 1.5 && !capital) return 5;
  if (area > 390) return capital || area < 1050 ? 2 : 5;
  if (length > 21 && span < 11 && capital) return 11;
  return 1;
}
function stories(kind, supplied, area, seed) {
  if (supplied > 0) return clamp(Math.round(supplied), 1, 30);
  if (kind === 2) return clamp(Math.round(Math.sqrt(area) * 0.096), 2, 7);
  if (kind === 12) return area > 260 ? clamp(Math.round(Math.sqrt(area) * 0.092), 2, 7) : area > 91 ? 2 : 1;
  if (kind === 3) return area > 340 ? 2 + Number(area > 1000) : 1;
  if (kind === 4) return area > 580 ? 2 : 1;
  if (kind === 11) return 2;
  if (kind === 1) return area > 80 && seed % 5 < 3 ? 2 : 1;
  return 1;
}
function chooseRoof(kind, source, area, span, seed) {
  if (kind === 10) return 'tank';
  if (kind === 9) return 'glass';
  if (source === 1) return 'flat';
  if (source === 3) return 'hip';
  if (source === 4) return 'mono';
  if (source === 2) return [5, 6, 7].includes(kind) ? 'utility' : 'roof';
  if (kind === 5) return area > 1000 && seed % 3 !== 1 ? 'flat' : 'utility';
  if (kind === 6) return span > 6 && seed % 5 < 2 ? 'barrel' : 'utility';
  if (kind === 7) return seed % 3 ? 'mono' : 'utility';
  if ([2, 3, 4, 12].includes(kind) && area > 205) return 'flat';
  return kind === 1 && span > 6 && seed % 7 === 2 ? 'hip' : 'roof';
}

function plotLevel(ctx, x, y, w, d, cos, sin, distance) {
  const key = x + y * 1048576;
  let plot = ctx.plots.get(key);
  if (plot) return plot;
  const street =
    distance < (ctx.tier ? 390 : 145)
      ? ctx.ground.roads.nearest(x, y, Math.max(36, Math.min(85, Math.max(w, d) * 0.72 + 12)))
      : null;
  const center = ctx.ground.height(x, y);
  let z = center;
  if (street) {
    const dx = street.x - x,
      dy = street.y - y,
      u = dx * cos + dy * sin,
      v = dx * sin - dy * cos;
    const end = Math.abs(u / w) > Math.abs(v / d);
    const face = end ? u : v,
      extent = (end ? w : d) * 0.46;
    if (Math.abs(face) > extent + street.s.half + 0.35) {
      const out = Math.sign(face) * (extent + 0.82);
      const doorstep = ctx.ground.height(x + (end ? cos : sin) * out, y + (end ? sin : -cos) * out);
      z = clamp(doorstep + 0.035, center - 3.2, center + 3.2);
    }
  }
  plot = { street, z };
  ctx.plots.set(key, plot);
  return plot;
}

export function drawBuilding(row, ctx) {
  const [
    px,
    py,
    w,
    d,
    a,
    area = w * d,
    identity = px + py,
    use = 0,
    storedLevels = 0,
    sourceRoof = 0,
    parentX = px,
    parentY = py,
    parentW = w,
    parentD = d,
    primary = true,
  ] = row;
  const { ground, capital, tier, add, wall } = ctx;
  const decorate = ctx.detail !== false;
  const parentLength = Math.max(parentW, parentD) * 0.92,
    parentSpan = Math.min(parentW, parentD) * 0.92;
  const splitWing = row[10] !== undefined;
  const seed = Math.floor(identity),
    width = w * 0.92,
    depth = d * 0.92,
    length = Math.max(width, depth),
    span = Math.min(width, depth);
  const kind = classify(use, area, parentLength, parentSpan, capital, seed),
    levels = stories(kind, storedLevels, area, seed);
  const roof = chooseRoof(kind, sourceRoof, area, parentSpan, seed);
  const farm = kind === 6,
    utility = farm || kind === 5,
    home = kind === 1 || kind === 11 || (kind === 12 && area < 240);
  const distance = Math.hypot(px - ctx.x, py - ctx.y);
  const cos = Math.cos(a),
    sin = Math.sin(a);
  const roofAngle = width >= depth ? a : a + Math.PI * 0.5;
  const rc = Math.cos(roofAngle),
    rs = Math.sin(roofAngle);
  const tint =
    utility || kind === 7 ? workPaints[seed % workPaints.length] : housePaints[seed % housePaints.length];

  const plot = plotLevel(ctx, parentX, parentY, parentW, parentD, cos, sin, distance),
    z = plot.z;
  let bottom = Math.min(z, ground.height(px, py)) - 0.48;
  if (distance < (tier ? 1050 : 320)) {
    const step = distance < 150 ? 1 : 2;
    for (let i = -1; i <= 1; i += step)
      for (let j = -1; j <= 1; j += step) {
        const u = (i * width) / 2,
          v = (j * depth) / 2;
        bottom = Math.min(bottom, ground.height(px + u * cos + v * sin, py + u * sin - v * cos) - 0.36);
      }
  }
  function part(type, along, across, h, xsize, ysize, zsize, color, angle = roofAngle) {
    add(
      type,
      px + along * rc + across * rs,
      py + along * rs - across * rc,
      h,
      xsize,
      ysize,
      zsize,
      angle,
      color,
    );
  }
  if (kind === 10) {
    // 圆罐立在矩形基础上，基础与导入的碰撞轮廓相接。
    add('box', px, py, (z + 0.36 + bottom) * 0.5, width, z + 0.36 - bottom, depth, a, 0x9d9b90);
    const diameter = span * 0.88,
      count = clamp(Math.floor(length / diameter), 1, 6);
    const h = storedLevels ? 0.33 + 3.05 * levels : clamp(diameter * 1.04, 4.5, 17);
    const access = plot.street || (distance < 185 && ground.roads.nearest(px, py, 90));
    for (let i = 0; i < count; i++) {
      const along = ((i + 0.5) * length) / count - length / 2;
      part('tank', along, 0, z + 0.33, diameter, h, diameter, 0x9ba7a3);
      if (!decorate || distance > (tier ? 180 : 56)) continue;
      const cx = px + along * rc,
        cy = py + along * rs;
      const face = access ? Math.atan2(access.y - cy, access.x - cx) : a;
      const nx = Math.cos(face),
        ny = Math.sin(face),
        tx = -ny,
        ty = nx;
      const radial = diameter * 0.5,
        base = z + 0.33,
        walk = base + 0.91 * h;
      function steel(t, out, level, w, height, d, color) {
        add(
          'box',
          cx + nx * (radial + out) + tx * t,
          cy + ny * (radial + out) + ty * t,
          level,
          w,
          height,
          d,
          face + Math.PI / 2,
          color,
        );
      }
      for (const side of [-1, 1])
        steel(side * 0.24, 0.18, (base + walk + 0.73) / 2, 0.055, walk - base + 0.73, 0.061, 0x778680);
      const rungs = Math.ceil((walk - base) / 0.37);
      for (let j = 1; j < rungs; j++)
        steel(0, 0.18, base + (j * (walk - base)) / rungs, 0.51, 0.044, 0.049, 0xa2ada7);
      for (const y of [base + 0.95, walk - 0.4]) steel(0, 0.06, y, 0.55, 0.1, 0.2, 0x7c8681);
      steel(0, 0.18, walk + 0.7, 0.51, 0.05, 0.05, 0xb7bfba);
      steel(-0.86, -0.06, base + 0.7, 0.53, 0.73, 0.13, 0x6c7871);
    }
    return kind;
  }

  const street = primary ? plot.street : null;
  let front = width >= depth ? (seed % 2 ? 0 : 2) : seed % 2 ? 1 : 3;
  let normalDistance = 0;
  if (street) {
    const dx = street.x - px,
      dy = street.y - py,
      u = dx * cos + dy * sin,
      v = dx * sin - dy * cos;
    front = Math.abs(u / width) > Math.abs(v / depth) ? (u > 0 ? 1 : 3) : v > 0 ? 0 : 2;
    normalDistance = Math.abs(front % 2 ? u : v);
  }
  const lateral = front % 2 === 1,
    sign = front < 2 ? 1 : -1;
  const frontSpan = lateral ? depth : width,
    halfLength = (lateral ? width : depth) / 2;
  const units =
    kind === 11
      ? clamp(Math.round(frontSpan / 6.8), 1, 8)
      : kind === 5 || kind === 6 || kind === 7
        ? clamp(Math.floor(frontSpan / (kind === 7 ? 3.9 : 7.8)), 1, 6)
        : 1;
  let storyHeight = 2.78 + 0.067 * (seed % 4);
  if (kind === 5) storyHeight = clamp(parentSpan * 0.2 + 2.65, 4.6, 7.1);
  else if (farm) storyHeight = clamp(parentSpan * 0.25 + 1.45, 3.3, 5.4);
  else if (floorHeights[kind]) storyHeight = floorHeights[kind];
  const height = levels * storyHeight + 0.22,
    top = z + height;
  const pitch = roofPitches[kind] ?? 0.28 + 0.032 * (seed % 5);
  const rise =
    roof === 'flat'
      ? 0.38
      : roof === 'mono'
        ? clamp(span * 0.135, 0.38, 2.2)
        : Math.min(kind === 8 ? 7.2 : utility ? 5.5 : 4.9, span * pitch);
  // 较大的公寓留天台和退台，底层仍完整覆盖原占地。
  const setback =
    roof === 'flat' &&
    kind === 2 &&
    levels > 2 &&
    !splitWing &&
    span > 9 &&
    area > 320 &&
    seed % 3 !== 1 &&
    ctx.spareWall !== false;
  const shoulder = setback ? top - storyHeight : top;
  wall(
    px,
    py,
    bottom,
    shoulder,
    width,
    depth,
    a,
    tint,
    z + 0.19 - bottom,
    primary ? front : -1,
    kind,
    units,
    setback ? levels - 1 : levels,
  );
  const overhang = kind === 3 || kind === 4 ? 0.28 : kind === 7 ? 0.25 : utility ? 0.45 : 0.52;

  if (kind === 9) {
    const bays = clamp(Math.round(span / 6), 1, 8),
      coverWidth = span / bays;
    for (let j = 0; j < bays; j++)
      part(
        'glass',
        0,
        (j + 0.5) * coverWidth - span / 2,
        top,
        length + 0.15,
        coverWidth * 0.28,
        coverWidth + 0.03,
        0xb5c3bd,
      );
  } else if (kind === 5 && roof === 'utility' && span > 17 && !sourceRoof) {
    const bays = clamp(Math.round(span / 12), 2, 4),
      coverWidth = span / bays;
    for (let j = 0; j < bays; j++)
      part(
        'utility',
        0,
        (j + 0.5) * coverWidth - span / 2,
        top,
        length + 0.4,
        coverWidth * 0.22,
        coverWidth + 0.06,
        tint,
      );
  } else {
    part(roof, 0, 0, shoulder, length + overhang, rise, span + overhang, tint);
  }
  if (setback) {
    const sw = width * (width > depth ? 0.84 : 0.76),
      sd = depth * (depth > width ? 0.84 : 0.76);
    wall(px, py, shoulder + 0.12, top, sw, sd, a, tint, 0, -1, 2, 1, 1);
    part('flat', 0, 0, top, Math.max(sw, sd) + 0.24, 0.24, Math.min(sw, sd) + 0.24, tint);
  }
  if (
    decorate &&
    primary &&
    !splitWing &&
    (home || kind === 2 || kind === 3 || kind === 4 || kind === 12) &&
    (roof === 'roof' || roof === 'hip') &&
    distance < gutterRange[tier]
  ) {
    const gutterY = top - rise * 0.035,
      edge = (span + overhang) / 2 + 0.045;
    const metal = pipeColors[seed % 3];
    const roadSide = plot.street
      ? Math.sign((plot.street.x - px) * rs - (plot.street.y - py) * rc)
      : seed % 2
        ? 1
        : -1;
    for (const side of [-1, 1]) {
      part('box', 0, side * edge, gutterY, length + overhang, 0.12, 0.135, metal);
      if (distance > 65 && side !== roadSide) continue;
      const end = (seed + Number(side > 0)) % 2 ? 1 : -1;
      const along = end * (length / 2 - 0.31 - (seed % 4) * 0.065);
      const pipe = side * (span / 2 + 0.075),
        pxPipe = px + along * rc + pipe * rs,
        pyPipe = py + along * rs - pipe * rc;
      const foot = ground.height(pxPipe, pyPipe) + 0.16;
      const bend = gutterY - 0.24;
      if (foot >= bend) continue;
      part('box', along, side * edge, gutterY - 0.12, 0.104, 0.24, 0.104, metal);
      part('box', along, (side * edge + pipe) / 2, bend, 0.103, 0.11, edge - Math.abs(pipe) + 0.1, metal);
      part('box', along, pipe, (bend + foot) / 2, 0.1, bend - foot, 0.1, metal);
      if (distance < 48 && tier) {
        part('box', along, pipe, foot + Math.min(1.25, (bend - foot) * 0.4), 0.125, 0.055, 0.13, 0x515b57);
        part('box', along, pipe + side * 0.075, foot, 0.106, 0.095, 0.25, metal);
      }
    }
  }
  if (kind === 8 && primary && span > 4.5) {
    const tw = clamp(span * 0.38, 1.8, 4.8),
      along = length * 0.5 - tw * 0.57;
    const belfry = top + rise * 0.74,
      crown = top + rise + tw * 0.48;
    part('box', along, 0, (belfry + crown) * 0.5, tw, crown - belfry, tw, 0xe1dfce);
    part('spire', along, 0, crown, tw * 1.14, tw * 1.55, tw * 1.14, tint);
  }
  if (!decorate) return kind;
  if (primary && distance < (capital ? (tier ? 275 : 120) : tier ? 660 : 280)) {
    if (home && roof === 'roof' && !splitWing && span > 6.6 && length > 9.2 && kind === 1 && seed % 3 === 1) {
      const side = seed % 2 ? 1 : -1,
        wing = clamp(length * 0.34, 2.7, 5.8);
      // 横向山墙与主坡相交，谷线由实体交线形成。横翼收在同一底层占地内。
      part(
        'roof',
        -0.14 * length,
        side * span * 0.255,
        top + 0.016,
        span * 0.53 + 0.27,
        rise * 0.76,
        wing,
        tint,
        roofAngle + Math.PI / 2,
      );
    }
    if (home && roof !== 'flat' && roof !== 'mono') {
      const along = length * 0.19,
        across = span * 0.092,
        base = top + rise * (1 - (2 * across) / (span + overhang));
      part('box', along, across, base + 0.38, 0.47, 1.13, 0.59, 0x796e64);
      if (distance < 125) part('box', along, across, base + 0.94, 0.59, 0.12, 0.71, 0x515552);
    } else if ([2, 3, 4, 5].includes(kind) && roof === 'flat' && !splitWing && length > 11) {
      const vents = kind === 5 && length > 35 ? 2 : 1;
      for (let i = 0; i < vents; i++) {
        const along = length * (i === 0 ? 0.17 : -0.24),
          unit = clamp(length * 0.13, 1.25, 3.4);
        part('box', along, span * 0.17, top + 0.75, unit, 1.1, 1.53, 0xa8aca1);
        part('box', along, span * 0.17, top + 1.31, unit + 0.12, 0.1, 1.66, 0x767d77);
      }
    }
  }
  if (!street || distance > (tier ? 220 : 74) || ![1, 2, 3, 4, 5, 6, 11, 12].includes(kind)) return kind;
  const clearance = normalDistance - halfLength - street.s.half;
  if (clearance < 1.65) return kind;
  const nx = sign * (lateral ? cos : sin),
    ny = sign * (lateral ? sin : -cos);
  const tx = lateral ? sin : cos,
    ty = lateral ? -cos : sin;
  function frontage(offset, out, h, w, hgt, d, tint) {
    add(
      'box',
      px + nx * (halfLength + out) + tx * offset,
      py + ny * (halfLength + out) + ty * offset,
      h,
      lateral ? d : w,
      hgt,
      lateral ? w : d,
      a,
      tint,
    );
  }
  // 门前踏步、雨棚支柱和平台要穿入整平后的路床，门槛才和街道真正相接。
  function floorAt(offset, out) {
    return ground.height(
      px + nx * (halfLength + out) + tx * offset,
      py + ny * (halfLength + out) + ty * offset,
    );
  }
  function offRoad(offset, out, width) {
    for (const u of [offset - width * 0.5, offset, offset + width * 0.5]) {
      const hit = ground.roads.nearest(
        px + nx * (halfLength + out) + tx * u,
        py + ny * (halfLength + out) + ty * u,
        12,
      );
      if (hit && !hit.s.edge.attr[4] && hit.d < hit.s.half + 0.28) return false;
    }
    return true;
  }
  function grounded(offset, out, top, w, d, tint) {
    const lowest = Math.min(
      floorAt(offset - w * 0.5, out - d * 0.5),
      floorAt(offset + w * 0.5, out - d * 0.5),
      floorAt(offset - w * 0.5, out + d * 0.5),
      floorAt(offset + w * 0.5, out + d * 0.5),
    );
    if (top <= lowest + 0.015) return;
    const groundY = lowest - 0.13;
    frontage(offset, out, (groundY + top) * 0.5, w, top - groundY, d, tint);
  }
  if (home || kind === 2) {
    const entrances = kind === 11 ? units : 1;
    for (let j = 0; j < entrances; j++) {
      const offset = frontSpan * ((j + 0.5) / entrances - 0.5);
      if (!offRoad(offset, 1.55, 1.76)) continue;
      grounded(offset, 0.39, z + 0.22, 1.58, 0.89, 0xaca99e);
      const steps = clamp(
        Math.ceil((z + 0.22 - floorAt(offset, 1.1)) / 0.175),
        1,
        Math.min(6, Math.max(1, Math.floor((clearance - 1.1) / 0.32))),
      );
      for (let k = 1; k <= steps && (k < 3 || offRoad(offset, 0.9 + k * 0.32, 1.72)); k++)
        grounded(offset, 0.72 + 0.32 * k, z + 0.22 - k * 0.16, 1.72, 0.34, 0x95968c);
      if (clearance > 2.45 && (kind !== 1 || seed % 4 !== 1)) {
        const porchWidth = kind === 2 ? 2.8 : 1.94,
          porchZ = z + 2.42;
        frontage(offset, 0.57, porchZ, porchWidth, 0.19, 1.22, 0x747973);
        if (tier)
          for (const s of [-1, 1])
            grounded(offset + s * (porchWidth * 0.5 - 0.13), 0.99, porchZ - 0.08, 0.094, 0.1, 0xc0c2b4);
      }
    }
  } else if (kind === 3 || kind === 4 || kind === 12) {
    const canopy = clamp(frontSpan * 0.45, 3.5, 8.2),
      protrude = Math.min(2.1, clearance - 1);
    if (!offRoad(0, Math.max(protrude, 1.46), canopy)) return kind;
    frontage(0, protrude * 0.5, z + 3.02, canopy, 0.21, protrude, 0x78898a);
    grounded(0, 0.56, z + 0.22, canopy * 0.79, 1.14, 0xb2b1a7);
    grounded(0, 1.28, z + 0.08, canopy * 0.74, 0.34, 0x9b9f95);
    if (protrude > 1.2)
      for (const s of [-1, 1])
        grounded(s * (canopy * 0.5 - 0.2), protrude - 0.17, z + 2.98, 0.14, 0.14, 0x808a88);
  } else if (kind === 5 && clearance > 4.2 && frontSpan > 11 && tier) {
    const breadth = frontSpan / units,
      dock = clamp(breadth * 0.65, 2.8, 4.7);
    for (let j = 0; j < units; j++) {
      const u = frontSpan * ((j + 0.5) / units - 0.5);
      if (!offRoad(u, 1.61, dock)) continue;
      grounded(u, 0.74, z + 0.77, dock, 1.54, 0x858982);
      for (const s of [-1, 1])
        frontage(u + s * (dock * 0.5 - 0.24), 1.53, z + 0.63, 0.29, 0.27, 0.1, 0x3f4543);
    }
    const man = frontSpan * 0.5 - 1.05;
    frontage(man, 0.026, z + 1.22, 1.12, 2.11, 0.072, 0x626d6a);
    frontage(man, 0.074, z + 1.21, 0.93, 1.96, 0.035, 0x8a9792);
    frontage(man - 0.32, 0.104, z + 1.12, 0.13, 0.045, 0.054, 0x474e4a);
    grounded(man, 0.34, z + 0.22, 1.24, 0.7, 0x989c91);
    for (let k = 0; k < 4; k++)
      frontage(-frontSpan * 0.5 + 1.2, 0.065, z + height * 0.72 + k * 0.13, 1.52, 0.075, 0.12, 0x656e6b);
  }
  if (
    home &&
    tier &&
    clearance > 4.1 &&
    frontSpan > 6 &&
    seed % 3 !== 0 &&
    distance < (capital ? 105 : 150)
  ) {
    const out = Math.min(4, clearance - 1.5);
    for (let j = 0; j < units; j++)
      for (const s of [-1, 1]) {
        const middle = frontSpan * ((j + 0.5) / units - 0.5);
        const near = middle + s * 1.03,
          far = middle + s * ((frontSpan / units) * 0.45),
          rail = Math.abs(far - near);
        if (rail < 0.5 || !offRoad((near + far) / 2, out, rail)) continue;
        const base = ground.height(
          px + nx * (halfLength + out) + (tx * (near + far)) / 2,
          py + ny * (halfLength + out) + (ty * (near + far)) / 2,
        );
        const posts = Math.ceil(rail / 1.82);
        for (let k = 0; k <= posts; k++)
          frontage(near + ((far - near) * k) / posts, out, base + 0.4, 0.094, 0.88, 0.094, 0xa4a698);
        for (const h of [0.31, 0.61]) frontage((near + far) / 2, out, base + h, rail, 0.106, 0.061, 0xa9ad9f);
      }
  }
  return kind;
}
