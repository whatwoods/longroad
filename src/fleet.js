import * as T from 'three';
import codec from './car-codec.js';
import proxies from './generated/rivals.js';
import touring from './generated/touring.js';
import models from './generated/fleet.js';
import { touringWheels } from './touring-wheels.js';

export function lowWheel(radius, halfWidth, spokes) {
  const profile = [
    [0, -.94], [.87, -1], [1, -.68], [1, .68], [.89, 1], [.69, 1],
    [.68, 1.05], [.57, 1.01], [.23, 1.02], [.17, 1.09], [0, 1.09],
  ];
  const segments = spokes * 4;
  const geometry = new T.LatheGeometry(
    profile.map(([r, x]) => new T.Vector2(r * radius, x * halfWidth)), segments,
  ).rotateZ(-Math.PI / 2);
  const colors = new Uint8Array(geometry.attributes.position.count * 3);
  for (let step = 0; step <= segments; step++) {
    for (let ring = 0; ring < profile.length; ring++) {
      const metal = ring === 6 || ring >= 9 || (ring >= 7 && step % 4 === 0);
      colors.set(metal ? [145, 153, 156] : [24, 25, 26], (step * profile.length + ring) * 3);
    }
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3, true));
  return geometry;
}

// 分段解压：每推一段压缩数据交还一次执行权，冷启动时整块解压要 4 毫秒
function* inflateSteps(raw, step = 3072) {
  const parts = [];
  let size = 0;
  const stream = new codec.Inflate((chunk) => {
    parts.push(chunk);
    size += chunk.length;
  });
  for (let i = 0; i < raw.length; i += step) {
    stream.push(raw.subarray(i, i + step), i + step >= raw.length);
    yield;
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function bytes(stream) {
  const source = atob(stream);
  const out = new Uint8Array(source.length);
  for (let i = 0; i < out.length; i++) out[i] = source.charCodeAt(i);
  return out;
}

function unpack(stream, Type, components, packed) {
  const delta = packed ? new Type(packed.buffer, packed.byteOffset+stream[0], stream[1]/Type.BYTES_PER_ELEMENT)
    : new Type(bytes(stream).buffer);
  const out = new Type(delta.length);
  const count = delta.length / components;
  for (let axis = 0; axis < components; axis++) {
    let value = 0;
    for (let i = 0; i < count; i++) {
      value += delta[axis * count + i];
      out[i * components + axis] = value;
    }
  }
  return out;
}

// 车身位置量化到 1/1800 米，法线和带烘焙遮蔽的顶点色保持归一化整数。
export function* carGeometry(id, proxy = false) {
  const record = touring[id] || models[id], { hubs } = record;
  const source=proxy ? (id==='C' ? touring.rival : proxies[id]) : record;
  const parts=source.parts || { proxy:source.proxy };
  // 解压、造轮子各占一片，不和后面的网格展开挤在同一帧
  yield;
  const raw=source.packed ? bytes(source.packed) : null;
  yield;
  const data=raw ? yield* inflateSteps(raw) : null;
  yield;
  const geo = {};
  const wheelGeo = !proxy && touring[id] && id !== 'rival' ? yield* touringWheels(id,hubs[0][1]) : {};
  for (const [group, record] of Object.entries(parts)) {
    const g = new T.BufferGeometry();
    const packed = unpack(record[0], Int16Array, 3, data);
    const pos = new Float32Array(packed.length);
    for (let i = 0; i < pos.length; i++) {
      pos[i] = packed[i] / 1800;
      if (i % 8192 === 8191) yield;
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    yield;
    g.setAttribute('normal', new T.BufferAttribute(unpack(record[1], Int8Array, 3, data), 3, true));
    yield;
    g.setAttribute('color', new T.BufferAttribute(unpack(record[2], Uint8Array, 3, data), 3, true));
    yield;
    g.setIndex(new T.BufferAttribute(unpack(record[3], Uint16Array, 1, data), 1));
    if (group === 'rim' || group === 'tyre') wheelGeo[group] = g;
    else geo[group] = g;
    yield;
  }
  return { geo, wheelGeo, plateHeight: record.plateHeight, wheels: hubs.map(([x, y, z]) => ({ x, y, z, front: z > 0, R: y })),
    relicEnds: proxy ? (id === 'C' ? touring.rival : proxies[id]).relicEnds : undefined };
}
